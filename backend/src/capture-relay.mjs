// Loaded into the capture container's Node processes before SingleFile starts.
//
// The container has no network. Its only way out is a socket to the backend's
// filtering proxy (see egress.rs), and this connects the two things that need
// it. If any of this fails, captures fail; nothing gets around the filter.
import net from 'node:net';
import tls from 'node:tls';

const SOCKET = '/capture/proxy.sock';

// 1. The browser, which only speaks to proxies over TCP. Every Node process in
// the container runs this file; the first one gets the port.
net
  .createServer((client) => {
    const proxy = net.connect(SOCKET);
    client.on('error', () => proxy.destroy());
    proxy.on('error', () => client.destroy());
    client.pipe(proxy).pipe(client);
  })
  .on('error', () => {})
  .listen(3128, '127.0.0.1')
  .unref();

// 2. SingleFile itself, which uses Node's fetch for images and fonts that the
// browser may not read, such as those on another domain
await fetch('data:,'); // creates the default dispatcher
const key = Symbol.for('undici.globalDispatcher.1');
const Agent = globalThis[key].constructor;
globalThis[key] = new Agent({ connect });

function connect({ hostname, port, protocol, servername }, callback) {
  // Controls the browser, inside this container
  if (hostname === 'localhost') {
    const socket = net.connect(Number(port) || 80, '127.0.0.1');
    socket.once('error', callback).once('connect', () => {
      socket.off('error', callback);
      callback(null, socket);
    });
    return;
  }

  const isSecure = protocol === 'https:';
  const socket = net.connect(SOCKET);
  const refused = () => callback(new Error(`Could not reach ${hostname}`));
  socket.once('error', refused).once('end', refused);
  socket.write(`CONNECT ${hostname}:${port || (isSecure ? 443 : 80)} HTTP/1.1\r\n\r\n`);
  // The proxy sends nothing more until it is spoken to
  socket.once('data', () => {
    socket.off('error', refused).off('end', refused);
    socket.pause();
    if (!isSecure) return callback(null, socket);
    const secure = tls.connect({ socket, servername: servername || hostname });
    secure.once('error', callback).once('secureConnect', () => {
      secure.off('error', callback);
      callback(null, secure);
    });
  });
}
