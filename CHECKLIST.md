# Checklist Proyek — SmartSafe (JagaBox)

Status pekerjaan, perbaikan, hal yang perlu diverifikasi, dan keputusan yang masih menunggu persetujuan tim.
Terakhir diperbarui: **2 Des 2026** · status untuk branch `main`. Riwayat commit ada di `git log`. Pekerjaan berikutnya dipecah menjadi tiket per sesi di [`docs/tickets/`](./docs/tickets/README.md).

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
| Frontend | 4 halaman design preview (Dashboard, Monitoring, Alerts & Events, Camera & Evidence) + Login, Forgot Password, Settings / Profile, dan Settings / Notifications terhubung API + proteksi route + dark/light mode | Palet dark mode masih menunggu persetujuan tim/desainer. Tampilan, animasi, responsif, dan alur utama akun sudah dicek pemilik proyek di browser (25 Nov 2026) | Data dashboard dari API |
| Backend | `GET /`, `GET /health`, validasi env, format error aman, Prisma, migration `users`/`sessions`, CLI pembuat Master, login, logout, `/auth/me`, CSRF, rate limit login, gerbang password sementara, profil, ganti password, kelola akun, pemulihan password, notifikasi Telegram (konfigurasi, pesan uji, routing, riwayat, antrean), registry perangkat + Device Key + device guard (JB-002), heartbeat + telemetri + sweep Offline (JB-003), event perangkat + notifikasinya + notifikasi suhu/kelembapan (JB-004), upload foto evidence + penyimpanan privat + foto ke Telegram + cek upload gagal (JB-005), API PIN brankas + `GET /api/v1/device/config` + versi config di heartbeat (JB-006) | Cookie `Secure` dan header IP dari reverse proxy di VPS; `EVIDENCE_DIR` di `.env` lokal dan staging (pemilik proyek) | Melihat/menghapus foto di aplikasi (JB-009), halaman web PIN brankas (JB-011), deregister SmartSafe |
| Tim | Keputusan akun, session, hosting, pemulihan password, aturan alarm/akses, protokol perangkat, katalog event, dan penyimpanan foto | — | Detail implementasi perangkat, revisi desain, dan deploy VPS |

> ⚠️ Data Dashboard, Monitoring, Alerts & Events, dan Camera & Evidence adalah **data contoh berlabel demo/sample**. Belum ada data live dari perangkat.

---

## 2. Frontend

Stack: React + TypeScript + Vite di `apps/web/`, perintah lewat Bun.

### 2.1 Selesai

**Fondasi**

- [x] Layout pas di setiap layar: semua ukuran pakai `rem` yang diskalakan dari frame 1440×1080 (`apps/web/src/index.css`).
- [x] Token desain sebagai CSS variables (warna, radius, shadow, easing).
- [x] Font Inter dimuat dari Google Fonts (`index.html`), judul tab per halaman.
- [x] Router kecil tanpa dependency (`apps/web/src/lib/router.ts`); tombol Back/Forward browser berfungsi.
- [x] Route: `/` Dashboard · `/monitoring` · `/alerts-events` · `/camera-evidence` · `/settings` · `/settings/notifications` · `/login` · `/forgot-password` (keduanya tanpa sidebar). Path tak dikenal → halaman 404 *Page not found* (lihat Bagian 2.4).
- [x] Animasi masuk halaman bertahap (stagger); dimatikan otomatis untuk pengguna *reduced motion*.

**Tema: dark mode / light mode**

- [x] Tombol tema bulat di **kiri chip akun** (kanan atas), tampil di semua halaman ber-sidebar (Login dan Forgot Password tidak punya tombol ini).
- [x] Ikon **matahari** (light) ↔ **bulan** (dark), berputar dan bertukar saat ditekan; label pembaca layar ikut berubah.
- [x] Transisi lingkaran dari **pojok kiri atas**: ke dark = gelap meluas sampai kanan bawah; ke light = gelap menyusut kembali ke kiri atas (*rollback*). Durasi 0,9 detik, tanpa library (View Transitions API).
- [x] Fallback: browser tanpa View Transitions API atau *reduced motion* → tema berganti instan.
- [x] Pilihan tema disimpan di browser; default mengikuti tema sistem.
- [x] Tema dipasang sebelum halaman tampil (script di `index.html`) → tanpa kedip putih saat refresh.
- [x] Palet dark (lavender/plum, tanpa neon) di `apps/web/src/index.css` → `:root[data-theme='dark']`.
- [x] Semua warna hard-coded di CSS halaman diganti token, plus token baru: `--color-on-brand`, `--color-brand-fill`, `--color-hover`, `--color-dot-muted`, `--shadow-sidebar`, `--shadow-marker`. (`--color-ring` sudah diganti token fokus di bawah.)
- [x] Fokus tanpa garis luar tegas (web dan mobile, light dan dark): kolom pencarian, filter, login, lupa kata sandi, Settings, kolom teks dan OTP mobile, serta card bukti Camera & Evidence memakai garis ungu tipis transparan yang menyatu dengan bayangan ungu lembut (`--shadow-focus` di `apps/web/src/index.css`, `focusLine`/`shadowFocus` di `apps/mobile/src/lib/colors.ts`). Fokus keyboard lain tetap tampil sebagai garis ungu transparan 1px. Permintaan pemilik proyek, 5 Nov 2026.
- File: `apps/web/src/lib/theme.ts`, `apps/web/src/components/ui/ThemeToggle.tsx`, `apps/web/src/components/ui/icons.tsx` (`ThemeIcon`), `apps/web/src/components/layout/PageHeader.tsx`, `Page.css`, `index.html`.

- [x] Logo "S" di sidebar, panel kiri Login/Lupa kata sandi, dan card Lupa kata sandi diganti logo resmi lewat komponen `BrandLogo`: mode terang memakai `apps/web/public/logo.svg` (latar transparan), mode gelap memakai `logo-with-bg.svg` (latar lavender, sedikit lebih besar tanpa menggeser tata letak), karena huruf gelapnya tenggelam di latar gelap. Kedua file dikecilkan dengan SVGO dari ±920 KB ke ±330 KB tanpa perubahan tampilan. Jarak logo ke nama ditambah 4 px. Logo di aplikasi mobile dan ikon aplikasi mobile menyusul (7 Nov 2026).

**Komponen bersama** (`apps/web/src/components`, `apps/web/src/lib`)

- [x] Sidebar: highlight yang meluncur antar menu + ikon titik → lingkaran ungu dengan belah ketupat.
- [x] Sidebar: setiap menu punya ikon sendiri di kiri (Dashboard grid, Monitoring garis denyut, Alerts & Events segitiga peringatan, Camera & Evidence kamera, Settings slider). Penanda titik + belah ketupat pindah ke ujung kanan dan hanya tampil di menu aktif, dengan animasi yang sama. Di layar < 1024px (sidebar jadi deretan chip), chip yang tidak aktif tidak menyisakan ruang untuk penanda, sehingga tetap ringkas; penanda di chip aktif tetap muncul dengan animasi lewat `@starting-style` (`apps/web/src/components/ui/icons.tsx`, `Sidebar.tsx`, `Sidebar.css`; permintaan pemilik proyek, 7 Nov 2026).
- [x] `PageHeader`, `PreviewBanner`, `MetricCard`/`MetricGrid`, tombol `.button`, `Modal` (berbasis `<dialog>` native).
- [x] `FilterControls` (search, select, Clear filters) dan `Pagination`.
- [x] Helper: rentang tanggal relatif, pagination, format waktu WIB, metrik demo bersama.

**Halaman**

- [x] **Dashboard** — header, banner preview, 4 metrik, device map (ilustrasi CSS), alerts, inventaris, camera empty state.
- [x] **Monitoring** — 2 grafik tren (garis tergambar animasi), device health (status Unknown), tabel sensor readings, actuator status.
- [x] **Alerts & Events** — search + 4 filter + Clear filters yang benar-benar bekerja, tabel event, severity berlabel teks, pagination, empty state, deep link `?q=`.
- [x] **Camera & Evidence** — 3 kartu ringkasan (dihitung dari data), filter, galeri 3×2 dengan thumbnail ilustrasi, panel detail, *View event log*, *Copy reference*.
- [x] **Login** (`/login`, terhubung API) — sesuai `login-design-handoff.md`:
  - [x] Layout dua area: panel brand kiri (logo `S`, *Your valuables, kept safe.*) dan kartu form kanan, latar gradien lavender.
  - [x] Field email & password asli dengan label, ikon, dan `autocomplete` (`username` / `current-password`).
  - [x] Tombol show/hide password yang berfungsi (`aria-pressed`, label berubah).
  - [x] Checkbox *Remember me* dengan state jelas; sejak terhubung API dikirim sebagai `remember_me` (sesi 30 hari bila dicentang).
  - [x] Validasi di UI: email wajib & formatnya benar, password wajib; pesan error per field + fokus ke field pertama yang salah.
  - [x] *Forgot password?* menuju `/forgot-password`.
  - [x] Mendukung dark mode lewat token, animasi masuk, dan layout bertumpuk di < 1024px / < 640px.
  - File: `apps/web/src/features/auth/LoginPage.tsx`, `loginForm.ts` (+ tes), ikon `MailIcon`/`LockIcon`/`EyeIcon` di `apps/web/src/components/ui/icons.tsx`, route di `apps/web/src/App.tsx`.
- [x] **Forgot Password** (`/forgot-password`, terhubung API) — sesuai `forgot-password-design-handoff.md`:
  - [x] Panel brand kiri sama dengan Login (kini komponen bersama `AuthBrand`), kartu form kanan dengan logo kecil, eyebrow *Account recovery*, judul *Forgot password?*, footer halaman *SmartSafe · Account recovery*.
  - [x] Field *Full name*, *Email address*, *Verification code* — terpisah secara data; `autocomplete` `name` / `email` / `one-time-code`.
  - [x] Tombol *Send verification code* berada **di dalam container visual field kode**, tetapi merupakan aksi terpisah (`type="button"`), bukan bagian nilai kode.
  - [x] Field kode hanya menerima angka (spasi/tanda hubung dari tempelan dibuang), maksimal 6 digit, `inputMode="numeric"`. Kode hanya ada di state komponen: tidak di-log, tidak masuk URL.
  - [x] Validasi per aksi: *Send* memeriksa nama & email; *Verify code* memeriksa kode 6 digit. Pesan error per field + fokus ke field yang salah.
  - [x] *Back to sign in* menuju `/login`; *Forgot password?* di Login menuju halaman ini.
  - [x] Teks Figma yang menyebut Laravel diganti netral: "Verification and password recovery will be connected to the backend."
  - [x] Dark mode lewat token, animasi masuk, layout bertumpuk di < 1024px; di < 640px tombol *Send* turun ke bawah input kode.
  - File: `apps/web/src/features/auth/ForgotPasswordPage.tsx`, `forgotPasswordForm.ts` (+ tes), `AuthBrand.tsx`, `Auth.css` (gaya bersama Login & Forgot Password, dulu `Login.css`), ikon `UserIcon`/`CodeIcon`/`ArrowLeftIcon`, route di `apps/web/src/App.tsx`.
- [x] **Settings / Profile** (`/settings`, terhubung API) — sesuai `settings-account-design-handoff.md`:
  - [x] Tab Profile aktif; Notifications bisa dibuka semua akun (Member hanya melihat Delivery history); Device connection kini tab yang bisa dibuka semua akun (halaman `/settings/device-connection`, tiket JB-011, 1 Des 2026).
  - [x] Profile information: nama bisa diedit Master, hanya-baca untuk Member; email hanya-baca untuk semua role; *Save profile* aktif hanya jika ada perubahan.
  - [x] Manage accounts: daftar akun (kini dari API), role tertulis sebagai teks, *Remove* hanya pada Member. Card disembunyikan untuk Member.
  - [x] Modal Add account, Remove account, dan Change password: bisa dipakai keyboard, Esc menutup modal, fokus kembali ke tombol pembuka.
  - [x] Validasi di UI: nama, email, password minimal 12 karakter, konfirmasi harus sama.
  - [x] Teks Laravel diganti netral. Banner "will be connected" sudah tidak ada sejak Settings terhubung ke API.
  - File: `apps/web/src/features/settings/`, `apps/web/src/components/ui/Modal.tsx`, ikon `BellIcon`/`ChipIcon`, tombol `.button--secondary`/`--danger`/`--danger-soft`, token `--color-danger`.

**Tes otomatis**

- [x] `bun run test` — 71 tes di 9 file lulus (dicek agent, 25 Nov 2026): filter event, filter evidence, ringkasan, rentang tanggal, pagination, format WIB, validasi form login, forgot password, Settings, API client, status session, aturan redirect, tanggal data contoh, dan label notifikasi.

**Terhubung ke API** (2 Nov 2026)

- [x] API client di `apps/web/src/lib/api/` dan status session di `apps/web/src/lib/session.ts`. Token CSRF hanya di memori.
- [x] Proteksi route: tanpa session ke `/login`; akun password sementara tertahan di `/login`; sudah login tidak bisa membuka `/login`. API tidak aktif menampilkan layar *SmartSafe is unavailable*.
- [x] Login: Remember me terkirim, state loading, pesan gagal dan rate limit dari API.
- [x] Overlay wajib ganti password di `/login`: tidak bisa ditutup dengan Esc, tetap muncul saat refresh, ada tombol Sign out.
- [x] Settings memakai data akun asli: simpan nama (Master), daftar akun, Add account dengan password sementara tampil sekali dan tombol salin, Remove, Change password, Sign out.
- [x] Batas web disamakan dengan backend: nama 100 karakter, password 128 karakter.
- [x] `apps/web/src/features/settings/demoData.ts` dihapus.
- [x] Forgot Password: kirim kode dengan hitung mundur *Resend in 60s*, verifikasi kode, overlay password baru (tidak bisa ditutup dengan Esc), lalu kembali ke `/login` dengan pesan berhasil. Pesan setelah kirim sama untuk semua email. Grant hanya di memori.

