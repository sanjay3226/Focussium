# Focussium

A calm, offline-first workspace for deep work, tasks, and daily habits.

[Web App](https://sanjay3226.github.io/Focussium/) · [Latest Release](https://github.com/sanjay3226/Focussium/releases/latest) · [License: MIT](LICENSE)

---

## Download

All Linux packages are architecture-independent and available on the [Latest Release](https://github.com/sanjay3226/Focussium/releases/latest) page (with `SHA256SUMS.txt`).

| Platform | Package | Install |
| :--- | :--- | :--- |
| **Web / PWA** (any OS or phone, offline) | Browser install | Open [sanjay3226.github.io/Focussium](https://sanjay3226.github.io/Focussium/) |
| **Debian / Ubuntu / Mint** | `.deb` (`all` — amd64, arm64, riscv64) | `sudo apt install ./focussium_*.deb` |
| **Fedora / RHEL / openSUSE** | `.rpm` (`noarch` — x86_64, aarch64) | `sudo dnf install ./focussium-*.noarch.rpm` |
| **Any Linux** | Portable `.tar.gz` (`noarch`) | `tar -xzf focussium-*-linux-noarch.tar.gz && cd focussium-*-linux-noarch && ./install.sh` |

Verify downloads against `SHA256SUMS.txt` on the Releases page before installing.

---

## Features

- **Focus Timer & Zen Mode** — Drift-compensated Pomodoro timer with optional session intention notes, opt-in notifications, and fullscreen Zen view.
- **Ambient Audio** — Local loopable soundscapes (rain, birds, library, clock, fire, binaural beats) with smooth volume fading.
- **Tasks & Subtasks** — Project lists, inline quick-add, priority dots, recurrence, expandable checklists, and 5-second Undo delete.
- **Daily Habits** — Crisp vector icons, local-timezone streak math, and a 7-day completion rhythm grid.
- **Brain Dump** — Rapid thought capture, 1-tap promote to task, and quiet energy logging.
- **Vibe Report & Exports** — Weekly/monthly charts, Copy Markdown Audit, and PNG / PDF / JSON export.
- **Offline-First & Cloud Sync** — Primary `localStorage` store with optional Firebase Auth + Firestore sync.
- **Cozy Editorial Design** — Warm espresso-charcoal dark and linen-cream light themes with `Fraunces`, `Plus Jakarta Sans`, and `JetBrains Mono`.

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
