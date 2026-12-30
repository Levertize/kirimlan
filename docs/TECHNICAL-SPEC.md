# Technical Specification: KirimLAN

**Status:** Approved & Locked (Siap Eksekusi Fase 1)  
**Dokumen Terkait:** [PRD.md](./PRD.md), [BLUEPRINT.md](./BLUEPRINT.md), [DESIGN.md](./DESIGN.md)

---

## 1. Tech Stack & Toolchain

| Lapisan | Teknologi | Catatan Teknis |
|---|---|---|
| **Backend & CLI** | Go (`go 1.24+` saat instalasi) | Standard library `net/http` (`ServeMux` Go 1.22+ pattern routing) + WebSocket (`coder/websocket` atau `gorilla/websocket`, dipastikan via Context7 saat fase setup) + terminal QR renderer. |
| **Frontend Build** | Node.js `v24.16.0`, npm, Vite, React, TypeScript, Tailwind CSS | Hanya dibutuhkan saat build/development; hasil akhir `web/dist/` ditanam ke binary Go via `//go:embed`. |
| **UI & Motion** | coss UI (Base UI), Vaul, Sonner, AutoAnimate, Motion Primitives | Pembagian peran terpisah per elemen (lihat [DESIGN.md](./DESIGN.md)). |
| **Packaging & CI** | GitHub Actions + GoReleaser (atau build matrix `GOOS`/`GOARCH`) | Menghasilkan arsip binary siap unduh untuk Windows, macOS, dan Linux. |

---

## 2. Spesifikasi CLI

```text
kirimlan [flags]
kirimlan send <file1> [file2 ...] [flags]
kirimlan version
```

| Flag | Tipe | Default | Perilaku |
|---|---|---|---|
| `--pin [code]` | string / bool | nonaktif | Jika aktif tanpa nilai: generate 4 digit acak (`crypto/rand`). Jika diisi 4 digit: pakai PIN tersebut. |
| `--port` | int | `0` (acak) | Port listen server lokal pada `0.0.0.0:<port>`. |
| `--dir` | string | `./kirimlan-received` | Folder penyimpanan file masuk (dibuat otomatis jika belum ada, kecuali mode `--ephemeral`). |
| `--ip` | string | auto-detect | Paksa IP interface LAN tertentu untuk URL & QR Code. |
| `--ephemeral` | bool | `false` | Simpan seluruh file sesi di temp directory khusus dan hapus total saat server ditutup. |
| `--no-open` | bool | `false` | Jangan buka browser host otomatis saat server berjalan. |
| `--max-size` | string | tanpa batas | Batas ukuran opsional per file upload (contoh `2GB`, `500MB`). |

### Kode Keluar (Exit Codes)
- `0`: Berhenti normal (graceful shutdown via `Ctrl+C`, `SIGTERM`, atau tombol Tutup Sesi).
- `1`: Gagal inisialisasi (port terpakai, folder tidak bisa ditulis, file argumen `send` tidak ditemukan, tidak ada interface jaringan aktif).
- `2`: Argumen atau flag CLI tidak valid.

---

## 3. Deteksi IP LAN Cerdas (`internal/netinfo`)

Laptop Windows/macOS/Linux sering memiliki beberapa IP aktif sekaligus (WSL2, Docker Desktop, Hyper-V, Tailscale/VPN, VirtualBox). Algoritma seleksi interface:
1. Kumpulkan seluruh interface dengan status `net.FlagUp` dan bukan `net.FlagLoopback`.
2. Ambil alamat IPv4 private RFC 1918 (`192.168.0.0/16`, `10.0.0.0/8`, `172.16.0.0/12`).
3. Terapkan skor prioritas:
   - **Penalti tinggi / filter keluar:** nama interface mengandung pola virtual (`vEthernet`, `WSL`, `Docker`, `Hyper-V`, `VMware`, `VirtualBox`, `vboxnet`, `utun`, `wg`, `tailscale`, `ZeroTier`, `Loopback`).
   - **Prioritas tertinggi:** interface Wi-Fi / Ethernet aktif (`Wi-Fi`, `WLAN`, `Ethernet`, `en0`, `wlan0`, `eth0`), khususnya subnet `192.168.x.x` lalu `10.x.x.x`.
4. Simpan seluruh kandidat valid agar UI host laptop dapat menampilkan dropdown pergantian IP jika user ingin memakai interface lain (misal tethering USB/hotspot).

---

## 4. Model Keamanan & Autentikasi (`internal/security`)

