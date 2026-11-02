# Settings — Account / Profile Design Handoff

## 1. Tujuan dan batas cakupan

Dokumen ini menjadi handoff implementasi untuk **halaman Settings pada tab Profile / Account saja** berdasarkan screenshot referensi yang tersedia.

Halaman ini mencakup tiga kelompok fungsi:

1. Profile information.
2. Manage accounts (Master dan Member).
3. Account security (change password dan sign out current session).

**Di luar cakupan dokumen ini:**

- Tab Notifications.
- Tab Device Connection.
- Desain ulang halaman Settings secara keseluruhan.
- Pengelolaan perangkat IoT atau konfigurasi koneksi perangkat.

Desain untuk tab lain masih dalam revisi dan tidak boleh dibuat berdasarkan asumsi dari dokumen ini.

## 2. Referensi desain

- Halaman: Settings
- Tab aktif: Profile
- Frame: Settings / Profile — Desktop
- Ukuran screenshot: `1440 × 1080 px`
- Referensi: `../reference/settings-profile-reference.png`
- Sumber desain: screenshot yang disediakan dalam repository.
- Figma node ID: belum dicantumkan; jangan mengarang node ID.

Screenshot adalah acuan visual. Nilai nama, email, akun, dan status yang tampak di dalamnya merupakan data contoh, bukan data yang boleh di-hardcode.

## 3. Konteks aplikasi dan batas implementasi

- Frontend web: React + TypeScript + Vite.
- Package manager: Bun.
- Backend: Bun + Elysia.
- Database: PostgreSQL di VPS proyek, diakses melalui Prisma (keputusan proyek yang telah disepakati).
- Aplikasi mobile direncanakan menggunakan React Native CLI.
- Web dan mobile menggunakan backend dan sistem identitas yang sama.
- Authentication menggunakan pendekatan hybrid:
  - Web: HTTPS + HttpOnly Cookie.
  - Mobile: HTTPS + `Authorization: Bearer <token>`.
  - Session dikelola server-side; token session mobile berupa opaque random token dan nilai hash-nya disimpan di server.

Handoff ini mendeskripsikan perilaku UI. Keberadaan endpoint atau fitur backend tidak boleh diasumsikan hanya karena disebut di dokumen ini.

## 4. Struktur halaman

Halaman mengikuti shell dashboard yang sudah digunakan halaman lain:

- Sidebar di sebelah kiri.
- Page header `Settings`.
- Supporting text: `Manage your profile and account security.`
- Account/device chip di kanan atas mengikuti komponen header yang sudah ada.
- Tab bar di bawah header:
  - Profile
  - Notifications
  - Device connection
- Konten tab Profile terdiri dari tiga card utama:
  1. Profile information.
  2. Manage accounts.
  3. Account security.
- Informational banner di bawah card Account security.
- Footer halaman.

Untuk implementasi handoff ini, tab Profile adalah satu-satunya tab yang perlu difungsikan. Tab Notifications dan Device connection tetap mengikuti status implementasi/desain proyek; jangan membuat isi atau perilaku baru untuk keduanya.

## 5. Profile information

### 5.1 Elemen visual

Card berjudul `Profile information` dengan supporting text:

`Update the information associated with your SmartSafe account.`

Isi card:

- Avatar berbentuk lingkaran yang menampilkan inisial nama.
- Nama pengguna.
- Supporting label yang mengidentifikasi akun saat ini.
- Field `FULL NAME`.
- Field `EMAIL ADDRESS`.
- Tombol `Save profile`.

Teks bantuan di bawah field:
- Full name: `Display name`
- Email address: screenshot menampilkan placeholder/sample helper text; jangan perlakukan sebagai nilai data.

### 5.2 Data dan perilaku

