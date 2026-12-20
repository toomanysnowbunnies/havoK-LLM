#!/bin/bash
# havoK LLM - macOS installer for the portable package.
# Double-click in Finder (or run with bash) to copy the app to ~/Applications.
# The first launch runs mac.sh, which sets up the portable Node.js runtime and backends.
# Note: the bundled macOS backend targets Apple Silicon (Metal). Intel Macs can run
# the server and UI, but image/LLM backends may not be available.
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTALL_DIR="${HAVOK_INSTALL_DIR:-$HOME/Applications/havoK-LLM}"
LAUNCHER="$HOME/Applications/havoK LLM.command"

echo ""
echo "  ============================================"
echo "   havoK LLM - macOS installer"
echo "  ============================================"
echo ""

mkdir -p "$INSTALL_DIR" "$HOME/Applications"

echo "  >> Copying files to $INSTALL_DIR"
rsync -a --delete "$SRC_DIR"/ "$INSTALL_DIR"/ --exclude install-linux.sh --exclude install-mac.command
chmod +x "$INSTALL_DIR/mac.sh" 2>/dev/null || true

cat > "$LAUNCHER" <<EOF
#!/bin/bash
cd "$INSTALL_DIR" && exec ./mac.sh "\$@"
EOF
chmod +x "$LAUNCHER"

echo "  OK  Installed to $INSTALL_DIR"
echo "  OK  Launcher: $LAUNCHER"
echo ""
echo "  Double-click 'havoK LLM.command' in ~/Applications."
echo "  The first launch downloads the portable Node.js runtime and backends."
echo "  If macOS blocks it, right-click the launcher and choose Open."
echo ""