### 4.1 Token & Sesi
- **Pairing Token:** 32 byte acak (`crypto/rand`), di-encode `base64url` (tanpa padding), disematkan pada URL QR (`http://<ip>:<port>/?t=<token>`).
- **Session Cookie:** Setelah `POST /api/pair` berhasil, server menerbitkan session ID acak (32 byte) yang disimpan in-memory dan dikirim lewat `Set-Cookie: kirimlan_session=<id>; HttpOnly; SameSite=Lax; Path=/`.
- **Akses Host (`localhost`):** Permintaan dari loopback (`127.0.0.1` / `::1`) yang membawa host-bootstrap token internal (dicetak pada URL auto-open browser laptop) otomatis mendapat role `host`. Klien dari IP LAN lain tidak pernah mendapat role `host` dan mendapat `403 Forbidden` pada endpoint `/api/host/*`.

### 4.2 Proteksi PIN 4 Digit & Rate-Limit
- Perbandingan token dan PIN menggunakan `crypto/subtle.ConstantTimeCompare`.
- Rate-limiter per IP klien pada `POST /api/pair`: maksimal **5 percobaan gagal berturut-turut** dalam jendela 5 menit -> blokir sementara dengan status `429 Too Many Requests` + header `Retry-After` selama **60 detik**.
- Toggle PIN aktif/nonaktif dari UI host dapat dilakukan kapan saja tanpa mematikan server; saat PIN baru diaktifkan atau diganti di tengah sesi, perangkat yang sudah paired tetap aktif sedangkan perangkat baru wajib memasukkan PIN terbaru.

---

## 5. Kontrak HTTP API

Semua respons error menggunakan format JSON konsisten:
```json
{
  "error": {
    "code": "INVALID_PIN",
    "message": "PIN yang dimasukkan salah.",
    "retryAfterSeconds": 0
  }
}
```

### 5.1 `GET /api/session`
Mengembalikan status otorisasi klien saat ini (aman dipanggil sebelum paired).
```json
{
  "authenticated": true,
  "role": "host",
  "pinRequired": false,
  "ephemeral": false,
  "lanUrl": "http://192.168.1.24:54120/?t=...",
  "interfaces": [
    { "name": "Wi-Fi", "ip": "192.168.1.24", "active": true }
  ]
}
```
*Catatan: field `lanUrl`, `interfaces`, dan nilai `pin` aktif hanya dikirim jika `role == "host"`.*

### 5.2 `POST /api/pair`
- Request: `{ "token": "<token>", "pin": "1234", "deviceName": "iPhone Safari" }`
- Respons `200 OK`: set cookie `kirimlan_session` + kembalikan ringkasan sesi.
- Respons `401 Unauthorized`: `INVALID_TOKEN` atau `PIN_REQUIRED` atau `INVALID_PIN`.
- Respons `429 Too Many Requests`: `RATE_LIMITED` + `retryAfterSeconds`.

### 5.3 `GET /api/files`
- Memerlukan cookie sesi valid.
- Respons `200 OK`: `{ "files": [...], "removedFiles": [...], "activeTransfers": [...] }` dengan metadata file aktif & soft-deleted (`id`, `name`, `size`, `mimeType`, `previewKind` (`image` | `video` | `audio` | `pdf` | `text` | `none`), `source` (`host` | `client`), `uploadedBy`, `savedTo`, `isImage`, `createdAt`).

### 5.4 `POST /api/upload`
- Memerlukan cookie sesi valid.
- Content-Type: `multipart/form-data`.
- Server membaca stream menggunakan `r.MultipartReader()` (bukan `ParseMultipartForm` agar tidak memuat file besar ke memori).
- Setiap part ditulis secara streaming ke `<targetDir>/.kirimlan-<uuid>.part` menggunakan buffer `io.CopyBuffer`.
- Jika koneksi terputus atau dibatalkan sebelum EOF: file `.part` langsung dihapus, tidak ada file korup tersisa.
- Setelah selesai penuh: sanitasi nama file + resolusi bentrok nama -> `os.Rename` atomik ke nama final -> broadcast event WebSocket `file:added`.
- Respons `201 Created`: metadata file yang berhasil disimpan.

### 5.5 `GET /api/files/{id}/download`
- Memerlukan cookie sesi valid.
- Membuka file langsung dari disk dan mengirim dengan `http.ServeContent` (otomatis mendukung `Content-Length`, `Last-Modified`, dan dukungan dasar `Range` bawaan Go).
- Header keamanan wajib:
  - `Content-Disposition: attachment; filename="<sanitized>"; filename*=UTF-8''<encoded>`
  - `X-Content-Type-Options: nosniff`

