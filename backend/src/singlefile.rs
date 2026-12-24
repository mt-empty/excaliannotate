use std::process::Stdio;
use std::sync::Arc;
use std::time::Duration;

use tokio::io::AsyncReadExt;
use tokio::process::Command;
use tokio::sync::OnceCell;
use tokio::time::timeout;
use tracing::{debug, info, warn};

const CONTAINER_PREFIX: &str = "excaliannotate-capture-";
/// How long a capture waits for the image before asking the user to try again.
const IMAGE_WAIT: Duration = Duration::from_secs(10);
const MAX_STDERR_BYTES: u64 = 64 * 1024;

#[derive(Debug)]
pub enum SingleFileError {
    CommandFailed(String),
    Timeout,
    ImageNotReady,
    OutputTooLarge,
    InvalidOutput(String),
}

impl std::fmt::Display for SingleFileError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            SingleFileError::CommandFailed(msg) => write!(f, "SingleFile command failed: {}", msg),
            SingleFileError::Timeout => write!(f, "SingleFile operation timed out"),
            SingleFileError::ImageNotReady => write!(f, "SingleFile image is still downloading"),
            SingleFileError::OutputTooLarge => write!(f, "SingleFile output exceeds size limit"),
            SingleFileError::InvalidOutput(msg) => write!(f, "Invalid SingleFile output: {}", msg),
        }
    }
}

impl std::error::Error for SingleFileError {}

pub struct SingleFileRunner {
    pub docker_image: String,
    /// Set once Docker has the image.
    pub image_ready: Arc<OnceCell<()>>,
    /// The folder with the proxy's socket, as Docker knows it: a path on the
    /// Docker host or the name of a volume. See `egress`.
    pub capture_volume: String,
    pub timeout: Duration,
    pub max_size_bytes: usize,
}

impl SingleFileRunner {
    /// Download the image unless Docker already has it. This continues in the
    /// background when the caller stops waiting.
    pub async fn prepare_image(&self) -> Result<(), SingleFileError> {
        let ready = self.image_ready.clone();
        let image = self.docker_image.clone();
        tokio::spawn(async move {
            ready
                .get_or_try_init(|| download_image(&image))
                .await
                .map(|_| ())
        })
        .await
        .map_err(|e| SingleFileError::CommandFailed(e.to_string()))?
    }

    pub async fn capture_snapshot(&self, url: &str) -> Result<String, SingleFileError> {
        info!("Capturing snapshot for URL: {}", url);
        // Waited for separately, or a download would use up the capture's time
        timeout(IMAGE_WAIT, self.prepare_image())
            .await
            .map_err(|_| SingleFileError::ImageNotReady)??;
        // Dropping the capture, on a timeout or because the user left, removes
        // its container
        timeout(self.timeout, self.run(url))
            .await
            .map_err(|_| SingleFileError::Timeout)?
    }

    async fn run(&self, url: &str) -> Result<String, SingleFileError> {
        let failed = |e: std::io::Error| SingleFileError::CommandFailed(e.to_string());
        let mut container = Container::new();
        debug!("Running {} as {}", self.docker_image, container.name);

        let mut child = Command::new("docker")
            .args(["run", "--rm", "--name", &container.name])
            // The mounted socket is the only way out
            .args(["--network", "none"])
            .args(["--volume", &format!("{}:/capture:ro", self.capture_volume)])
            .args(["--env", "NODE_OPTIONS=--import=/capture/relay.mjs"])
            .args(["--cap-drop", "ALL"])
            .args(["--security-opt", "no-new-privileges"])
            .arg(&self.docker_image)
            .arg("--http-proxy-server=http://127.0.0.1:3128")
            // By default the browser skips the proxy for loopback addresses
            .arg(r#"--browser-args=["--proxy-bypass-list=<-loopback>"]"#)
            .arg(url)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true)
            .spawn()
            .map_err(failed)?;

        let mut stderr = child.stderr.take().expect("stderr is piped");
        let errors = tokio::spawn(async move {
            let mut text = Vec::new();
            let _ = (&mut stderr)
                .take(MAX_STDERR_BYTES)
                .read_to_end(&mut text)
                .await;
            // Keep reading, or the process would block once the pipe is full
            let _ = tokio::io::copy(&mut stderr, &mut tokio::io::sink()).await;
            String::from_utf8_lossy(&text).into_owned()
        });

        let mut html = Vec::new();
        child
            .stdout
            .take()
            .expect("stdout is piped")
            .take(self.max_size_bytes as u64 + 1)
            .read_to_end(&mut html)
            .await
            .map_err(failed)?;
        if html.len() > self.max_size_bytes {
            return Err(SingleFileError::OutputTooLarge);
        }

        let status = child.wait().await.map_err(failed)?;
        container.is_running = false;
        if !status.success() {
            return Err(SingleFileError::CommandFailed(
                errors.await.unwrap_or_default(),
            ));
        }

        let html =
            String::from_utf8(html).map_err(|e| SingleFileError::InvalidOutput(e.to_string()))?;
        if html.trim().is_empty() {
            return Err(SingleFileError::InvalidOutput("Empty output".to_string()));
        }
        info!("Successfully captured snapshot: {} bytes", html.len());
        Ok(html)
    }
}

