# Design Specification: KirimLAN

**Status:** Locked (Menggunakan Primary Visual Reference)  
**Primary Visual Reference:** [reference-ui.jpg](./reference-ui.jpg)  
**Dokumen Terkait:** [PRD.md](./PRD.md), [TECHNICAL-SPEC.md](./TECHNICAL-SPEC.md), [BLUEPRINT.md](./BLUEPRINT.md), [TASKS.md](./TASKS.md)

> [!IMPORTANT]
> [reference-ui.jpg](./reference-ui.jpg) adalah **acuan utama visual design** (bukan sekadar inspirasi). Seluruh implementasi frontend wajib mempertahankan karakter visual, komposisi, proporsi, hierarki tipografi, spasi, perlakuan panel, indikator progres, dan gaya komponen dari referensi ini.
> **Dilarang** melakukan improvisasi desain yang mengubah karakter referensi tanpa alasan UX yang kuat, dan **dilarang** menyatakan UI selesai sebelum screenshot hasil implementasi nyata (`1440px` & `390px`, Light & Dark Mode) dievaluasi berdampingan terhadap [reference-ui.jpg](./reference-ui.jpg) serta lolos Audit 7 Poin.

---

## 1. Design Read & Karakter Visual

- **Design Read:** Utilitas desktop & lintas-perangkat lokal bergaya **Clean Tactile Utility** yang hangat, tenang, dan presisi. Permukaan kartu putih bersih di atas kanvas off-white hangat dengan border hairline halus, aksen **Signal Orange** yang tegas dan konsisten, serta tipografi sans geometris berangka tabular yang mudah dipindai seketika.
- **Default Theme & Dark Mode:**
  - **Default Theme:** **Light Mode** (mengikuti referensi utama).
  - **Theme Toggle:** Toggle kapsul interaktif di kanan atas header (ikon bulan/matahari + track Signal Orange saat aktif) yang benar-benar berfungsi beralih antara Light Mode dan Dark Mode secara persisten (`localStorage`).
  - **Konsistensi Dark Mode:** Dark Mode adalah adaptasi langsung dari sistem token yang sama (bukan layout atau gaya baru), dengan QR Code tetap dibungkus *quiet-zone* putih `#FFFFFF` agar kamera HP selalu dapat memindai dengan akurat.
- **Dial Liveliness:**
  - `ENERGY 2` (tegas dan responsif seperti utilitas desktop terkalibrasi)
  - `RHYTHM 2` (hierarki jelas antara Active Transfer, Dropzone, Transfer Queue, Shared Clipboard, dan panel Pair Device)
  - `MOTION 2` (transisi state & daftar fungsional via AutoAnimate + Motion Primitives; tanpa loop animasi dekoratif)
- **Identitas & Logo:**
  - Ikon geometris 2 arah berwarna **Signal Orange** (`#EA5A10`) yang bersih di sebelah wordmark **"KirimLAN"** (bold `#18171A` di Light / `#F5F3F0` di Dark).

---

## 2. Token Visual Final (Diekstrak dari Primary Visual Reference)

### Palet Warna (Light Mode & Adaptasi Dark Mode)

