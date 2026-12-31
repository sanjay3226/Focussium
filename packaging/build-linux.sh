#!/usr/bin/env bash
set -euo pipefail

# Build multi-distribution Linux packages for Focussium.
# Produces architecture-independent packages (run on x86_64, aarch64, armhf, riscv64):
#   - dist/focussium_<ver>_all.deb              (Debian/Ubuntu/Mint/Pop!_OS — pure ar+tar, no dpkg-deb needed)
#   - dist/focussium-<ver>-linux-noarch.tar.gz  (Portable Arch/Nix/any-Linux bundle)
#   - dist/focussium-<ver>-1.noarch.rpm         (Fedora/RHEL/openSUSE — when rpmbuild is installed)
#   - dist/SHA256SUMS.txt

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="$(python3 -c "import json; print(json.load(open('${ROOT_DIR}/manifest.json')).get('version', '4.0.0'))")"
DIST_DIR="${ROOT_DIR}/dist"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

mkdir -p "$DIST_DIR"

# 1. Clean shared web app bundle
APP_STAGE="${STAGE}/app"
mkdir -p "$APP_STAGE"
for item in index.html manifest.json sw.js icon-192.png icon-512.png css js sounds; do
    cp -a "${ROOT_DIR}/${item}" "${APP_STAGE}/${item}"
done

# 2. Portable Linux tarball (any distro / any arch)
PORTABLE_DIR="${STAGE}/focussium-${VERSION}-linux-noarch"
mkdir -p "${PORTABLE_DIR}/packaging"
cp -a "${APP_STAGE}/." "${PORTABLE_DIR}/"
cp -a "${ROOT_DIR}/packaging/focussium-launch" "${ROOT_DIR}/packaging/focussium.desktop" "${ROOT_DIR}/packaging/install-user.sh" "${PORTABLE_DIR}/packaging/"
chmod +x "${PORTABLE_DIR}/packaging/focussium-launch" "${PORTABLE_DIR}/packaging/install-user.sh"
cat > "${PORTABLE_DIR}/install.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
exec "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/packaging/install-user.sh"
EOF
cat > "${PORTABLE_DIR}/uninstall.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
rm -rf "$HOME/.local/opt/focussium" "$HOME/.local/bin/focussium" \
    "$HOME/.local/share/applications/focussium.desktop" \
    "$HOME/.local/share/icons/hicolor/192x192/apps/focussium.png" \
    "$HOME/.local/share/icons/hicolor/512x512/apps/focussium.png"
echo "Focussium uninstalled."
EOF
chmod +x "${PORTABLE_DIR}/install.sh" "${PORTABLE_DIR}/uninstall.sh"
TAR_OUT="${DIST_DIR}/focussium-${VERSION}-linux-noarch.tar.gz"
tar -C "$STAGE" -czf "$TAR_OUT" "focussium-${VERSION}-linux-noarch"
echo "Built: ${TAR_OUT}"

# 3. Debian .deb (Architecture: all — works on amd64, arm64, armhf, riscv64)
DEB_WORK="${STAGE}/deb"
DEB_DATA="${DEB_WORK}/data"
DEB_CTRL="${DEB_WORK}/control"
mkdir -p \
    "${DEB_DATA}/usr/bin" \
    "${DEB_DATA}/usr/share/focussium/app" \
    "${DEB_DATA}/usr/share/applications" \
    "${DEB_DATA}/usr/share/icons/hicolor/192x192/apps" \
    "${DEB_DATA}/usr/share/icons/hicolor/512x512/apps" \
    "${DEB_CTRL}"

cp -a "${APP_STAGE}/." "${DEB_DATA}/usr/share/focussium/app/"
install -m 0755 "${ROOT_DIR}/packaging/focussium-launch" "${DEB_DATA}/usr/bin/focussium"
install -m 0644 "${ROOT_DIR}/packaging/focussium.desktop" "${DEB_DATA}/usr/share/applications/focussium.desktop"
install -m 0644 "${ROOT_DIR}/icon-192.png" "${DEB_DATA}/usr/share/icons/hicolor/192x192/apps/focussium.png"
install -m 0644 "${ROOT_DIR}/icon-512.png" "${DEB_DATA}/usr/share/icons/hicolor/512x512/apps/focussium.png"

INSTALLED_KB="$(du -sk "$DEB_DATA" | awk '{print $1}')"
cat > "${DEB_CTRL}/control" <<EOF
Package: focussium
Version: ${VERSION}
Section: utils
Priority: optional
Architecture: all
Installed-Size: ${INSTALLED_KB}
Depends: python3, bash
Maintainer: sanxd <meowstudy9999@gmail.com>
Homepage: https://github.com/sanjay3226/Focussium
Description: Editorial, clutter-free workspace for deep work, tasks, and habits
 Focussium bundles a drift-compensated Pomodoro timer, hairline tasks with
 subtasks and recurrence, SVG daily habits, brain dump notebook, ambient
 soundscapes, and local analytics. Works offline on any Linux architecture.
EOF
cat > "${DEB_CTRL}/postinst" <<'EOF'
#!/bin/sh
set -e
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database /usr/share/applications || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t /usr/share/icons/hicolor || true
EOF
cat > "${DEB_CTRL}/postrm" <<'EOF'
#!/bin/sh
set -e
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database /usr/share/applications || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t /usr/share/icons/hicolor || true
EOF
chmod 0755 "${DEB_CTRL}/postinst" "${DEB_CTRL}/postrm"

printf "2.0\n" > "${DEB_WORK}/debian-binary"
tar -C "$DEB_CTRL" --owner=0 --group=0 -czf "${DEB_WORK}/control.tar.gz" ./control ./postinst ./postrm
tar -C "$DEB_DATA" --owner=0 --group=0 -czf "${DEB_WORK}/data.tar.gz" ./usr
DEB_OUT="${DIST_DIR}/focussium_${VERSION}_all.deb"
rm -f "$DEB_OUT"
(cd "$DEB_WORK" && ar rcs "$DEB_OUT" debian-binary control.tar.gz data.tar.gz)
echo "Built: ${DEB_OUT}"

# 4. RPM .rpm (BuildArch: noarch — works on x86_64, aarch64, ppc64le, riscv64)
if command -v rpmbuild >/dev/null 2>&1; then
    RPM_TOP="${STAGE}/rpmbuild"
    mkdir -p "${RPM_TOP}"/{BUILD,RPMS,SOURCES,SPECS,SRPMS}
    cp -a "$APP_STAGE" "${RPM_TOP}/SOURCES/app"
    cp -a "${ROOT_DIR}/packaging/focussium-launch" "${ROOT_DIR}/packaging/focussium.desktop" "${RPM_TOP}/SOURCES/"
    sed "s|^Version:.*|Version:        ${VERSION}|" "${ROOT_DIR}/packaging/rpm/focussium.spec" > "${RPM_TOP}/SPECS/focussium.spec"
    rpmbuild --define "_topdir ${RPM_TOP}" -bb "${RPM_TOP}/SPECS/focussium.spec"
    find "${RPM_TOP}/RPMS" -name "*.rpm" -exec cp -a {} "${DIST_DIR}/" \;
    echo "Built RPM in ${DIST_DIR}/"
else
    echo "Skipped .rpm locally (rpmbuild not installed). Install with: sudo dnf install -y rpm-build"
fi

# 5. Checksums
(cd "$DIST_DIR" && sha256sum focussium* > SHA256SUMS.txt)
cat "${DIST_DIR}/SHA256SUMS.txt"
