//! Keeps captures away from private networks.
//!
//! Checking the submitted URL isn't enough: the page can redirect, embed other
//! addresses, or have a name that resolves differently the second time. So the
//! capture container has no network, only a socket to this proxy, which looks
//! up every address itself and connects only to the ones it has checked.

use std::fs::Permissions;
use std::io;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::time::Duration;

use tokio::io::{copy_bidirectional, AsyncRead, AsyncReadExt, AsyncWriteExt};
use tokio::net::{lookup_host, TcpStream, UnixListener, UnixStream};
use tokio::time::timeout;
use tracing::{debug, warn};
use url::{Position, Url};

const CONNECT_TIMEOUT: Duration = Duration::from_secs(10);
const MAX_HEAD_BYTES: usize = 64 * 1024;

/// Decides which addresses may be contacted.
pub type Policy = fn(IpAddr) -> bool;

/// Whether an address is on the public internet.
pub fn is_public(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip) => is_public_v4(ip),
        IpAddr::V6(ip) => is_public_v6(ip),
    }
}

fn is_public_v4(ip: Ipv4Addr) -> bool {
    let [a, b, c, _] = ip.octets();
    !(a == 0 // "this network", includes 0.0.0.0
        || a >= 240 // reserved and broadcast
        || ip.is_loopback()
        || ip.is_private()
        || ip.is_link_local()
        || ip.is_multicast()
        || (a == 100 && (64..128).contains(&b)) // carrier-grade NAT
        || (a == 192 && b == 0 && c == 0) // protocol assignments
        || (a == 198 && (18..20).contains(&b))) // benchmarking
}

fn is_public_v6(ip: Ipv6Addr) -> bool {
    let s = ip.segments();
    let embedded = |high: u16, low: u16| {
        let [a, b] = high.to_be_bytes();
        let [c, d] = low.to_be_bytes();
        Ipv4Addr::new(a, b, c, d)
    };
    // Forms that carry an IPv4 address: judge that address instead.
    // `to_ipv4` covers ::ffff:a.b.c.d and ::a.b.c.d, including :: and ::1.
    if let Some(v4) = ip.to_ipv4() {
        return is_public_v4(v4);
    }
    if s[..6] == [0x64, 0xff9b, 0, 0, 0, 0] {
        return is_public_v4(embedded(s[6], s[7])); // NAT64
    }
    if s[0] == 0x2002 {
        return is_public_v4(embedded(s[1], s[2])); // 6to4
    }
    // Everything public is in 2000::/3; this leaves out unique-local,
    // link-local, multicast and local-use NAT64
    s[0] & 0xe000 == 0x2000
}

#[derive(Debug, PartialEq)]
pub enum ResolveError {
    NotFound,
    Blocked,
}

/// Look up a host, keeping only the addresses that may be contacted.
pub async fn resolve(url: &Url, policy: Policy) -> Result<Vec<SocketAddr>, ResolveError> {
    let host = url.host_str().ok_or(ResolveError::NotFound)?;
    let host = host.trim_start_matches('[').trim_end_matches(']');
    let port = url.port_or_known_default().ok_or(ResolveError::NotFound)?;
    let found: Vec<_> = lookup_host((host, port))
        .await
        .map_err(|_| ResolveError::NotFound)?
        .collect();
    if found.is_empty() {
        return Err(ResolveError::NotFound);
    }
    let mut allowed: Vec<_> = found.into_iter().filter(|a| policy(a.ip())).collect();
    if allowed.is_empty() {
        return Err(ResolveError::Blocked);
    }
    // IPv4 first: IPv6 is often advertised where it doesn't work
    allowed.sort_by_key(|a| a.is_ipv6());
    Ok(allowed)
}

