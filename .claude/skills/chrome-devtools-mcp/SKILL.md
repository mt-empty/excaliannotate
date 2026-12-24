---
name: chrome-devtools-mcp
description: How to reach the host's Chrome remote-debugging port for the chrome-devtools MCP server from inside this devcontainer, when the browser isn't already reachable.
---

# Connecting the chrome-devtools MCP to host Chrome

The `chrome-devtools` MCP server is configured with `--browserUrl
http://172.19.0.1:9222`. That address only works if a Chrome/Chromium
instance with remote debugging enabled is actually reachable at that IP and
port from inside this devcontainer.

## Starting Chrome on the host

Chrome must run with remote debugging bound to all interfaces (not just
`127.0.0.1`, which the container can't reach), using a dedicated profile —
never the user's normal profile, since an exposed debugging port grants full
control over the browser:

```bash
flatpak run org.chromium.Chromium \
  --remote-debugging-port=9222 \
  --remote-debugging-address=0.0.0.0 \
  --user-data-dir=$HOME/.var/app/org.chromium.Chromium/chrome-devtools-m
```

## Verifying connectivity

From inside the devcontainer:

```bash
curl -s http://172.19.0.1:9222/json/version
```

A JSON response containing a `webSocketDebuggerUrl` means the MCP server can
already reach Chrome — nothing else to do.

## If that curl hangs or connection-refuses

`172.19.0.1` isn't automatically routable to the host in every setup (it
depends on how this container's Docker networking is laid out — e.g. it's
sitting behind the `docker-in-docker` feature this project uses). In that
case the port needs to be forwarded from the host into wherever this
container can actually reach it, using `socat`:

```bash
socat TCP-LISTEN:9222,fork,reuseaddr TCP:127.0.0.1:9222
```

Run this on whichever machine actually has both (a) a route to Chrome's
`127.0.0.1:9222` and (b) is reachable from the container at `172.19.0.1:9222`
— in the common case where the container's Docker engine and Chrome run on
the same physical/VM host, that's the host itself. Re-run the `curl` check
above after starting the forward to confirm it's working before assuming the
MCP server itself is broken.
