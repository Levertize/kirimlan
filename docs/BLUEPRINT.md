# System Blueprint: KirimLAN

**Status:** Approved & Locked (Eksekusi Fase 1)  
**Dokumen Terkait:** [PRD.md](./PRD.md), [TECHNICAL-SPEC.md](./TECHNICAL-SPEC.md), [DESIGN.md](./DESIGN.md), [TASKS.md](./TASKS.md)

---

## 1. Peta Arsitektur Sistem

KirimLAN berjalan sebagai **satu proses Go lokal** pada perangkat host (laptop/PC) yang membungkus sekaligus backend HTTP/WebSocket dan aset statis Web UI hasil build Vite.

```mermaid
flowchart TB
    subgraph HostLaptop["Perangkat Host (Laptop / PC)"]
        CLI["CLI Entrypoint (cmd/kirimlan)"]
        BrowserHost["Browser Host (localhost)"]
        subgraph GoBinary["Single Go Binary (kirimlan)"]
            NetInfo["internal/netinfo (LAN IP Picker)"]
            QRGen["internal/qr (Terminal & SVG/Data QR)"]
            Sec["internal/security (Token, PIN, Session, RateLimit)"]
            Store["internal/storage (Streaming Disk & Cleanup)"]
            WSHub["internal/ws (Clipboard & Live Events Hub)"]
            HTTP["internal/server (API Router & //go:embed UI)"]
            EmbedAssets["web/dist (Embedded React Bundle)"]
        end
        FS["Local File System (Received Dir / Shared Paths)"]
    end

    subgraph MobileClient["HP / Tablet di Wi-Fi/LAN yang Sama"]
        MobileBrowser["Browser Bawaan (Safari / Chrome)"]
    end

    CLI --> NetInfo
    CLI --> QRGen
    CLI --> HTTP
    HTTP --- EmbedAssets
    HTTP --> Sec
    HTTP --> Store
    HTTP --> WSHub
    Store <--> FS
    BrowserHost <-->|"HTTP + WS (Host Role)"| HTTP
    MobileBrowser <-->|"HTTP Streaming + WS (Client Role)"| HTTP
```

---

## 2. Struktur Direktori Repositori

```text
kirimlan/
|-- docs/
|   |-- PRD.md                     # Kebutuhan produk, user flow, scope MVP vs v0.2
|   |-- TECHNICAL-SPEC.md          # Kontrak API, WS, keamanan, sanitasi, pengujian
|   |-- BLUEPRINT.md               # Dokumen ini: arsitektur modul, alur build & rilis
|   |-- DESIGN.md                  # Arah visual & token final dari reference-ui.jpg
|   |-- reference-ui.jpg           # Primary visual reference utama (acuan layout & gaya)
|   +-- TASKS.md                   # Pelacak progres bertahap berbasis spec
|-- cmd/
|   +-- kirimlan/
|       +-- main.go                # Parsing CLI & flag, bootstrap server, signal handler
|-- internal/
|   |-- netinfo/
|   |   |-- detect.go              # Deteksi & ranking interface LAN fisik vs virtual
|   |   +-- detect_test.go
|   |-- qr/
|   |   +-- qr.go                  # Render QR ASCII/half-block di terminal & data URL
|   |-- security/
|   |   |-- auth.go                # Token acak, PIN 4-digit, session store, host guard
|   |   |-- ratelimit.go           # Rate-limiter per IP untuk proteksi PIN
|   |   +-- auth_test.go
|   |-- storage/
|   |   |-- manager.go             # Streaming upload (.part -> rename), katalog file sesi
|   |   |-- sanitize.go            # Sanitasi nama file lintas OS & collision resolver
|   |   +-- storage_test.go
|   |-- ws/
|   |   |-- hub.go                 # WebSocket hub, clipboard ring buffer, peer registry
|   |   +-- hub_test.go
|   +-- server/
|       |-- server.go              # HTTP server, middleware auth, API handlers, shutdown
|       |-- embed.go               # //go:embed untuk menyajikan web/dist dengan SPA fallback
|       +-- server_test.go
|-- web/                           # Workspace Frontend (React + TS + Vite + Tailwind)
|   |-- src/
|   |   |-- app/                   # Shell aplikasi, theme provider, routing state
|   |   |-- components/            # Komponen rakitan coss UI, Vaul, Sonner
|   |   |-- features/
|   |   |   |-- pairing/           # Layar PIN gate, QR modal/bottom sheet, status LAN
|   |   |   |-- files/             # Dropzone, daftar file, XHR upload progress & abort
|   |   |   +-- clipboard/         # Feed teks/link real-time & utilitas HTTP copy fallback
|   |   |-- lib/                   # API client, WebSocket reconnect client, formatters
|   |   +-- styles/                # Token CSS sesuai DESIGN.md (Light & Dark)
|   |-- index.html
|   |-- package.json
|   +-- dist/                      # Output build Vite (di-embed ke Go, di-gitignore)
|-- .github/
|   +-- workflows/
|       |-- ci.yml                 # Lint + unit test Go + typecheck/build Vite di setiap PR
|       +-- release.yml            # Cross-compile binary Windows/macOS/Linux saat tag v*
|-- build.ps1                      # Skrip build lokal Windows (Vite build -> Go build)
|-- Makefile                       # Skrip build lintas OS (Linux/macOS)
|-- go.mod
|-- LICENSE                        # MIT License
+-- README.md                      # Panduan install, pemakaian, Firewall & AP Isolation
```

