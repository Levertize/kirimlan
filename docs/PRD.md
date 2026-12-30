# PRD: KirimLAN

**Status:** Approved & Locked (Siap Eksekusi Fase 1)  
**Skala Proyek:** Besar / Full-Stack (Go Single Binary + Embedded React Web UI)  
**Target Rilis Awal:** v0.1.0 (MVP Open-Source GitHub, Lisensi MIT)

---

## 1. Latar Belakang & Masalah

Berbagi file, foto, video, teks, atau tautan antara laptop dan HP/tablet lintas sistem operasi (Windows, macOS, Linux, Android, iOS) masih sering terhambat oleh:
- Ekosistem tertutup (AirDrop hanya Apple, Quick Share butuh setup tambahan lintas OS).
- Ketergantungan pada internet, akun cloud, atau batasan ukuran file aplikasi chat (kompresi gambar/video, upload lalu download ulang).
- Kebutuhan menginstall aplikasi pendamping di HP hanya untuk transfer cepat sesekali.

## 2. Visi & Tujuan Produk

**KirimLAN** adalah aplikasi transfer file 2 arah dan shared clipboard real-time antar perangkat melalui jaringan Wi-Fi/LAN lokal:
- **Tanpa internet & tanpa cloud:** seluruh data hanya bergerak di jaringan lokal.
- **Zero-install di HP/tablet:** pengguna cukup memindai QR Code dan membuka browser bawaan.
- **Single binary di laptop:** pengguna GitHub Releases cukup menjalankan satu executable (`kirimlan`) tanpa perlu menginstall Node.js atau Python.
- **Aman untuk jaringan publik & tidak meninggalkan jejak akses:** token acak per sesi, opsi PIN 4 digit, dan auto-destruct sesi saat server ditutup.

## 3. Target Pengguna & Skenario Utama

1. **Developer / Power User (CLI-first):** Ingin mengirim file cepat dari terminal (`kirimlan send build.apk`) atau membuka ruang tukar 2 arah (`kirimlan`) lalu menutupnya dengan `Ctrl+C`.
2. **Pengguna Harian Lintas OS (Laptop Windows/Linux/macOS <-> iPhone/Android):** Ingin memindahkan foto, dokumen, atau link panjang tanpa kabel USB dan tanpa kompresi.
3. **Pengguna di Wi-Fi Publik / Kampus / Kafe:** Membutuhkan perlindungan tambahan (PIN 4 digit + mode `--ephemeral`) agar perangkat lain di jaringan yang sama tidak bisa ikut mengakses ruang transfer.

## 4. Kebutuhan Fungsional (Functional Requirements)

### FR-01: Mode Peluncuran CLI & Ruang Transfer Host
- `kirimlan` membuka server lokal, mencetak QR Code di terminal, dan otomatis membuka Web UI host di browser laptop (dapat dinonaktifkan dengan `--no-open`).
- `kirimlan send <file1> [file2...]` langsung mendaftarkan file yang dipilih ke ruang transfer agar HP tinggal scan dan unduh, sambil tetap mempertahankan kemampuan transfer 2 arah dan shared clipboard.
- Mendukung flag: `--pin`, `--port`, `--dir`, `--ip`, `--ephemeral`, `--no-open`.

### FR-02: Deteksi IP LAN Cerdas & Pairing QR Code
- Mendeteksi IP jaringan lokal aktif dan menyaring interface virtual (WSL, Docker, Hyper-V, VirtualBox, VPN).
- Jika ditemukan lebih dari satu interface LAN valid, pengguna dapat memilih interface lewat `--ip` atau pemilih jaringan di UI host.
- Menghasilkan QR Code di terminal dan di Web UI host berisi URL lokal bertoken acak.

### FR-03: Keamanan Sesi & Wi-Fi Publik
- Token acak berentropi tinggi tertanam di URL QR Code sebagai gerbang dasar (1x scan langsung masuk di Wi-Fi rumah).
- PIN 4 digit bersifat opsional melalui `--pin` atau toggle langsung dari UI host di `localhost`.
- Percobaan PIN yang salah dibatasi dengan rate-limit sementara per alamat IP.
- Sesi terverifikasi disimpan melalui cookie `HttpOnly` agar token tidak perlu terus terekspos di riwayat URL.

### FR-04: Transfer File 2 Arah Berbasis Streaming
- **Laptop -> HP:** Pengguna laptop dapat membagikan file lewat CLI (`kirimlan send`) atau drag-and-drop di Web UI host; HP dapat mengunduh dengan streaming langsung tanpa buffer penuh ke RAM.
- **HP -> Laptop:** Pengguna HP dapat mengunggah satu atau beberapa file ke laptop dengan progress bar, indikator kecepatan (`MB/s`), dan opsi membatalkan unggahan.
- File kiriman dari HP disimpan permanen ke folder tujuan (default `./kirimlan-received` atau nilai `--dir`) dengan sanitasi nama file dan penanganan nama bentrok otomatis.

