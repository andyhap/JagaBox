# JagaBox Landing Page — Design Handoff

## 1. Referensi

- Figma file: **SmartSafe Dashboard — Desktop**.
- Figma page: `05 Landing Page`.
- Sumber brief: `landing-page-brief.md`.
- Frame Desktop: `JagaBox Landing / Desktop 1440` — node ID `214:3` — `1440 × 4970 px`.
- Frame Tablet: `JagaBox Landing / Tablet 768` — node ID `214:620` — `768 × 5769 px`.
- Frame Mobile: `JagaBox Landing / Mobile 390` — node ID `214:1233` — `390 × 7518 px`.
- Figma: [SmartSafe Dashboard — Desktop](https://www.figma.com/design/dY7HjncxRnpJky5C4LCD3X/SmartSafe-Dashboard--Desktop?node-id=214-2).
- Screenshot manual belum disertakan dalam arsip dokumentasi ini. Jika screenshot frame diperlukan untuk review implementasi, ekspor masing-masing frame dan simpan sebagai `../reference/landing-page-desktop-reference.png`, `../reference/landing-page-tablet-reference.png`, dan `../reference/landing-page-mobile-reference.png`.

Dokumen ini mencakup satu landing page dalam tiga breakpoint. Gunakan frame Figma terbaru sebagai acuan visual; jangan membuat tiga halaman/route terpisah hanya karena tersedia tiga frame.

## 2. Tujuan dan batas halaman

Landing page adalah halaman publik untuk memperkenalkan JagaBox/SmartSafe, menjelaskan cara kerja dan fitur, menunjukkan preview, serta mengarahkan pengunjung ke repository GitHub.

Halaman ini **bukan** dashboard aplikasi dan **bukan** halaman autentikasi.

Keputusan desain terbaru yang menggantikan bagian brief awal yang sudah tidak dipakai:

- Landing page menggunakan **light theme saja**. Jangan membuat dark theme, theme toggle, atau versi dark untuk halaman ini.
- Aksi eksternal utama hanya GitHub. CTA hero adalah `View project on GitHub ↗`; tombol navbar bertuliskan `GitHub ↗`.
- Tidak ada tombol `Sign in`, `Sign in to the dashboard`, atau `See the features`.
- Tidak ada tombol `Live demo — coming soon`.
- Navigasi `Features` tetap ada sebagai anchor ke section Features, bukan CTA kedua.
- URL repository GitHub belum ditetapkan di dokumen ini. Gunakan URL repository resmi yang diberikan pemilik proyek; jangan mengarang URL.

Section tim, kontak, atau kampus tidak termasuk scope saat ini.

## 3. Arah visual

Arah visual mengikuti versi light landing page dan bahasa visual Dashboard SmartSafe: canvas lavender sangat terang, permukaan putih, teks plum gelap, aksen lavender, bentuk membulat, whitespace luas, dan shadow lembut. Gunakan Inter.

### Warna acuan

| Peran | Nilai |
|---|---|
| Canvas utama | `#F7F5F8` |
| Surface/card | `#FFFFFF` |
| Soft surface | `#F1EDF5` |
| Brand primary | `#887BA6` |
| Deep plum | `#51475F` |
| Text utama | `#302D36` |
| Text sekunder | `#77727F` |
| Aksen preview biru | `#6E9FB9` |
| Aksen preview hangat | `#C39A5B` |
| Aksen status hijau | `#6F9B7D` |

Gunakan warna aksen tambahan terutama di mockup UI dan status; jangan mengubah keseluruhan identitas lavender.

### Card, panel, dan shadow

Desain terakhir mengikuti efek permukaan dari Dashboard utama. **Jangan memberi border tegas pada setiap card.** Gunakan fill putih dan shadow ungu keabu-abuan agar permukaan tampak terangkat lembut dari canvas.

- Soft shadow untuk navbar dan card konten: `DROP_SHADOW`, offset `0px 3px`, blur/radius `14px`, spread `-3px`, warna `rgba(73, 64, 84, 0.055)`.
- Raised shadow untuk panel preview Dashboard/fitur: `DROP_SHADOW`, offset `0px 6px`, blur/radius `24px`, spread `-5px`, warna `rgba(73, 64, 84, 0.075)`.
- Outer stroke/border card dihilangkan. Bila suatu komponen kecil memang memerlukan pemisah, gunakan garis sangat tipis dan hampir transparan; jangan mengganti shadow dengan outline kontras.
- Radius mengikuti frame Figma: umumnya 12–14px untuk card konten, 14px untuk preview, dan lebih besar untuk pill/navbar.
- Semua label di dalam tombol harus terpusat horizontal dan vertikal.

Preview produk di dalam frame diberi warna lebih hidup namun tetap lembut: lavender, biru muda, mint, dan warna hangat. Hindari area preview yang didominasi hitam/dark UI.

## 4. Urutan halaman

Urutan section yang harus dipertahankan:

1. Navbar.
2. Home / Hero.
3. About.
4. How it works.
5. Features.
6. Demo.
7. Tech stack.
8. FAQ.
9. Footer.

Pertahankan pemisah antar-section berupa garis horizontal yang sangat halus dan whitespace yang cukup. Jangan menambah section baru di luar brief.

## 5. Navbar

Navbar menggunakan permukaan putih, pill radius, dan soft shadow. Implementasikan sebagai navigasi halaman yang menempel di bagian atas saat scroll sesuai brief.

### Desktop — 1440

- Frame navbar sekitar `1080 × 58px`, posisi x=`180px`, y=`24px`.
- Brand mark dan wordmark `JagaBox` di kiri.
- Anchor: `Home`, `About`, `Features`, `Demo`, `Tech`, `FAQ`.
- Language selector: `EN / ID`.
- Tombol GitHub di kanan.

### Tablet — 768

- Frame navbar sekitar `680 × 58px`, posisi x=`44px`, y=`24px`.
- Brand mark dan wordmark di kiri.
- Menu yang terlihat: `About`, `Features`, `Demo`.
- Language selector `EN/ID` dan tombol GitHub di kanan.
- Jangan memaksakan semua item menu desktop hingga saling berhimpitan.

### Mobile — 390

- Frame navbar sekitar `358 × 52px`, posisi x=`16px`, y=`24px`.
- Brand mark dan wordmark di kiri.
- Language selector, tombol GitHub, dan tombol hamburger di kanan.
- Item navigasi desktop masuk ke menu hamburger. Implementasikan buka/tutup menu; pastikan seluruh kontrol tetap berada di dalam lebar viewport.

### Label navigasi

| EN | ID |
|---|---|
| Home | Beranda |
| About | Tentang |
| Features | Fitur |
| Demo | Demo |
| Tech | Teknologi |
| FAQ | FAQ |
| GitHub | GitHub |

Pemilih bahasa harus mengganti seluruh copy halaman. Default bahasa visual pada frame saat ini adalah Inggris. Copy Indonesia di brief dipakai untuk string yang tersedia; usulan terjemahan untuk copy tambahan diberi catatan pada bagian terkait.

## 6. Home / Hero

Hero memperkenalkan produk dengan headline besar, deskripsi singkat, satu CTA GitHub, status proyek, dan preview Dashboard.

### Copy

| Elemen | EN | ID |
|---|---|---|
| Eyebrow | `SMART SAFE MONITORING` | `PEMANTAUAN BRANKAS PINTAR` |
| Headline | `Know what happens to your safe, even when you are away.` | `Tahu apa yang terjadi pada brankasmu, bahkan saat kamu jauh.` |
| Description | `JagaBox watches the door, movement, temperature, and access attempts of a smart safe, records evidence photos, and alerts your Telegram group.` | `JagaBox memantau pintu, guncangan, suhu, dan percobaan akses pada brankas pintar, merekam foto bukti, dan memberi kabar ke grup Telegram.` |
| CTA | `View project on GitHub ↗` | `Lihat proyek di GitHub ↗` |
| Status | `In development · sample data shown` | `Dalam pengembangan · menampilkan data contoh` |
| Preview caption | `DASHBOARD PREVIEW / SAMPLE DATA` | `PRATINJAU DASHBOARD / DATA CONTOH` |

Terjemahan eyebrow, CTA, dan preview caption merupakan copy usulan karena tidak semuanya tercantum sebagai string final di brief; minta konfirmasi pemilik proyek sebelum mengunci copy ID.

### Layout per breakpoint

- Desktop: teks di kiri, preview Dashboard di kanan. Preview sekitar `520 × 330px`; headline sekitar `490px` lebar. CTA tunggal berada di bawah deskripsi.
- Tablet: headline dan teks di kiri, preview di kanan. Preview sekitar `340 × 250px`; pertahankan jarak vertikal antara headline, deskripsi, CTA, dan status.
- Mobile: susun teks terlebih dahulu, CTA dan status berikutnya, lalu preview di bawah. Preview sekitar `358 × 210px`; tidak boleh ada horizontal overflow.

Preview hero menampilkan chip `SAMPLE DATA`. Saat implementasi, gunakan screenshot statis Dashboard versi terang yang diekspor dari frame Dashboard; jangan memakai video/GIF. Mockup browser yang terlihat sekarang di Figma adalah placeholder vektor editable, bukan screenshot final.

## 7. About

Heading pada frame: `Why JagaBox`. Subtitle: `A regular safe stays silent. JagaBox adds visibility, evidence, and alerts.` (terjemahan Indonesia untuk subtitle ini belum ditetapkan di brief; usulan: `Brankas biasa tidak memberi kabar. JagaBox menambahkan pemantauan, bukti, dan notifikasi.`).

### Problem dan solution

| Bagian | EN | ID |
|---|---|---|
| Problem | `A regular safe stays silent. If someone forces it, moves it, or keeps trying the wrong card, you only find out later.` | `Brankas biasa diam saja. Kalau ada yang memaksa, memindahkan, atau terus mencoba kartu yang salah, kamu baru tahu belakangan.` |
| Solution | `JagaBox adds sensors and a camera to the safe, sends what it sees to a secure server, and shows it in one dashboard.` | `JagaBox menambahkan sensor dan kamera ke brankas, mengirim datanya ke server yang aman, dan menampilkannya di satu dashboard.` |

### Grid komponen

Tampilkan ikon/monogram, nama perangkat, dan fungsi. Jangan menggambar ulang sebagai diagram wiring.

| Komponen | EN | ID |
|---|---|---|
| ESP32 | Main controller | Pengendali utama |
| ESP32-CAM | Evidence photos | Foto bukti |
| RFID + button | Access to open the safe | Akses untuk membuka brankas |
| Reed switch | Door open or closed | Pintu terbuka atau tertutup |
| MPU6050 | Movement and shock | Gerakan dan guncangan |
| SHT31 | Temperature and humidity | Suhu dan kelembapan |
| Solenoid | Lock | Kunci |
| Buzzer | Local alarm | Alarm di tempat |

Catatan fixed rules: `Alarm rules are fixed by the project team and cannot be changed from the dashboard.` / `Aturan alarm ditetapkan tim proyek dan tidak bisa diubah dari dashboard.`

### Layout per breakpoint

- Desktop: Problem dan Solution berdampingan; grid perangkat 4 kolom × 2 baris.
- Tablet: Problem dan Solution berdampingan; grid perangkat 2 kolom × 4 baris.
- Mobile: Problem dan Solution ditumpuk; grid perangkat tetap 2 kolom agar item tetap ringkas.

## 8. How it works

Frame menggunakan heading `Four steps. One safer view.` dan subtitle `From local sensing to a notification your group can act on.`. Terjemahan usulan: `Empat langkah. Satu tampilan yang lebih aman.` dan `Dari sensor di brankas hingga notifikasi yang bisa ditindaklanjuti grupmu.`; minta konfirmasi pemilik proyek sebelum mengunci copy ID.

| # | Judul EN | Deskripsi EN | Judul ID | Deskripsi ID |
|---|---|---|---|---|
| 01 | `Sense` | `Sensors on the safe detect the door, movement, climate, and access.` | `Deteksi` | `Sensor di brankas membaca pintu, gerakan, suhu, dan akses.` |
| 02 | `Decide on the device` | `Fixed alarm rules run on the ESP32, so the local alarm works without the internet.` | `Putuskan di perangkat` | `Aturan alarm berjalan di ESP32, jadi alarm lokal tetap bekerja tanpa internet.` |
| 03 | `Record` | `The server stores readings, events, and evidence photos.` | `Catat` | `Server menyimpan pembacaan, event, dan foto bukti.` |
| 04 | `Notify` | `The dashboard shows it, and Telegram tells your group.` | `Kabari` | `Dashboard menampilkannya, dan Telegram memberi tahu grupmu.` |

Catatan di bawah langkah: `Steps 3 and 4 for device data are in development.` / `Langkah 3 dan 4 untuk data perangkat masih dalam pengembangan.`

### Layout per breakpoint

- Desktop: empat kartu dalam satu baris.
- Tablet: dua kolom × dua baris.
- Mobile: satu kolom vertikal, urutan 01 sampai 04 dipertahankan.

Jangan mengklaim alur server, pengiriman data perangkat, dan notifikasi event sudah aktif penuh hanya karena diagram empat langkah ditampilkan.

## 9. Features

Heading: `What JagaBox does` / `Apa yang dilakukan JagaBox`.

Subtitle EN: `One place to watch the safe, review what happened, and get alerted.` / ID dari brief: `Satu tempat untuk memantau brankas, memeriksa kejadian, dan menerima kabar.`

### Lima fitur utama

| # | Judul EN | Deskripsi EN | Status yang tampil | Layar preview |
|---|---|---|---|---|
| 01 | `Everything at a glance` | `Recent alerts, the device map, sensors and actuators, and the latest evidence in one view.` | `Available · sample data` | Dashboard |
| 02 | `Sensor readings` | `Current readings, temperature and humidity trends, actuator status, and device health.` | `Available · sample data` | Monitoring |
| 03 | `Every event, searchable` | `Search and filter by date, type, severity, and source.` | `Available · sample data` | Alerts & Events |
| 04 | `Evidence photos` | `Photos from the ESP32-CAM, linked to the event that triggered them.` | `Available · sample data` | Camera & Evidence |
| 05 | `Alerts in your group` | `One bot, one group, and an On/Off switch per event type, with delivery history.` | `Available (test messages) · device alerts in development` | Settings / Notifications |

Terjemahan deskripsi ID tersedia di `landing-page-brief.md`; pertahankan maknanya saat mengimplementasikan pemilih bahasa. Label status harus terlihat dan tidak hanya disampaikan dengan warna.

### Empat fitur ringkas

Di bawah lima fitur utama, frame menampilkan empat kartu ringkas tanpa screenshot besar:

| Fitur | Deskripsi EN | Status |
|---|---|---|
| `Master and Members` | `One Master manages the safe; Members get read-only access.` | `Available` |
| `Secure sign-in` | `Server-side sessions, required temporary-password changes, and email-code recovery.` | `Available` |
| `Light and dark` | `Follows your system, or pick one yourself.` | `Available` |
| `On your phone` | `Sign in with biometrics and check the safe on the go.` | `In development` |

**Catatan:** landing page itu sendiri tetap light-only dan tidak memiliki theme toggle. Kartu `Light and dark` adalah klaim fitur produk yang dipertahankan dari brief dan frame; jangan menambahkan dark mode ke landing page. Sebelum rilis publik, pastikan fitur aplikasi yang disebut `Available` memang sudah tersedia.

### Layout per breakpoint

- Desktop: lima fitur utama memakai pola zig-zag gambar/teks bergantian. Empat kartu ringkas ditempatkan dalam grid 2 × 2.
- Tablet: setiap fitur utama tampil sebagai baris preview dan teks berdampingan; empat kartu ringkas tetap grid 2 × 2.
- Mobile: preview berada di atas teks untuk setiap fitur. Kartu ringkas menjadi satu kolom sesuai frame mobile.

Gunakan screenshot statis untuk preview ketika aset tersedia. Figma saat ini berisi mockup vektor editable yang berfungsi sebagai placeholder. Jangan memakai satu screenshot generik untuk semua fitur; tiap preview harus memakai screenshot layar yang sesuai.

## 10. Demo

Heading: `A quick walkthrough` / `Tur singkat`.

Subtitle EN: `Four screens, from signing in to getting a Telegram alert.` / ID dari brief: `Empat layar, dari masuk sampai menerima kabar Telegram.`

Empat kartu demo:

| # | Layar | Deskripsi EN | Deskripsi ID |
|---|---|---|---|
| 01 | `Login` | `Sign in, with email recovery if you forget the password.` | `Masuk, dengan pemulihan lewat email kalau lupa password.` |
| 02 | `Dashboard` | `Check the safe at a glance.` | `Lihat kondisi brankas sekilas.` |
| 03 | `Camera & Evidence` | `Review events and evidence photos.` | `Periksa event dan foto bukti.` |
| 04 | `Notifications` | `Connect Telegram and send a test message.` | `Hubungkan Telegram dan kirim pesan uji.` |

- Desktop: empat kartu sejajar dalam satu baris.
- Tablet: grid 2 × 2.
- Mobile: satu kartu per baris.
- CTA `Live demo — coming soon` dari brief awal **sudah dihapus** pada desain final dan tidak boleh dibuat ulang.
- Empat preview demo pada Figma saat ini adalah mockup vektor editable. Ganti dengan screenshot statis final dari frame masing-masing ketika aset diekspor.

## 11. Tech stack

Heading: `Built with` / `Dibangun dengan`.

Tampilkan enam lapisan dengan badge teknologi:

| Lapisan | Badge |
|---|---|
| Web dashboard | `React`, `TypeScript`, `Vite` |
| Mobile app | `Expo`, `React Native` |
| API | `Bun`, `Elysia` |
| Database | `PostgreSQL`, `Prisma` |
| Device | `ESP32`, `ESP32-CAM` |
| Notifications | `Telegram Bot API` |

- Desktop: tiga kolom × dua baris.
- Tablet: dua kolom × tiga baris.
- Mobile: dua kolom × tiga baris; jaga badge agar tidak keluar dari card.

Daftar ini adalah teknologi yang ditampilkan pada frame/brief. Detail implementasi dan status penggunaan aktual tetap mengikuti dokumentasi engineering proyek.

## 12. FAQ

Gunakan pola accordion: pertanyaan selalu terlihat dan jawaban dibuka saat dipilih. Pada frame, pertanyaan pertama tampak terbuka sebagai contoh state. Implementasikan kontrol keyboard dan state `aria-expanded` yang sesuai.

| Pertanyaan EN | Jawaban EN | Pertanyaan ID | Jawaban ID |
|---|---|---|---|
| `Can I open the safe from the dashboard?` | `No. It only opens at the safe, with a valid RFID card or the button. This is on purpose.` | `Bisakah membuka brankas dari dashboard?` | `Tidak. Brankas hanya bisa dibuka di tempat, dengan kartu RFID yang sah atau tombol. Ini disengaja.` |
| `Does the alarm work without the internet?` | `Yes. The alarm rules run on the device itself.` | `Apakah alarm tetap jalan tanpa internet?` | `Ya. Aturan alarm berjalan di perangkat itu sendiri.` |
| `Who can change the settings?` | `The Master account. Member accounts can only view.` | `Siapa yang bisa mengubah pengaturan?` | `Akun Master. Akun Member hanya bisa melihat.` |
| `Where do the alerts go?` | `To one Telegram group chosen by the Master.` | `Ke mana notifikasinya dikirim?` | `Ke satu grup Telegram yang dipilih Master.` |
| `Is the data on the dashboard real?` | `Not yet. The screens show sample data until the device is connected.` | `Apakah data di dashboard sudah asli?` | `Belum. Layar menampilkan data contoh sampai perangkat terhubung.` |
| `Is there a mobile app?` | `Yes, for Android and iOS. It is still in development.` | `Ada aplikasi mobile?` | `Ada, untuk Android dan iOS. Masih dalam pengembangan.` |

### Layout per breakpoint

- Desktop: heading/intro berada di kolom kiri dan daftar pertanyaan di kanan.
- Tablet: heading di atas dan daftar FAQ melebar di bawahnya.
- Mobile: heading dan daftar pertanyaan satu kolom.

## 13. Footer

- Brand mark dan wordmark `JagaBox`.
- Tagline EN: `Smart safe monitoring with a web dashboard, a mobile app, and Telegram alerts.`
- Tagline ID: `Pemantauan brankas pintar dengan dashboard web, aplikasi mobile, dan notifikasi Telegram.`
- Link: `GitHub ↗` dan `MIT License`.
- Status: `IN DEVELOPMENT` / `DALAM PENGEMBANGAN`.
- Copyright: `© 2026 JagaBox · SmartSafe project`.

URL GitHub harus memakai repository resmi yang ditentukan pemilik proyek. Link MIT License mengarah ke file lisensi repository bila tersedia.

## 14. Responsivitas dan ukuran

Gunakan tiga frame Figma sebagai target uji visual utama. Implementasi harus tetap responsif pada lebar di antara ukuran tersebut dan tidak hanya mengunci layout ke tiga lebar frame.

| Breakpoint acuan | Frame | Content width / margin | Pola utama |
|---|---|---|---|
| Desktop | `1440px` | sekitar `1080px`, margin kiri/kanan `180px` | hero dua kolom; About 2 kolom + grid perangkat 4 kolom; How it works 4 kolom; Features zig-zag; Demo 4 kolom; Tech 3 kolom; FAQ dua area |
| Tablet | `768px` | sekitar `680px`, margin kiri/kanan `44px` | hero dua kolom; About 2 kolom + perangkat 2 kolom; How it works 2 × 2; Features preview/teks berdampingan; Demo 2 × 2; Tech 2 kolom; FAQ satu area |
| Mobile | `390px` | sekitar `358px`, margin kiri/kanan `16px` | satu kolom untuk section; About cards ditumpuk; grid perangkat 2 kolom; How it works vertikal; Features preview di atas teks; Demo satu per baris; Tech 2 kolom; FAQ satu kolom |

Aturan tambahan:

- Pertahankan urutan section pada semua ukuran.
- Jangan ada horizontal overflow, terutama pada navbar, CTA, tech badges, dan kartu preview.
- Ukuran font/line-height harus mengikuti ruang yang tersedia; jangan mengecilkan seluruh desktop layout secara proporsional untuk mobile.
- Gambar preview menggunakan `object-fit` dan rasio yang sesuai; jangan merusak rasio screenshot.
- Tombol dan kontrol tetap memiliki target sentuh yang memadai pada mobile.

## 15. Aset screenshot dan preview

Brief meminta preview fitur memakai screenshot statis, bukan GIF atau video. Mockup browser/dashboard yang saat ini terlihat pada frame Figma adalah **placeholder vektor editable** untuk menunjukkan posisi dan komposisi preview. Itu bukan aset screenshot produk final.

Aset screenshot yang perlu diekspor/dipersiapkan:

| Area | Screenshot |
|---|---|
| Hero | Dashboard versi terang |
| Feature 01 | Dashboard versi terang |
| Feature 02 | Monitoring |
| Feature 03 | Alerts & Events |
| Feature 04 | Camera & Evidence |
| Feature 05 | Settings / Notifications |
| Demo 01 | Login |
| Demo 02 | Dashboard |
| Demo 03 | Camera & Evidence |
| Demo 04 | Settings / Notifications |

Gunakan screenshot Settings Account hanya jika diperlukan untuk menunjukkan fitur Master dan Members; kartu ringkas saat ini tidak memiliki preview besar.

Saat mengambil screenshot:

- Gunakan data dummy yang konsisten; jangan tampilkan nama, email, Bot Token, Chat ID, atau data pribadi/rahasia nyata.
- Notifications harus menyamarkan Bot Token dan Chat ID. Gunakan akun/grup contoh.
- Hilangkan DevTools, bookmark bar, tab lain, dan notifikasi sistem.
- Untuk website ini gunakan screenshot versi terang. Jangan ekspor atau menambahkan dark-theme landing asset.
- Jangan menganggap mockup Figma sebagai data live. Beri label `Sample data` pada preview yang berisi nilai contoh.

## 16. Perilaku dan batas implementasi

- Navbar links melakukan scroll/anchor ke section yang sesuai. Navbar tetap dapat diakses saat scroll.
- Language selector mengganti seluruh copy EN/ID, bukan hanya label navbar.
- Tombol hamburger membuka/menutup navigasi pada mobile.
- GitHub di navbar, hero, dan footer mengarah ke repository resmi. Tidak ada link dashboard/login dari landing page.
- FAQ accordion berfungsi dan dapat dioperasikan dengan keyboard.
- Preview layar memakai gambar statis final jika sudah diekspor; tidak menggunakan video/GIF.
- Landing page tidak memiliki autentikasi, dashboard route, form sign-in, atau CTA `See the features`.
- Tidak ada dark mode atau theme toggle pada landing page.
- Data sensor, event, status, dan evidence dalam screenshot merupakan contoh kecuali dibuktikan sebagai data nyata oleh backend.
- Jangan mengklaim integrasi data perangkat, kamera, atau notifikasi sudah sepenuhnya tersedia bila status produk masih dalam pengembangan.

## 17. Implementasi dan validasi

- Implementasikan landing page sebagai halaman publik di aplikasi web yang sudah ada. Jangan membuat aplikasi/repository baru.
- Gunakan React + TypeScript + Vite dan konfigurasi package manager Bun yang sudah ada di repository.
- Ikuti `AGENTS.md`, `docs/frontend.md`, dan dokumentasi engineering terkait. Jangan mengubah halaman Dashboard, Monitoring, Settings, Login, atau halaman lain sebagai bagian dari scope handoff ini.
- Bangun elemen halaman dari komponen React/CSS yang dapat diakses; jangan memakai screenshot penuh sebagai background untuk menggantikan UI halaman.
- Jalankan `bun run build` dan `bun run lint` dari root repository.
- Uji tampilan pada 1440px, 768px, dan 390px; periksa juga lebar antara breakpoint, keyboard navigation, anchor links, language switch, menu mobile, dan FAQ accordion.
- Bandingkan browser dengan ekspor frame Figma terbaru. Jangan mengklaim validasi visual lulus jika belum benar-benar membandingkan hasil.

## 18. Catatan untuk coding agent

1. Baca root `AGENTS.md` terlebih dahulu.
2. Baca handoff ini secara penuh sebelum membuat komponen.
3. Implementasikan hanya landing page publik JagaBox.
4. Pertahankan keputusan final: light-only dan GitHub-only; jangan menghidupkan kembali CTA Sign in, See the features, atau Live demo.
5. Jangan mengubah layout Figma atau halaman produk lain saat mengimplementasikan landing page.
6. Jangan menambahkan section tim/kontak/kampus tanpa brief baru dari pemilik proyek.
7. Jika screenshot final belum tersedia, pertahankan placeholder yang jelas dan laporkan aset yang masih dibutuhkan; jangan mengklaim mockup vektor sebagai screenshot produk.
8. Laporkan file yang diubah, hasil build/lint, breakpoint yang diuji, dan keterbatasan yang belum selesai.