---

## 3. Batas Tanggung Jawab Modul & Aturan Ketergantungan

Untuk menjaga codebase bersih dan mudah diuji saat proyek membesar:
- `internal/netinfo`, `internal/qr`, `internal/security`, dan `internal/storage` bersifat independen dan **tidak boleh** mengimpor `internal/server`.
- `internal/ws` hanya mengelola koneksi WebSocket, state peer, dan riwayat clipboard in-memory; tidak menyentuh file disk.
- `internal/server` bertindak sebagai orkestrator yang menghubungkan HTTP handler ke `security`, `storage`, `ws`, dan `netinfo`.
- `cmd/kirimlan` hanya bertanggung jawab pada parsing argumen CLI, output terminal (QR + URL + panduan singkat), auto-open browser, dan penangkapan sinyal OS (`SIGINT`/`SIGTERM`).
- `web/` berkomunikasi murni lewat kontrak HTTP + WebSocket yang tertulis di [TECHNICAL-SPEC.md](./TECHNICAL-SPEC.md).

---

## 4. Alur Lifecycle Sesi (End-to-End)

```mermaid
sequenceDiagram
    participant U as Laptop Host (CLI/Browser)
    participant S as Go Local Server
    participant M as HP Client (Browser)

    U->>S: Jalankan "kirimlan" (atau "kirimlan send file.mp4")
    S->>S: Deteksi IP LAN, buat Token (+ PIN jika --pin)
    S-->>U: Tampilkan QR di terminal & buka Web UI localhost
    M->>S: Scan QR -> GET /?t=<token>
    S-->>M: Sajikan Web UI (embed)
    M->>S: POST /api/pair (token + opsional PIN)
    S-->>M: 200 OK + Set-Cookie (HttpOnly)
    M->>S: Upgrade WS /ws
    S-->>M: Event session:state (files, clipboard, peers)
    M->>S: POST /api/upload (streaming multipart -> .part -> rename)
    S-->>U: WS file:added + file tersimpan di folder tujuan
    U->>S: WS clipboard:push (teks/link)
    S-->>M: WS clipboard:new (1 klik copy)
    U->>S: Ctrl+C / Tombol Tutup Sesi
    S-->>M: WS session:closed
    S->>S: Hapus .part, token, PIN, sesi (+ folder jika --ephemeral)
```

---

## 5. Pipeline Build & Distribusi GitHub

### Mode Development Lokal
1. Backend Go berjalan pada port lokal (misal `:8080`) dengan mode dev.
2. Frontend Vite berjalan dengan dev server + proxy `/api` dan `/ws` ke backend Go untuk *hot module replacement* (HMR) yang cepat.

### Mode Production (Single Binary)
1. Jalankan `npm run build` di `web/` -> menghasilkan static bundle di `web/dist/`.
2. Salin/embed `web/dist/` melalui `//go:embed` ke paket `internal/server`.
3. Jalankan `go build -ldflags="-s -w -X main.version=..." ./cmd/kirimlan` -> menghasilkan satu file `kirimlan.exe` / `kirimlan`.

### Target Rilis GitHub Releases
- `windows/amd64`, `windows/arm64` (`.zip` berisi `kirimlan.exe`)
- `darwin/amd64`, `darwin/arm64` (`.tar.gz`)
- `linux/amd64`, `linux/arm64` (`.tar.gz`)
- `checksums.txt` (SHA-256 untuk verifikasi integritas).

---

## 6. Matriks Risiko Jaringan LAN & Mitigasi

| Risiko di Dunia Nyata | Dampak | Mitigasi dalam Arsitektur |
|---|---|---|
| Laptop memilih IP WSL / Docker / VPN | HP tidak bisa membuka halaman saat scan QR | Filter & ranking interface di `internal/netinfo` + flag `--ip` + switcher IP di UI host. |
| Windows Firewall memblokir koneksi masuk | Halaman di HP timeout terus-menerus | Panduan jelas di README + pesan diagnostik di UI saat klien gagal terhubung. |
| Wi-Fi kafe/kampus mengaktifkan AP Isolation | Laptop dan HP tidak saling melihat di satu router | Pesan bantuan koneksi menyarankan fallback tethering/hotspot HP. |
| `navigator.clipboard` diblokir di HTTP LAN | Tombol 1 klik copy tidak bekerja di iOS/Android | Fallback `textarea` + `execCommand('copy')` + toast feedback jujur. |
| Upload file besar terputus di tengah jalan | File korup tertinggal di folder tujuan | Tulis selalu ke `.part` dulu, hapus otomatis saat batal/error, atomic rename hanya saat EOF utuh. |
| Pengguna di Wi-Fi publik menebak URL/PIN | Akses ilegal ke ruang transfer | Token 32-byte acak + PIN 4 digit opsional + rate-limit `429` + isolasi endpoint host di loopback. |