- Saat halaman dibuka, tampilkan data profil milik pengguna yang sedang terautentikasi.
- Nama dan email tidak boleh menggunakan data sample statis setelah integrasi backend.
- Full name dapat diedit oleh Master. Bagi Member, nama hanya-baca dan tombol `Save profile` disembunyikan.
- Email hanya-baca untuk semua role sampai proses verifikasi perubahan email tersedia.
- Klik `Save profile` mengirim perubahan yang valid.
- Tampilkan loading state saat penyimpanan berlangsung.
- Tampilkan konfirmasi sukses hanya setelah backend mengonfirmasi perubahan.
- Jika gagal, pertahankan input pengguna dan tampilkan pesan error yang aman serta relevan.
- Jika tidak ada perubahan, tombol dapat dinonaktifkan atau submit tidak menghasilkan request yang tidak perlu.

### 5.3 Validasi

- Full name wajib diisi dan tidak boleh hanya berisi whitespace.
- Terapkan batas panjang sesuai validasi backend; jangan menetapkan batas yang berbeda antara client dan server.
- Validasi email di bawah berlaku untuk form Add account, karena email profil masih hanya-baca.
- Email harus memiliki format valid.
- Backend menormalisasi email dengan trim dan huruf kecil.
- Email yang sudah digunakan akun aktif lain harus menghasilkan error konflik yang dapat dipahami pengguna.

### 5.4 Keadaan UI

- Initial/loading: profil sedang dimuat.
- Loaded/clean: data tampil tanpa perubahan.
- Dirty: ada perubahan lokal yang belum disimpan.
- Saving: request update sedang berjalan.
- Success: perubahan tersimpan.
- Validation error: input tidak valid.
- Network/server error: perubahan gagal; input tetap dipertahankan.

## 6. Manage accounts

### 6.1 Elemen visual

Card berjudul `Manage accounts` dengan supporting text:

`The master account can create or remove member accounts. The master account itself is protected.`

Isi card:

- Tombol `Add account`.
- Daftar akun dalam bentuk row.
- Setiap row menampilkan:
  - Avatar/inisial.
  - Nama akun.
  - Email dan status singkat.
  - Role badge.
  - Tombol `Remove` hanya pada akun Member.
- Master ditandai sebagai `MASTER · CURRENT`.
- Member ditandai sebagai `MEMBER`.

Catatan di bawah daftar pada screenshot menyatakan bahwa hanya akun member yang dapat dihapus dan account creation/deletion ditangani backend. Saat implementasi, sesuaikan penyebutan Laravel lama pada screenshot menjadi istilah netral seperti `backend`; proyek menggunakan Bun + Elysia.

### 6.2 Keputusan produk yang sudah dikonfirmasi

Keputusan berikut menjadi requirement implementasi:

| Area | Keputusan |
|---|---|
| Master account | Satu master account |
| Provisioning member | Master membuat akun dengan password sementara |
| Hak akses member | Read-only |
| Penghapusan member | Soft delete / deactivate |
| Master removal | Master tidak dapat dihapus melalui daftar akun |

Satu master account berlaku untuk satu ruang lingkup SmartSafe/workspace sesuai model produk. Jangan membuat endpoint publik untuk registrasi master. Master awal dibuat melalui perintah CLI sekali jalan yang terlindungi.

### 6.3 Add account

- Tombol `Add account` hanya tersedia untuk Master.
- Aksi membuka modal pembuatan Member, tanpa pindah halaman.
- Member baru dibuat oleh backend dengan role `member`.
- Backend membuat password sementara yang berlaku 24 jam. Member diwajibkan menggantinya saat login pertama.
- Setelah akun dibuat, modal menampilkan password sementara satu kali dengan tombol salin. Setelah modal ditutup, password tidak bisa dilihat lagi. Master menyerahkannya langsung ke Member.
- Jika password sementara kedaluwarsa, Master menonaktifkan akun lalu membuatnya lagi dengan email yang sama.
- Validasi email unik di antara akun aktif dilakukan oleh backend.
- Cegah pembuatan akun jika pengguna yang sedang login bukan Master.
- Desain visual modal Add account belum ditetapkan oleh screenshot ini. Implementasikan sesuai design system yang sudah ada, tanpa mengklaimnya sebagai desain Figma final.

### 6.4 Remove account

