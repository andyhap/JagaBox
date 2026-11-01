# Checklist Proyek — SmartSafe (JagaBox)

Status pekerjaan, perbaikan, hal yang perlu diverifikasi, dan keputusan yang masih menunggu persetujuan tim.
Terakhir diperbarui: **1 Nov 2026** · status untuk branch `main`. Riwayat commit ada di `git log`.

**Legenda**

| Tanda | Arti |
|---|---|
| `[x]` | Selesai dan sudah dicek (build/lint/test) |
| `[ ]` | Belum dikerjakan |
| 🔍 | Sudah dibuat, tetapi **belum diverifikasi manual di browser/perangkat** |
| ⏸️ | Ditunda: **menunggu persetujuan tim** (lihat [Bagian 4](#4-keputusan-tim-yang-tertunda)) |
| ⚠️ | Catatan/risiko yang perlu diketahui |

**Daftar isi**

1. [Ringkasan](#1-ringkasan)
2. [Frontend](#2-frontend)
3. [Backend](#3-backend)
4. [Keputusan tim yang tertunda](#4-keputusan-tim-yang-tertunda)
5. [Repo, dokumentasi, dan tooling](#5-repo-dokumentasi-dan-tooling)
6. [Cara mengecek](#6-cara-mengecek)

---

## 1. Ringkasan

| Area | Selesai | Perlu verifikasi | Belum / tertunda |
|---|---|---|---|
| Frontend | 4 halaman design preview (Dashboard, Monitoring, Alerts & Events, Camera & Evidence) + UI Login & Forgot Password + navigasi + animasi + dark/light mode | Tampilan & animasi di browser, responsif, palet dark mode, halaman Login & Forgot Password | Login & pemulihan password ke backend, layar password baru, Settings, koneksi ke API nyata |
| Backend | Scaffold `GET /` dan `GET /health` | Menjalankan API lokal | **Semua fitur** — menunggu keputusan database & auth |
| Tim | — | — | 8 keputusan akun + keputusan P0/P1 lainnya |

> ⚠️ Semua data di UI adalah **data contoh berlabel demo/sample**. Belum ada data live dari perangkat atau API.

---

## 2. Frontend

Stack: React + TypeScript + Vite di root repo, perintah lewat Bun.

### 2.1 Selesai

**Fondasi**

- [x] Layout pas di setiap layar: semua ukuran pakai `rem` yang diskalakan dari frame 1440×1080 (`src/index.css`).
- [x] Token desain sebagai CSS variables (warna, radius, shadow, easing).
- [x] Font Inter dimuat dari Google Fonts (`index.html`), judul tab per halaman.
- [x] Router kecil tanpa dependency (`src/lib/router.ts`); tombol Back/Forward browser berfungsi.
- [x] Route: `/` Dashboard · `/monitoring` · `/alerts-events` · `/camera-evidence` · `/login` · `/forgot-password` (keduanya tanpa sidebar). Path tak dikenal → Dashboard.
- [x] Animasi masuk halaman bertahap (stagger); dimatikan otomatis untuk pengguna *reduced motion*.

**Tema: dark mode / light mode**

- [x] Tombol tema bulat di **kiri chip akun** (kanan atas), tampil di semua halaman ber-sidebar (Login dan Forgot Password tidak punya tombol ini).
- [x] Ikon **matahari** (light) ↔ **bulan** (dark), berputar dan bertukar saat ditekan; label pembaca layar ikut berubah.
- [x] Transisi lingkaran dari **pojok kiri atas**: ke dark = gelap meluas sampai kanan bawah; ke light = gelap menyusut kembali ke kiri atas (*rollback*). Durasi 0,9 detik, tanpa library (View Transitions API).
- [x] Fallback: browser tanpa View Transitions API atau *reduced motion* → tema berganti instan.
- [x] Pilihan tema disimpan di browser; default mengikuti tema sistem.
- [x] Tema dipasang sebelum halaman tampil (script di `index.html`) → tanpa kedip putih saat refresh.
- [x] Palet dark (lavender/plum, tanpa neon) di `src/index.css` → `:root[data-theme='dark']`.
- [x] Semua warna hard-coded di CSS halaman diganti token, plus token baru: `--color-on-brand`, `--color-brand-fill`, `--color-hover`, `--color-ring`, `--color-dot-muted`, `--shadow-sidebar`, `--shadow-marker`.
- File: `src/lib/theme.ts`, `src/components/ui/ThemeToggle.tsx`, `src/components/ui/icons.tsx` (`ThemeIcon`), `src/components/layout/PageHeader.tsx`, `Page.css`, `index.html`.

**Komponen bersama** (`src/components`, `src/lib`)

- [x] Sidebar: highlight yang meluncur antar menu + ikon titik → lingkaran ungu dengan belah ketupat.
- [x] Menu yang belum punya halaman (Settings) tetap tampil, nonaktif.
- [x] `PageHeader`, `PreviewBanner`, `MetricCard`/`MetricGrid`, tombol `.button`.
- [x] `FilterControls` (search, select, Clear filters) dan `Pagination`.
- [x] Helper: rentang tanggal relatif, pagination, format waktu WIB, metrik demo bersama.

**Halaman**

- [x] **Dashboard** — header, banner preview, 4 metrik, device map (ilustrasi CSS), alerts, inventaris, camera empty state.
- [x] **Monitoring** — 2 grafik tren (garis tergambar animasi), device health (status Unknown), tabel sensor readings, actuator status.
- [x] **Alerts & Events** — search + 4 filter + Clear filters yang benar-benar bekerja, tabel event, severity berlabel teks, pagination, empty state, deep link `?q=`.
- [x] **Camera & Evidence** — 3 kartu ringkasan (dihitung dari data), filter, galeri 3×2 dengan thumbnail ilustrasi, panel detail, *View event log*, *Copy reference*.
- [x] **Login** (UI saja, `/login`) — sesuai `login-design-handoff.md`:
  - [x] Layout dua area: panel brand kiri (logo `S`, *Your valuables, kept safe.*) dan kartu form kanan, latar gradien lavender.
  - [x] Field email & password asli dengan label, ikon, dan `autocomplete` (`username` / `current-password`).
  - [x] Tombol show/hide password yang berfungsi (`aria-pressed`, label berubah).
  - [x] Checkbox *Remember me* dengan state jelas (belum disimpan ke mana pun — tergantung skema sesi).
  - [x] Validasi di UI: email wajib & formatnya benar, password wajib; pesan error per field + fokus ke field pertama yang salah.
  - [x] Submit **tidak** masuk ke Dashboard: menampilkan pesan "Sign-in is not connected yet…" karena API auth belum ada.
  - [x] *Forgot password?* menuju `/forgot-password`.
  - [x] Mendukung dark mode lewat token, animasi masuk, dan layout bertumpuk di < 1024px / < 640px.
  - File: `src/features/auth/LoginPage.tsx`, `loginForm.ts` (+ tes), ikon `MailIcon`/`LockIcon`/`EyeIcon` di `src/components/ui/icons.tsx`, route di `src/App.tsx`.
- [x] **Forgot Password** (UI saja, `/forgot-password`) — sesuai `forgot-password-design-handoff.md`:
  - [x] Panel brand kiri sama dengan Login (kini komponen bersama `AuthBrand`), kartu form kanan dengan logo kecil, eyebrow *Account recovery*, judul *Forgot password?*, footer halaman *SmartSafe · Account recovery*.
  - [x] Field *Full name*, *Email address*, *Verification code* — terpisah secara data; `autocomplete` `name` / `email` / `one-time-code`.
  - [x] Tombol *Send verification code* berada **di dalam container visual field kode**, tetapi merupakan aksi terpisah (`type="button"`), bukan bagian nilai kode.
  - [x] Field kode hanya menerima angka (spasi/tanda hubung dari tempelan dibuang), maksimal 6 digit, `inputMode="numeric"`. Kode hanya ada di state komponen: tidak di-log, tidak masuk URL.
  - [x] Validasi per aksi: *Send* memeriksa nama & email; *Verify code* memeriksa kode 6 digit. Pesan error per field + fokus ke field yang salah.
  - [x] Tidak mengklaim berhasil: *Send* → "Sending verification codes is not connected yet. No email was sent."; *Verify* → "Code verification is not connected yet. Your password has not been changed."
  - [x] *Back to sign in* menuju `/login`; *Forgot password?* di Login menuju halaman ini.
  - [x] Teks Figma yang menyebut Laravel diganti netral: "Verification and password recovery will be connected to the backend."
  - [x] Dark mode lewat token, animasi masuk, layout bertumpuk di < 1024px; di < 640px tombol *Send* turun ke bawah input kode.
  - File: `src/features/auth/ForgotPasswordPage.tsx`, `forgotPasswordForm.ts` (+ tes), `AuthBrand.tsx`, `Auth.css` (gaya bersama Login & Forgot Password, dulu `Login.css`), ikon `UserIcon`/`CodeIcon`/`ArrowLeftIcon`, route di `src/App.tsx`.

**Tes otomatis**

- [x] `bun run test` — 24 tes lulus (filter event, filter evidence, ringkasan, rentang tanggal, pagination, format WIB, validasi form login & forgot password).

### 2.2 Perbaikan yang sudah dilakukan

- [x] Layout diubah dari lebar tetap (max 1440px) menjadi **pas mengisi layar** (termasuk 1920×1080).
- [x] Dashboard disesuaikan dengan referensi baru (sidebar menempel ke kiri, ukuran kartu/panel baru).
- [x] Animasi highlight sidebar sempat terpotong oleh `ResizeObserver` → sekarang hanya bereaksi pada perubahan ukuran nyata.
- [x] Urutan CSS: gaya bersama (`Page.css`) dimuat dari `main.tsx` agar gaya halaman bisa menimpanya.
- [x] **Jarak antar baris tabel tidak muncul** (Sensor readings & Alerts & Events) karena `tbody { display: block }` lebih spesifik → diperbaiki, gap 0.625rem sekarang berlaku.
- [x] Satuan °C / % di Sensor readings terlalu jauh dari angka → dirapatkan (jarak 0.25rem).
- [x] Jarak vertikal dikencangkan agar tidak muncul scrollbar kecil di desktop.
- [x] Toolbar filter, rentang tanggal, pagination, dan format WIB dipindah ke kode bersama (dipakai Alerts & Camera).
- [x] Aset bawaan template Vite dihapus; `README.md` ditulis ulang untuk proyek ini.
- [x] **Dark mode berkedip hitam sesaat** sebelum animasi lingkaran mulai → animasi dipindah dari JavaScript (dimulai setelah `transition.ready`, terlambat 1–2 frame) ke CSS keyframes yang aktif sejak frame pertama.
- [x] Klik tombol tema berkali-kali dengan cepat tidak lagi meninggalkan sisa kelas animasi dari klik sebelumnya.
- [x] Panel brand dan gaya form Login dipindah ke kode bersama (`AuthBrand.tsx`, `Auth.css`, kelas `auth-*`) agar dipakai juga oleh Forgot Password; validasi email dipakai bersama (`emailError`).
- [x] Handler klik tautan internal dipindah ke `followLink` di `src/lib/router.ts` (dipakai Sidebar dan halaman auth).

### 2.3 Perlu verifikasi manual 🔍

Belum ada yang dilihat langsung di browser oleh agent. Cek dengan `bun run dev`:

**Tampilan**

- [ ] 🔍 Bandingkan tiap halaman dengan `smartsafe-dashboard-handoff/reference/*.png` di viewport **1440×1080** dan **1920×1080**.
- [ ] 🔍 Tidak ada scrollbar di desktop; halaman terisi sampai bawah.
- [ ] 🔍 Teks terkecil masih terbaca di layar 1080p (skala ±88%). Jika terlalu kecil: naikkan font kecil (risiko sedikit scroll).
- [ ] 🔍 Posisi penanda sensor di device map (Dashboard).
- [ ] 🔍 Responsif: < 1024px (panel bertumpuk) dan < 640px (HP), tanpa scroll horizontal.

**Interaksi & animasi**

- [ ] 🔍 Highlight sidebar meluncur + ikon berubah saat pindah halaman.
- [ ] 🔍 Animasi masuk halaman, garis grafik Monitoring, baris tabel & kartu galeri bergantian.
- [ ] 🔍 Mode *reduced motion* di OS → semua tampil tanpa animasi.
- [ ] 🔍 Filter, search, Clear filters, pagination di Alerts & Events dan Camera & Evidence.
- [ ] 🔍 Camera: klik kartu → panel detail berganti; *View event log* membuka Alerts terfilter; *Copy reference* menyalin ID.
- [ ] 🔍 Refresh langsung di `/monitoring` dll. saat `bun run dev`.

**Dark / light mode**

- [ ] 🔍 Ke dark mode: **tidak ada kilatan hitam** sebelum lingkaran mulai (dicoba berkali-kali).
- [ ] 🔍 Lingkaran menyebar dari kiri atas → kanan bawah; ke light mode menyusut balik ke kiri atas.
- [ ] 🔍 Ikon matahari ↔ bulan berputar saat ditekan.
- [ ] 🔍 Klik tombol tema berkali-kali dengan cepat → tidak macet / tidak tersisa layar setengah gelap.
- [ ] 🔍 Kontras & keterbacaan semua halaman di dark mode (warna gelap dirancang agent, belum ada referensi Figma).
- [ ] 🔍 Refresh halaman di dark mode → langsung gelap tanpa kedip putih.
- [ ] 🔍 Browser tanpa View Transitions API (mis. Firefox versi lama) → tema berganti instan tanpa error.

**Login (`/login`)**

- [ ] 🔍 Bandingkan dengan `smartsafe-dashboard-handoff/reference/login-reference.png` di 1440×1080 dan 1920×1080.
- [ ] 🔍 Submit kosong / email salah → pesan error muncul, field ditandai, fokus pindah ke field pertama yang salah.
- [ ] 🔍 Submit valid → pesan "not connected yet" muncul dan halaman **tidak** pindah ke Dashboard.
- [ ] 🔍 Show/hide password, centang *Remember me* (mouse & keyboard).
- [ ] 🔍 Tampilan dark mode (gradien & kartu) dan responsif di HP.
- [ ] 🔍 Password manager browser mengenali field email/password.
- [ ] 🔍 Login tetap sama seperti sebelumnya setelah gaya dipindah ke `Auth.css` (cek regresi).

**Forgot Password (`/forgot-password`)**

- [ ] 🔍 Bandingkan dengan `smartsafe-dashboard-handoff/reference/forgot-password-reference.png` di 1440×1080 dan 1920×1080 (termasuk posisi footer kiri bawah).
- [ ] 🔍 *Send verification code* dengan nama/email kosong atau salah → error di field itu; valid → pesan "not connected yet… No email was sent."
- [ ] 🔍 *Verify code* dengan kode kosong / < 6 digit → error; 6 digit → pesan "not connected yet", password tidak diklaim berubah.
- [ ] 🔍 Ketik/tempel huruf atau `123-456` di field kode → hanya angka tersimpan, maksimal 6.
- [ ] 🔍 Enter di field kode menjalankan *Verify*, bukan *Send*.
- [ ] 🔍 *Back to sign in* ↔ *Forgot password?* berpindah halaman; tombol Back browser bekerja.
- [ ] 🔍 HP (< 640px): tombol *Send* di bawah input kode, kartu muat tanpa scroll horizontal; dark mode terbaca.

**Aksesibilitas**

- [ ] 🔍 Navigasi dengan keyboard (Tab) — fokus terlihat di semua kontrol.
- [ ] 🔍 Label pembaca layar (severity, status, data sample).

### 2.4 Belum dikerjakan

- [ ] **Login ke backend** — UI sudah ada (lihat 2.1). ⏸️ Butuh keputusan skema sesi (lihat 4.1 #2) dan endpoint `POST /api/v1/auth/login`. Setelah itu: kirim kredensial ke API, state loading/gagal/rate-limit, navigasi ke Dashboard **hanya** setelah API sukses, arti *Remember me*, dan proteksi route dashboard.
- [ ] Jalan masuk ke `/login` (mis. tombol Sign out / redirect saat belum login) — tergantung auth.
- [ ] **Forgot Password ke backend** — UI sudah ada (lihat 2.1). ⏸️ Butuh penyedia email, kebijakan OTP (umur kode, batas percobaan, cooldown kirim ulang, rate limit) — lihat 4.1 #8 — dan endpoint `request-code` / `verify-code`. Setelah itu:
  - [ ] State UI dari respons API: idle, sending, terkirim, kode salah, kode kedaluwarsa, rate limit, gagal.
  - [ ] Respons *Send* yang sama untuk email terdaftar maupun tidak (enumeration-safe).
  - [ ] Cooldown pada tombol *Send* sesuai kebijakan yang disepakati.
- [ ] **Layar password baru** setelah kode terverifikasi — ⏸️ belum dirancang di Figma (lihat 4.1 #8, architecture P0 #6). Recovery belum boleh dianggap selesai sebelum layar ini dan endpoint `reset` ada.
- [ ] **Settings** (Profile, Notifications, Device Connection) — desain masih direvisi.
- [ ] Halaman 404 (sekarang path tak dikenal menampilkan Dashboard).
- [ ] API client (`src/lib/api/`) dan tipe bersama — setelah kontrak API disepakati.
- [ ] Mengganti data demo dengan data API di semua halaman.

### 2.5 Catatan desain yang perlu dikonfirmasi ⚠️

- [ ] Baris `RFID access denied` di referensi Alerts tampil **dua kali** dengan timestamp sama → dianggap duplikasi (data dipakai 8 event). Disengaja?
- [ ] Pagination di referensi menampilkan 3 halaman (Alerts) / 2 halaman (Camera), tetapi data contoh hanya 1 halaman. Perlu tambah data sample?
- [ ] Data contoh antar halaman tidak sinkron (mis. EV-0269 dan EV-0262 tidak punya event yang cocok di log) → tombol *View event log* nonaktif untuk item itu.
- [ ] Badge **Normal** di Sensor readings untuk data sample — dipertahankan sesuai desain, ditandai "sample data".
- [ ] Kategori event (Access, Door, …), severity, dan label trigger hanya kategori contoh — perlu katalog event resmi.
- [ ] Font dari Google Fonts (butuh internet). Self-host (`@fontsource/inter`) jika perlu offline.
- [ ] Palet dark mode belum ada di Figma — perlu disetujui tim/desainer (token ada di `src/index.css`, `:root[data-theme='dark']`). Berlaku juga untuk halaman Login dan Forgot Password.
- [ ] Login: ikon show/hide di referensi berupa titik bulat; diganti ikon mata agar maknanya jelas. Teks pesan error dan pesan "not connected yet" dibuat agent (tidak ada di Figma).
- [ ] Login dan Forgot Password tidak punya tombol tema (tidak ada di desain); tema mengikuti pilihan terakhir / sistem.
- [ ] Forgot Password: pesan error dan pesan "not connected yet" dibuat agent (tidak ada di Figma).
- [ ] Forgot Password: teks panel brand di referensi sedikit lebih kecil daripada di Login; dibuat sama (komponen bersama). Perlu dibedakan?
- [ ] Forgot Password: *Verify code* hanya memeriksa kode; apakah verifikasi juga wajib menyertakan email/nama tergantung kontrak `verify-code` (TBD).
- [ ] Filter default "Last 30 days" di Alerts & Events dan Camera & Evidence mulai **berkurang 13 Nov 2026 dan kosong ±14 Nov 2026** karena data contoh bertanggal 14–15 Oct 2026 (perilaku benar, bukan bug). Pilih "All time" atau perbarui tanggal data contoh jika ada demo setelah itu.

---

## 3. Backend

Stack: Bun + Elysia di `api/` (Bun workspace).

### 3.1 Selesai

- [x] Scaffold API: `GET /` dan `GET /health` (`api/src/index.ts`) — hanya smoke test, bukan kontrak produksi.

### 3.2 Perlu verifikasi 🔍

- [ ] 🔍 `cd api && bun run dev` berjalan dan `GET /health` merespons (belum dijalankan oleh agent).

### 3.3 Belum dikerjakan — persiapan teknis

Bisa dimulai setelah keputusan di [Bagian 4](#4-keputusan-tim-yang-tertunda) disetujui:

- [ ] `tsconfig` untuk `api/` dan setup `bun test`.
- [ ] Konfigurasi env dengan validasi (server menolak jalan jika secret wajib tidak ada) + `.env.example` berisi placeholder.
- [ ] Bentuk error yang aman dan konsisten (400/401/403/404/409/422/429/5xx).
- [ ] CORS dibatasi ke origin frontend.
- [ ] Batas ukuran request dan rate limit (terutama login).

### 3.4 Belum dikerjakan — fitur ⏸️

| Fitur | Endpoint usulan (PROPOSAL) | Terblokir oleh |
|---|---|---|
| Auth | `POST /api/v1/auth/login`, `logout`, `GET /me` | Database, skema sesi |
| Kelola akun master/member | `GET`/`POST /api/v1/accounts`, `DELETE /api/v1/accounts/{id}` | Database, jumlah master, provisioning, arti hapus |
| Pemulihan password | `request-code`, `verify-code`, `reset` | Penyedia email, kebijakan OTP, desain layar password baru |
| Data dashboard | `/api/v1/smartsafe/overview`, `telemetry/latest`, `events`, `evidence` | Database, katalog event |
| Ingest perangkat | `/api/v1/device/telemetry`, `events`, `evidence` | Protokol & autentikasi perangkat |
| Notifikasi | `/api/v1/settings/notifications/...` | Katalog event, penyimpanan secret |
| Evidence storage | (belum ada) | Penyedia storage, retensi, akses privat |

---

## 4. Keputusan tim yang tertunda

Semua item di sini **⏸️ menunggu persetujuan anggota tim**. Setelah disepakati, catat di `docs/system-design/` dan ubah statusnya dari TBD → CONFIRMED.

### 4.1 Akun & database — prioritas utama

| # | Keputusan | Pilihan | Rekomendasi sementara | Status |
|---|---|---|---|---|
| 1 | **Database** | PostgreSQL (Supabase/Neon/Vercel Postgres), MySQL (PlanetScale), SQLite/libSQL | PostgreSQL ter-hosting jika deploy ke Vercel (file SQLite lokal tidak bertahan di serverless) | ⏸️ Menunggu tim |
| 2 | Skema sesi | Cookie sesi httpOnly, atau token (JWT) | Cookie sesi httpOnly + perlindungan CSRF | ⏸️ Menunggu tim |
| 3 | Jumlah master & cara membuat master pertama | Satu / lebih dari satu; seed / script CLI | Satu master, dibuat lewat script satu kali (bukan endpoint publik) | ⏸️ Menunggu tim |
| 4 | Cara membuat member | Password sementara, undangan email, lainnya | Password sementara + wajib ganti saat login pertama | ⏸️ Menunggu tim |
| 5 | Arti "hapus member" | Nonaktif (soft delete) / hapus permanen | Nonaktifkan, agar riwayat tetap utuh | ⏸️ Menunggu tim |
| 6 | Hak akses member | Apa yang boleh/tidak | Lihat data saja; tidak ubah notifikasi & akun | ⏸️ Menunggu tim |
| 7 | Email unik | Ya / tidak | Ya, unik | ⏸️ Menunggu tim |
| 8 | Pemulihan password | Penyedia email, umur kode, batas percobaan, cooldown, layar password baru | Tunda; kerjakan login & kelola akun dulu | ⏸️ Menunggu tim |

### 4.2 Keputusan lain dari design docs

**P0 — keamanan & perilaku fisik**

- [ ] ⏸️ Tabel alarm resmi (sensor, kondisi, nilai, severity, aksi lokal, event notifikasi).
- [ ] ⏸️ Perilaku tombol fisik.
- [ ] ⏸️ Arti catatan `SHT31 125°C`.
- [ ] ⏸️ Apakah solenoid punya sensor posisi kunci.
- [ ] ⏸️ Kebijakan pemicu kamera & akses evidence.

**P1 — implementasi menyeluruh**

- [ ] ⏸️ Protokol & autentikasi ESP32 → API dan ESP32 → ESP32-CAM.
- [ ] ⏸️ Polling / SSE / WebSocket, interval heartbeat, batas stale/offline.
- [ ] ⏸️ Deploy Vercel: root monorepo, instalasi workspace Bun, entrypoint Elysia, env, **rewrite SPA** (agar refresh `/monitoring` tidak 404).
- [ ] ⏸️ Kredensial Telegram/Discord, katalog routing, format pesan, retry.
- [ ] ⏸️ Penyedia storage gambar, format key, batas ukuran, retensi, signed URL.

---

## 5. Repo, dokumentasi, dan tooling

### Selesai

- [x] Repo git terhubung ke `github.com/andyhap/JagaBox`.
- [x] `.gitignore` mengabaikan `.env` dan `.env.*` (kecuali `.env.example`), database lokal (`*.db`, `*.sqlite`, `*.sqlite3`), `.vercel`, dan `coverage`.
- [x] `README.md` berisi ringkasan proyek, daftar halaman, dan perintah menjalankan.
- [x] `PROJECT_STRUCTURE.md` mengikuti struktur terbaru.
- [x] Dokumen arahan disinkronkan dengan kondisi kode per 1 Nov 2026 (status implementasi saja; keputusan TBD/PROPOSAL tidak diubah).
- [x] Handoff desain: path `frontend/` → root, `npm` → Bun (diperbaiki oleh pemilik proyek).
- [x] Script root: `dev`, `build`, `lint`, `test`, `preview`; file `*.test.ts` dikecualikan dari build.
- [x] Pemindaian sebelum repo publik: tidak ada secret atau file `.env` di file maupun riwayat commit.

### Catatan

- [ ] ⚠️ `main` lokal belum punya upstream, dan per 1 Nov 2026 lebih maju 2 commit dari `origin/main`. Pastikan sudah di-push (`git push -u origin main`).
- [ ] ⚠️ Sebelum repo publik: email pribadi terlihat di metadata commit, dan akses file Figma harus dibatasi ke orang yang diundang.
- [ ] ⚠️ Teks Figma yang masih menyebut Laravel harus diganti netral ("backend") saat halaman berikutnya diimplementasikan. Kode saat ini sudah bersih dari kata Laravel.

---

## 6. Cara mengecek

```sh
# Frontend (dari root repo)
bun run build    # type-check + build
bun run lint     # ESLint
bun run test     # unit test (bun test)
bun run dev      # buka di browser untuk verifikasi manual 🔍

# Backend
cd api
bun run dev      # API di http://localhost:3000
```

`bun run test` di dalam `api/` saat ini berakhir dengan pesan error karena belum ada file tes API.

Saat memperbarui file ini: pindahkan item dari 🔍/⏸️ ke `[x]` hanya setelah benar-benar dicek atau disetujui, lalu perbarui tanggal di atas.