### 2.2 Perbaikan yang sudah dilakukan

- [x] Layout diubah dari lebar tetap (max 1440px) menjadi **pas mengisi layar** (termasuk 1920×1080).
- [x] Dashboard disesuaikan dengan referensi baru (sidebar menempel ke kiri, ukuran kartu/panel baru).
- [x] Animasi highlight sidebar sempat terpotong oleh `ResizeObserver` → sekarang hanya bereaksi pada perubahan ukuran nyata.
- [x] Urutan CSS: gaya bersama (`Page.css`) dimuat dari `main.tsx` agar gaya halaman bisa menimpanya.
- [x] **Jarak antar baris tabel tidak muncul** (Sensor readings & Alerts & Events) karena `tbody { display: block }` lebih spesifik → diperbaiki, gap 0.625rem sekarang berlaku.
- [x] Satuan °C / % di Sensor readings terlalu jauh dari angka → dirapatkan (jarak 0.25rem).
- [x] Jarak vertikal dikencangkan agar tidak muncul scrollbar kecil di desktop.
- [x] Toolbar filter, rentang tanggal, pagination, dan format WIB dipindah ke kode bersama (dipakai Alerts & Camera).
- [x] Aset bawaan template Vite dihapus; `README.md` ditulis ulang untuk proyek ini. ⚠️ Kecuali `apps/web/public/icons.svg` (sprite ikon bawaan template), yang masih ada dan tidak dipakai.
- [x] **Dark mode berkedip hitam sesaat** sebelum animasi lingkaran mulai → animasi dipindah dari JavaScript (dimulai setelah `transition.ready`, terlambat 1–2 frame) ke CSS keyframes yang aktif sejak frame pertama.
- [x] Klik tombol tema berkali-kali dengan cepat tidak lagi meninggalkan sisa kelas animasi dari klik sebelumnya.
- [x] Panel brand dan gaya form Login dipindah ke kode bersama (`AuthBrand.tsx`, `Auth.css`, kelas `auth-*`) agar dipakai juga oleh Forgot Password; validasi email dipakai bersama (`emailError`).
- [x] Handler klik tautan internal dipindah ke `followLink` di `apps/web/src/lib/router.ts` (dipakai Sidebar dan halaman auth).

### 2.3 Perlu verifikasi manual 🔍

Semua item di bagian ini sudah diverifikasi sendiri oleh pemilik proyek di browser/perangkat pada 25 Nov 2026 dan hasilnya baik. Agent sendiri belum melihatnya langsung. Untuk mengulang cek, jalankan `bun run dev`:

**Tampilan**