async fn download_image(image: &str) -> Result<(), SingleFileError> {
    let docker = |args: [&str; 3]| Command::new("docker").args(args).output();
    let failed = |e: std::io::Error| SingleFileError::CommandFailed(e.to_string());

    let inspected = docker(["image", "inspect", image]).await.map_err(failed)?;
    if inspected.status.success() {
        return Ok(());
    }
    info!("Downloading {}", image);
    let pulled = docker(["pull", "--quiet", image]).await.map_err(failed)?;
    if !pulled.status.success() {
        let reason = String::from_utf8_lossy(&pulled.stderr).into_owned();
        warn!("Couldn't download {}: {}", image, reason);
        return Err(SingleFileError::CommandFailed(reason));
    }
    info!("Downloaded {}", image);
    Ok(())
}

/// A capture's container, removed if this is dropped while it may be running.
/// Stopping the `docker` command alone would leave it behind.
struct Container {
    name: String,
    is_running: bool,
}

impl Container {
    fn new() -> Self {
        Self {
            name: format!("{CONTAINER_PREFIX}{}", uuid::Uuid::new_v4()),
            is_running: true,
        }
    }
}

impl Drop for Container {
    fn drop(&mut self) {
        if !self.is_running {
            return;
        }
        if let Ok(runtime) = tokio::runtime::Handle::try_current() {
            runtime.spawn(remove_container(std::mem::take(&mut self.name)));
        }
    }
}

async fn remove_container(name: String) {
    // Docker may still be creating it, so look more than once
    for _ in 0..5 {
        let removed = Command::new("docker")
            .args(["rm", "--force", &name])
            .output()
            .await
            .is_ok_and(|o| String::from_utf8_lossy(&o.stdout).contains(&name));
        if removed {
            info!("Removed unfinished capture {}", name);
            return;
        }
        tokio::time::sleep(Duration::from_secs(1)).await;
    }
    debug!("No container left to remove for {}", name);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test(start_paused = true)]
    async fn a_capture_does_not_wait_for_a_long_download() {
        let runner = SingleFileRunner {
            docker_image: "unused".to_string(),
            image_ready: Default::default(),
            capture_volume: "unused".to_string(),
            timeout: Duration::from_secs(30),
            max_size_bytes: 0,
        };
        let ready = runner.image_ready.clone();
        tokio::spawn(async move { ready.get_or_init(std::future::pending).await.to_owned() });
        tokio::task::yield_now().await;

        let result = runner.capture_snapshot("https://example.com").await;
        assert!(
            matches!(result, Err(SingleFileError::ImageNotReady)),
            "{result:?}"
        );
    }
}

/// These need Docker and the SingleFile image: `cargo test -- --ignored`
#[cfg(test)]
mod docker_tests {
    use super::*;
    use crate::config::DEFAULT_SINGLEFILE_IMAGE;
    use crate::egress::{is_public, start_proxy, Policy};
    use axum::{
        response::{Html, IntoResponse, Redirect},
        routing::get,
        Router,
    };
    use std::net::{IpAddr, Ipv4Addr, SocketAddr};
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    /// Stands in for the public internet, so that no real site is needed.
    const PUBLIC: Ipv4Addr = Ipv4Addr::new(127, 0, 0, 1);
    const PRIVATE: Ipv4Addr = Ipv4Addr::new(127, 0, 0, 2);

    async fn serve(ip: Ipv4Addr, app: Router) -> SocketAddr {
        let listener = tokio::net::TcpListener::bind((ip, 0)).await.unwrap();
        let address = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        address
    }

    const IMAGE: &[u8] =
        b"\x47\x49\x46\x38\x39\x61\x01\x00\x01\x00\x80\x00\x00\xab\xcd\xef\x12\x34\x56\x2c\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02\x44\x01\x00\x3b";
    const IMAGE_BASE64: &str = "R0lGODlhAQABAIAAAKvN7xI0ViwAAAAAAQABAAACAkQBADs=";

    /// A private service that counts its visitors.
    async fn private_service() -> (SocketAddr, Arc<AtomicUsize>) {
        let visits = Arc::new(AtomicUsize::new(0));
        let counter = visits.clone();
        let app = Router::new().fallback(move |uri: axum::http::Uri| {
            counter.fetch_add(1, Ordering::SeqCst);
            async move {
                if uri.path() == "/image" {
                    ([("content-type", "image/gif")], IMAGE).into_response()
                } else {
                    Html("<h1>SECRET</h1>").into_response()
                }
            }
        });
        (serve(PRIVATE, app).await, visits)
    }

    async fn runner(policy: Policy, timeout_secs: u64) -> SingleFileRunner {
        let dir = std::env::temp_dir().join(format!("capture-test-{}", uuid::Uuid::new_v4()));
        start_proxy(&dir, policy).await.unwrap();
        SingleFileRunner {
            docker_image: DEFAULT_SINGLEFILE_IMAGE.to_string(),
            image_ready: Default::default(),
            capture_volume: dir.display().to_string(),
            timeout: Duration::from_secs(timeout_secs),
            max_size_bytes: 1024 * 1024,
        }
    }