- Tombol `Remove` hanya ditampilkan untuk Member.
- Master tidak boleh menghapus dirinya sendiri.
- Aksi remove harus meminta konfirmasi sebelum dikirim.
- Aksi backend melakukan soft delete/deactivation, bukan hard delete.
- Akun yang dinonaktifkan tidak boleh login lagi.
- Riwayat aktivitas dan relasi data yang diperlukan untuk audit tidak boleh hilang akibat deactivation.
- Setelah backend sukses, perbarui daftar akun.
- Jika request gagal, jangan menghilangkan akun dari UI.

Teks konfirmasi harus menjelaskan bahwa akun akan dinonaktifkan dan tidak dapat login, bukan dihapus permanen.

### 6.5 Authorization

Authorization wajib ditegakkan di backend, bukan hanya dengan menyembunyikan tombol di frontend.

- Master: dapat melihat daftar akun, membuat Member, dan menonaktifkan Member.
- Member: read-only; tidak dapat mengelola akun. Card Manage accounts disembunyikan untuk Member.
- Member tidak boleh mengubah role atau privilege dirinya sendiri.
- Tidak ada operasi yang dapat menonaktifkan satu-satunya Master melalui endpoint pengelolaan Member.
- Semua endpoint account management harus memeriksa identitas dan role session aktif.

### 6.6 Keadaan UI

- Loading daftar akun.
- Daftar akun berhasil dimuat.
- Empty state jika belum ada Member.
- Add account sedang diproses.
- Add account sukses/gagal.
- Remove confirmation.
- Remove sedang diproses.
- Remove sukses/gagal.
- Access denied untuk pengguna non-Master.

Jangan menampilkan data akun yang dinonaktifkan sebagai akun aktif. Jika produk nantinya memerlukan daftar akun nonaktif atau reaktivasi, itu merupakan scope tambahan yang perlu disetujui.

## 7. Account security

### 7.1 Elemen visual

Card berjudul `Account security` dengan supporting text:

`Password and sign-in security for this account.`

Card berisi dua row:

**Password**
- Deskripsi: `Change the password used to sign in to SmartSafe.`
- Tombol `Change password`.

**Current session**
- Deskripsi: `Signed in on this device · session details are provided by the backend.`
- Tombol `Sign out`.

### 7.2 Change password

- Tombol `Change password` membuka modal di tengah layar dengan latar diredupkan, tanpa pindah halaman. Modal dibuka dengan klik, bukan hover.
- Master dan Member sama-sama dapat mengganti password kapan saja.
- Form berisi current password, new password, dan confirmation password, serta tombol Cancel dan Save.
- Current password harus diverifikasi backend.
- Password baru minimal 12 karakter.
- Confirmation harus cocok dengan password baru.
- Password baru disimpan menggunakan password hashing yang sesuai; plaintext tidak boleh disimpan atau dicatat ke log.
- Setelah perubahan berhasil, tampilkan feedback yang jelas.
- Setelah password berubah, semua session lain milik pengguna dicabut dan session saat ini tetap aktif.

Screenshot tidak memperlihatkan modal Change password. Dokumen ini menetapkan bentuk, perilaku, dan field-nya; tampilan mengikuti design system yang sudah ada.

Ganti password wajib saat login pertama memakai overlay terpisah di halaman `/login`, bukan modal ini. Lihat `docs/system-design/authentication.md` bagian 5.1.

### 7.3 Sign out current session

- Tombol `Sign out` mengakhiri session yang sedang digunakan.
- Web: backend mencabut session dan browser menghapus cookie session.
- Mobile: backend mencabut session dan aplikasi menghapus token dari secure storage.
- Setelah logout berhasil, arahkan pengguna ke halaman Login.
- Jangan hanya menghapus state frontend tanpa invalidasi session server.
- Jika request logout gagal karena jaringan, UI harus menangani kondisi tersebut dengan aman dan tidak mengklaim session server telah dicabut.

Row ini merepresentasikan current session. Screenshot tidak mendesain daftar semua perangkat/session; jangan menambahkan session manager multi-device ke halaman ini tanpa desain dan persetujuan terpisah.

