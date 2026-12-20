#!/usr/bin/env bash
# havoK LLM - Linux installer for the portable package.
# Copies the app to ~/.local/share, adds a launcher and a desktop entry.
# The first launch runs linux.sh, which sets up the portable Node.js runtime and backends.
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTALL_DIR="${HAVOK_INSTALL_DIR:-$HOME/.local/share/havoK-LLM}"
BIN_DIR="$HOME/.local/bin"
APP_DIR="$HOME/.local/share/applications"

echo ""
echo "  ============================================"
echo "   havoK LLM - Linux installer"
echo "  ============================================"
echo ""

mkdir -p "$INSTALL_DIR" "$BIN_DIR" "$APP_DIR"

echo "  >> Copying files to $INSTALL_DIR"
if command -v rsync >/dev/null 2>&1; then
  rsync -a --delete "$SRC_DIR"/ "$INSTALL_DIR"/ --exclude install-linux.sh --exclude install-mac.command
else
  find "$INSTALL_DIR" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
  (cd "$SRC_DIR" && tar -cf - --exclude install-linux.sh --exclude install-mac.command .) | (cd "$INSTALL_DIR" && tar -xf -)
fi
chmod +x "$INSTALL_DIR/linux.sh" 2>/dev/null || true

LAUNCHER="$BIN_DIR/havok-llm"
cat > "$LAUNCHER" <<EOF
#!/usr/bin/env bash
cd "$INSTALL_DIR" && exec ./linux.sh "\$@"
EOF
chmod +x "$LAUNCHER"

DESKTOP="$APP_DIR/havok-llm.desktop"
cat > "$DESKTOP" <<EOF
[Desktop Entry]
Type=Application
Name=havoK LLM
Comment=Local AI studio - chat, images, speech, audiobooks and security feeds
Exec=$LAUNCHER
Icon=$INSTALL_DIR/app/frontend/public/favicon.svg
Terminal=true
Categories=Development;Utility;AudioVideo;
EOF
chmod +x "$DESKTOP"

echo "  OK  Installed to $INSTALL_DIR"
echo "  OK  Launcher: $LAUNCHER"
echo "  OK  Desktop entry: $DESKTOP"
echo ""
echo "  Run 'havok-llm' (or open havoK LLM from your app menu)."
echo "  The first launch downloads the portable Node.js runtime and GPU backends."
echo ""
