# Task Tracker: KirimLAN (Spec-Driven)

**Status Fase Saat Ini:** Selesai (v0.1.0 Siap & Dipublikasikan ke GitHub `Levertize/kirimlan`)  
**Referensi Utama:** [PRD.md](./PRD.md) | [TECHNICAL-SPEC.md](./TECHNICAL-SPEC.md) | [BLUEPRINT.md](./BLUEPRINT.md) | [DESIGN.md](./DESIGN.md)

> [!IMPORTANT]
> Aturan Spec-Driven Development: **Jangan mulai fase eksekusi/development sebelum seluruh dokumen di `docs/` dan poin `[TBD]` yang relevan disetujui oleh user.** Setiap perubahan arsitektur, fitur, atau desain selama pengerjaan wajib diperbarui kembali ke dokumen `docs/` terkait.

---

## Gerbang Planning (Sebelum Mulai Coding)
- [x] Wawancara `/grill-me` untuk menentukan bentuk produk, stack, keamanan, dan arah visual.
- [x] Buat paket dokumentasi lengkap proyek besar di `docs/` (`PRD.md`, `TECHNICAL-SPEC.md`, `BLUEPRINT.md`, `DESIGN.md`, `TASKS.md`).
- [x] Review & persetujuan user atas dokumen `docs/` (termasuk [DESIGN.md](./DESIGN.md) yang sudah dikunci ke referensi visual) untuk memulai Fase 1.

---

## Fase 0: Jangkar Visual (Primary Visual Reference) & Kunci `DESIGN.md`
- [x] Tetapkan gambar referensi utama di [reference-ui.jpg](./reference-ui.jpg) (menggantikan eksplorasi Google Stitch).
- [x] Ekstrak & kunci seluruh token visual (Light Mode default + adaptasi Dark Mode, Signal Orange, tipografi, spacing, radius, 4-tier tombol, state komponen, dan pemetaan 3 layar) ke [DESIGN.md](./DESIGN.md).

---

## Fase 1: Setup Lingkungan & Kerangka Proyek
- [x] Install Go di Windows (via `winget`) dan verifikasi `go version` (`go1.27.5`).
- [x] Inisialisasi Git repository, `go.mod`, `.gitignore`, dan `LICENSE` (MIT) di `C:\Users\dwash\.gemini\antigravity\scratch\kirimlan`.
- [x] Scaffold frontend `web/` (Vite + React + TypeScript + Tailwind CSS + coss UI/Base UI + Vaul + Sonner + AutoAnimate + Motion Primitives + offline fonts) menggunakan dokumentasi terbaru via Context7 MCP.
- [x] Siapkan skrip build lokal (`build.ps1` & `Makefile`) untuk alur `Vite build -> //go:embed -> go build`.

---

## Fase 2: Core Backend Go (Sesuai `TECHNICAL-SPEC.md`)
- [x] `internal/netinfo`: deteksi & ranking interface LAN fisik vs virtual + unit test.
- [x] `internal/qr`: render QR Code terminal yang terbaca rapi di Windows Terminal/PowerShell & data QR untuk UI.
- [x] `internal/security`: pairing token acak, PIN 4-digit, cookie sesi `HttpOnly`, host-only loopback guard, dan rate-limiter `429` + unit test.
- [x] `internal/storage`: sanitasi nama file lintas OS, collision rename, streaming upload `.part` -> atomic rename, referensi read-only untuk `kirimlan send`, cleanup auto-destruct & `--ephemeral` + unit test.
- [x] `internal/ws`: WebSocket hub, ping/pong heartbeat, sync clipboard in-memory, broadcast file & daftar peer + unit test.
- [x] `internal/server` & `cmd/kirimlan`: seluruh REST endpoint, middleware auth, `//go:embed` static SPA fallback, CLI dual-mode (`kirimlan` & `kirimlan send`), auto-open browser, dan graceful shutdown + integration test.

---

## Fase 3: Frontend Embedded (Implementasi UI sesuai `DESIGN.md` & `reference-ui.jpg`)
- [x] Implementasi token tema Light & Dark + toggle persisten sesuai [DESIGN.md](./DESIGN.md).
- [x] Implementasi API client, WebSocket client dengan status koneksi/reconnect, dan utilitas `copyText` (dengan fallback HTTP LAN untuk iOS Safari / Chrome Android).
- [x] Bangun **PIN Pairing Gate** (4 digit keypad, rate-limit countdown, error jaringan).
- [x] Bangun **Desktop Host Room** (dropzone, daftar file + progress/MB/s/abort, panel clipboard real-time, panel QR + switcher IP + toggle PIN + tombol Tutup Sesi).
- [x] Bangun **Mobile Client Room** (tab Files/Clipboard satu tangan, Vaul bottom sheet QR & detail sesi, Sonner toast, AutoAnimate list, Motion Primitives transisi).
- [x] Uji build produksi terpadu (`web/dist` ter-embed ke satu executable `kirimlan.exe`).

---

## Fase 4: Verifikasi Nyata & Audit `antislop` (Mode AFTER)
- [x] Jalankan seluruh test backend (`go test ./...`) dan typecheck/build frontend.
- [x] Verifikasi end-to-end nyata melalui `/browser` pada viewport `1440px` (Desktop Host) dan `390px` (Mobile Client) di Light & Dark mode, lalu evaluasi screenshot berdampingan terhadap [reference-ui.jpg](./reference-ui.jpg) dengan **Audit 7 Poin**:
  - [x] Pairing token URL & kontrol PIN live (+ unit test rate-limit 429).
  - [x] Upload & download file 2 arah + progress bar + thumbnail preview.
  - [x] Shared clipboard real-time + 1 klik copy + tombol Clear.
  - [x] Toggle PIN & Ephemeral Mode live dari UI host.
  - [x] Empty, loading, dan error/session-closed state + dialog/popover keyboard (`Escape`).
- [x] Jalankan perbaikan temuan `antislop` (Mode AFTER) dari [audit-001-2026-12-29.md](../anti-slop/audit-001-2026-12-29.md) + penyelarasan proporsi ke [reference-ui.jpg](./reference-ui.jpg) -> Delivery Gate PASS.

---

## Fase 5: Dokumentasi & Rilis GitHub
- [x] Rebrand penuh proyek ke **KirimLAN (`kirimlan`)**, tambah footer kredit GitHub (`Made by Levertize with love`), switch bahasa EN / ID (Gen Z), Undo riwayat, multi-format Preview, Sound/Notifications, dan panduan interaktif 5 OS.
- [x] Tulis `README.md` (English) dan `README.id.md` (Bahasa Indonesia) lengkap dengan screenshot asli, CLI reference, dan troubleshooting Windows Firewall & AP Isolation.
- [x] Siapkan `.github/workflows/ci.yml` dan `.github/workflows/release.yml` (cross-compile Windows, macOS, Linux + SHA-256 checksums).
- [x] Review akhir git status, buat repositori GitHub `Levertize/kirimlan` via `gh`, push kode & tag rilis `v0.1.0`.