## 8. Informational security banner

Di bawah card Account security terdapat banner dengan:

- Ikon informasi.
- Judul `Account security`.
- Copy yang pada screenshot menjelaskan bahwa profile, password, dan session actions terhubung ke authentication layer backend.

Copy lama pada screenshot menyebut Laravel. Untuk implementasi, gunakan copy netral, misalnya:

`Profile, password, and session actions are securely handled by the SmartSafe backend.`

Banner ini bersifat informasional; bukan indikator bahwa fitur sudah terhubung jika integrasi belum selesai.

## 9. API integration boundary

Endpoint di bawah adalah kebutuhan integrasi yang diusulkan untuk UI. Ini bukan klaim bahwa endpoint sudah tersedia atau kontraknya sudah final. Sinkronkan path dan payload dengan `docs/system-design/api-contracts.md` sebelum implementasi.

| Kebutuhan UI | Operasi API yang diperlukan |
|---|---|
| Load current profile | Read profile/current user |
| Save profile | Update current profile |
| List accounts | List accounts (Master only) |
| Add account | Create Member (Master only) |
| Remove account | Deactivate Member (Master only) |
| Change password | Change current user's password |
| Sign out | Revoke current session |

### 9.1 Client authentication

- Web menggunakan HTTPS dan HttpOnly Cookie. Browser mengirim cookie sesuai aturan cookie; request yang mengubah state harus menyertakan token CSRF di header.
- React Native CLI menggunakan HTTPS dan `Authorization: Bearer <opaque-session-token>`.
- Token mobile disimpan menggunakan secure storage yang memanfaatkan Android Keystore/iOS Keychain, bukan AsyncStorage biasa.
- Kedua client menggunakan user identity, session store, dan authorization rules yang sama di backend.
- Jangan mengirim session token melalui query string atau URL.
- Jangan menulis password, token, cookie, atau verification code ke log.

### 9.2 Error handling

UI minimal perlu menangani:
- `400` / `422`: input atau payload tidak valid.
- `401`: session tidak valid atau sudah berakhir; arahkan ke Login sesuai alur aplikasi.
- `403`: pengguna tidak memiliki hak akses.
- `404`: akun target tidak ditemukan atau tidak tersedia.
- `409`: konflik seperti email sudah digunakan.
- `429`: rate limit.
- `5xx` / network error: tampilkan pesan umum dan sediakan retry bila aman.

Jangan menampilkan stack trace atau detail internal backend kepada pengguna.

## 10. Visual implementation guidance

- Gunakan screenshot sebagai acuan komposisi, bukan sebagai background halaman.
- Pertahankan shell dashboard, sidebar, header, tab bar, card, spacing, typography, radius, dan warna yang telah digunakan komponen frontend.
- Gunakan komponen UI yang sudah ada di project; jangan menambahkan library styling baru hanya untuk meniru screenshot.
- Avatar dapat menggunakan inisial nama jika tidak ada avatar image.
- Role harus disampaikan melalui teks (`MASTER · CURRENT`, `MEMBER`), bukan warna saja.
- Tombol Remove menggunakan visual destructive yang konsisten dengan design system.
- Tombol Save profile dan Add account menggunakan primary action sesuai referensi.
- Jangan mengubah atau mendesain isi tab Notifications dan Device connection dalam pekerjaan ini.

## 11. Responsive behavior

Screenshot hanya menyediakan acuan desktop 1440 × 1080. Perilaku responsive berikut adalah requirement implementasi, bukan ukuran Figma yang telah dikonfirmasi:

- Pada tablet, card tetap tersusun vertikal dan field profile boleh berpindah ke layout satu kolom.
- Pada mobile web, sidebar mengikuti pola responsive/navigation yang sudah dipakai aplikasi.
- Field, tombol, dan account rows tidak boleh menyebabkan horizontal overflow.
- Tombol Remove tetap terasosiasi jelas dengan row Member yang benar.
- Modal/form Add account dan Change password harus dapat digunakan pada viewport sempit.
- Jangan membuat versi React Native dari screenshot web secara langsung; mobile native dapat menggunakan kontrak backend yang sama dengan UI native tersendiri.