| Token | Light Mode (Default) | Dark Mode (Adaptasi) | Penggunaan |
|---|---|---|---|
| `bg.canvas` | `#FAF8F6` | `#121110` | Latar utama jendela aplikasi |
| `bg.surface` | `#FFFFFF` | `#1B1A18` | Kartu panel (Active Transfer, Transfer Queue, Shared Clipboard, Pair Device, Network, PIN, Ephemeral) |
| `bg.inset` | `#F4F1EF` | `#242220` | Input clipboard, kotak 4 digit PIN, well URL pairing, latar tombol hover ringan |
| `bg.elevated` | `#FFFFFF` | `#22201E` | Bottom sheet Vaul, dialog konfirmasi, popover daftar perangkat |
| `border.subtle` | `#E7E3DF` | `#2C2A27` | Border kartu panel 1px & divider antar baris |
| `border.control` | `#DCD8D3` | `#3A3733` | Border tombol sekunder (`Download`, `Remove`, `Cancel`, `Copy`, `Copy URL`, `Regenerate`, `Clear`) |
| `border.dashed` | `#D4CFC9` | `#45413C` | Garis putus-putus `1.5px` pada panel Dropzone |
| `text.primary` | `#18171A` | `#F5F3F0` | Wordmark, angka `42.8 MB/s`, judul panel, nama file, digit PIN (WCAG AAA) |
| `text.secondary` | `#636169` | `#A6A29C` | Metadata ukuran file, kecepatan, `Supports all file types`, subtitle setting (WCAG AA >= 4.5:1) |
| `text.muted` | `#7A7880` | `#827E78` | Placeholder input, hitungan `3 entries`, label sekunder ringan |
| `accent.signal` | `#EA5A10` | `#F35E18` | CTA primer (`Browse Files`, `Send`), progress bar aktif (`#F2540C`), toggle aktif, focus ring, ikon logo & section |
| `accent.signal-hover` | `#D44C08` | `#FF6E29` | Hover CTA primer |
| `accent.signal-active` | `#BE4306` | `#E05310` | Active/pressed CTA primer |
| `accent.signal-soft` | `#FDEFE6` | `rgba(243, 94, 24, 0.14)` | Latar tombol `End Session`, lingkaran ikon Active Transfer, highlight drag-over |
| `accent.signal-border` | `#F6D5C3` | `rgba(243, 94, 24, 0.32)` | Border halus tombol `End Session` |
| `progress.track` | `#E7E1DD` | `#2E2B28` | Track kosong progress bar |
| `status.success` | `#1EB042` | `#22C55E` | Titik status `2 devices connected`, `Ready to pair`, `Live WebSocket sync`, ikon sinyal Wi-Fi |
| `status.danger` | `#C83E14` / `#D93829` | `#F87171` | Teks/ikon `End Session`, ikon `Remove`, error state |
| `status.danger-soft` | `#FEF2F2` | `rgba(248, 113, 113, 0.12)` | Hover tombol destruktif & banner error |

### Tipografi
- **UI Sans Utama:** `Plus Jakarta Sans` (bobot `400`, `500`, `600`, `700`; fallback `system-ui, -apple-system, sans-serif`).
- **Tabular Numerals (Wajib):** `font-variant-numeric: tabular-nums` pada seluruh angka bergerak (`42.8 MB/s`, `64%`, `1.42 GB`, `12s remaining`, `4 8 2 9`, hitung mundur rate-limit).
- **Technical Monospace (Terkendali):** `IBM Plex Mono` (`400`, `500`) khusus untuk alamat pairing (`http://192.168.1.24:54120`), path lokal (`./kirimlan-received`), dan potongan kode/SSH key di clipboard. Nama file, label panel, status, dan tombol tetap memakai UI Sans (bukan monospace berlebihan).
- **Skala Tipografi:**
  - App Wordmark: `17px` / `700` / `-0.02em`
  - Hero Transfer Speed (`42.8`): `36px` / `700` / `1.05` / `-0.025em` (`MB/s` `16px` `600`)
  - Section Title (`Transfer Queue`, `Shared Clipboard`, `Pair Device`): `15px` / `600` / `-0.01em`
  - Row Title & Control Label (`demo-recording.mp4`, `4-Digit PIN`, `Network`): `14px` / `600`
  - Body & Button Label: `13.5px` / `500`–`600`
  - Secondary Metadata (`1.42 GB · 64% · 42.8 MB/s · 12s left`): `12.5px` / `400`
  - PIN Tile Digits (`4 8 2 9`): `20px` / `700` / `tabular-nums`

### Spacing, Radius, & Elevation
- **Spacing Scale:** `4px`, `8px`, `12px`, `16px`, `20px`, `24px`.
  - Jarak antar panel utama: `16px` (`gap-4`), padding dalam panel utama: `18px`–`20px`, padding dalam kartu inspector kanan: `16px`.