    #[tokio::test]
    #[ignore = "needs Docker"]
    async fn an_image_that_cannot_be_downloaded_is_an_error() {
        let mut runner = runner(is_public, 60).await;
        runner.docker_image = "127.0.0.1:1/missing".to_string();
        let result = runner.prepare_image().await;
        assert!(
            matches!(result, Err(SingleFileError::CommandFailed(_))),
            "{result:?}"
        );
        assert!(!runner.image_ready.initialized());
    }

    const ONLY_PUBLIC: Policy = |ip| ip == IpAddr::V4(PUBLIC);

    #[tokio::test]
    #[ignore = "needs Docker"]
    async fn a_page_cannot_embed_private_content() {
        let (private, visits) = private_service().await;
        let page = format!(
            "<h1>Public page</h1><iframe src='http://{private}/frame'></iframe>\
             <img src='http://{private}/image'>\
             <script>fetch('http://{private}/fetch', {{mode: 'no-cors'}})</script>"
        );
        let app = Router::new().route("/", get(move || async { Html(page) }));
        let public = serve(PUBLIC, app).await;

        let html = runner(ONLY_PUBLIC, 60)
            .await
            .capture_snapshot(&format!("http://{public}/"))
            .await
            .unwrap();
        assert!(html.contains("Public page"));
        assert!(!html.contains("SECRET"));
        assert!(!html.contains(IMAGE_BASE64));
        assert_eq!(visits.load(Ordering::SeqCst), 0);

        // The same page does reach it when allowed, so the test can fail
        let html = runner(|_| true, 60)
            .await
            .capture_snapshot(&format!("http://{public}/"))
            .await
            .unwrap();
        assert!(html.contains("SECRET"));
        assert!(visits.load(Ordering::SeqCst) >= 3);
        // The image's bytes, which SingleFile fetches outside the browser
        assert!(html.contains(IMAGE_BASE64), "{html}");
    }

    #[tokio::test]
    #[ignore = "needs Docker"]
    async fn a_page_cannot_redirect_to_private_content() {
        let (private, visits) = private_service().await;
        let app = Router::new().route(
            "/",
            get(move || async move { Redirect::temporary(&format!("http://{private}/")) }),
        );
        let public = serve(PUBLIC, app).await;
        let result = runner(ONLY_PUBLIC, 60)
            .await
            .capture_snapshot(&format!("http://{public}/"))
            .await;
        assert!(result.is_err(), "{result:?}");
        assert_eq!(visits.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    #[ignore = "needs Docker"]
    async fn loopback_goes_through_the_proxy_too() {
        let (private, visits) = private_service().await;
        let result = runner(is_public, 60)
            .await
            .capture_snapshot(&format!("http://{private}/"))
            .await;
        assert!(result.is_err());
        assert_eq!(visits.load(Ordering::SeqCst), 0);
    }

    async fn is_listed(name: &str) -> bool {
        let list = Command::new("docker")
            .args(["ps", "--all", "--format", "{{.Names}}"])
            .output()
            .await
            .unwrap();
        String::from_utf8_lossy(&list.stdout).contains(name)
    }

    #[tokio::test]
    #[ignore = "needs Docker"]
    async fn an_abandoned_container_is_removed() {
        let container = Container::new();
        let name = container.name.clone();
        let started = Command::new("docker")
            .args(["run", "--rm", "--detach", "--name", &name])
            .args(["--entrypoint", "sleep", DEFAULT_SINGLEFILE_IMAGE, "60"])
            .status()
            .await
            .unwrap();
        assert!(started.success());
        assert!(is_listed(&name).await);
        drop(container);
        for _ in 0..50 {
            if !is_listed(&name).await {
                return;
            }
            tokio::time::sleep(Duration::from_millis(200)).await;
        }
        panic!("{name} is still there");
    }

    #[tokio::test]
    #[ignore = "needs Docker"]
    async fn a_page_that_never_loads_times_out() {
        let app = Router::new().route("/", get(std::future::pending::<Html<String>>));
        let public = serve(PUBLIC, app).await;
        let result = runner(ONLY_PUBLIC, 5)
            .await
            .capture_snapshot(&format!("http://{public}/"))
            .await;
        assert!(
            matches!(result, Err(SingleFileError::Timeout)),
            "{result:?}"
        );
    }

    #[tokio::test]
    #[ignore = "needs Docker"]
    async fn a_page_that_is_too_large_is_refused() {
        let app = Router::new().route("/", get(|| async { Html("<p>some words</p>") }));
        let public = serve(PUBLIC, app).await;
        let mut runner = runner(ONLY_PUBLIC, 60).await;
        runner.max_size_bytes = 10;
        let result = runner.capture_snapshot(&format!("http://{public}/")).await;
        assert!(
            matches!(result, Err(SingleFileError::OutputTooLarge)),
            "{result:?}"
        );
    }
}
