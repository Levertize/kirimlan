<p align="right">
  <a href="./README.md">English</a> | <strong>Bahasa Indonesia</strong>
</p>

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/kirimlan-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/kirimlan-logo-light.svg" />
  <img src="./docs/assets/kirimlan-logo-light.svg" alt="KirimLAN" width="296" />
</picture>

<p><strong>Kirim file 2 arah dan shared clipboard real-time lewat Wi-Fi/LAN lokal, tanpa internet, tanpa cloud, dan tanpa install aplikasi di HP.</strong></p>

<p>
  <a href="https://github.com/Levertize/kirimlan/releases/latest">
    <img src="https://img.shields.io/github/v/release/Levertize/kirimlan?style=flat-square&color=F0520B&label=rilis" alt="Rilis Terbaru" />
  </a>
  <a href="https://github.com/Levertize/kirimlan/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Levertize/kirimlan/ci.yml?branch=main&style=flat-square&label=CI" alt="Status CI" />
  </a>
  <a href="https://github.com/Levertize/kirimlan/actions/workflows/release.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Levertize/kirimlan/release.yml?style=flat-square&label=build%20%26%20rilis" alt="Status Build Rilis" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/github/license/Levertize/kirimlan?style=flat-square&color=18171A" alt="Lisensi MIT" />
  </a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-636169?style=flat-square" alt="Platform: Windows, macOS, Linux" />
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

Cukup jalankan satu file aplikasi di laptop, scan QR Code dari kamera HP atau tablet, lalu langsung kirim foto, video ukuran besar, dokumen, atau link lewat browser bawaan.

![Tampilan KirimLAN Bahasa Indonesia](docs/screenshots/kirimlan-id.png)

---

## Kenapa KirimLAN

- **Satu File Tunggal (Single Binary):** Dibangun dengan Go dan Web UI React + font yang sudah tertanam langsung (`//go:embed`). Tinggal jalankan `kirimlan` tanpa perlu install Node.js atau Python.
- **Tanpa Install Aplikasi di HP:** Perangkat iOS, Android, maupun tablet cukup scan QR Code lalu buka langsung di Safari atau Chrome.
- **Streaming Murni untuk File Besar:** Upload dan download mengalir langsung antara jaringan dan disk (`multipart.Reader` / `io.CopyBuffer` / `http.ServeContent`) tanpa memuat file bergiga-giga ke RAM. Jika upload terputus atau dibatalkan, file parsial `.part` otomatis dibersihkan.
- **Clipboard Bareng Real-Time:** Kirim link dan catatan antar perangkat lewat WebSocket dengan tombol salin 1 klik (sudah dilengkapi fallback copy khusus HTTP LAN untuk iOS Safari dan Chrome Android).
- **Preview File Langsung Tanpa Unduh:** Lihat gambar resolusi penuh (dengan toggle 1:1 Zoom), putar & seek video/audio langsung lewat HTTP `Range` (`206 Partial Content`), buka PDF, dan baca/salin teks, Markdown, JSON, atau kode tanpa harus download dulu.
- **Undo Riwayat Terhapus:** Salah hapus file dari antrean atau kepencet Bersihin di clipboard? Tinggal klik **Balikin / Undo** lewat notifikasi toast maupun bar pemulihan untuk mengembalikan riwayat sesi.
- **Aman untuk Wi-Fi Publik:** Token acak 32-byte di URL QR, opsi **PIN 4 Digit** dengan proteksi rate-limit (5x salah -> cooldown 60 detik), cookie sesi `HttpOnly`, kontrol host khusus loopback, serta **Mode Auto-Hapus (Ephemeral Mode)** saat sesi ditutup.
- **Nyaman Dipakai Harian:** Light & Dark Mode, switch bahasa **EN / ID (santai Gen Z)** secara langsung, panduan koneksi interaktif untuk 5 OS (iOS, Android, Windows, macOS, Linux), efek suara taktil 100% offline via Web Audio API, dan notifikasi browser opt-in.

---

## Cara Mulai Cepat

### Opsi 1: Unduh Binary Siap Pakai