- **Border Radius:**
  - Kartu panel utama & Dropzone: `16px` (`rounded-2xl`)
  - Tombol, input, kotak PIN, thumbnail badge: `10px`–`12px` (`rounded-xl`)
  - Toggle switch & progress bar: `9999px` (`rounded-full`)
- **Elevation / Shadow:**
  - Panel kartu: permukaan datar bersih dengan `1px solid border.subtle` + shadow super tipis (`0 1px 2px rgba(24,23,26,0.03)`).
  - Tombol sekunder: `0 1px 2px rgba(24,23,26,0.04)` agar terasa taktil.
  - Tidak ada glow neon, tidak ada glassmorphism, tidak ada gradien dekoratif tambahan.

---

## 3. Spesifikasi Komponen & Interaction States

Seluruh komponen interaktif wajib memiliki state lengkap: `default`, `hover`, `active`, `focus-visible` (`2px solid accent.signal` dengan `offset 2px`), `disabled` (`opacity-50 pointer-events-none`), dan `loading` (saat aksi async berjalan).

### Hierarki Tombol (Sesuai Referensi)
1. **Primary CTA (`Browse Files`, `Send`, `Join Session` di PIN Gate):**
   - Latar `accent.signal` (`#EA5A10`), teks & ikon `#FFFFFF`, tinggi `38px`–`42px`, `rounded-xl`, `font-semibold`.
   - Hover: `accent.signal-hover`; Active: `accent.signal-active` + `scale-[0.99]`.
2. **Secondary Tactile Button (`Download`, `Copy`, `Copy URL`, `Regenerate`, `Cancel`, `Clear`):**
   - Latar `bg.surface` (`#FFFFFF` di Light / `#22201E` di Dark), border `1px solid border.control`, teks `text.primary`, tinggi `34px`–`38px`, `rounded-xl`, shadow mikro.
   - Hover: latar `bg.inset`, border lebih tegas; Active: sedikit lebih gelap.
3. **Destructive Secondary (`Remove`):**
   - Gaya dasar sama dengan Secondary Tactile Button, namun ikon tempat sampah berwarna `status.danger` (`#D93829`). Hover bergeser halus ke `status.danger-soft` + border merah lembut.
4. **Header Destructive Action (`End Session`):**
   - Latar `accent.signal-soft` (`#FDEFE6`), border `1px solid accent.signal-border` (`#F6D5C3`), teks & ikon keluar berwarna `#B93815` (Dark: `#FCA5A5` di atas `rgba(243,94,24,0.16)`). Hover memperkuat kontras latar & teks.
5. **Tactile Toggle Switch (`Theme`, `4-Digit PIN`, `Ephemeral Mode`):**
   - Track kapsul (`44px × 24px` untuk setting, `54px × 28px` untuk theme toggle berikon), warna aktif `accent.signal`, warna nonaktif `#D8D3CE` (Dark: `#3A3733`), thumb lingkaran putih bersih dengan shadow halus.

### Perlakuan File Badge & Progress Indicator
- **File Type Thumbnail Badge (`40px × 40px`, `rounded-xl`):** Thumbnail pratinjau untuk gambar/video bila tersedia, atau ikon tipe file bersih berkode warna fungsional (PDF merah, Gambar hijau, Dokumen netral) sesuai referensi.
- **Progress Indicator:**
  - Pada kartu **Active Transfer**: bar penuh tinggi `8px` (`rounded-full`) dengan fill `#F2540C` di atas track `#E7E1DD`.
  - Pada baris aktif **Transfer Queue**: bar inline tinggi `6px` (`rounded-full`) di antara metadata file dan tombol `Cancel`.

---

## 4. Arsitektur 3 Layar Utama (Konsisten dengan Referensi)