- [x] Bandingkan tiap halaman dengan `docs/design/reference/*.png` di viewport **1440×1080** dan **1920×1080**. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Tidak ada scrollbar di desktop; halaman terisi sampai bawah. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Teks terkecil masih terbaca di layar 1080p (skala ±88%). Jika terlalu kecil: naikkan font kecil (risiko sedikit scroll). (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Posisi penanda sensor di device map (Dashboard). (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Responsif: < 1024px (panel bertumpuk) dan < 640px (HP), tanpa scroll horizontal. (diverifikasi pemilik proyek, 25 Nov 2026)

**Interaksi & animasi**

- [x] Highlight sidebar meluncur + ikon berubah saat pindah halaman. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Animasi masuk halaman, garis grafik Monitoring, baris tabel & kartu galeri bergantian. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Mode *reduced motion* di OS → semua tampil tanpa animasi. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Filter, search, Clear filters, pagination di Alerts & Events dan Camera & Evidence. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Camera: klik kartu → panel detail berganti; *View event log* membuka Alerts terfilter; *Copy reference* menyalin ID. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Refresh langsung di `/monitoring` dll. saat `bun run dev`. (diverifikasi pemilik proyek, 25 Nov 2026)

**Dark / light mode**

- [x] Ke dark mode: **tidak ada kilatan hitam** sebelum lingkaran mulai (dicoba berkali-kali). (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Lingkaran menyebar dari kiri atas → kanan bawah; ke light mode menyusut balik ke kiri atas. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Ikon matahari ↔ bulan berputar saat ditekan. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Klik tombol tema berkali-kali dengan cepat → tidak macet / tidak tersisa layar setengah gelap. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Kontras & keterbacaan semua halaman di dark mode (warna gelap dirancang agent, belum ada referensi Figma). (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Refresh halaman di dark mode → langsung gelap tanpa kedip putih. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Browser tanpa View Transitions API (mis. Firefox versi lama) → tema berganti instan tanpa error. (diverifikasi pemilik proyek, 25 Nov 2026)

**Login (`/login`)**

- [x] Bandingkan dengan `docs/design/reference/login-reference.png` di 1440×1080 dan 1920×1080. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Submit kosong / email salah → pesan error muncul, field ditandai, fokus pindah ke field pertama yang salah. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Login benar masuk Dashboard, password salah menampilkan pesan, refresh tetap login (dites pemilik proyek, 2 Nov 2026).
- [x] Overlay wajib ganti password muncul dan tidak bisa ditutup dengan Esc (dites pemilik proyek, 2 Nov 2026).
- [x] Show/hide password, centang *Remember me* (mouse & keyboard). (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Tampilan dark mode (gradien & kartu) dan responsif di HP. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Password manager browser mengenali field email/password. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Login tetap sama seperti sebelumnya setelah gaya dipindah ke `Auth.css` (cek regresi). (diverifikasi pemilik proyek, 25 Nov 2026)

**Settings (`/settings`)**

- [x] Simpan nama sebagai Master; inisial di header ikut berubah (dites pemilik proyek, 2 Nov 2026).
- [x] Add account: password sementara tampil dan bisa disalin (dites pemilik proyek, 2 Nov 2026).
- [x] Login sebagai Member: *Manage accounts* tidak tampil (dites pemilik proyek, 2 Nov 2026).
- [x] Remove, Change password, dan Sign out, termasuk fokus kembali ke tombol setelah modal tertutup. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Matikan API saat halaman terbuka → aksi menampilkan pesan gagal, data di form tidak hilang. (diverifikasi pemilik proyek, 25 Nov 2026)

**Forgot Password (`/forgot-password`)**

- [x] Bandingkan dengan `docs/design/reference/forgot-password-reference.png` di 1440×1080 dan 1920×1080 (termasuk posisi footer kiri bawah). (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Email kode sampai dari `no-reply@malp.web.id` (dites pemilik proyek, 2 Nov 2026).
- [x] *Send verification code* dengan nama/email kosong atau salah → error di field itu; valid → pesan netral dan hitung mundur 60 detik. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] *Verify code* dengan kode kosong / < 6 digit → error; kode salah → pesan di field; kode benar → overlay password baru. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Akun berpassword sementara tidak menerima kode (dites pemilik proyek, 2 Nov 2026).
- [x] Setelah password baru disimpan: kembali ke `/login`, session di perangkat lain berakhir (dites pemilik proyek, 2 Nov 2026).
- [x] Label tombol *Resend in 60s* muat di dalam field kode, termasuk di HP. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Ketik/tempel huruf atau `123-456` di field kode → hanya angka tersimpan, maksimal 6. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Enter di field kode menjalankan *Verify*, bukan *Send*. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] *Back to sign in* ↔ *Forgot password?* berpindah halaman; tombol Back browser bekerja. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] HP (< 640px): tombol *Send* di bawah input kode, kartu muat tanpa scroll horizontal; dark mode terbaca. (diverifikasi pemilik proyek, 25 Nov 2026)

**Aksesibilitas**

- [x] Navigasi dengan keyboard (Tab) — fokus terlihat di semua kontrol. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Label pembaca layar (severity, status, data sample). (diverifikasi pemilik proyek, 25 Nov 2026)

### 2.4 Belum dikerjakan

- [x] **Settings / Notifications** (`/settings/notifications`, terhubung ke API; keputusan pemilik proyek 7 Nov 2026) — sesuai `settings-notifications-design-handoff.md`:
  - [x] Master melihat seluruh halaman. Member hanya melihat Delivery history selebar panel, tanpa kartu Telegram dan routing. Endpoint riwayat tidak memuat Bot Token, chat ID, isi pesan, atau error mentah dari Telegram.
  - [x] Kartu Telegram (ikon pesawat kertas Telegram dari Simple Icons di kotak ungu muda; header sejajar dengan kartu Delivery history): satu bot dan satu grup. Bot token tidak pernah ditampilkan; kolom kosong berarti token tersimpan dipakai lagi, dengan petunjuk `••••AbCd`. Chat ID dan toggle global diisi dari API. Pill status: Not configured, Active, Paused, atau Token needed. *Configure Telegram* menyimpan (error per kolom dari API), *Test Telegram* mengirim pesan uji dan menampilkan hasilnya. Tidak ada Discord atau banyak tujuan.
  - [x] Delivery history dari API: ringkasan Sent/Delivered/Failed 24 jam, 4 baris terbaru (waktu WIB), status Sending/Delivered/Failed, *Refresh*, muat ulang otomatis tiap 10 detik selama ada pesan Sending, dan *View full history* membuka modal 20 baris per halaman dengan *Load more* serta alasan singkat untuk yang gagal.
  - [x] Notification routing dari API: 7 kategori (`alarm.door_forced` ditambahkan 25 Nov 2026 lewat tiket JB-001, belum dicek ulang di browser), aturan pemicu hanya teks, toggle On/Off langsung tersimpan per kategori.
  - [x] State loading, kosong ("No notifications sent yet."), dan error (dengan *Try again* atau *Refresh*) berupa teks di kartu, karena belum ada frame Figma.
  - [x] Layout bertumpuk di < 1024px; tabel routing menjadi kartu di < 640px.
  - File: `apps/web/src/features/settings/NotificationSettingsPage.tsx`, folder `notifications/` (kartu, modal, `notificationLabels.ts` + tes, `Notifications.css`), endpoint di `apps/web/src/lib/api/endpoints.ts`, `components/SettingsTabs.tsx`, route di `App.tsx`.
- [x] Backend notifikasi (keputusan pemilik proyek 7 Nov 2026, handoff bagian 13): tabel `notification_destinations`, `notification_routes`, `notification_deliveries` (migrasi `20261107000000_add_notifications`), lima endpoint di `api-contracts.md` bagian 7, Bot Token terenkripsi AES-256-GCM dengan `NOTIFICATION_SECRET_KEY`, cek token lewat `getMe`, pesan uji, antrean dengan retry (5 dtk, 30 dtk, 2 mnt), jarak antarpesan 3 dtk, retensi riwayat 90 hari, audit log, dan tes.
- [x] Migrasi `20261107000000_add_notifications` sudah diterapkan di database staging dan `NOTIFICATION_SECRET_KEY` sudah diisi di `.env` pemilik proyek (`prisma migrate status` ke staging, 25 Nov 2026: 4 migrasi terapan, "Database schema is up to date"; migrasi dijalankan sendiri oleh pemilik proyek).
- [x] Buat database dev dan test sesuai `database.md` bagian 1.3, lalu terapkan migrasi `20261107000000_add_notifications` di keduanya (pemilik proyek, 25 Nov 2026; keempat migrasi terpasang di keduanya, dicek agent). Tanpa `NOTIFICATION_SECRET_KEY` API menolak start.
- [x] Jalankan tes database notifikasi (`apps/api/src/routes/notifications.test.ts`) dengan `TEST_DATABASE_URL`: 24 tes lulus pada database tes lokal (dicek agent, 25 Nov 2026).
- [x] Panggil `enqueueEvent` dari ingestion event perangkat (tiket JB-004, 30 Nov 2026): event baru dengan kategori Telegram masuk antrean dalam transaksi yang sama dengan barisnya di `device_events`; event ulang (`event_id` sama) tidak masuk antrean; `access.denied` tidak pernah memicu notifikasi sendiri.
- [x] Isi halaman **Settings / Device Connection** diputuskan pemilik proyek 29 Nov 2026 (`device-communication.md` bagian 4.3): satu halaman, lima bagian (Registered Devices, Device Components, Device Provisioning, Device Diagnostics, Safe PIN); Diagnostics berisi pemeriksaan kesehatan (telemetri masuk, sensor melapor, NTP, sinkron PIN, upload foto terakhir) tanpa nilai sensor dan tanpa tombol Test Sensor; detail per modul (Online/Offline, heartbeat, firmware, RSSI) di kartu Device Components; Member hanya melihat status; Rotate/Revoke minta password Master (sejak 30 Nov 2026 Create juga).
- [x] Desain Figma dan handoff **Settings / Device Connection** tersedia (`settings-device-connection-design-handoff.md`, node `65:1823`, 30 Nov 2026), dengan koreksi pemilik proyek: status `Belum terhubung`, status PIN `Belum ada PIN baru`, tanpa badge `Master Only`, sidebar tetap pakai ikon.
- [x] Implementasi halaman Settings / Device Connection (tiket JB-011, `done` 1 Des 2026, route `/settings/device-connection`): Master melihat lima bagian dan mengelola Device Key serta PIN brankas; Member hanya tiga bagian status; polling 15 detik. Memakai API yang sudah ada tanpa perubahan API; lint, build, dan 107 test web lulus (36 test baru untuk pemetaan status), tetapi tidak ada test DOM. API-nya sudah ada (`api-contracts.md` bagian 8), termasuk data `diagnostics` sejak JB-003, fakta foto (`last_photo_at`, `last_photo_failed_at`) sejak JB-005, serta `safe_pin` (khusus Master), `diagnostics.pin_in_sync`, dan `PUT …/safe-pin` sejak JB-006.
- [x] Pemeriksaan visual halaman Settings / Device Connection terhadap frame Figma `65:1823` pada 1440. (diverifikasi pemilik proyek, 1 Des 2026)
- [x] Sidebar mini status dan chip status di header menampilkan Device Status ESP32 Controller yang nyata (tiket JB-012, `done` 1 Des 2026; Master dan Member, tanpa detail Device Key atau PIN): satu store bersama (`deviceConnectionStore.ts`) polling 15 detik selama pengguna masuk, dipakai juga oleh halaman Device Connection (tidak ada loop kedua); kegagalan polling mempertahankan nilai terakhir; teks dua bahasa lewat kamus i18n. Penyimpangan dari keputusan: baris `Design preview only` di kartu sidebar dihapus; saat memuat tampil `SmartSafe` / `Memuat status…`; titik Offline memakai `--color-danger`; petunjuk daftar versi Indonesia `Daftarkan di Pengaturan > Koneksi perangkat` (mengikuti label menu Indonesia). 162 test web (15 baru), lint, dan build lulus.
- [ ] Pemilik proyek mengecek di browser (tiket JB-012): tema terang dan gelap, kedua bahasa, Master dan Member, perubahan ke Offline dalam sekitar 15 detik, satu request tiap 15 detik di tab Network, dan tidak ada request di Login.
- [x] Reset PIN ke PIN bawaan firmware (tiket JB-013, 3 Des 2026): `POST /api/v1/settings/device-connection/safe-pin/reset` dengan password Master, audit `device.safe_pin_reset`, `pin_mode` di config perangkat, dan tombol + dialog di Safe PIN (web). Migrasi `20261205000000_add_safe_pin_reset` diterapkan agent di dev dan test lokal. Dicek agent: tes API 500 lulus, tes web 141 lulus, lint, typecheck, build.
- [x] Migrasi `20261205000000_add_safe_pin_reset` diterapkan di production (3 Des 2026, ikut `db:migrate:deploy` bersama migrasi JB-014).
- [ ] Cek di browser production: Atur PIN, Kembalikan ke PIN bawaan (password), status Menunggu brankas (JB-013). Statusnya baru bisa berubah setelah ESP32 Controller tersambung (JB-008).
- [x] Deregister SmartSafe (tiket JB-014, 3 Des 2026): `POST /api/v1/settings/device-connection/smart-safe/deregister` dengan password Master dan Device ID, semua Device Key dicabut, riwayat tetap tersimpan, audit `device.smartsafe_deregistered`, tanpa Telegram. Register berikutnya memberi nomor baru tanpa PIN web. Tombol + dialog di Registered Devices (web). Migrasi `20261206000000_add_smart_safe_deregister` diterapkan agent di dev dan test lokal. Dicek agent: tes API 506 lulus, tes web 141 lulus, lint, typecheck, build, cek browser headless 1440 dan 390.
- [x] Label Device ID untuk riwayat brankas lama (lanjutan JB-014, 3 Des 2026): event dan foto membawa `smart_safe: { device_id, deregistered }`, dan web serta mobile menampilkan `JB-SAFE-0001 (brankas lama)` hanya untuk data brankas yang sudah di-deregister.
- [x] Migrasi `20261206000000_add_smart_safe_deregister` diterapkan di production (3 Des 2026). Dicek di browser: tombol Deregister tampil; tidak ditekan di production.
- [x] Web app dua bahasa EN/ID (tiket JB-016, `done` 1 Des 2026). Keputusan pemilik proyek 1 Des 2026: hanya `apps/web`, pilihan disimpan di browser (`localStorage`, kunci `smartsafe-language`), default ikut bahasa browser, tombol EN/ID gaya landing di header (pengecualian aturan desain Figma khusus kontrol ini). Tahap 1 (shell, Login, Forgot password, Settings, 404, terjemahan error API) sudah dicek pemilik proyek di browser; tahap 2 (Dashboard, Monitoring, Alerts & Events, Camera & Evidence, termasuk data contoh) selesai; 147 test web, lint, dan build lulus.
- [x] Pemilik proyek mengecek layar tahap 2 di browser dalam kedua bahasa: Dashboard, Monitoring, lebar toolbar filter Alerts & Events (misalnya `Semua jenis kejadian`), serta kolom label dan pill di detail Camera & Evidence (tiket JB-016; dicek pemilik proyek, 1 Des 2026). Batasan yang diketahui: `View event log` di Camera & Evidence mengirim judul event dalam bahasa saat itu sebagai teks pencarian, jadi mengganti bahasa sesudahnya meninggalkan pencarian lama sampai dikosongkan.
- [x] CI: `actions/checkout@v4` dinaikkan ke `@v5`, major pertama yang berjalan di Node 24 (tiket JB-015, 1 Des 2026). `oven-sh/setup-bun@v2` sudah di Node 24 (v2.2.0), jadi tidak diubah.
- [x] Cek run CI setelah push: run 46639625807 pada `d88ab42` lolos tanpa anotasi Node 20 (tiket JB-015, 1 Des 2026).
- [x] **Landing page** (`apps/landing`, aplikasi statis terpisah di Vercel; keputusan pemilik proyek, dibuat 7 Nov 2026) — sesuai `landing-page-design-handoff.md`:
  - [x] App `apps/landing` (React + TypeScript + Vite), tanpa API, login, cookie, atau form. Yang disimpan hanya pilihan bahasa dan tema di browser pengunjung.
  - [x] Sembilan section, layout desktop/tablet/mobile, navbar menempel dengan hamburger di bawah 1024px (tablet dan mobile), pemilih bahasa EN/ID untuk seluruh copy, judul tab, dan atribut `lang`, FAQ accordion yang bisa dipakai dengan keyboard, dan tautan "Skip to content".
  - [x] Logo asli JagaBox, shadow sama dengan token Dashboard.
  - [x] Tombol GitHub dan link MIT License tidak aktif ("Repository coming soon") sampai `REPOSITORY_URL` di `apps/landing/src/config.ts` diisi; hanya URL `https://github.com/...` yang diterima.
  - [x] Placeholder "Screenshot coming soon" di semua area preview; chip "Sample data" otomatis muncul saat screenshot berisi data contoh dipasang (`apps/landing/src/screens.ts`).
  - [x] `vercel.json`: install hanya workspace landing, build `dist`, header keamanan dasar, dan build dilewati kalau `apps/landing` tidak berubah. Script root `dev:landing`, `build:landing`, `test:landing`; CI menjalankan tes dan build landing.
  - [x] Tes copy (EN dan ID sama lengkap, tidak ada CTA Sign in atau Live demo) dan tes link repository.
  - [x] Penyesuaian 8 Nov 2026 (permintaan pemilik proyek): hover link navbar menjadi deep plum dengan glow brand; panah `↗` di tombol GitHub (navbar, hero, footer) diganti logo GitHub yang mengikuti warna tombol; pemilih bahasa hanya menampilkan bahasa aktif (globe + `EN`/`ID`), ditekan untuk berganti, dengan animasi yang menghormati pengaturan kurangi animasi.
  - [x] Gerak 8 Nov 2026 (permintaan pemilik proyek), tanpa library: scroll ke section dengan easing ala GSAP (`apps/landing/src/motion.ts`), animasi muncul per section dan per kartu saat terlihat di layar (diputar ulang setiap kali masuk layar lagi, dari bawah atau dari atas sesuai arah scroll), skeleton kerangka halaman di `index.html` sebelum JavaScript selesai dimuat, dan shimmer di screenshot sampai gambarnya termuat. Semua mati bila pengguna memilih kurangi animasi. Tes easing dan durasi di `motion.test.ts`.
  - [x] Why JagaBox (8 Nov 2026, permintaan pemilik proyek): monogram teks komponen diganti ikon garis yang mirip komponennya, di lingkaran berwarna dari palet (lavender, biru, hijau, hangat), dengan ikon dan teks sejajar di tengah. Ditambah catatan "Build it yourself" / "Rakit sendiri": JagaBox adalah perangkat lunak untuk brankas rakitan sendiri, dirakit dengan sensor dan aktuator yang terdaftar; firmware ESP32 masih dalam pengembangan.
  - [x] Tema gelap (9 Nov 2026, permintaan pemilik proyek, menggantikan keputusan awal "light-only"): warna sama dengan dark mode Dashboard, logo berlatar lavender, tombol matahari/bulan di navbar, pilihan diingat di browser (tanpa pilihan mengikuti sistem), dipasang sebelum halaman digambar (tanpa kedip terang, termasuk skeleton). Animasi lingkaran melebar dari **tengah atas** dan menyusut kembali ke sana; mati bila kurangi animasi. Di HP tombol GitHub navbar jadi tombol bulat berisi logo saja agar semua kontrol muat.
  - Teks kecil di frame (7–9px) dinaikkan minimal 11–12px supaya terbaca.
- [x] Cek landing di browser sungguhan pada 1440, 768, dan 390 (sudah dicek dengan screenshot headless Edge pada 7 Nov 2026, termasuk tanpa scroll horizontal di 390). (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Rasakan scroll dan animasi muncul di browser sungguhan (desktop dan HP); screenshot headless hanya memastikan semua konten akhirnya tampil. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Landing: ganti tema berkali-kali (lingkaran dari tengah atas, tanpa kilatan), refresh di mode gelap (langsung gelap), dan kontras semua section di mode gelap. (diverifikasi pemilik proyek, 25 Nov 2026)
- [x] Ambil screenshot asli untuk landing (Dashboard, Monitoring, Alerts & Events, Camera & Evidence, Settings / Notifications, Login) dalam **versi terang dan gelap** sesuai aturan di handoff bagian 15 (diubah 2 Des 2026), simpan di `apps/landing/public/screens/`, lalu daftarkan di `apps/landing/src/screens.ts`. (2 Des 2026: 12 file WebP terang dan gelap dari PNG pemilik proyek, lebar sekitar 1920 px, bukan 2880 px.)
- [x] Landing: slider perbandingan Dashboard terang/gelap di hero, dan preview Features serta Demo mengikuti tema (tiket JB-017, keputusan pemilik proyek 2 Des 2026). Kode selesai 2 Des 2026; tampil setelah screenshot didaftarkan di `screens.ts`.
- [x] Cek animasi pill navbar saat scroll (memendek/memanjang, logo saja tanpa tulisan JagaBox, semua menu tetap muat di EN/ID, dan animasi buka/tutup menu dropdown di tablet dan HP) pada 1440, 768, dan 390 (permintaan pemilik proyek 2 Des 2026). Dicek pemilik proyek 3 Des 2026: OK.
- [x] Cek di HP sungguhan setelah refactor 3 Des 2026: animasi pill dan buka menu tidak tersendat lagi, tinggi pill tidak berubah saat scroll, menu yang terbuka tertutup saat halaman di-scroll, dan font Inter tampil (sekarang di-host sendiri). Sudah dicek dengan Chromium headless pada 1440, 768, 390 (EN/ID, terang/gelap, tanpa scroll horizontal), belum di HP. Dicek pemilik proyek di HP asli 3 Des 2026: OK.
- [x] Cek slider hero dan pergantian screenshot per tema di browser (mouse, sentuhan, keyboard; 1440, 768, 390; EN/ID; terang/gelap) setelah screenshot terang dan gelap Dashboard dipasang (JB-017). Dicek pemilik proyek 3 Des 2026 (desktop dan HP): OK.
- [x] Hubungkan `apps/landing` ke Vercel (Root Directory `apps/landing`) — dikerjakan pemilik proyek. Selesai (pemilik proyek, 3 Des 2026); subdomain diatur pemilik proyek dan tidak dicatat di repo.
- [x] Vercel Web Analytics dipasang di landing (`@vercel/analytics`, PR #16, 7 Des 2026). Hanya di `apps/landing`; web app dan CSP-nya tidak berubah.
- [ ] Isi `REPOSITORY_URL` di `apps/landing/src/config.ts` setelah repository publik.
- [ ] Panduan perakitan JagaBox, dikerjakan setelah firmware ESP32/ESP32-CAM dan wiring disepakati. Catatan "Build it yourself" / "Rakit sendiri" di landing sekarang hanya bilang brankas dirakit sendiri dan firmware masih dalam pengembangan, tanpa panduan. Saat panduannya siap:
  - Tulis panduannya: daftar komponen dan alternatif yang setara, skema wiring, cara flash firmware ke ESP32 dan ESP32-CAM, lalu cara menghubungkan perangkat ke API dan dashboard.
  - Pilih tempatnya: bagian "Hardware setup" di `README.md` (cukup untuk pengunjung repo), atau halaman terpisah di landing (misalnya `/build`) kalau panduannya panjang dan perlu gambar. Halaman terpisah butuh brief/handoff baru, karena landing sekarang hanya satu halaman.
  - Ganti kalimat terakhir catatan di landing (`about.buildText` di `apps/landing/src/content.ts`, EN dan ID) menjadi ajakan ke panduan itu, beserta link-nya, lalu perbarui handoff landing bagian 7.
- [x] Halaman 404: path tak dikenal menampilkan "Page not found" di dalam app shell; pengunjung yang belum login tetap diarahkan ke `/login`. Belum ada frame Figma, jadi memakai gaya header, panel, dan tombol yang sudah ada (5 Nov 2026).
- [x] Route API baca untuk dashboard (tiket JB-018, 3 Des 2026): overview, telemetri terbaru (Stale setelah 3 menit), tren 24 jam per 5 menit, event (filter rentang 24 jam/7/30/90 hari, severity, kode, sumber, ID referensi 8 karakter; halaman cursor), foto (ringkasan, filter alasan dan ID referensi), file foto lewat route proxy dengan ETag, dan hapus foto khusus Master dengan audit. Tanpa migrasi. Dicek agent: lint, typecheck, build lulus; `bun run test` API dengan database tes lokal 498 lulus, 0 gagal.
- [x] Web: data demo diganti data API di Dashboard, Monitoring, Alerts & Events, dan Camera & Evidence (tiket JB-019, JB-020, JB-021, 3 Des 2026). Dicek agent: lint, typecheck, 140 tes web, build lulus; smoke test Chromium headless dengan data uji di database tes lokal (1440 dan 390 px, EN/ID, Online dan Offline). Mobile juga memakai data API sejak JB-022 (3 Des 2026).
- [ ] Pemilik proyek mengecek halaman web dengan data asli di browser (JB-019 s/d JB-021): Dashboard, Monitoring (Stale/Offline), Alerts & Events (filter, cari ID referensi, halaman), Camera & Evidence (foto, detail, hapus foto sebagai Master, Member tanpa tombol hapus).

### 2.5 Catatan desain yang sudah dikonfirmasi

Pemilik proyek menyetujui semua catatan di bawah pada 25 Nov 2026: implementasi saat ini dipertahankan apa adanya. Katalog event resmi sudah diputuskan 25 Nov 2026 (`device-communication.md` bagian 3.1); yang tersisa adalah implementasinya.

- [x] Baris `RFID access denied` di referensi Alerts tampil **dua kali** dengan timestamp sama → dianggap duplikasi (data dipakai 8 event). Disengaja?
- [x] Pagination di referensi menampilkan 3 halaman (Alerts) / 2 halaman (Camera), tetapi data contoh hanya 1 halaman. Perlu tambah data sample?
- [x] Data contoh antar halaman tidak sinkron (mis. EV-0269 dan EV-0262 tidak punya event yang cocok di log) → tombol *View event log* nonaktif untuk item itu.
- [x] Badge **Normal** di Sensor readings untuk data sample — dipertahankan sesuai desain, ditandai "sample data".
- [x] Kategori event (Access, Door, …), severity, dan label trigger hanya kategori contoh — perlu katalog event resmi.
- [x] Font dari Google Fonts (butuh internet). Self-host (`@fontsource/inter`) jika perlu offline.
- [x] Palet dark mode belum ada di Figma — perlu disetujui tim/desainer (token ada di `apps/web/src/index.css`, `:root[data-theme='dark']`). Berlaku juga untuk halaman Login dan Forgot Password.
- [x] Login: ikon show/hide di referensi berupa titik bulat; diganti ikon mata agar maknanya jelas. Teks pesan error dibuat agent (tidak ada di Figma).
- [x] Login dan Forgot Password tidak punya tombol tema (tidak ada di desain); tema mengikuti pilihan terakhir / sistem.
- [x] Forgot Password: pesan error dan catatan di bawah form dibuat agent (tidak ada di Figma).
- [x] Forgot Password: teks panel brand di referensi sedikit lebih kecil daripada di Login; dibuat sama (komponen bersama). Perlu dibedakan?
- [x] Filter default "Last 30 days" di Alerts & Events dan Camera & Evidence tidak lagi kosong setelah 14 Nov 2026: tanggal data contoh digeser per hari penuh saat halaman dibuka, sehingga sampel terbaru selalu dalam 24 jam terakhir. Jam dan jarak antarsampel tetap seperti desain (`apps/web/src/lib/sampleDates.ts` + tes, 7 Nov 2026). Kolom Updated di tabel Sensor readings (Monitoring) memakai cara yang sama: waktu disimpan sebagai ISO, digeser ke hari terakhir saat halaman dibuka, dan ditampilkan dalam WIB seperti desain, misalnya "7 Nov · 18:42:10" (`formatWibShortDateTime` di `apps/web/src/lib/formatTime.ts` + tes).

---

## 3. Backend

Stack: Bun + Elysia di `apps/api/` (Bun workspace).

### 3.1 Selesai

- [x] Scaffold API: `GET /` dan `GET /health` (`apps/api/src/app.ts`) — hanya smoke test, bukan kontrak produksi.
- [x] `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, dan `GET /api/v1/auth/me` (`apps/api/src/routes/auth.ts`).
- [x] `GET`/`PATCH /api/v1/profile` dan `POST /api/v1/profile/change-password` (`apps/api/src/routes/profile.ts`).
- [x] `GET`/`POST /api/v1/accounts` dan `DELETE /api/v1/accounts/{id}` (`apps/api/src/routes/accounts.ts`).
- [x] `request-code`, `verify-code`, dan `reset` di `/api/v1/auth/password-recovery` (`apps/api/src/routes/recovery.ts`), tabel `password_recovery_challenges`, pengiriman lewat Resend.
- [x] Audit log akun: tabel `account_audit_logs` dan pencatatan `master.created`, `member.created`, `member.deactivated`, `profile.updated`, `password.changed`, `password.reset` dalam transaksi yang sama (`apps/api/src/lib/audit.ts`, disetujui pemilik proyek, 5 Nov 2026). Sejak 7 Nov 2026 juga `notifications.telegram_saved`, `notifications.test_sent`, dan `notifications.routing_updated` (target = Master yang bertindak). Belum ada route atau layar untuk membacanya.
- [x] Notifikasi Telegram: `GET /api/v1/settings/notifications`, `PUT …/destinations/telegram`, `POST …/destinations/telegram/test`, `PUT …/routing` (khusus Master), dan `GET …/deliveries` (Master dan Member) di `apps/api/src/routes/notifications.ts`; logika di `apps/api/src/services/notifications.ts`; worker antrean tiap 5 detik di `apps/api/src/index.ts`.
- [x] `bun test` di `apps/api/` dengan `TEST_DATABASE_URL` mengarah ke database `_test` lokal yang sudah dimigrasi: 177 tes di 8 file lulus, 0 gagal (55 non-database, 122 database; dicek agent, 25 Nov 2026). Tanpa `TEST_DATABASE_URL`, Bun melaporkan 182 tes (55 lulus, 127 dilewati) karena setiap blok `describe.skipIf` yang dilewati ikut terhitung satu.
- [x] Registry perangkat dan Device Key (tiket JB-002, 30 Nov 2026; nama disetujui pemilik proyek): tabel `smart_safes`, `device_components`, `device_keys` dan enum `device_component_kind` (migrasi `20261130000000_add_device_registry`: satu baris SmartSafe, nomor 1–9999 → Device ID `JB-SAFE-0001`, satu key aktif per board lewat partial unique index); token `jbx_dev_…` disimpan sebagai hash SHA-256; device guard untuk `/api/v1/device/*` (401 yang sama untuk semua kegagalan, 30 gagal per IP per 15 menit dicek sebelum lookup, 120 request per board per menit, opsi 403 untuk board yang salah) dan `GET /api/v1/device/whoami`; route `/api/v1/settings/device-connection` (`GET /`, `POST /smart-safe`, `POST /components/{kind}/key`, `/key/rotate`, `/key/revoke`) dengan password Master untuk key (5 percobaan per 15 menit), Member tanpa data provisioning, dan audit `device.registered`, `device.key_created`, `device.key_rotated`, `device.key_revoked`. File: `apps/api/src/lib/device-token.ts`, `lib/device-guard.ts`, `services/device-registry.ts`, `routes/device.ts`, `routes/device-connection.ts`, tes `lib/device.test.ts` dan `routes/device-connection.test.ts`. Dicek agent 30 Nov 2026: lint, typecheck, dan build API lulus; `bun test` API tanpa database 68 lulus, 159 dilewati, 0 gagal; tes web 71 lulus. Setelah migrasi diterapkan pemilik proyek di database dev dan test (30 Nov 2026): `bun run test` API dengan `TEST_DATABASE_URL` ke `jagabox_test` 221 lulus, 0 gagal, termasuk 27 tes database device. Last Sync mengikuti heartbeat ESP32 Controller.
- [x] Heartbeat, telemetri, dan Offline (tiket JB-003, kode ditulis 30 Nov 2026; keputusan pemilik proyek 30 Nov 2026): `POST /api/v1/device/heartbeat` untuk kedua board (`firmware_version`, `rssi_dbm`, opsional `uptime_s` yang tidak disimpan dan `applied_config_version` untuk JB-006; jawaban `{ "config_version": 0 }` sampai JB-006, sejak JB-006 berisi versi PIN untuk ESP32 Controller dan tetap 0 untuk ESP32-CAM) dan `POST /api/v1/device/telemetry` khusus ESP32 Controller (kamera 403; `occurred_at` opsional, `temperature_c`/`humidity_pct` boleh `null` bila SHT31 tidak valid, `door` `open`/`closed`, `lock` `locked`/`unlocked`; jawaban 204). Body maksimal 2 KB (`413 payload_too_large`), field tak dikenal diabaikan, angka harus angka JSON, `occurred_at` lebih dari 5 menit di depan server atau sebelum 2026-01-01 → 422; pemeriksaan body (415/413/400/422) jalan sebelum cek Device Key dan tidak dihitung limit gagal key. Migrasi `20261201000000_add_heartbeat_and_telemetry`: enum `device_connectivity`, `door_state`, `lock_state`, kolom `device_components.connectivity` (`not_connected`/`online`/`offline`; Revoke mereset ke `not_connected`, Rotate tidak), tabel `telemetry_readings` (90 hari, dihapus cleanup yang sudah ada), check rentang suhu, kelembapan, RSSI, dan panjang firmware. Sweep Offline tiap 15 detik (jeda 90 detik setelah API start): tiap board memicu `device.connectivity` sendiri, offline dan kembali online masing-masing tepat sekali (klaim + antrean dalam satu transaksi), board `Belum terhubung` tidak memicu "back online". Tanpa riwayat heartbeat. `GET /api/v1/settings/device-connection` kini memuat `diagnostics: { last_telemetry_at, sensors_reporting, device_clock_synced }` untuk Master dan Member. File: `services/device-telemetry.ts` (baru), `routes/device.ts`, `lib/request.ts`, `lib/errors.ts`, `services/device-registry.ts`, `services/notifications.ts`, `services/cleanup.ts`, `index.ts`, tes `routes/device.test.ts` (baru, tanpa database), `services/device-telemetry.test.ts` (15 tes database baru), `lib/device.test.ts`, `routes/device-connection.test.ts`. Dicek agent 30 Nov 2026: lint root lulus; typecheck dan build API lulus; `bun run test` API tanpa `TEST_DATABASE_URL` 113 lulus, 176 dilewati, 0 gagal. Setelah migrasi diterapkan pemilik proyek di dev dan test (30 Nov 2026): `bun run test` API dengan `TEST_DATABASE_URL` ke `jagabox_test` 282 lulus, 0 gagal. Tiket JB-003 `done`.
- [x] Event perangkat dan notifikasinya (tiket JB-004, 30 Nov 2026; keputusan pemilik proyek 30 Nov 2026): `POST /api/v1/device/events` khusus ESP32 Controller (kamera 403), satu event per request, jawaban 204 untuk event baru maupun ulang. Body `{ event_id, code, occurred_at?, payload? }`: `event_id` 1–64 karakter `[0-9A-Za-z._:-]`, unik per board (firmware sebaiknya pakai ULID); `code` salah satu dari 8 kode perangkat; payload per kode: `access.denied` wajib `method` `rfid`/`pin`, `alarm.access_failed` dan `alarm.cleared` opsional `method`, `alarm.shock` opsional `peak_g` 0–16; field lain dibuang dan tidak pernah disimpan, payload kosong disimpan `null`. `occurred_at` yang tidak masuk akal (> 5 menit di depan server atau sebelum 2026-01-01) disimpan `NULL`, bukan 422 (beda dengan telemetri); format rusak tetap 422; payload yang bukan objek dapat 422 setelah cek key (batasan Elysia). Migrasi `20261202000000_add_device_events`: enum `event_severity`, tabel `device_events` (`UNIQUE(component_id, device_event_id)`, index `(received_at DESC, id DESC)`, check panjang `device_event_id`), kolom `device_components.temperature_alerted_at` dan `humidity_alerted_at`. Event disimpan 365 hari (cleanup yang sudah ada). Event server juga disimpan sebagai baris (`device_event_id` dan payload `null`): `device.offline` dan `device.online` (dari transisi sweep/heartbeat JB-003, dalam transaksi yang sama), `environment.temperature_high`, `environment.humidity_high`. Cek suhu/kelembapan di server pada setiap telemetri: > 45 °C dua pembacaan valid berturut-turut (normal lagi < 40), > 80 % selama ≥ 60 menit (normal lagi < 75); perbandingan ketat, pembacaan `null` dilewati, jeda > 3 menit antar pembacaan valid memutus rangkaian, memakai jam server (`received_at`); tetap diklaim walau routing/Telegram mati. Baris detail pesan di `lib/event-catalogue.ts`, tanpa UID RFID atau digit PIN. File: `lib/event-catalogue.ts` (baru), `services/device-events.ts` (baru), `services/device-telemetry.ts`, `routes/device.ts`, `services/cleanup.ts`, `prisma/schema.prisma`, tes `services/device-events.test.ts` (baru, 23 tes database), `routes/device.test.ts`, `services/device-telemetry.test.ts`, `routes/device-connection.test.ts`. Dicek agent 30 Nov 2026: lint root lulus; typecheck dan build API lulus; `bun run test` API tanpa `TEST_DATABASE_URL` 160 lulus, 200 dilewati, 0 gagal; dengan `TEST_DATABASE_URL` ke `jagabox_test` 352 lulus, 0 gagal. Tiket JB-004 `done`.
- [x] Foto evidence (tiket JB-005, selesai 1 Des 2026; keputusan pemilik proyek 30 Nov 2026): `POST /api/v1/device/evidence` khusus ESP32-CAM (ESP32 Controller 403), satu foto per request, body JPEG mentah `image/jpeg`, header `X-Alarm-Reason` `PINTU`/`GUNCANG`/`AKSES`, `X-Capture-Id` (1–64 karakter `[0-9A-Za-z._:-]`, satu per alarm), `X-Photo-Sequence` 1–3, `X-Captured-At` opsional (tidak masuk akal → `null`). Urutan cek: skema header 422 → key 401/429/403 → 415 → 413 (> 300 KB lewat `Content-Length` atau saat dibaca) → 400 body kosong → 422 `fields.photo` (bukan JPEG utuh: marker awal/akhir dan ukuran dari header SOF, maks 4096 px) → 429 kuota 60 foto/jam per kamera → 503 `storage_unavailable` (ruang kosong < 1 GB). Body baru dibaca setelah cek key (beda dengan route JSON). Jawaban 204 untuk foto baru maupun ulang (board + `capture_id` + `sequence`). Penyimpanan: `EVIDENCE_DIR` wajib, absolut, tanpa default, hanya dibaca server API; saat start dibuat dengan mode 0700, dicek bisa ditulis, sisa `.incoming/*.part` dihapus; file 0600 dengan key `<yyyy>/<mm>/<uuid>.jpg` (bulan UTC `received_at`, uuid = id baris), tidak pernah dari klien. Migrasi `20261203000000_add_evidence_photos`: enum `alarm_reason` dan `notification_kind`, tabel `evidence_photos` (check panjang `capture_id`, `sequence` 1–3, ukuran ≤ 307200 byte, SHA-256, dimensi, pola `storage_key`), kolom `device_events.evidence_due_at` (+ partial index), `notification_deliveries.kind` dan `evidence_id` (`ON DELETE SET NULL`); `event_id` foto `ON DELETE SET NULL`. Tautan dua arah memakai jam server: foto ke alarm terbaru yang cocok dari brankas yang sama dalam 60 detik sebelumnya (maks 3 foto per event), alarm yang datang belakangan menautkan foto yang menunggu. Foto tetap dikirim ke Telegram walau tidak tertaut, dengan kategori menurut alasan (`door_forced` → `alarm.door_forced`, `shock` → `motion.unexpected`, `access_failed` → `access.denied`) dan mengikuti routing. Telegram `sendPhoto` (multipart, token hanya di URL), caption `📷 SmartSafe · <label> · photo <n>` + waktu WIB; baris foto atau file hilang → `failed` dengan kode baru `photo_unavailable` (tidak diulang). Upload gagal dideteksi server: alarm foto mengisi `evidence_due_at` = `received_at` + 60 detik; cek tiap 15 detik (di samping sweep Offline) mengklaim alarm yang lewat waktu, mencari foto dari 60 detik sebelum sampai 60 detik sesudah alarm, lalu hanya jika ESP32-CAM punya key aktif mencatat event server `camera.upload_failed` (Warning, di ESP32-CAM) dan mengantrekan kategori `camera.upload_failed` ("No photo arrived from the ESP32-CAM within 60 s of the alarm."). Retensi 90 hari menurut `received_at`: file lalu baris, folder bulan yang lebih tua dari retensi + 1 bulan dihapus (yatim). Diagnostics `GET /api/v1/settings/device-connection` kini memuat `last_photo_at` dan `last_photo_failed_at`. File: `lib/evidence-store.ts`, `lib/jpeg.ts`, `services/evidence.ts` (baru), `routes/device.ts`, `lib/request.ts`, `lib/env.ts`, `.env.example`, `lib/telegram.ts`, `lib/notification-messages.ts`, `lib/event-catalogue.ts`, `services/notifications.ts`, `services/device-events.ts`, `services/device-registry.ts`, `services/cleanup.ts`, `index.ts`, `prisma/schema.prisma`; tes `lib/evidence-store.test.ts`, `lib/jpeg.test.ts`, `services/evidence.test.ts` (baru), `routes/device.test.ts`, `lib/notifications.test.ts`, dan tes lain yang disesuaikan. Sesi sempat terputus (laptop mati) lalu dilanjutkan dari working tree; review lanjutan memperbaiki bug skema header yang membuang header `Authorization` (setiap upload akan mendapat 401). Dicek agent 1 Des 2026: lint root lulus; typecheck API lulus; build API lulus (411 modul); `bun run test` API tanpa `TEST_DATABASE_URL` 220 lulus, 223 dilewati, 0 gagal; dengan `TEST_DATABASE_URL` ke `jagabox_test` 434 lulus, 0 gagal. Tiket JB-005 `done`.
- [x] Sinkron PIN brankas, sisi API (tiket JB-006, selesai 1 Des 2026; keputusan pemilik proyek 1 Des 2026): `PUT /api/v1/settings/device-connection/safe-pin` khusus Master dengan body `{ pin, confirm_pin, current_password }`; `pin` dan `confirm_pin` harus tepat 6 digit, tiap digit 1–4. Urutan cek: skema 422 (sebelum cek session) → session/CSRF/role (Member 403) → `confirm_pin` beda 422 `fields.confirm_pin` (password tidak dicek, tidak dihitung limit) → limit password 429 (dipakai bersama route Device Key: 5 salah per 15 menit, refund bila benar) → password salah 422 → belum ada SmartSafe 409 `not_registered`. Jawaban 200 `{ safe_pin: { status, set_at, applied_at } }`, PIN tidak pernah dikembalikan. Server hanya menyimpan verifier: salt acak 16 byte baru setiap simpan + SHA-256(byte salt ‖ 6 digit ASCII), disegel secret box (AES-256-GCM, `NOTIFICATION_SECRET_KEY`, purpose `safe-pin-verifier`); vektor uji salt `000102…0f` + `123412` → `b7907980…6aa54d56d`. Versi config mulai 1 dan naik setiap simpan (simpan paralel dapat versi masing-masing); audit `device.safe_pin_set` hanya berisi `config_version`. `GET /api/v1/device/config` khusus ESP32 Controller (kamera 403): `{ config_version, safe_pin: { algorithm, salt, hash } | null }`; 503 `config_unavailable` bila verifier tidak bisa dibuka dengan key sekarang (Master harus menyimpan PIN lagi; ESP32 tetap memakai PIN terakhirnya). Heartbeat menjawab versi PIN untuk ESP32 Controller (0 bila belum ada PIN) dan selalu 0 untuk ESP32-CAM; `applied_config_version` ESP32 Controller disimpan, `config_applied_at` hanya berubah bila nilainya berubah; laporan kamera diabaikan. Status `GET /api/v1/settings/device-connection`: `safe_pin` khusus Master (`not_set`/`pending`/`applied`, `set_at`, `applied_at`) dan `diagnostics.pin_in_sync` untuk kedua role (`null` bila belum ada PIN). Revoke key ESP32 Controller menghapus versi terapan; Rotate tidak. Catatan jujur: 4.096 kombinasi, jadi pemegang verifier (flash ESP32, dump database + key, atau Device Key ESP32) bisa menebak PIN dengan cepat; kontrol sebenarnya: tidak ada PIN polos di server, pengiriman hanya ke key ESP32 lewat TLS, kartu RFID dulu, alarm setelah 3x gagal. Migrasi `20261204000000_add_safe_pin`: enum `safe_pin_algorithm`, tabel `safe_pins` (check versi 1–2147483647 dan pola `verifier_key_id`), kolom `device_components.applied_config_version` (check 0–2147483647) dan `config_applied_at`. File: `lib/safe-pin.ts`, `services/safe-pin.ts` (baru), `routes/device-connection.ts`, `routes/device.ts`, `services/device-registry.ts`, `services/device-telemetry.ts` (konstanta `CONFIG_VERSION` dihapus), `lib/audit.ts`, `index.ts`, `prisma/schema.prisma`; tes `lib/safe-pin.test.ts` (baru), `routes/device-connection.test.ts`, `routes/device.test.ts`, `services/device-telemetry.test.ts`, dan tes lain yang disesuaikan. Dicek agent 1 Des 2026: lint root lulus; typecheck API lulus; build API lulus (413 modul); `bun run test` API tanpa `TEST_DATABASE_URL` 244 lulus, 250 dilewati, 0 gagal; dengan `TEST_DATABASE_URL` ke `jagabox_test` 485 lulus, 0 gagal. Tiket JB-006 `done`.

### 3.2 Perlu verifikasi 🔍

- [x] API berjalan dan `GET /health` merespons `200` (uji singkat agent di port lain, 2 Nov 2026).
- [x] Migration di database dev pemilik proyek (`prisma migrate status`: up to date, 2 Nov 2026).
- [x] `master:create` dijalankan pemilik proyek di database dev (dilaporkan pemilik proyek, 2 Nov 2026).
- [x] Login, cookie, CSRF, logout, dan rate limit lewat HTTP sungguhan (agent, database sementara, 2 Nov 2026).
- [x] Pengiriman email sungguhan lewat Resend (dites pemilik proyek, 2 Nov 2026).
- [x] Migration `20261105000000_add_account_audit_log` sudah terapan di database staging (`prisma migrate status` ke staging, 25 Nov 2026: 4 migrasi terapan, termasuk `20261107000000_add_notifications`; dijalankan sendiri oleh pemilik proyek).
- [x] Jalankan `bun run db:migrate:deploy` untuk migration `20261105000000_add_account_audit_log` di database dev dan test (pemilik proyek, 25 Nov 2026).
- [x] Atribut `Secure` lewat HTTPS dan `TRUSTED_PROXY_IP_HEADER` di balik reverse proxy VPS. Dicek pemilik proyek di production, 3 Des 2026: cookie sesi `Secure`, dan audit log mencatat IP klien asli.
- [x] Terapkan migrasi `20261130000000_add_device_registry` (JB-002) di database dev dan test (pemilik proyek, 30 Nov 2026).
- [x] Terapkan migrasi `20261130000000_add_device_registry` di staging (pemilik proyek, 30 Nov 2026).
- [x] Jalankan tes API dengan `TEST_DATABASE_URL` ke `jagabox_test` yang sudah dimigrasi: 221 lulus, 0 gagal, termasuk 27 tes database device (30 Nov 2026). Tiket JB-002 `done`.
- [x] Terapkan migrasi `20261201000000_add_heartbeat_and_telemetry` (JB-003) di database dev dan test (pemilik proyek, 30 Nov 2026).
- [x] Jalankan tes API dengan `TEST_DATABASE_URL` ke `jagabox_test` yang sudah dimigrasi: 282 lulus, 0 gagal, termasuk 15 tes di `services/device-telemetry.test.ts` (30 Nov 2026). Tiket JB-003 `done`.
- [x] Terapkan migrasi `20261201000000_add_heartbeat_and_telemetry` di staging (pemilik proyek, 1 Des 2026).
- [x] Terapkan migrasi `20261202000000_add_device_events` (JB-004) di database dev dan test lokal: diterapkan agent dengan `db:migrate:deploy` atas izin eksplisit pemilik proyek, khusus untuk database lokal (`prisma migrate status`: 7 migrasi, up to date di `jagabox_dev` dan `jagabox_test`; 30 Nov 2026).
- [x] Jalankan tes API dengan `TEST_DATABASE_URL` ke `jagabox_test` yang sudah dimigrasi: 352 lulus, 0 gagal, termasuk 23 tes di `services/device-events.test.ts` (30 Nov 2026). Tiket JB-004 `done`.
- [x] Terapkan migrasi `20261202000000_add_device_events` di staging (pemilik proyek, 1 Des 2026).
- [x] Terapkan migrasi `20261203000000_add_evidence_photos` (JB-005) di database dev dan test lokal: diterapkan agent dengan `db:migrate:deploy` atas izin eksplisit pemilik proyek untuk tiket ini, khusus database lokal (`prisma migrate status`: 8 migrasi, up to date di `jagabox_dev` dan `jagabox_test`; dicatat 1 Des 2026)..
- [x] Jalankan tes API dengan `TEST_DATABASE_URL` ke `jagabox_test` yang sudah dimigrasi: 434 lulus, 0 gagal (1 Des 2026). Tiket JB-005 `done`.
- [x] Terapkan migrasi `20261203000000_add_evidence_photos` di staging (pemilik proyek, 1 Des 2026).
- [x] Terapkan migrasi `20261204000000_add_safe_pin` (JB-006) di database dev dan test lokal: diterapkan agent dengan `db:migrate:deploy` atas izin eksplisit pemilik proyek untuk tiket ini, khusus database lokal (`prisma migrate status`: 9 migrasi, up to date di `jagabox_dev` dan `jagabox_test`; 1 Des 2026).
- [x] Jalankan tes API dengan `TEST_DATABASE_URL` ke `jagabox_test` yang sudah dimigrasi: 485 lulus, 0 gagal (1 Des 2026). Tiket JB-006 `done`.
- [x] Terapkan migrasi `20261204000000_add_safe_pin` di staging (pemilik proyek, 1 Des 2026).
- [x] Tambahkan `EVIDENCE_DIR` ke `apps/api/.env` lokal sebelum `bun run dev:api` (pemilik proyek): path absolut di luar repo dan di luar folder yang disajikan web server, mis. di bawah `~/.local/share/jagabox/evidence`. Tanpa itu API menolak start. Sudah ada di `.env` lokal (dicek 7 Des 2026).
- [x] Tambahkan `EVIDENCE_DIR` ke env staging, dan saat deploy container: named volume `/var/lib/jagabox/evidence` yang hanya di-mount ke container API, tidak pernah disajikan reverse proxy, dan ikut backup bersama dump database (`deployment.md` bagian 5). Selesai lewat JB-010 (3 Des 2026): image API memakai `EVIDENCE_DIR=/var/lib/jagabox/evidence` di volume yang hanya di-mount ke container API dan tidak disajikan web/proxy; backup volume ini tetap item Backup production.

### 3.3 Belum dikerjakan — persiapan teknis

- [x] Pasang PostgreSQL 18 lokal di laptop.
- [x] Buat database dev dan `apps/api/.env` (dikerjakan pemilik proyek).
- [x] Pola tiga role (owner, migrate, app) untuk `jagabox_dev` didokumentasikan di `database.md` bagian 1.3. Diuji agent di cluster PostgreSQL 18 sementara (4 Nov 2026): migrasi sebagai role migrate, tabel dimiliki owner, role app tanpa `CREATE`, `migrate dev` lewat `SHADOW_DATABASE_URL`, dan 120 tes API lolos sebagai role app.
- [x] Arahkan `apps/api/.env` lokal ke `jagabox_dev` dengan role baru, lalu jalankan migrasi (pemilik proyek, 25 Nov 2026).
- [x] `tsconfig` untuk `apps/api/` dan setup `bun test`.
- [x] Konfigurasi env dengan validasi (server menolak jalan jika `DATABASE_URL`, `RESEND_API_KEY`, `NOTIFICATION_SECRET_KEY`, atau sejak JB-005 `EVIDENCE_DIR` tidak ada atau tidak valid) + `.env.example` berisi placeholder.
- [x] Bentuk error yang aman dan konsisten, tanpa mengulang nilai input.
- [x] Proxy `/api` di Vite dev server agar web dan API tetap satu origin.
- [x] Batas ukuran request (1 MB). Ditolak langsung oleh Bun, tanpa format error JSON; samakan batasnya di reverse proxy VPS.
- [x] Pembersihan berkala saat API menyala dan tiap 6 jam: session 30 hari setelah kedaluwarsa atau dicabut, kode recovery 1 hari setelah dibuat, pengiriman notifikasi yang selesai 90 hari setelah dibuat, telemetri 90 hari setelah diterima (JB-003), event perangkat 365 hari setelah diterima (JB-004), dan foto evidence 90 hari setelah diterima, file lalu barisnya (JB-005). Akun tidak pernah ikut dihapus.
- [x] Rate limit: login 5 percobaan per 15 menit per email + IP dan 20 per IP; ganti password 5 per 15 menit per pengguna; recovery 5 permintaan per jam per email dan per IP, jeda kirim ulang 60 detik, verifikasi 20 per 15 menit per IP.
- [x] Ganti password biasa membatalkan kode atau grant recovery yang masih berlaku.

### 3.3.1 Account implementation scope — requirements confirmed

- [x] Prisma setup in `apps/api/` (versi stabil 7.10.1, dikunci) and migrations.
- [x] `users` and `sessions` schema with constraints/indexes reviewed, including partial unique indexes for active email and the single Master.
- [x] One-time protected CLI command to create the single Master (`bun run master:create`).
- [x] Samakan batas web dengan backend: nama maksimal 100 karakter, password maksimal 128 karakter.
- [x] Hybrid login: HttpOnly Cookie for Web; Bearer opaque token for Expo (React Native).
- [x] Store only token hashes on the server.
- [x] Mobile token uses Android Keystore/iOS Keychain-backed secure storage (`expo-secure-store`, `apps/mobile/src/lib/token-storage.ts`; kode diperiksa 25 Nov 2026, belum diverifikasi di HP asli).
- [x] Server-side session validation, expiry/revocation, logout, and CSRF protection for cookie-authenticated state-changing requests.
- [x] First-login gate: sesi dengan `must_change_password` hanya bisa memakai `/auth/me`, `change-password`, dan logout.
- [x] Master-only account listing and Member creation.
- [x] Server-generated temporary Member password shown once, 24-hour expiry, and mandatory first-login password change.
- [x] Member read-only authorization enforced by backend.
- [x] Master-only Member soft-delete/deactivation; reject Master target and revoke sessions for deactivated Member.
- [x] Profile read/update and password-change contracts aligned with `settings-account-design-handoff.md`.
- [x] Tests for unauthenticated access, role boundaries, Master protection, deactivated account login, session revocation, and first-login password-change gate.

### 3.4 Belum dikerjakan — fitur ⏸️

| Fitur | Endpoint usulan (PROPOSAL) | Terblokir oleh |
|---|---|---|
| Data dashboard | `/api/v1/smartsafe/overview`, `telemetry/latest`, `telemetry/trend`, `events`, `evidence` | API selesai di JB-018 (3 Des 2026); layar web (JB-019 s/d JB-021) dan mobile (JB-022) selesai 3 Des 2026; tabel telemetri, event, dan foto sudah ada sejak JB-003, JB-004, dan JB-005 |
| Akses foto di aplikasi | `/api/v1/smartsafe/evidence` + akses file | API selesai di JB-018: `GET /evidence/{id}/file` (route proxy terotorisasi, ETag) dan `DELETE /evidence/{id}` khusus Master dengan audit `evidence.deleted`. Upload, penyimpanan, dan foto Telegram sudah ada sejak JB-005 |

---

## 4. Keputusan tim yang tertunda

Item bertanda **⏸️ menunggu persetujuan anggota tim**. Setelah disepakati, catat di `docs/system-design/` dan ubah statusnya dari TBD → CONFIRMED.

### 4.1 Akun & database — keputusan yang sudah disepakati

| # | Keputusan | Pilihan yang disepakati | Status |
|---|---|---|---|
| 1 | **Database** | PostgreSQL di VPS proyek, diakses lewat Prisma. Development memakai PostgreSQL lokal terpisah. | **CONFIRMED** |
| 2 | **Authentication/session** | Hybrid: Web menggunakan HTTPS + HttpOnly Cookie; Expo (React Native) menggunakan HTTPS + Bearer opaque token. Keduanya memakai server-side session di PostgreSQL. | **CONFIRMED** |
| 3 | Jumlah Master Account | Tepat satu Master per instalasi/workspace SmartSafe, dibuat lewat perintah CLI sekali jalan. Tidak ada endpoint publik. | **CONFIRMED** |
| 4 | Cara membuat Member | Server membuat password sementara, tampil sekali ke Master, berlaku 24 jam. Member wajib menggantinya saat login pertama lewat overlay di `/login`. | **CONFIRMED** |
| 5 | Penghapusan Member | Soft delete / deactivate; pertahankan riwayat dan audit yang diperlukan. Akun nonaktif disimpan tanpa pembersihan terjadwal (2 Nov 2026). Email-nya bisa dipakai lagi sebagai akun baru. | **CONFIRMED** |
| 6 | Hak akses Member | Read-only. Tidak dapat mengelola akun, mengubah konfigurasi, atau mengubah nama dan email. Boleh mengganti password sendiri kapan saja. | **CONFIRMED** |
| 7 | Email unik | Unik di antara akun aktif, jadi email akun nonaktif bisa dipakai lagi. Email hanya-baca sampai ada proses verifikasi. | **CONFIRMED** |
| 8 | Pemulihan password | Resend lewat HTTP API dari `no-reply@malp.web.id`. Kode berlaku 10 menit, 5 percobaan, kirim ulang setelah 60 detik. Maksimal 5 permintaan per jam per email dan per IP. Password baru diisi lewat overlay di `/forgot-password`, lalu semua session dicabut dan pengguna kembali ke `/login`. Grant berlaku 10 menit. Akun berpassword sementara tidak bisa memakai pemulihan, dan nama harus cocok dengan akun. | **CONFIRMED** |
| 9 | Session | 7 hari, atau 30 hari dengan Remember me, tanpa idle timeout. Aplikasi mobile selalu 30 hari dan tidak memakai cookie (5 Nov 2026). Login multi-perangkat boleh. Ganti password mencabut session lain. | **CONFIRMED** |
| 10 | Password | 12 sampai 128 karakter. | **CONFIRMED** |
| 11 | Cookie dan CSRF | `SameSite=Lax`, ditambah token CSRF di header. | **CONFIRMED** |
| 12 | Hosting | Web, API, dan PostgreSQL di satu VPS. Satu domain: web di `/`, API di `/api`. | **CONFIRMED** |
| 13 | Mobile dan struktur repo | Expo (React Native) sesuai persetujuan tim. Repo memakai `apps/web`, `apps/api`, dan `apps/mobile` sebagai Bun workspace dengan satu `bun.lock` di root. Tidak di-deploy ke VPS; dibuat lewat EAS. | **CONFIRMED** |

**Detail authentication yang masih perlu diputuskan:** token rotation.

**Catatan penting:** Bearer token mobile adalah opaque random token, bukan JWT. Server menyimpan hash token di tabel `sessions`. Token mobile harus disimpan melalui secure storage yang menggunakan Android Keystore/iOS Keychain, bukan AsyncStorage biasa.

### 4.2 Keputusan lain dari design docs

**P0 — keamanan & perilaku fisik**

- [x] Tabel alarm resmi: pintu dipaksa saat terkunci, guncangan MPU6050 > 0,35 g (nilai awal), atau 3x akses salah (kartu + PIN digabung). Tidak ada alarm suhu/kelembapan (tim hardware, 25 Nov 2026; `architecture.md` bagian 6.1).
- [x] Tombol fisik: keypad PIN (B1–B4) setelah kartu valid; firmware sekarang 4 digit, menjadi 6 digit diatur Master. Pintu ditutup = langsung terkunci; tidak ada tombol kunci.
- [x] `SHT31 125°C` = batas rentang operasi sensor, bukan aturan alarm.
- [x] Solenoid tanpa sensor posisi; status kunci hanya variabel software (keterbatasan, mikroswitch sebagai pengembangan).
- [x] Pemicu kamera: hanya saat alarm, 2–3 foto VGA, perintah UART `CAPTURE:...`. Foto di-upload ke API, server yang mengirim ke Telegram (pemilik proyek, 25 Nov 2026).
- [x] Alarm berbunyi terus sampai kartu atau PIN benar; hitungan akses salah di-reset saat akses benar; guncangan hanya memicu alarm saat terkunci; LED: merah terkunci, hijau terbuka, merah kedip alarm, kedip merah-hijau offline (25 Nov 2026).
- [x] PIN brankas: 6 digit (tombol 1–4), diatur Master dari web, disinkron ke ESP lewat heartbeat, dicek **di ESP** (tetap bisa dibuka saat offline; server tidak pernah mengirim "buka"). Diputuskan pemilik proyek 25 Nov 2026 (`architecture.md` bagian 6.1).
- [x] Implementasi PIN brankas sisi API: format data PIN, penyimpanan di server, route perangkat, dan migrasi (tiket JB-006, 1 Des 2026; Bagian 3.1). Migrasi di staging masih menunggu pemilik proyek (Bagian 3.2).
- [x] Layar web PIN brankas: bagian Safe PIN di Settings / Device Connection (tiket JB-011, 1 Des 2026; form Atur PIN dengan password Master, PIN tidak pernah ditampilkan lagi).
- [ ] Firmware masuk repo (JB-007, in-progress, 2 Des 2026): sketch ESP32 Controller ada di `firmware/esp32/` dan berhasil dikompilasi (belum di-flash); PIN dan UID dipindah ke `secrets.h` yang diabaikan Git, dengan `secrets.example.h` dan `firmware/README.md`. Sketch ESP32-CAM dari tim hardware masuk 3 Des 2026 di `firmware/esp32-cam/` (heartbeat dan upload foto ke API; belum dikompilasi atau di-flash oleh agent). Belum: TLS kamera mengikuti `firmware/TLS.md` (masih satu root ISRG X1 dan ada mode lab tanpa verifikasi), keputusan Arduino IDE atau PlatformIO, kompilasi dan flash kedua sketch, dan perbedaan perilaku dari `architecture.md` bagian 6.1 (daftarnya di log JB-007).
- [ ] Firmware ESP32 PIN (JB-008): ganti ke 6 digit, baca `config_version` dari jawaban heartbeat, ambil `GET /api/v1/device/config` bila berbeda dari versi yang disimpan, simpan salt + hash + versi di NVS. Bangun byte persis: salt hex didekode jadi 16 byte, lalu SHA-256 (mbedtls) atas 16 byte itu diikuti 6 digit ASCII; vektor uji salt `000102030405060708090a0b0c0d0e0f` + `123412` → `b7907980b8f62cf2abb80ed550638782d5fe34c3bf002042cb1031f6aa54d56d`. Bandingkan hash secara constant-time (semua 32 byte, bukan `memcmp`/`strcmp`). Selalu kirim `applied_config_version` (0 bila belum punya data PIN) dengan versi dari jawaban config, bukan dari jawaban heartbeat. Jangan pernah kembali ke PIN bawaan firmware karena `safe_pin: null` atau 503; tetap pakai PIN terakhir. Jangan pernah mencetak digit PIN lewat Serial. Disarankan flash encryption/NVS encryption (`api-contracts.md` bagian 4.2.3).
- [x] Notifikasi suhu/kelembapan dicek server dari telemetri: > 45 °C selama 2 pembacaan (normal lagi < 40 °C), > 80 % RH selama 1 jam (normal lagi < 75 %). Nilai awal, disesuaikan di brankas asli (25 Nov 2026). Diimplementasikan di tiket JB-004 (30 Nov 2026).
- [ ] ⏸️ Tombol keypad masih sering tidak terbaca (sedang dibenahi tim hardware; cek `INPUT_PULLUP` dan debounce).
- [x] Firmware kamera tidak lagi mengirim foto ke Telegram: sketch ESP32-CAM di `firmware/esp32-cam/` (3 Des 2026) mengunggah foto ke API dan tidak menyimpan Bot Token (dicek 7 Des 2026).
- [ ] Firmware ESP32-CAM (JB-008): upload satu foto per request ke `POST /api/v1/device/evidence` dengan key ESP32-CAM, body JPEG mentah `Content-Type: image/jpeg` (≤ 300 KB), header `X-Alarm-Reason` (`PINTU`/`GUNCANG`/`AKSES`, sama dengan perintah UART), `X-Capture-Id` satu per alarm (ULID, tetap unik setelah reboot dan flash ulang, karena foto dengan `capture_id` + urutan yang sama diabaikan), `X-Photo-Sequence` 1–3, dan `X-Captured-At` opsional setelah NTP. Aturan retry: 204 lanjut ke foto berikutnya; 400/413/415/422 buang; 401/429/5xx (termasuk 503)/jaringan simpan dan coba lagi dengan jeda bertambah serta `capture_id` dan urutan yang sama; 403 berarti key board salah. Foto yang tiba lebih dari 60 detik setelah alarm tetap disimpan dan dikirim, tetapi tidak tertaut dan server mungkin sudah mencatat `camera.upload_failed` (`api-contracts.md` bagian 4.2.2).
- [ ] Firmware ESP32 (JB-008): `event_id` harus ULID (atau ID lain yang unik per board) dan tetap unik setelah reboot dan flash ulang, karena event dengan `event_id` yang sudah ada diabaikan server. Aturan retry buffer event: 2xx hapus dari buffer; 400/413/415/422 buang; 401/429/5xx/jaringan simpan dan coba lagi dengan jeda bertambah; 403 berarti key board salah (`api-contracts.md` bagian 4.2.1).
- [x] Buka brankas dari aplikasi mobile **dihapus** oleh pemilik proyek (5 Nov 2026): kode keypad dan remote unlock tidak lagi masuk scope. Brankas hanya dibuka di tempat (RFID dan tombol).

**P1 — implementasi menyeluruh**

- [x] Transport ESP32/ESP32-CAM → API: HTTPS `POST` lewat Wi-Fi biasa, token per papan ditulis di `secrets.h` lalu di-flash (firmware Arduino). Diputuskan pemilik proyek 25 Nov 2026 (`docs/system-design/device-communication.md`).
- [x] Heartbeat 30 detik (Offline setelah 90 detik), telemetri 60 detik, NTP, antrean ±50 event saat offline, UART ke ESP32-CAM (25 Nov 2026).
- [x] Katalog event + severity, pemetaan ke notifikasi, format token `jbx_dev_…`, penghubung foto ke event (60 dtk), batas upload 300 KB × 3, polling 15 dtk, Stale 3 menit (pemilik proyek, 25 Nov 2026; `device-communication.md`).
- [x] Tambah kategori notifikasi ke-7 `alarm.door_forced` ("Safe forced open", default On) di kode, UI web, mobile, dan tes. Sekalian ganti label kategori `access.denied` dari "RFID access denied" menjadi "Access denied (3 failed attempts)" di kode, web, mobile, dan tes (karena hanya akses gagal ke-3 yang memberi notifikasi). Keduanya diputuskan 25 Nov 2026; dikerjakan 25 Nov 2026 (tiket JB-001): kategori ini paling atas di daftar routing, trigger rule web "Fixed alarm rule", label mobile Indonesia "Brankas dibuka paksa" dan "Akses ditolak (3x gagal)".
- [x] Handoff desain perlu direvisi desainer (catatan "perlu revisi desain" 25 Nov 2026 sudah ditambahkan di tiap file; desain tidak diubah): `settings-notifications` (baris ke-7 "Safe forced open" belum ada di Figma, label baru, `Fixed SHT31 threshold` jadi cek server), `camera-evidence` (foto hanya saat alarm, filter trigger, `Pending uploads`, tombol hapus Master, storage VPS), `alerts-events` (katalog dan severity Info/Warning/Critical, contoh event bukan katalog), `dashboard` dan `monitoring` (kartu/baris MPU6050 tanpa sumber data, status kunci software, state Stale tanpa desain). Pembaruan 3 Des 2026: untuk `dashboard`, `monitoring`, `alerts-events`, dan `camera-evidence` pemilik proyek (juga desainer) memutuskan Figma tidak direvisi; kode mengikuti keputusan di tiket JB-009. Yang masih menunggu revisi hanya `settings-notifications`. Selesai 3 Des 2026: `settings-notifications` juga diputuskan tanpa revisi Figma; teks trigger rule suhu/kelembapan, konektivitas, dan foto sekarang menyebut aturan server (catatan bertanggal di handoff).
- [x] Layar PIN brankas: bagian Safe PIN di halaman Settings / Device Connection (bukan tab ke-4); desain dan handoff tersedia 30 Nov 2026.
- [x] Field payload heartbeat dan telemetri serta bentuk route heartbeat (route sendiri `POST /api/v1/device/heartbeat`): diputuskan pemilik proyek 30 Nov 2026 (tiket JB-003, `api-contracts.md` bagian 4.1 dan 4.2).
- [x] Field payload event, skema tabel `device_events`, dan retensi event 365 hari: diputuskan pemilik proyek 30 Nov 2026 (tiket JB-004, `api-contracts.md` bagian 4.2.1, `database.md` bagian 2.5).
- [x] Field upload evidence, deteksi upload gagal oleh server, layout key file, dan `EVIDENCE_DIR`: diputuskan pemilik proyek 30 Nov 2026 (tiket JB-005, `api-contracts.md` bagian 4.2.2 dan 9, `database.md` bagian 2.7).
- [x] Detail PIN brankas: route `GET /api/v1/device/config`, format verifier (salt 16 byte + SHA-256), penyimpanan tersegel di server, dan password Master saat mengubah PIN: diputuskan pemilik proyek 1 Des 2026 (tiket JB-006, `device-communication.md` bagian 4.2 dan 10).
- [x] Deregister SmartSafe (selesai di JB-014, 3 Des 2026): diputuskan 30 Nov 2026 bahwa SmartSafe nanti bisa di-deregister lalu di-Register lagi dengan nomor berikutnya (mis. `JB-SAFE-0002`). Dibangun di JB-014.
- [x] Titik terbuka JB-003 diputuskan pemilik proyek 30 Nov 2026: kedua board memicu `device.connectivity` sendiri-sendiri (baris detail menyebut nama board); status disimpan di `device_components.connectivity`, jadi board `Belum terhubung` (tanpa key, belum pernah heartbeat, atau di-Revoke) tidak memicu "back online" (`device-communication.md` bagian 5).
- [x] File deploy JB-010 di repo selesai 2 Des 2026: `apps/api/Containerfile`, `apps/web/Containerfile`, `.github/workflows/images.yml`, dan `deploy/` (compose, Quadlet, env.example, runbook). Kedua image ter-build dengan Podman lokal dan stack compose lolos uji singkat (health, fallback SPA, migrasi, Master, login dengan cookie `Secure`).
- [x] Pemilik proyek: jalankan workflow Images dari `main` (Actions > Images > Run workflow), lalu deploy production di VPS mengikuti `deploy/README.md` (env file, migrasi sekali jalan, `master:create`, router Traefik publik, aturan skip WAF/bot untuk `/api/v1/device/*` di CDN). Selesai 3 Des 2026: production online lewat Quadlet, migrasi 9/9, Master dibuat, `/health` dan login Master lolos dari luar Tailscale.
- [x] Daftarkan SmartSafe di production lalu uji `GET /api/v1/device/whoami` dengan Device Key dari luar Tailscale: harus 200 tanpa halaman challenge (cek juga tidak ada custom rule lain yang memblokir). Dicek pemilik proyek, 3 Des 2026: 200, tanpa challenge.
- [x] Security review repo (3 Des 2026, `docs/system-design/security-review.md`): auth, sesi, CSRF, rate limit, otorisasi, Device Key, foto, rahasia di Git, dan container sesuai; header HSTS (1 tahun, host ini saja) dan `Permissions-Policy` ditambahkan di container web (dites dengan nginx lokal).
- [ ] Dari security review: 14 advisory dependensi (semuanya di tooling Prisma CLI/Expo/Metro, bukan jalur request API atau bundle web); perbaikannya butuh `bun update` dan `bun.lock` baru, jadi menunggu persetujuan pemilik proyek.
- [x] Dari security review: Content-Security-Policy di web (3 Des 2026). Font Inter di-host sendiri di `apps/web/public/fonts` (OFL), skrip tema dipindah ke `public/theme-init.js`, dan header CSP hanya mengizinkan origin sendiri. Dicek agent di nginx lokal dan Chromium headless: tidak ada pelanggaran. Dicek di browser production 3 Des 2026: header CSP ada, Console tanpa pelanggaran CSP, font Inter dari domain sendiri, foto bukti tampil. Dua peringatan `Permissions-Policy` (`private-aggregation`, `attribution-reporting`) bukan dari header kita.
- [ ] Cloudflare (pemilik proyek): SSL Full (strict), audit aturan WAF (aturan skip `/api/v1/device/*` tetap), dan `cloudflared` terbaru.
- [ ] Backup production: tentukan lokasi dan jadwal, dump PostgreSQL dan volume evidence di jendela waktu yang sama, lalu uji restore. Wajib sebelum ada data atau perangkat asli.
- [x] Deploy VPS dilanjutkan 2 Des 2026 sebagai tiket JB-010: image API + web di GHCR (`linux/amd64`), board terhubung ke deploy **production publik** (staging tetap hanya Tailscale), migrasi lewat container sekali jalan, file deploy generik di `deploy/`. Backup database diputuskan nanti, tapi wajib sebelum ada pengguna atau data asli. Selesai 3 Des 2026: production online dari image GHCR, migrasi lewat container sekali jalan, dan cek `whoami`, cookie, IP klien, serta TLS 1.2 lulus. Backup tetap item tersendiri (Backup production).
- [x] ~~Setelah deploy: beri tim hardware rantai sertifikat yang benar-benar disajikan hostname publik (CDN/tunnel di depan VPS), supaya firmware JB-008 menyimpan root CA yang tepat. Keputusan 3 Des 2026: bundle Mozilla FULL lewat `useBuiltinCACertBundle()`, core 3.3.12 atau lebih baru, TLS 1.2 ke atas, OTA (`device-communication.md` bagian 2, `firmware/TLS.md`). Item ini tetap terbuka sampai firmware lolos tes.~~ Tidak diperlukan lagi (7 Des 2026): firmware memakai CA bundle bawaan, bukan satu root yang disalin, jadi rantai sertifikat tidak perlu dikirim. Tes TLS di board tetap dilacak di item JB-008 di bawah, dan perbaikan TLS kamera di item JB-007.
- [x] Cek Minimum TLS Version di zona CDN: harus mengizinkan TLS 1.2. Diset 1.2 oleh pemilik proyek, 3 Des 2026.
- [x] Serah terima ke tim hardware (JB-010, 7 Des 2026): `firmware/TLS.md`, URL API, dan Device Key sudah diterima (dikirim lewat jalur privat). ESP32-CAM sudah terhubung ke production dan tampil di Device Connection.
- [ ] ESP32-CAM: ganti TLS ke `useBuiltinCACertBundle()` (sekarang hanya ISRG Root X1 lewat `setCACert`), hapus opsi `ALLOW_INSECURE_LAB` untuk build production (JB-008).
- [ ] JB-008: tes TLS dan pengukuran di kedua board (`firmware/TLS.md`): ukuran sketch terhadap slot OTA, pilihan partisi (ESP32-CAM jangan `huge_app` bila OTA), dan RAM internal ESP32-CAM saat kamera dan TLS berjalan bersamaan.
- [x] (catatan lama) Deploy VPS: domain, HTTPS, software reverse proxy, process manager API, env, backup PostgreSQL, migrasi Prisma produksi, **fallback SPA** (agar refresh `/monitoring` tidak 404). Fallback SPA dan image GHCR sudah ada di repo (JB-010); sisanya bagian pemilik proyek di VPS. Selesai 3 Des 2026 lewat JB-010: domain, HTTPS lewat CDN/tunnel dan reverse proxy, container API dan web (Quadlet/Compose), env, migrasi Prisma produksi, dan fallback SPA. Backup PostgreSQL tetap item Backup production.
- [x] Notifikasi Telegram: penyimpanan kredensial, katalog routing, format pesan, retry, dan arti status diputuskan pemilik proyek pada 7 Nov 2026 dan sudah diimplementasikan (Bagian 3.1). Discord di luar scope.
- [ ] ⏸️ Notifikasi yang masih terbuka: rotasi Bot Token (hanya penggantian manual lewat Configure Telegram). Pemetaan event ke kategori sudah diputuskan (`device-communication.md` bagian 3.1) dan ada di kode sejak JB-004.
- [x] Storage foto: disk/volume privat di VPS, ikut backup, 90 hari; Master dan Member bisa lihat, hanya Master menghapus (25 Nov 2026).
- [x] Cara API menyajikan foto ke web/mobile (tiket JB-009): route proxy terotorisasi untuk sesi yang valid, tanpa signed URL (diputuskan pemilik proyek 3 Des 2026; implementasinya di JB-009). Format key file sudah diputuskan dan diimplementasikan: `<yyyy>/<mm>/<uuid>.jpg` di `EVIDENCE_DIR` (JB-005).
- [x] Celah JB-005 ditutup (1 Des 2026): error disk saat membaca file foto selain file hilang (mis. `EACCES`, `EIO`) kini dihitung sebagai satu percobaan gagal dan diulang dengan jadwal dan batas yang sama seperti error Telegram yang bisa diulang (5 dtk, 30 dtk, 2 mnt), dengan `error_code` `photo_unavailable` selama menunggu; setelah percobaan terakhir menjadi `failed` dengan `photo_unavailable`. File hilang tetap langsung `failed` tanpa retry. Log hanya nama dan kode error, tanpa path (`services/notifications.ts`, `api-contracts.md` bagian 7.3–7.4). Tes baru: `lib/notifications.test.ts` (jadwal retry `photo_unavailable`) dan `services/evidence.test.ts` (gagal sekali lalu terkirim dengan `attempt_count` 2; gagal terus sampai `failed` setelah 4 percobaan dan tidak diklaim lagi). Dicek agent 1 Des 2026: lint root lulus; typecheck API lulus; `bun run test` API tanpa `TEST_DATABASE_URL` 221 lulus, 225 dilewati, 0 gagal; dengan `TEST_DATABASE_URL` ke `jagabox_test` 437 lulus, 0 gagal.

---

## 5. Repo, dokumentasi, dan tooling

### Selesai

- [x] Repo git terhubung ke `github.com/andyhap/JagaBox`.
- [x] Struktur monorepo: `apps/web`, `apps/api`, `apps/mobile`, satu `bun.lock` di root. Dokumen desain pindah ke `docs/design/` (2 Nov 2026).
- [x] Web dan API dites di browser setelah pindah ke `apps/` (dites pemilik proyek, 2 Nov 2026).
- [x] Lisensi MIT dengan pemegang hak cipta `JagaBoxDev`. `apps/mobile/LICENSE` tetap ada karena wajib untuk template Expo.
- [x] Log kegagalan di `apps/api/src/index.ts` (cleanup dan notification worker) kini mencatat `error.code` di samping `error.name`, mis. `PrismaClientKnownRequestError (P2010)`. Hanya nama dan kode pendek yang dicatat (kode yang bukan token pendek diabaikan); pesan, stack, dan meta tidak pernah dicatat. Helper `describeError` ada di `apps/api/src/lib/errors.ts`.
- [x] Repo punya `shell.nix` + `.envrc` (direnv) yang mengunci Bun 1.4.3 dan menyediakan engine Prisma dari nixpkgs. Cara pakainya ada di `AGENTS.md` bagian 5; Nix opsional, Bun versi yang sama boleh dipasang sendiri.
- [x] Persetujuan anggota tim atas lisensi MIT sebelum repo dibuka.
- [x] Proxy Vite bisa diarahkan ke API staging lewat `API_PROXY_TARGET` di `apps/web/.env.local`.
- [x] Workflow CI (lint, tes, build, migrasi) lolos di GitHub Actions pada branch `staging` (4 Nov 2026).
- [x] Koneksi database dipisah: API memakai `DATABASE_URL` (role aplikasi), Prisma CLI memakai `MIGRATION_DATABASE_URL` (role migrasi). Migrasi ke database staging dan tes di browser lolos dari laptop (dites pemilik proyek, 4 Nov 2026).
- [x] File deploy staging (`apps/api/Containerfile`, `.containerignore`, `deploy/staging/`) dihapus dari `main` pada 25 Nov 2026 dan disimpan sebagai cadangan di branch lokal `staging`; ditinjau lagi di pekerjaan berikutnya. Migrasi ke database staging (termasuk `add_account_audit_log` dan `add_notifications`) sudah terapan per 25 Nov 2026. Ditinjau 3 Des 2026: digantikan file deploy JB-010 (`deploy/`, image GHCR), branch lokal `staging` dihapus.
- [ ] Jika dokumen akan ditarik saat rilis, tentukan dulu sebelum repo dibuka: dokumen yang sudah publik tetap ada di riwayat Git.
- [x] `apps/mobile/` masuk Bun workspace; lockfile terpisah miliknya dihapus. Bundle Android lewat `expo export` dan `tsc` lolos di repo asli (agent, 2 Nov 2026).
- [x] Mobile: sidik jari/wajah hanya membuka sesi yang masih login; setelah logout wajib kata sandi. Kata sandi tidak lagi disimpan di HP, dan PIN HP tidak diterima (keputusan pemilik proyek, 5 Nov 2026). Perlu dites di HP asli.
- [x] Mobile: Member dengan kata sandi sementara langsung menggantinya di aplikasi (layar penuh dengan kata sandi sementara, kata sandi baru, konfirmasi, dan Keluar), tidak perlu lewat web lagi. Form sama dengan Settings > Ubah kata sandi. Setelah berhasil, aplikasi terbuka dan tawaran kunci biometrik muncul (6 Nov 2026). Perlu dites di HP asli.
- [x] Expo dev server di struktur workspace dibuka di HP Android lewat Expo Go (dites pemilik proyek).
- [x] Bundle iOS di struktur workspace lewat `expo export --platform ios` lolos (1.300 modul, agent, 7 Nov 2026). Belum dijalankan di iPhone atau simulator.
- [ ] Siapkan EAS Build: akun Expo, `eas build:configure` (membuat `apps/mobile/eas.json`), lalu build Android pertama (APK internal). Build iOS untuk iPhone asli butuh akun Apple Developer berbayar; build untuk iOS Simulator tidak.
- [x] Mobile: izin notifikasi tidak lagi diminta saat aplikasi dibuka (sebelum login). Izin diminta hanya saat pengguna menekan *Test notification*; kalau ditolak, pesan mengarahkan ke pengaturan ponsel. Notifikasi push dari server nanti meminta izin setelah login, dengan penjelasan dulu (7 Nov 2026). Perlu dicek di HP asli.
- [x] Lint mobile jalan lagi (7 Nov 2026): `apps/mobile/eslint.config.js` memakai `eslint-config-expo/flat` (dipasang dengan `expo install`, SDK 58). Versi React ditulis eksplisit karena deteksi otomatis `eslint-plugin-react` memakai API yang dihapus ESLint 10, dan aturan `import/namespace`/`named`/`default` dimatikan untuk TypeScript (sudah dicek `tsc`). Tujuh temuan lama diperbaiki: import ganda, import tak terpakai, dan setState di effect pada tab bar, Profile, dan Accounts. Script root `lint:mobile`, dan CI menjalankannya. Perilaku layar tidak berubah; perlu dicek di HP asli.
- [ ] 🔍 Mobile dengan data asli (tiket JB-022, 3 Des 2026): Dasbor (status, pembacaan dengan kartu Kunci, kejadian terbaru, komponen), Pemantauan (tren 24 jam rata-rata 5 menit, pembacaan dengan baris Kunci, Data lama/Offline), Peringatan & Kejadian (filter server tanpa angka di chip, cari ID `EVT-`, kelompok per hari, *Muat lagi*), Kamera & Bukti (foto asli dengan token, baris Upload gagal (24 jam), chip pemicu, hapus foto khusus Master dengan konfirmasi). Dicek agent: lint dan typecheck (kecuali satu error lama di `settings-screen.tsx` karena tipe rute lokal yang basi); belum dicoba di HP. Cek di HP: login Master dan Member, foto tampil, hapus foto, Member tanpa tombol hapus.
- [x] 🔍 Mobile: tab Pemantauan (Monitoring) dibuat dari data contoh `monitoring-design-handoff.md` (15 Nov 2026), menggantikan layar placeholder. Isinya: baris status perangkat di paling atas (status asli sejak 2 Des 2026, lihat item berikutnya), kartu tren suhu/kelembapan 24 jam (pilih seri, sentuh dan geser grafik untuk membaca sampel dengan getar halus, *Tampilkan terbaru*, dan pembaca layar bisa berpindah sampel lewat aksi naik/turun), pembacaan sensor, kondisi ESP32 dan ESP32-CAM (Tidak diketahui sampai ada heartbeat), dan aktuator. Grafik memakai `react-native-svg` 15.16.0 (dipasang dengan `expo install`, ada di Expo Go). Kedua seri memakai satu warna brand karena tampil di grafik terpisah; pasangan ungu dan hijau di web gagal cek palet dataviz. Teks badge memakai warna teks utama karena teks sekunder di atas latar badge hanya 4,04:1. Waktu pembaruan tidak ditampilkan karena belum ada sensor yang melapor. File: `apps/mobile/src/features/monitoring/`, route `src/app/monitoring.tsx`, ikon `speaker`/`lightbulb`. `tsc` dan `lint:mobile` lolos. Perlu dicek di HP asli, termasuk geser grafik di dalam halaman yang di-scroll. Diganti data asli di JB-022 (3 Des 2026); yang perlu dicek sekarang ada di item JB-022 di atas.
- [ ] 🔍 Mobile: Peringatan & Kejadian (log contoh per hari WIB, pencarian, filter, detail), Kamera & Bukti (galeri contoh, filter, detail, salin referensi, buka kejadian terkait), splash saat aplikasi dibuka, dan tampilan baru Lupa kata sandi dengan tombol kembali dan penghitung langkah (1 Des 2026, commit `2d1e36d`). Kejadian dan bukti masih data contoh sampai JB-009. File: `apps/mobile/src/features/alerts/`, `features/camera/`, `features/auth/forgot-password-screen.tsx`, `components/launch-splash.tsx`. Perlu dicek di HP asli. Pembaruan 3 Des 2026: Peringatan & Kejadian dan Kamera & Bukti sekarang memakai data asli (JB-022, lihat item di atas); yang tersisa dari item ini: splash dan tampilan Lupa kata sandi.
- [ ] 🔍 Mobile: status perangkat asli dari `GET /api/v1/settings/device-connection` di Dasbor, Pemantauan, dan Kamera (2 Des 2026), dipantau tiap 15 detik hanya di tab yang terbuka. Kalau permintaan gagal, status menjadi *Tidak diketahui*; ini berbeda dari web, yang menyimpan nilai terakhir. Avatar Dasbor memakai inisial pengguna. Lembar perangkat di Dasbor menampilkan pendaftaran, heartbeat, firmware, RSSI, dan Device Diagnostics dengan aturan dan teks yang sama dengan halaman Device Connection web (hanya baca). Atas permintaan pengembang mobile, tanpa frame Figma mobile: Settings > Koneksi perangkat (daftarkan brankas, Create/Rotate/Revoke Device Key, Atur PIN) dan Settings > Notifikasi (bot Telegram, pesan uji, rute), khusus Master, dengan teks dan aturan web. Nilai sensor, kejadian, dan bukti tetap contoh sampai JB-009. File: `apps/mobile/src/lib/device-connection.ts`. Audit di hari yang sama memperbaiki: jawaban 401 yang terlambat dari token lama mengeluarkan sesi baru, body respons yang macet tidak kena timeout, menempel kode "123 456" terpotong, nama Profil tidak ikut segar, dan tombol Batal biometrik selalu berbahasa Inggris. Perlu dicek di HP asli.
- [ ] 🔍 Mobile: Settings > Notifikasi membuka riwayat pengiriman Telegram dari `GET /api/v1/settings/notifications/deliveries`, untuk Master dan Member (14 Nov 2026). Isinya ringkasan 24 jam (Dikirim/Sampai/Gagal), daftar pesan terbaru dengan waktu WIB, status, dan alasan gagal, *Muat lagi* per 20 baris, tarik untuk memuat ulang, dan muat ulang otomatis tiap 10 detik selama ada pesan *Mengirim*. Pengaturan bot, pesan uji, dan routing ditambahkan 2 Des 2026 khusus Master (lihat item sebelumnya). File: `apps/mobile/src/features/settings/notifications-screen.tsx`, `notifications-service.ts`, `notification-labels.ts`, route `src/app/settings/notifications.tsx`. `bun run lint:mobile` lolos, dan `bunx tsc --noEmit` lolos selama `.expo/types/router.d.ts` tidak usang (dicek agent, 25 Nov 2026). File itu dibuat ulang oleh `expo start`; salinan lama dari sebelum route ini ada membuat `tsc` menolak `/settings/notifications`. Perlu dicek di HP asli.
- [x] `.gitignore` mengabaikan `.env` dan `.env.*` (kecuali `.env.example`), database lokal (`*.db`, `*.sqlite`, `*.sqlite3`), `.vercel`, dan `coverage`.
- [x] `README.md` berisi ringkasan proyek, daftar halaman, dan perintah menjalankan.
- [x] `PROJECT_STRUCTURE.md` mengikuti struktur terbaru.
- [x] Dokumen arahan disinkronkan dengan kondisi kode dan keputusan Account terbaru per 1 Nov 2026; status implementasi tetap dibedakan dari keputusan desain.
- [x] Handoff desain: path `frontend/` → root, `npm` → Bun (diperbaiki oleh pemilik proyek).
- [x] Script root: `dev`, `build`, `lint`, `test`, `preview`, plus `dev:api`, `dev:mobile`, `dev:landing`, `build:landing`, `test:api`, `test:landing`, dan `lint:mobile`; file `*.test.ts` dikecualikan dari build.
- [x] Pemindaian sebelum repo publik: tidak ada secret atau file `.env` di file maupun riwayat commit.

### Catatan

- [x] Email di metadata commit: diterima apa adanya oleh pemilik proyek (7 Nov 2026), tidak perlu ditindaklanjuti.
- [ ] ⚠️ Sebelum repo publik: akses file Figma harus dibatasi ke orang yang diundang.
- [ ] ⚠️ Teks Figma yang masih menyebut Laravel harus diganti netral ("backend") saat halaman berikutnya diimplementasikan. Kode saat ini sudah bersih dari kata Laravel.

---

## 6. Cara mengecek

```sh
# Frontend (dari root repo)
bun run build    # type-check + build
bun run lint     # ESLint
bun run test     # unit test (bun test)
bun run dev      # buka di browser untuk verifikasi manual 🔍

# Backend (butuh apps/api/.env, lihat apps/api/.env.example)
cd apps/api
bun run db:generate        # buat Prisma client setelah clone atau ganti schema
bun run db:migrate:deploy  # terapkan migration
bun run typecheck          # type-check API
bun run test               # unit test API; tes database (auth, akun, recovery, cleanup, notifikasi, perangkat, evidence) butuh TEST_DATABASE_URL (lihat README)
bun run dev                # API di http://localhost:3000

# Landing dan mobile (dari root repo)
bun run test:landing       # tes copy EN/ID dan link repository
bun run build:landing      # type-check + build landing
bun run lint:mobile        # ESLint mobile (eslint-config-expo)
cd apps/mobile && bunx tsc --noEmit   # type-check mobile
```

Saat memperbarui file ini: pindahkan item dari 🔍/⏸️ ke `[x]` hanya setelah benar-benar dicek atau disetujui, lalu perbarui tanggal di atas.
