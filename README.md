<p align="right">
  <strong>English</strong> | <a href="./README.id.md">Bahasa Indonesia</a>
</p>

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/kirimlan-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/kirimlan-logo-light.svg" />
  <img src="./docs/assets/kirimlan-logo-light.svg" alt="KirimLAN" width="296" />
</picture>

<p><strong>Fast, offline two-way file transfer and real-time shared clipboard over your local Wi-Fi or LAN.</strong></p>

<p>
  <a href="https://github.com/Levertize/kirimlan/releases/latest">
    <img src="https://img.shields.io/github/v/release/Levertize/kirimlan?style=flat-square&color=F0520B&label=release" alt="Latest Release" />
  </a>
  <a href="https://github.com/Levertize/kirimlan/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Levertize/kirimlan/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" />
  </a>
  <a href="https://github.com/Levertize/kirimlan/actions/workflows/release.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Levertize/kirimlan/release.yml?style=flat-square&label=build%20%26%20release" alt="Release Build Status" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/github/license/Levertize/kirimlan?style=flat-square&color=18171A" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-636169?style=flat-square" alt="Platforms: Windows, macOS, Linux" />
</p>

<p>
  <img src="https://img.shields.io/badge/Go-1.26-00ADD8?style=flat-square&logo=go&logoColor=white" alt="Go" />
  <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/WebSocket-Real--Time-F0520B?style=flat-square&logo=socketdotio&logoColor=white" alt="WebSocket" />
</p>

</div>

Run one single binary on your laptop, scan the QR code from your phone or tablet, and send large files or copy links directly in the mobile browser. No cloud uploads, no internet required, and no app install on your phone.

![KirimLAN Desktop Host Room](docs/screenshots/kirimlan-en.png)

---

## Why KirimLAN

- **Single Offline Binary:** Built in Go with the React web interface and fonts embedded via `//go:embed`. End users only run `kirimlan` with zero runtime dependencies.
- **Zero-Install Mobile Client:** Phones and tablets (iOS, Android, iPadOS) pair by scanning the QR code and opening Safari or Chrome directly.
- **True Streaming for Large Files:** Uploads and downloads stream directly between network and disk (`multipart.Reader` / `io.CopyBuffer` / `http.ServeContent`) without buffering multi-gigabyte files in RAM. Interrupted uploads clean up `.part` files automatically.
- **Real-Time Shared Clipboard:** Push links and notes across every connected device over WebSocket with 1-click Copy (including an iOS/Android HTTP LAN fallback when `navigator.clipboard` is restricted on non-HTTPS local IPs).
- **In-Browser Multi-Format Preview:** View full-resolution images (with 1:1 zoom), seek and play video/audio via HTTP `Range` (`206 Partial Content`), inspect PDFs, and read/copy Markdown, JSON, logs, or source code without downloading first.
- **Undo History for Files & Clipboard:** Soft-delete recovery lets you restore removed queue items and deleted or cleared clipboard snippets in 1 click.
- **Built for Public Wi-Fi Safety:** Random 32-byte URL pairing tokens, optional 4-digit PIN with rate limiting (5 failed attempts -> 60s cooldown), `HttpOnly` session cookies, loopback-only host controls, and live **Ephemeral Mode** auto-destruct on shutdown.
- **Thoughtful UX Details:** Light & Dark mode, live **English / Bahasa Indonesia (casual)** switcher, interactive 5-OS connection guide (iOS, Android, Windows, macOS, Linux), offline Web Audio tactile cues, and optional desktop notifications.

---

## Quick Start

### Option 1: Download Prebuilt Binary