### 5.5.1 `GET /api/files/{id}/preview`
- Memerlukan cookie sesi valid.
- Mengizinkan pratinjau inline untuk seluruh file dengan `previewKind != "none"` (`image`, `video`, `audio`, `pdf`, `text`). File binary (`none`) atau tidak ditemukan dikembalikan `404 Not Found`.
- Header dasar: `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, max-age=300`.
- Perilaku keamanan & streaming per tipe:
  - `text`: dikirim sebagai `Content-Type: text/plain; charset=utf-8` (mencegah eksekusi HTML/JS), dibatasi aman hingga **512 KB** (`io.LimitReader`) dengan header `X-Preview-Truncated: true` bila ukuran asli melebihi 512 KB.
  - `image` SVG (`image/svg+xml`): menyertakan `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox` untuk mencegah XSS SVG.
  - `image` (raster), `video`, `audio`, `pdf`: disajikan lewat `http.ServeContent` sehingga mendukung penuh HTTP `Range` (`206 Partial Content`) untuk byte-seeking `<video>` dan `<audio>`.

### 5.6 `DELETE /api/files/{id}` & `POST /api/files/{id}/restore`
- `DELETE /api/files/{id}` (memerlukan cookie sesi valid): melakukan **soft-delete** dengan memindahkan item dari Transfer Queue aktif ke buffer undo in-memory (maksimal 30 entri terbaru). File tersimpan di disk laptop tetap aman (pada mode Ephemeral, file diterima yang dihapus sementara hanya dihapus dari disk bila tergeser batas 30 entri atau saat `Cleanup()` shutdown; file asli dari `kirimlan send` tidak pernah dihapus). Broadcast event `file:removed`.
- `POST /api/files/{id}/restore` (memerlukan cookie sesi valid): mengembalikan item dari buffer undo ke urutan teratas Transfer Queue aktif (bila file di disk masih ada), broadcast `file:added` (dengan payload `*FileItem`) dan `file:restored` (`{ "id": "<id>" }`), lalu mengembalikan `200 OK` `{ "file": ... }`.

### 5.7 Endpoint Khusus Host (`role == "host"` wajib)
- `POST /api/host/claim`: Khusus akses loopback (`127.0.0.1` / `::1`) dengan validasi same-origin `Origin == Host`, memungkinkan user laptop yang membuka `127.0.0.1:<port>` secara manual untuk masuk sebagai `host` dengan 1 klik tombol `Open Host Room` (klien LAN non-loopback ditolak `403 Forbidden`).
- `POST /api/host/pin`: `{ "enabled": true, "pin": "" }` (jika `pin` kosong saat enabled, server generate 4 digit baru).
- `POST /api/host/ephemeral`: `{ "enabled": true }` (nyalakan/matikan mode auto-delete file diterima saat server ditutup, lalu broadcast status ke seluruh klien).
- `POST /api/host/interface`: `{ "ip": "192.168.x.x" }` (ubah IP aktif untuk QR Code tanpa restart server).
- `POST /api/host/shutdown`: memicu graceful shutdown + auto-destruct.

---

## 6. Kontrak WebSocket (`/ws`)

- Koneksi wajib melewati validasi cookie sesi `kirimlan_session` saat HTTP upgrade + pemeriksaan origin host lokal.
- Heartbeat ping/pong berkala (misal setiap 30 detik) untuk mendeteksi perangkat terputus secara bersih.

### Envelope Pesan
```json
{
  "type": "clipboard:new",
  "payload": {},
  "timestamp": "2026-12-29T12:00:00Z"
}
```

### Daftar Event
| Arah | Event `type` | Payload Inti |
|---|---|---|
| Server -> Client | `session:state` | `{ files, removedFiles, activeTransfers, clipboard, canUndoClipboard, peers, pinRequired, ephemeral, saveDir }` |
| Client -> Server | `clipboard:push` | `{ text }` |
| Server -> Client | `clipboard:new` | `{ id, text, isUrl, senderLabel, createdAt }` |
| Client -> Server | `clipboard:delete` | `{ id }` |
| Server -> Client | `clipboard:removed` | `{ id, canUndo }` |
| Client -> Server | `clipboard:clear` | `{}` (kosongkan seluruh riwayat clipboard sesi saat ini) |
| Server -> Client | `clipboard:cleared` | `{ canUndo }` |
| Client -> Server | `clipboard:restore` | `{}` (pulihkan snapshot riwayat clipboard sebelumnya dari tumpukan undo maks. 10 langkah) |
| Server -> Client | `clipboard:restored` | `{ items, canUndo }` |
| Server -> Client | `session:config` | `{ pinRequired, ephemeral, saveDir }` (pembaruan toggle PIN/Ephemeral live) |
| Server -> Client | `file:added` | `{ file }` |
| Server -> Client | `file:removed` | `{ id }` |
| Server -> Client | `file:restored` | `{ id }` |
| Server -> Client | `peer:joined` / `peer:left` | `{ id, label, role, connectedAt }` |
| Server -> Client | `session:closed` | `{ reason }` |

