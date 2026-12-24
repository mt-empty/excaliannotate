#!/usr/bin/env bash
set -euo pipefail

echo "[postCreate] Updating apt and installing tools..."
sudo apt-get update
sudo apt-get install -y --no-install-recommends \
  vim
sudo rm -rf /var/lib/apt/lists/*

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

echo "[postCreate] Installing mise and the tools in .mise.toml..."
curl -fsSL https://mise.run | sh
# Login shells reset PATH, so remoteEnv in devcontainer.json doesn't reach them
echo 'export PATH="$PATH:$HOME/.local/bin:$HOME/.local/share/mise/shims"' | sudo tee /etc/profile.d/mise.sh > /dev/null
. /etc/profile.d/mise.sh
mise trust --yes
mise install --yes
# The shims need a default to work outside this folder, where pi's installer runs npm
mise use --global "node@$(mise current node)"

echo "[postCreate] Installing pi..."
curl -fsSL https://pi.dev/install.sh | sh

echo "[postCreate] Turning on the git hooks..."
git config core.hooksPath .githooks

echo "[postCreate] Done."

