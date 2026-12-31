#!/usr/bin/env bash
set -euo pipefail

# Install Focussium cleanly for the current user (no sudo required).
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DEST="$HOME/.local/opt/focussium/app"
BIN_DEST="$HOME/.local/bin"
DESKTOP_DEST="$HOME/.local/share/applications"
ICON_192="$HOME/.local/share/icons/hicolor/192x192/apps"
ICON_512="$HOME/.local/share/icons/hicolor/512x512/apps"

rm -rf "$APP_DEST"
mkdir -p "$APP_DEST" "$BIN_DEST" "$DESKTOP_DEST" "$ICON_192" "$ICON_512"

# Copy clean web app assets only (exclude .git, packaging, dist, docs)
for item in index.html manifest.json sw.js icon-192.png icon-512.png css js sounds; do
    cp -a "${ROOT_DIR}/${item}" "${APP_DEST}/${item}"
done

install -m 0755 "${ROOT_DIR}/packaging/focussium-launch" "${BIN_DEST}/focussium"
install -m 0644 "${ROOT_DIR}/icon-192.png" "${ICON_192}/focussium.png"
install -m 0644 "${ROOT_DIR}/icon-512.png" "${ICON_512}/focussium.png"

sed "s|^Exec=focussium$|Exec=${BIN_DEST}/focussium|" \
    "${ROOT_DIR}/packaging/focussium.desktop" > "${DESKTOP_DEST}/focussium.desktop"

command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$DESKTOP_DEST" >/dev/null 2>&1 || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "$HOME/.local/share/icons/hicolor" >/dev/null 2>&1 || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true

echo "Installed Focussium to:"
echo "  Binary:  ${BIN_DEST}/focussium"
echo "  Assets:  ${APP_DEST}"
echo "  Desktop: ${DESKTOP_DEST}/focussium.desktop"
