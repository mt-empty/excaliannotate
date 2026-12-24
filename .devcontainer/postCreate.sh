#!/usr/bin/env bash
set -euo pipefail

echo "[postCreate] Updating apt and installing tools..."
sudo apt-get update
sudo apt-get install -y --no-install-recommends \
  vim \
  nodejs
sudo rm -rf /var/lib/apt/lists/*

echo "[postCreate] Installing cargo-release (locked)..."
cargo install cargo-release --locked

echo "[postCreate] Installing latest difftastic (Linux x86_64)..."
latest_url="$(
  curl -fsSL https://api.github.com/repos/Wilfred/difftastic/releases/latest \
  | grep browser_download_url \
  | grep x86_64-unknown-linux-gnu.tar.gz \
  | cut -d '"' -f 4
)"

tmpdir="$(mktemp -d)"
curl -fsSL "$latest_url" -o "$tmpdir/difft.tar.gz"
tar -xzf "$tmpdir/difft.tar.gz" -C "$tmpdir"

sudo install -m 755 "$tmpdir"/difft /usr/local/bin/difft
rm -rf "$tmpdir"

echo "[postCreate] Installing fnm, Node.js 24, and pnpm..."

# Download and install fnm:
curl -o- https://fnm.vercel.app/install | bash

# Load fnm into the current shell session:
export PATH="$HOME/.local/share/fnm:$PATH"
eval "$(fnm env)"

# Download and install Node.js:
fnm install 24

# Verify the Node.js version:
node -v # Should print "v24.12.0".

# Download and install pnpm:
corepack enable pnpm

# Verify pnpm version:
pnpm -v

# Download and install mise:
curl https://mise.run | sh

# download and install pi
curl -fsSL https://pi.dev/install.sh | sh

echo "[postCreate] Turning on the git hooks..."
git config core.hooksPath .githooks

echo "[postCreate] Done."