/// Start the proxy, with its socket in `dir`. That folder gets mounted in the
/// capture containers and is their only connection to the outside.
pub async fn start_proxy(dir: &Path, policy: Policy) -> io::Result<()> {
    std::fs::create_dir_all(dir)?;
    // The container runs as another user
    std::fs::set_permissions(dir, Permissions::from_mode(0o755))?;
    let relay = dir.join("relay.mjs");
    std::fs::write(&relay, include_str!("capture-relay.mjs"))?;
    std::fs::set_permissions(&relay, Permissions::from_mode(0o644))?;

    let socket = dir.join("proxy.sock");
    match std::fs::remove_file(&socket) {
        Err(e) if e.kind() != io::ErrorKind::NotFound => return Err(e),
        _ => {} // left by an earlier run, or not there
    }
    let listener = UnixListener::bind(&socket)?;
    std::fs::set_permissions(&socket, Permissions::from_mode(0o666))?;
    tokio::spawn(async move {
        loop {
            match listener.accept().await {
                Ok((client, _)) => {
                    tokio::spawn(async move {
                        if let Err(e) = serve(client, policy).await {
                            debug!("Capture connection ended: {}", e);
                        }
                    });
                }
                Err(e) => {
                    warn!("Capture proxy could not accept a connection: {}", e);
                    tokio::time::sleep(Duration::from_millis(100)).await;
                }
            }
        }
    });
    Ok(())
}

/// Handle one connection. Refusals simply close it: an error page could end up
/// being captured as if it were the site.
async fn serve(mut client: UnixStream, policy: Policy) -> io::Result<()> {
    let (head, rest) = read_head(&mut client).await?;
    let mut lines = head.split("\r\n");
    let mut request = lines.next().unwrap_or_default().split(' ');
    let (Some(method), Some(target)) = (request.next(), request.next()) else {
        return Err(invalid("malformed request"));
    };

    let is_tunnel = method == "CONNECT";
    let url = if is_tunnel {
        Url::parse(&format!("http://{target}/"))
    } else {
        Url::parse(target)
    }
    .map_err(|_| invalid("malformed address"))?;
    if url.scheme() != "http" {
        return Err(invalid("unsupported scheme"));
    }

    let mut server = connect(&url, policy).await?;
    if is_tunnel {
        client
            .write_all(b"HTTP/1.1 200 Connection established\r\n\r\n")
            .await?;
    } else {
        // One request per connection: the next one may be for another host,
        // and has to be checked too
        let path = &url[Position::BeforePath..Position::AfterQuery];
        let mut forwarded = format!("{method} {path} HTTP/1.1\r\n");
        for line in lines.take_while(|l| !l.is_empty()) {
            let name = line.split(':').next().unwrap_or_default().trim();
            let is_hop = ["connection", "proxy-connection", "proxy-authorization"]
                .iter()
                .any(|hop| name.eq_ignore_ascii_case(hop));
            if !is_hop {
                forwarded.push_str(line);
                forwarded.push_str("\r\n");
            }
        }
        forwarded.push_str("Connection: close\r\n\r\n");
        server.write_all(forwarded.as_bytes()).await?;
    }
    server.write_all(&rest).await?;
    copy_bidirectional(&mut client, &mut server).await?;
    Ok(())
}

async fn connect(url: &Url, policy: Policy) -> io::Result<TcpStream> {
    let attempt = async {
        let addresses = resolve(url, policy).await.map_err(|e| {
            if e == ResolveError::Blocked {
                warn!("Blocked a capture from reaching {:?}", url.host_str());
            }
            invalid("address not allowed or not found")
        })?;
        TcpStream::connect(addresses.as_slice()).await
    };
    timeout(CONNECT_TIMEOUT, attempt).await?
}

/// Read up to the blank line that ends the headers. Also returns whatever
/// arrived after it.
async fn read_head(client: &mut (impl AsyncRead + Unpin)) -> io::Result<(String, Vec<u8>)> {
    let mut buffer = Vec::with_capacity(4096);
    loop {
        if let Some(end) = buffer.windows(4).position(|w| w == b"\r\n\r\n") {
            let rest = buffer.split_off(end + 4);
            return Ok((String::from_utf8_lossy(&buffer).into_owned(), rest));
        }
        if buffer.len() > MAX_HEAD_BYTES {
            return Err(invalid("headers too large"));
        }
        if client.read_buf(&mut buffer).await? == 0 {
            return Err(io::ErrorKind::UnexpectedEof.into());
        }
    }
}