---

## 7. Sanitasi File & Penyimpanan (`internal/storage`)

1. Ambil hanya basename (`filepath.Base`) setelah menormalisasi backslash `\` menjadi `/` (agar payload dari Windows/POSIX sama-sama aman).
2. Tolak atau ganti nama kosong, `.`, `..`, karakter kontrol ASCII (`0x00-0x1F`), serta karakter terlarang Windows (`< > : " / \ | ? *`).
3. Tangani nama perangkat terlarang Windows (`CON`, `PRN`, `AUX`, `NUL`, `COM1-9`, `LPT1-9`) dengan prefiks aman (misal `_CON`).
4. Batasi panjang nama file agar aman dari batas path OS.
5. Jika file bernama sama sudah ada di folder tujuan, buat nama unik berurutan: `dokumen (1).pdf`, `dokumen (2).pdf`.
6. File hasil `kirimlan send <file>` hanya direferensikan (read-only path asli di disk, tidak digandakan ke folder terima dan **tidak pernah** dihapus oleh auto-destruct maupun `--ephemeral`).

---

## 8. Fallback Clipboard API di HTTP LAN (Frontend)

Di browser mobile modern, `navigator.clipboard.writeText()` hanya tersedia pada *Secure Context* (`https://` atau `localhost`), sehingga akan gagal atau `undefined` saat HP mengakses `http://192.168.x.x:<port>`.

Strategi utilitas `copyText(text)` di frontend:
1. Jika `navigator.clipboard && window.isSecureContext`: panggil `await navigator.clipboard.writeText(text)`.
2. Jika gagal atau bukan secure context: buat elemen `<textarea>` sementara yang *readOnly*, off-screen tanpa memicu scroll lompat, panggil `select()` dan `setSelectionRange(0, text.length)` (penting untuk iOS Safari), lalu eksekusi `document.execCommand('copy')` di dalam event klik pengguna langsung.
3. Jika keduanya gagal: tampilkan toast error jujur + seleksi teks otomatis agar pengguna bisa copy manual 1 sentuhan.

---

## 9. Graceful Shutdown & Auto-Destruct

Urutan saat menerima `SIGINT`/`SIGTERM` atau `POST /api/host/shutdown`:
1. Tandai server dalam status `closing` (tolak upload/pairing baru dengan `503 Service Unavailable`).
2. Broadcast event WebSocket `session:closed` ke seluruh klien dan tutup koneksi WS secara bersih.
3. Hentikan HTTP server (`Shutdown(ctx)` dengan timeout singkat, misal 3 detik).
4. Hapus seluruh file parsial `.part` yang masih terbuka/tersisa.
5. Jika `--ephemeral` aktif: hapus direktori sementara sesi beserta seluruh file yang diterima pada sesi tersebut (file asli dari `kirimlan send` tetap aman tidak disentuh).
6. Bersihkan map token, PIN, cookie sesi, dan clipboard dari memori, lalu cetak ringkasan singkat di terminal sebelum exit `0`.

---

## 10. Strategi Pengujian

- **Go Unit & Integration Tests (`go test ./...`):**
  - Sanitasi nama file (path traversal, nama terlarang Windows, collision rename, unicode).
  - Deteksi & ranking interface LAN (mock daftar interface virtual vs fisik).
  - Auth token, PIN constant-time check, rate-limit `429`, isolasi endpoint host-only (`403` dari IP non-loopback).
  - Streaming upload + simulasi upload terputus (verifikasi `.part` terhapus bersih).
  - WebSocket broadcast clipboard & shutdown cleanup (`--ephemeral` vs default).
- **Verifikasi End-to-End Browser (`/browser`):**
  - Desktop `1440px` & Mobile `390px`, Light & Dark mode, upload/download nyata, sync clipboard 2 tab, PIN gate, dan perilaku shutdown.

---

## 11. Parameter Operasional Terkunci (Ex-TBD)

- **Rate-limit PIN salah:** 5 kali gagal per IP -> cooldown **60 detik** (`429 Too Many Requests`).
- **Aktivasi PIN di tengah sesi:** Klien yang sudah paired tetap aktif; klien baru wajib memasukkan PIN.
- **Batas Upload & Clipboard:** Default tanpa batas ukuran file (opsional via `--max-size`); riwayat clipboard in-memory maksimal **50 item** (FIFO) dengan batas **64 KB per item**.
- **Visibilitas Ruang Bersama:** File kiriman klien tersimpan di folder tujuan laptop dan langsung muncul di Transfer Queue seluruh perangkat dalam sesi.
- **Perilaku `DELETE /api/files/{id}`:** Hapus dari daftar Transfer Queue saja (file di disk tetap aman, kecuali mode Ephemeral aktif).