## 12. Accessibility

- Setiap input memiliki label programatik.
- Semua aksi dapat dioperasikan dengan keyboard pada web.
- Fokus keyboard terlihat.
- Dialog konfirmasi dan form memiliki heading serta focus management yang sesuai.
- Status sukses/gagal diumumkan secara aksesibel.
- Role dan status akun tidak dibedakan melalui warna saja.
- Tombol icon-only, jika ada, memiliki accessible name.
- Jangan mengandalkan placeholder sebagai satu-satunya label input.

## 13. Acceptance criteria

### Profile information
- [ ] Profil berasal dari pengguna yang sedang login, bukan data hardcoded.
- [ ] Full name dapat diperbarui oleh Master; hanya-baca bagi Member.
- [ ] Email hanya-baca untuk semua role.
- [ ] Loading, success, validation, dan failure state ditangani.
- [ ] Perubahan tidak hilang dari input ketika request gagal.

### Manage accounts
- [ ] Master dapat melihat daftar akun.
- [ ] Master dapat membuat Member dengan password sementara yang tampil sekali.
- [ ] Member diwajibkan mengganti password sementara saat login pertama.
- [ ] Master dapat menonaktifkan Member melalui soft delete.
- [ ] Master tidak dapat dinonaktifkan melalui account list.
- [ ] Member tidak dapat membuat atau menonaktifkan akun.
- [ ] Authorization diperiksa backend.
- [ ] Daftar UI diperbarui hanya setelah operasi backend berhasil.

### Account security
- [ ] Change password terbuka sebagai modal tanpa pindah halaman.
- [ ] Change password memverifikasi password saat ini.
- [ ] Password baru minimal 12 karakter dan konfirmasi divalidasi.
- [ ] Password tidak pernah disimpan/log dalam plaintext.
- [ ] Sign out mencabut current session di backend.
- [ ] Cookie web atau token mobile dibersihkan setelah logout sukses.
- [ ] Pengguna diarahkan ke Login setelah logout sukses.

### General
- [ ] Tampilan mengikuti screenshot referensi dan design system yang ada.
- [ ] Halaman tidak memiliki horizontal overflow pada viewport sempit.
- [ ] Tab Notifications dan Device connection tidak diubah.
- [ ] Tidak ada klaim UI bahwa backend berhasil jika API belum mengonfirmasi.
- [ ] Tidak ada secret atau token yang terekspos di client/log.

## 14. Open questions / decisions still required

Hal berikut belum ditentukan oleh screenshot maupun keputusan yang telah dikonfirmasi. Jangan mengarang jawabannya saat implementasi:

1. Bagaimana proses verifikasi perubahan email?
2. Apakah avatar hanya inisial atau akan mendukung upload foto profil?
3. Apakah akun Member yang dinonaktifkan dapat diaktifkan kembali?

Batas panjang nama sudah ditetapkan: maksimal 100 karakter setelah trim.

Keputusan baru harus dicatat pada system-design yang relevan sebelum menjadi perilaku final.

## 15. Catatan untuk coding agent

Sebelum implementasi:

1. Baca root `AGENTS.md`.
2. Baca `docs/frontend.md` dan `docs/backend.md` sesuai area pekerjaan.
3. Baca `docs/system-design/architecture.md`, `database.md`, dan `api-contracts.md`.
4. Periksa implementasi frontend dan komponen yang sudah ada.
5. Cocokkan endpoint dengan kontrak API aktual; jangan menganggap tabel/endpoint yang diusulkan di handoff sudah dibuat.
6. Implementasikan hanya tab Profile / Account dalam scope dokumen ini.
7. Jangan membuat atau merevisi halaman Settings Notifications maupun Device Connection.
8. Jangan menambahkan dependency atau mengubah arsitektur tanpa alasan dan persetujuan.
9. Jalankan check yang relevan dan laporkan hasil aktualnya.