fn invalid(message: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, message)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use tokio::net::TcpListener;

    #[test]
    fn tells_public_addresses_from_private_ones() {
        for ip in [
            "0.0.0.0",
            "10.1.2.3",
            "100.64.0.1",
            "127.0.0.1",
            "169.254.169.254",
            "172.16.0.1",
            "192.168.0.1",
            "198.18.0.1",
            "224.0.0.1",
            "255.255.255.255",
            "::",
            "::1",
            "::ffff:10.0.0.1",
            "64:ff9b::a00:1",
            "2002:7f00:1::",
            "fc00::1",
            "fe80::1",
            "ff02::1",
        ] {
            assert!(!is_public(ip.parse().unwrap()), "{ip} should be private");
        }
        for ip in [
            "1.1.1.1",
            "172.32.0.1",
            "100.128.0.1",
            "2606:4700::1111",
            "64:ff9b::101:101",
        ] {
            assert!(is_public(ip.parse().unwrap()), "{ip} should be public");
        }
    }

    #[tokio::test]
    async fn refuses_names_that_point_at_private_addresses() {
        let url = Url::parse("http://localhost:1234/").unwrap();
        assert_eq!(resolve(&url, is_public).await, Err(ResolveError::Blocked));
        let url = Url::parse("http://[::1]/").unwrap();
        assert_eq!(resolve(&url, is_public).await, Err(ResolveError::Blocked));
    }

    /// Accepts one connection, returns what it was sent, and answers "hello".
    async fn origin() -> (SocketAddr, tokio::task::JoinHandle<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let received = tokio::spawn(async move {
            let (mut stream, _) = listener.accept().await.unwrap();
            let (head, _) = read_head(&mut stream).await.unwrap();
            stream
                .write_all(b"HTTP/1.1 200 OK\r\n\r\nhello")
                .await
                .unwrap();
            head
        });
        (address, received)
    }

    async fn proxy(policy: Policy) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("egress-test-{}", uuid::Uuid::new_v4()));
        start_proxy(&dir, policy).await.unwrap();
        dir
    }

    async fn send(proxy: &Path, request: String) -> String {
        let mut stream = UnixStream::connect(proxy.join("proxy.sock")).await.unwrap();
        stream.write_all(request.as_bytes()).await.unwrap();
        let mut response = String::new();
        // A refused connection may be reset rather than closed
        let _ = stream.read_to_string(&mut response).await;
        response
    }

    #[tokio::test]
    async fn forwards_plain_requests() {
        let (origin, received) = origin().await;
        let proxy = proxy(|_| true).await;
        let response = send(
            &proxy,
            format!(
                "GET http://{origin}/a?b=c HTTP/1.1\r\nHost: {origin}\r\n\
                 Proxy-Connection: keep-alive\r\nAccept: */*\r\n\r\n"
            ),
        )
        .await;
        assert!(response.ends_with("hello"), "{response}");
        assert_eq!(
            received.await.unwrap(),
            format!(
                "GET /a?b=c HTTP/1.1\r\nHost: {origin}\r\nAccept: */*\r\n\
                 Connection: close\r\n\r\n"
            )
        );
    }

    #[tokio::test]
    async fn tunnels_encrypted_connections() {
        let (origin, received) = origin().await;
        let proxy = proxy(|_| true).await;
        let response = send(
            &proxy,
            format!("CONNECT {origin} HTTP/1.1\r\n\r\nraw bytes\r\n\r\n"),
        )
        .await;
        assert!(response.contains("200 Connection established"));
        assert!(response.ends_with("hello"));
        assert_eq!(received.await.unwrap(), "raw bytes\r\n\r\n");
    }

    #[tokio::test]
    async fn never_contacts_a_private_address() {
        let (origin, received) = origin().await;
        let proxy = proxy(is_public).await;
        for request in [
            format!("GET http://{origin}/ HTTP/1.1\r\n\r\n"),
            format!("CONNECT {origin} HTTP/1.1\r\n\r\n"),
            format!("CONNECT localhost:{} HTTP/1.1\r\n\r\n", origin.port()),
        ] {
            assert_eq!(send(&proxy, request).await, "");
        }
        assert!(!received.is_finished());
    }
}