Grab the latest archive for Windows, macOS, or Linux from [GitHub Releases](https://github.com/Levertize/kirimlan/releases), extract it, and run:

```bash
# Open a 2-way transfer & clipboard room (prints terminal QR + opens Host UI)
./kirimlan

# Share one or more files immediately
./kirimlan send video.mp4 slides.pdf

# Enable a 4-digit PIN and Ephemeral Mode on public Wi-Fi
./kirimlan --pin --ephemeral
```

On Windows PowerShell:

```powershell
.\kirimlan.exe
.\kirimlan.exe send .\demo.mp4 --pin
```

### Option 2: Build from Source

Requirements: **Go 1.26+** and **Node.js 22+**.

```bash
git clone https://github.com/Levertize/kirimlan.git
cd kirimlan

# Install frontend dependencies and build single binary
cd web && npm ci && cd ..

# Windows PowerShell
.\build.ps1

# macOS / Linux
make build
```

---

## CLI Reference

```text
kirimlan [flags]                   Start a 2-way LAN transfer & clipboard room
kirimlan send <file...> [flags]    Share specific file(s) immediately via QR
kirimlan version                   Print binary version
```

| Flag | Default | Description |
|---|---|---|
| `--pin [4-digits]` | off | Require a 4-digit PIN for new devices (auto-generated if no code is given). |
| `--port <num>` | random | Bind a specific TCP port on `0.0.0.0:<port>`. |
| `--dir <path>` | `./kirimlan-received` | Destination folder for incoming files uploaded from connected devices. |
| `--ip <ipv4>` | auto-detect | Override the auto-detected LAN interface IP used in the QR code. |
| `--ephemeral` | `false` | Store incoming session files in temporary storage and delete them on exit (original files from `kirimlan send` are never deleted). |
| `--max-size <size>` | unlimited | Optional per-file upload cap (e.g. `500MB`, `2GB`). |
| `--no-open` | `false` | Start the server without automatically launching the host browser window. |

---

## Architecture

KirimLAN separates high-throughput file streaming from lightweight real-time signaling so multi-gigabyte transfers never stall clipboard sync or device status updates:

```text
[Phone / Tablet Browser]  <--- Local Wi-Fi / LAN --->  [Single Go Binary (kirimlan)]
         |                                                       |
         |-- HTTP Streaming (/api/upload, /download, /preview) --|-- Direct disk I/O (.part -> atomic rename)
         |                                                       |   & HTTP Range seeking (206 Partial Content)
         +-- WebSocket (/ws) ------------------------------------+-- Real-time clipboard, queue updates,
                                                                     live MB/s progress, peer presence
```

Full project documentation lives in [`docs/`](./docs/):
- [PRD.md](./docs/PRD.md)
- [TECHNICAL-SPEC.md](./docs/TECHNICAL-SPEC.md)
- [BLUEPRINT.md](./docs/BLUEPRINT.md)
- [DESIGN.md](./docs/DESIGN.md)

---

## LAN Troubleshooting

- **Windows Firewall prompt:** When running `kirimlan.exe` for the first time, allow access on **Private networks** so phones on your Wi-Fi can reach the local port.
- **Public / Campus Wi-Fi (AP Isolation):** Many café and university routers block device-to-device traffic on the same SSID. If the QR page times out, turn on your phone's **Personal Hotspot**, connect your laptop to it, and switch the active IP in the **Network** card.
- **Multiple Network Adapters (WSL / Docker / VPN):** KirimLAN automatically ranks physical Wi-Fi/Ethernet adapters ahead of virtual interfaces (`vEthernet`, WSL, Docker, Tailscale). You can also switch adapters live from the **Network** card or pass `--ip <address>`.

---

## Tech Stack

<p>
  <img src="https://img.shields.io/badge/Go-00ADD8?style=for-the-badge&logo=go&logoColor=white" alt="Go" />
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/WebSocket-18171A?style=for-the-badge&logo=socketdotio&logoColor=F0520B" alt="WebSocket" />
  <img src="https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions" />
</p>

- **Backend:** Go standard library (`net/http`, `embed`, `crypto/rand`), [`coder/websocket`](https://github.com/coder/websocket), [`skip2/go-qrcode`](https://github.com/skip2/go-qrcode)
- **Frontend (Embedded):** React 19, TypeScript, Vite 6, Tailwind CSS v4, Base UI (`@base-ui/react`), Vaul, Sonner, AutoAnimate, Motion, Phosphor Icons, offline Fontsource (`Plus Jakarta Sans` & `IBM Plex Mono`)

---

## License

MIT License. See [LICENSE](./LICENSE) for details.

Made by [Levertize](https://github.com/Levertize) with love.
