# Focussium

A calm, offline-first workspace for deep work, tasks, and daily habits.

[Web App](https://sanjay3226.github.io/Focussium/) · [Latest Release](https://github.com/sanjay3226/Focussium/releases/latest) · [License: MIT](LICENSE)

---

## Install (One-Line Copy-Paste)

All binaries are published on the [Latest Release](https://github.com/sanjay3226/Focussium/releases/latest) page with unified [`SHA256SUMS.txt`](https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/SHA256SUMS.txt).

### Web / PWA (any OS or phone, offline)
Open **[sanjay3226.github.io/Focussium](https://sanjay3226.github.io/Focussium/)** and install via your browser menu.

### Fedora / RHEL / openSUSE (`.rpm`, `noarch`)
```bash
sudo dnf install -y https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium-4.3.0-1.noarch.rpm
```

### Debian / Ubuntu / Mint (`.deb`, `all`)
```bash
curl -fLO https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium_4.3.0_all.deb && sudo apt install -y ./focussium_4.3.0_all.deb
```

### Linux AppImage (`x86_64`)
```bash
curl -fLO https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium-4.3.0-linux-x86_64.AppImage && chmod +x focussium-4.3.0-linux-x86_64.AppImage && ./focussium-4.3.0-linux-x86_64.AppImage
```

### Any Linux Portable (`.tar.gz`, `noarch`)
```bash
curl -fLO https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium-4.3.0-linux-noarch.tar.gz && tar -xzf focussium-4.3.0-linux-noarch.tar.gz && (cd focussium-4.3.0-linux-noarch && ./install.sh)
```

### Windows (`.exe`, Installer & Portable)
- **Setup (x64)**: [`focussium-4.3.0-win-x64-setup.exe`](https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium-4.3.0-win-x64-setup.exe)
- **Setup (ARM64)**: [`focussium-4.3.0-win-arm64-setup.exe`](https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium-4.3.0-win-arm64-setup.exe)
- **Portable (x64)**: [`focussium-4.3.0-win-x64-portable.exe`](https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium-4.3.0-win-x64-portable.exe)

### macOS (`.dmg` & `.zip`, Apple Silicon + Intel)
- **Apple Silicon (arm64)**: [`focussium-4.3.0-mac-arm64.dmg`](https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium-4.3.0-mac-arm64.dmg) · [`zip`](https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium-4.3.0-mac-arm64.zip)
- **Intel (x64)**: [`focussium-4.3.0-mac-x64.dmg`](https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium-4.3.0-mac-x64.dmg) · [`zip`](https://github.com/sanjay3226/Focussium/releases/download/v4.3.0/focussium-4.3.0-mac-x64.zip)

---

## Features

- **Focus Timer & Zen Mode** — Drift-compensated Pomodoro timer with session intention notes, opt-in notifications, and fullscreen Zen view.
- **Ambient Audio** — Local loopable soundscapes (rain, birds, library, clock, fire, binaural beats) with smooth volume fading.
- **Tasks & Subtasks** — Project lists, inline quick-add, priority dots, recurrence, expandable checklists, and 5-second Undo delete.
- **Daily Habits** — Vector icons, local-timezone streak math, and a 7-day completion rhythm grid.
- **Brain Dump** — Rapid thought capture, 1-tap promote to task, and quiet energy logging.
- **Vibe Report & Exports** — Weekly/monthly charts, Copy Markdown Audit, and PNG / PDF / JSON export.
- **Offline-First & Cloud Sync** — Local-only mode (`Continue offline`) or optional Firebase Auth + Firestore sync.
- **Cozy Editorial Design** — Warm espresso-charcoal dark and linen-cream light themes with `Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`, and native OS scrolling.

---

## Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd+K` / `Ctrl+K` | Open Command Palette (tasks, `dump <note>`, navigation) |
| `N` | Focus task quick-add input |
| `F` | Toggle fullscreen Zen Focus timer |
| `Esc` | Exit fullscreen, Command Palette, or active modal |
| `Cmd+Enter` / `Ctrl+Enter` | Save Brain Dump note |

---

## Run from Source

```bash
python3 -m http.server 8765 --bind 127.0.0.1   # Local web/PWA preview
./packaging/install-user.sh                    # Install for current user (no sudo)
./packaging/build-linux.sh                     # Build .deb, .rpm, and .tar.gz
```