Unduh arsip rilis terbaru untuk Windows, macOS, atau Linux di halaman [GitHub Releases](https://github.com/Levertize/kirimlan/releases), ekstrak, lalu jalankan:

```bash
# Buka ruang transfer 2 arah & clipboard (cetak QR terminal + buka browser laptop)
./kirimlan

# Langsung bagikan satu atau beberapa file sekaligus
./kirimlan send video.mp4 materi.pdf

# Aktifkan PIN 4 digit & Mode Auto-Hapus untuk Wi-Fi publik
./kirimlan --pin --ephemeral
```

Di Windows PowerShell:

```powershell
.\kirimlan.exe
.\kirimlan.exe send .\demo.mp4 --pin
```

### Opsi 2: Build dari Source Code

Kebutuhan: **Go 1.26+** dan **Node.js 22+**.

```bash
git clone https://github.com/Levertize/kirimlan.git
cd kirimlan

# Install dependency frontend lalu build satu executable tunggal
cd web && npm ci && cd ..

# Windows PowerShell
.\build.ps1

# macOS / Linux
make build
```

---

## Daftar Perintah & Flag CLI

```text
kirimlan [flags]                   Jalankan ruang transfer 2 arah & shared clipboard
kirimlan send <file...> [flags]    Langsung bagikan file tertentu lewat QR Code
kirimlan version                   Tampilkan versi aplikasi
```

| Flag | Default | Fungsi |
|---|---|---|
| `--pin [4-digit]` | nonaktif | Wajibkan PIN 4 digit untuk perangkat baru (otomatis dibuat acak jika angka tidak diisi). |
| `--port <angka>` | acak | Jalankan server di port TCP tertentu pada `0.0.0.0:<port>`. |
| `--dir <folder>` | `./kirimlan-received` | Folder tujuan penyimpanan file yang diunggah dari perangkat lain. |
| `--ip <ipv4>` | otomatis | Pilih alamat IP LAN secara manual untuk URL & QR Code. |
| `--ephemeral` | `false` | Simpan file masuk di folder sementara dan hapus otomatis saat server ditutup (file asli dari `kirimlan send` tidak pernah disentuh). |
| `--max-size <ukuran>` | tanpa batas | Batas ukuran opsional per file upload (contoh `500MB`, `2GB`). |
| `--no-open` | `false` | Jalankan server tanpa membuka jendela browser host secara otomatis. |

---

## Arsitektur Singkat

KirimLAN memisahkan jalur transfer file berat dari jalur pesan real-time supaya pengiriman file besar tidak pernah membuat shared clipboard macet:

```text
[Browser HP / Tablet]  <--- Wi-Fi / LAN Lokal --->  [Single Binary Go (kirimlan)]
         |                                                       |
         |-- HTTP Streaming (/api/upload, /download, /preview) --|-- Tulis langsung ke disk (.part -> rename)
         |                                                       |   & HTTP Range seeking (206 Partial Content)
         +-- WebSocket (/ws) ------------------------------------+-- Sync clipboard, antrean file,
                                                                     telemetri MB/s, status perangkat
```

Dokumentasi perencanaan lengkap tersedia di folder [`docs/`](./docs/):
- [PRD.md](./docs/PRD.md)
- [TECHNICAL-SPEC.md](./docs/TECHNICAL-SPEC.md)
- [BLUEPRINT.md](./docs/BLUEPRINT.md)
- [DESIGN.md](./docs/DESIGN.md)

---

## Troubleshooting Jaringan LAN

- **Popup Windows Firewall:** Saat pertama kali menjalankan `kirimlan.exe`, izinkan akses pada **Private networks** agar HP di Wi-Fi yang sama bisa mengakses server lokal.
- **Wi-Fi Publik / Kampus (AP Isolation):** Banyak router kafe atau kampus memblokir komunikasi langsung antar perangkat. Jika halaman QR terus loading/timeout, nyalakan **Hotspot Pribadi** di HP, sambungkan laptop ke hotspot tersebut, lalu pilih IP baru di kartu **Jaringan (Network)**.
- **Banyak Adapter Virtual (WSL / Docker / VPN):** KirimLAN otomatis memprioritaskan adapter fisik Wi-Fi/Ethernet dibanding adapter virtual (`vEthernet`, WSL, Docker, Tailscale). Kamu tetap bisa mengganti IP langsung dari kartu **Network** atau flag `--ip`.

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
- **Frontend (Embedded):** React 19, TypeScript, Vite 6, Tailwind CSS v4, Base UI (`@base-ui/react`), Vaul, Sonner, AutoAnimate, Motion, Phosphor Icons, font offline Fontsource (`Plus Jakarta Sans` & `IBM Plex Mono`)

---

## Lisensi

Lisensi MIT. Lihat [LICENSE](./LICENSE) untuk detail lengkap.

Dibikin oleh [Levertize](https://github.com/Levertize) with love.