### Layar 1: Desktop Host Room (`1440px`) — Mengikuti Langsung [reference-ui.jpg](./reference-ui.jpg)
- **Header (`60px`):**
  - Kiri: Logo 2 arah Signal Orange + `KirimLAN` | titik hijau + `2 devices connected` (klik membuka popover daftar perangkat terhubung seperti `This Laptop (Host)` & `iPhone 15 · Safari`) | ikon jaringan + `Local LAN`.
  - Kanan: Pill Theme Toggle (Light/Dark) + tombol `End Session`.
- **Workspace 2-Kolom (`~68%` Kiri | `~32%` Kanan, `gap-4`):**
  - **Kolom Kiri:**
    1. **Baris Atas (2 kolom sejajar `58% / 42%`):**
       - **Active Transfer Card:** Ikon transfer dalam lingkaran `accent.signal-soft`, label `Active Transfer`, status kanan atas `RX ^ 64%` (atau `TX ^ ...`), angka besar `42.8 MB/s` + separator vertikal + `12s remaining`, progress bar penuh di bawah. *(Saat tidak ada transfer aktif: menampilkan status tenang `Ready for transfers` + info folder tujuan tanpa mengubah tinggi kartu).*
       - **Dropzone Card:** Border dashed `1.5px`, ikon cloud upload, `Drop files to share or browse`, `Supports all file types`, tombol Signal Orange `Browse Files`.
    2. **Transfer Queue Card:** Header ikon stack + `Transfer Queue` + jumlah entri di kanan; daftar file ber-hairline dengan badge `40×40`, nama + metadata tabular, progress bar inline untuk item aktif, serta aksi `Cancel` / `Download` / `Remove` yang sejajar rapi.
    3. **Shared Clipboard Card:** Header ikon clipboard + `Shared Clipboard` + status hijau `Live WebSocket sync`; baris composer (input recessed berikon link + tombol Signal Orange `Send`); sub-header `Recent Clipboard` + tombol `Clear`; daftar item clipboard terbaru dengan tombol `Copy` (dan aksi `Open` untuk URL).
  - **Kolom Kanan (Inspector Pairing & Keamanan):**
    1. **Pair Device Card:** Header `Pair Device` + status hijau `Ready to pair`, QR Code tajam (`168×168` pada latar putih solid), field alamat URL (`http://192.168.1.24:54120`) + tombol salin inline, dan tombol penuh `Copy URL`.
    2. **Network Card:** Ikon globe + `Network` + indikator sinyal hijau + pemilih interface `Wi-Fi · 192.168.1.24` (dropdown aktif bila >1 NIC).
    3. **4-Digit PIN Card:** Ikon gembok + `4-Digit PIN` + toggle Signal Orange; baris 4 kotak digit terpisah (`4` `8` `2` `9`) + tombol `Regenerate`.
    4. **Ephemeral Mode Card:** Ikon petir Signal Orange + `Ephemeral Mode` + toggle Signal Orange + keterangan `Auto-delete received files on exit`.

### Layar 2: Mobile Client Room (`390px`)
- Menggunakan sistem kartu, warna, border radius, dan tombol Signal Orange yang sama persis dengan referensi desktop.
- Header ringkas: Logo + `KirimLAN`, indikator status hijau live, tombol QR (membuka **Vaul Bottom Sheet** berisi QR Code, URL, Network, & daftar perangkat), dan Theme Toggle.
- Segmented tab yang jelas antara **Files** dan **Clipboard** (tap target >= `44px`, nol overflow horizontal).
- Tab **Files**: Drop/Upload card ringkas dengan tombol Signal Orange `Browse Files` penuh + ringkasan Active Transfer saat aktif + daftar Transfer Queue ramah ibu jari.
- Tab **Clipboard**: Input composer + tombol `Send` Signal Orange + feed `Recent Clipboard` dengan tombol `Copy` besar (toast konfirmasi via Sonner).