### FR-05: Shared Clipboard & Kirim Teks/Link Real-Time
- Pengiriman teks dan tautan 2 arah secara real-time melalui WebSocket ke seluruh perangkat terverifikasi dalam sesi.
- Setiap item clipboard menyediakan tombol **1 klik copy** yang berfungsi di HTTP LAN (`http://192.168.x.x`) maupun `localhost`.
- Teks berupa URL terdeteksi otomatis dan menyediakan aksi buka tautan langsung.

### FR-06: Daftar Perangkat Terkoneksi & Status Sesi
- Menampilkan perangkat yang sedang terhubung dalam sesi saat ini secara real-time (informasi dasar dari user-agent/peran perangkat, tanpa data fiktif).
- Host laptop memiliki tombol langsung untuk mengaktifkan/mengganti PIN dan menutup sesi.

### FR-07: Graceful Shutdown & Auto-Destruct
- Saat server ditutup (`Ctrl+C` / `SIGTERM` / tombol Tutup Sesi di UI host), sistem memberi tahu seluruh klien, memutus koneksi aktif, membatalkan upload berjalan, menghapus file parsial `.part`, serta menghancurkan token, PIN, dan state sesi di memori.
- Jika flag `--ephemeral` aktif, seluruh file sementara yang diterima dalam sesi tersebut ikut dihapus otomatis saat server berhenti.

## 5. Kebutuhan Non-Fungsional (Non-Functional Requirements)

- **NFR-01 (Efisiensi Memori):** Unggah dan unduh file berukuran besar (multi-gigabyte) harus berjalan secara streaming disk-to-network tanpa memuat isi file penuh ke RAM.
- **NFR-02 (Responsivitas Mobile):** Web UI harus nyaman dioperasikan satu tangan pada lebar layar `390px` dengan tap target minimal `44px` dan tanpa horizontal overflow.
- **NFR-03 (Aksesibilitas & Tema):** Mendukung Light Mode & Dark Mode (toggle penuh berfungsi di kedua tema), navigasi keyboard, fokus terlihat, dan kontras minimum WCAG AA.
- **NFR-04 (Distribusi Lintas OS):** Rilis akhir berupa binary tunggal untuk Windows (`amd64`/`arm64`), macOS (`amd64`/`arm64`), dan Linux (`amd64`/`arm64`) tanpa dependency runtime eksternal.
- **NFR-05 (Keamanan Dasar File):** Kebal terhadap *path traversal* (`../`), karakter nama file ilegal lintas OS, dan kebocoran akses host-only API ke klien LAN non-localhost.
- **NFR-06 (Kejujuran UI):** Semua metrik (kecepatan, ukuran, jumlah perangkat) wajib berasal dari state nyata; setiap tampilan memiliki empty state, loading/transfer state, dan error/disconnected state.

## 6. Pembagian Scope: MVP (v0.1) vs Roadmap (v0.2+)

### Masuk Scope MVP (v0.1)
- CLI dual-mode (`kirimlan` dan `kirimlan send <file...>`) + seluruh flag MVP.
- Smart LAN IP detection + QR Code terminal & Web UI.
- Auth token URL + PIN 4 digit opsional + rate-limit + cookie sesi `HttpOnly`.
- Transfer file 2 arah streaming + progress bar, kecepatan `MB/s`, dan tombol batal.
- Shared clipboard real-time (WebSocket) + 1 klik copy dengan fallback HTTP LAN.
- Graceful shutdown + auto-destruct sesi + opsi `--ephemeral`.
- Light/Dark UI hasil embed sesuai [DESIGN.md](./DESIGN.md) dan referensi visual utama [reference-ui.jpg](./reference-ui.jpg).

### Masuk Scope v0.2+ (Di Luar MVP)
- Resumable upload/download (chunked upload + HTTP `Range` request).
- Kirim folder / multi-file sekaligus sebagai ZIP streaming *on-the-fly*.
- Preview ringan gambar, teks, dan PDF di browser sebelum unduh.
- Auto-discovery mDNS (`kirimlan.local`).
- Mode enkripsi TLS opsional / self-signed cert untuk skenario khusus.

## 7. Keputusan Operasional Terkunci (Ex-TBD)

- **Batas Upload & Clipboard:** Tidak ada batas ukuran file default (mengikuti ruang disk, dapat dibatasi opsional lewat `--max-size`). Riwayat shared clipboard in-memory maksimal **50 item** dengan batas **64 KB per item**.
- **Visibilitas File Ruangan:** Ruang berbagi bersama; file yang diunggah dari HP 1 tersimpan di laptop sekaligus muncul di Transfer Queue agar dapat diunduh perangkat lain di ruangan yang sama.
- **Perilaku Tombol `Remove` (`DELETE /api/files/{id}`):** Menghapus item dari daftar Transfer Queue saja (file di disk laptop tetap aman, kecuali jika Ephemeral Mode aktif).
- **Aktivasi PIN di Tengah Sesi & Rate-Limit:** Perangkat yang sudah terhubung tetap aktif; PIN 4 digit berlaku bagi perangkat baru yang bergabung. Percobaan salah PIN dibatasi 5 kali berturut-turut dengan cooldown **60 detik** (`429 Too Many Requests`).
- **Repositori GitHub:** `[TBD]` (dikonfirmasi pada Fase 5 saat publikasi repo).