### Layar 3: PIN Pairing Gate (`390px` & `1440px`)
- Kartu terpusat (`bg.surface`, `rounded-2xl`, `border.subtle`) dengan identitas logo `KirimLAN`, 4 kotak input digit PIN bergaya sama persis dengan modul `4-Digit PIN` pada referensi (`inputMode="numeric"`, auto-advance, dukungan paste), tombol primer Signal Orange `Join Session`, serta pesan error spesifik (PIN salah, hitung mundur rate-limit 429 nyata, token kedaluwarsa, atau panduan cek Wi-Fi / AP Isolation).

---

## 5. Pembagian Peran Library Frontend (Tanpa Bentrok)

| Library | Tanggung Jawab Eksklusif | Larangan |
|---|---|---|
| **coss UI (Base UI)** | Button, Tabs, Input, Switch, Select, Dialog, Popover, Tooltip aksesibel | Jangan duplikasi kontrol native/Radix lain |
| **Vaul** | Mobile bottom sheet (QR Pairing, info sesi, perangkat terhubung) | Jangan dipakai untuk alert kecil |
| **Sonner** | Toast notifikasi (copy sukses, upload selesai, error koneksi) | Jangan menumpuk toast berlebihan |
| **AutoAnimate** | Animasi tambah/hapus baris pada Transfer Queue & Recent Clipboard | Jangan digabung dengan Motion di node DOM yang sama |
| **Motion Primitives** | Transisi state halus pada perpindahan tab & feedback progress | Tanpa loop/pulse permanen; wajib patuh `prefers-reduced-motion` |

---

## 6. State UI Wajib, Larangan, & Gerbang Verifikasi

### State Wajib
1. **Empty State:** Menjelaskan kondisi saat ini dan satu aksi nyata (mis. di Transfer Queue: *"No files shared yet. Drop files above or click Browse Files to start transferring."*).
2. **Loading / Transferring State:** Kecepatan `MB/s` nyata, persentase, sisa waktu, progress bar Signal Orange, dan tombol `Cancel` yang benar-benar membatalkan request (`AbortController`).
3. **Error / Disconnected State:** Menyebutkan penyebab spesifik (WebSocket terputus, sesi ditutup host, upload dibatalkan, rate-limit PIN) + aksi pemulihan nyata (`Reconnect` / `Retry`).

### Daftar Larangan Desain
- Dilarang menyimpang dari karakter visual [reference-ui.jpg](./reference-ui.jpg) menjadi SaaS dashboard generik.
- Dilarang menambah gradien dekoratif, neon glow, glassmorphism berlebihan, latar grid, atau emoji dekoratif pada teks UI.
- Dilarang data palsu, tombol mati tanpa fungsi, atau karakter em dash (`—`) pada teks UI.

### Gerbang Verifikasi 7 Poin & Perbandingan Referensi (Wajib Sebelum Selesai)
Sebelum UI dinyatakan selesai, screenshot hasil build aktual (`1440px` & `390px`, Light Mode & Dark Mode) wajib dibandingkan langsung terhadap [reference-ui.jpg](./reference-ui.jpg) dan diaudit pada 7 kriteria:
1. **Visual hierarchy** (fokus jelas pada Active Transfer, CTA Signal Orange, Queue, dan Pairing)
2. **Layout & composition** (proporsi 2-kolom desktop & mobile tanpa clipping/overflow)
3. **Typography** (skala, bobot, `tabular-nums`, monospace terkendali)
4. **Spacing & proportions** (padding kartu, jarak antar panel, perataan baris & tombol)
5. **Component styling & states** (4-tier tombol, input, toggle, progress bar + `hover/active/focus-visible/disabled/loading`)
6. **Visual consistency** (keselarasan Light & Dark Mode lintas 3 layar)
7. **Contrast & accessibility** (WCAG AA >= 4.5:1 teks normal, navigasi keyboard, QR terbaca di Dark Mode)

### Rencana Audit `antislop`
- **`antislop` berjalan pada Mode AFTER**: setelah implementasi UI selesai dan diverifikasi di browser (`1440px` & `390px`, Light & Dark), dilakukan audit terstruktur dalam `anti-slop/audit-001-YYYY-MM-DD.md` diikuti Delivery Gate.
