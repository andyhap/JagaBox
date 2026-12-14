# JagaBox Landing Page — Design Handoff

## 1. Referensi

- Figma file: **SmartSafe Dashboard — Desktop**.
- Figma page: `05 Landing Page`.
- Brief awal tidak disimpan di repository. Semua copy EN/ID yang dipakai sudah dicatat di dokumen ini.
- Frame Desktop: `JagaBox Landing / Desktop 1440` — node ID `214:3` — `1440 × 4970 px`.
- Frame Tablet: `JagaBox Landing / Tablet 768` — node ID `214:620` — `768 × 5769 px`.
- Frame Mobile: `JagaBox Landing / Mobile 390` — node ID `214:1233` — `390 × 7518 px`.
- Figma: [SmartSafe Dashboard — Desktop](https://www.figma.com/design/dY7HjncxRnpJky5C4LCD3X/SmartSafe-Dashboard--Desktop?node-id=214-2).
- Referensi frame (ekspor penuh tiap breakpoint): `../reference/landing-page-desktop-reference.png` (1440 × 4970), `../reference/landing-page-tablet-reference.png` (768 × 5769), dan `../reference/landing-page-mobile-reference.png` (390 × 7518).
- Logo bulat berhuruf `J` dan mockup browser/dashboard di frame adalah placeholder. Lihat bagian 5 untuk logo dan bagian 15 untuk preview.

Dokumen ini mencakup satu landing page dalam tiga breakpoint. Gunakan frame Figma terbaru sebagai acuan visual; jangan membuat tiga halaman/route terpisah hanya karena tersedia tiga frame.

## 2. Tujuan dan batas halaman

Landing page adalah halaman publik untuk memperkenalkan JagaBox/SmartSafe, menjelaskan cara kerja dan fitur, menunjukkan preview, serta mengarahkan pengunjung ke repository GitHub.

Halaman ini **bukan** dashboard aplikasi dan **bukan** halaman autentikasi.

Keputusan desain terbaru yang menggantikan bagian brief awal yang sudah tidak dipakai:

- Landing page punya **tema terang dan gelap**. Keputusan pemilik proyek (9 Nov 2026), menggantikan keputusan awal "light theme saja": warna gelap sama dengan dark mode Dashboard, dan tombol tema ada di navbar. Lihat "Tema gelap" di bagian 3.
- Aksi eksternal utama hanya GitHub. CTA hero adalah `View project on GitHub`; tombol navbar bertuliskan `GitHub`. Keputusan pemilik proyek (8 Nov 2026): panah `↗` di frame diganti logo GitHub (vektor Simple Icons) yang mengikuti warna teks tombol, diletakkan di kiri label. Hal yang sama berlaku untuk link GitHub di footer.
- Tidak ada tombol `Sign in`, `Sign in to the dashboard`, atau `See the features`.
- Tidak ada tombol `Live demo — coming soon`.
- Navigasi `Features` tetap ada sebagai anchor ke section Features, bukan CTA kedua.
- URL repository GitHub belum ada, karena repository masih privat. Keputusan pemilik proyek (7 Nov 2026): tombol tetap dibuat sesuai desain. URL disimpan di **satu konstanta** kode landing. Selama konstanta itu kosong, semua tombol dan link GitHub (navbar, hero, footer, dan link `MIT License`) tampil tetapi tidak bisa diklik (`aria-disabled`), dengan keterangan `Repository coming soon` / `Repository segera tersedia`. Setelah repository publik, pemilik proyek mengisi konstanta itu dan semua link aktif. Jangan mengarang URL atau memakai `#` sebagai link.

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

### Tema gelap

Keputusan pemilik proyek (9 Nov 2026). Tidak ada frame Figma untuk versi gelap, jadi warnanya **sama dengan dark mode Dashboard** (`apps/web/src/index.css`, `:root[data-theme='dark']`): canvas `#16141A`, surface `#211E27`, soft surface `#2C2834`, brand `#A597C4`, deep plum `#D8CFE8`, teks `#ECE8F1` / `#AAA3B5`, shadow hitam lembut. Tombol utama memakai isian `#6C5F86` agar teks putih tetap kontras. Logo memakai versi berlatar lavender (`logo-with-bg.svg`); di landing latarnya berupa lingkaran (3 Des 2026, lihat bagian 5).

- Tombol tema (ikon matahari yang berubah jadi bulan) ada di navbar, di sebelah tombol bahasa.
- Pilihan tema diingat di browser pengunjung. Tanpa pilihan tersimpan, tema mengikuti pengaturan sistem, dan dipasang sebelum halaman digambar sehingga tidak ada kedipan terang.
- **Animasi ganti tema:** lingkaran yang **melebar dari tengah atas** layar (bukan dari pojok kiri seperti Dashboard). Ke gelap, tampilan gelap tumbuh dari titik itu; ke terang, tampilan gelap menyusut kembali ke titik itu. Durasi 0,9 detik. Tanpa animasi bila browser tidak mendukung View Transitions atau pengunjung memilih mengurangi animasi.
- Di HP (< 640px) tombol GitHub di navbar menjadi tombol bulat berisi logo saja agar semua kontrol muat; labelnya tetap terbaca pembaca layar.

### Card, panel, dan shadow

Desain terakhir mengikuti efek permukaan dari Dashboard utama. **Jangan memberi border tegas pada setiap card.** Gunakan fill putih dan shadow ungu keabu-abuan agar permukaan tampak terangkat lembut dari canvas.

Nilai shadow mengikuti token Dashboard (`apps/web/src/index.css`, tema terang), keputusan pemilik proyek 7 Nov 2026. Nilai di Figma (blur 14/24px dengan spread negatif) tidak dipakai.

- Soft shadow untuk navbar dan card konten: `0 3px 7px rgba(73, 64, 84, 0.05)`, sama dengan `--shadow-soft`.
- Raised shadow untuk panel preview Dashboard/fitur: `0 6px 12px rgba(73, 64, 84, 0.08)`, sama dengan `--shadow-panel`.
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

Pertahankan pemisah antar-section berupa garis horizontal yang sangat halus dan whitespace yang cukup. Jangan menambah section baru di luar dokumen ini.

Label kecil di atas heading setiap section:

| EN | ID (usulan) |
|---|---|
| `ABOUT` | `TENTANG` |
| `HOW IT WORKS` | `CARA KERJA` |
| `FEATURES` | `FITUR` |
| `DEMO` | `DEMO` |
| `TECH STACK` | `TEKNOLOGI` |
| `FAQ` | `FAQ` |

## 5. Navbar

Navbar menggunakan permukaan putih, pill radius, dan soft shadow. Navbar menempel di bagian atas saat halaman di-scroll.

Brand mark memakai **logo asli JagaBox**, bukan lingkaran berhuruf `J` dari frame. Logo yang sama dipakai di footer, dan teks `JagaBox` tetap ditulis di sebelahnya. Jangan merujuk langsung ke folder `apps/web`.

Keputusan pemilik proyek 3 Des 2026: **khusus landing**, logo diganti versi baru dari pemilik: ikon JB **tanpa tulisan** `JagaBox` di bawahnya, plum `#51475F` dan abu gelap `#332C2B`; `logo.svg` sekitar 173 KB dan `logo-with-bg.svg` sekitar 74 KB (sebelumnya ±330 KB per file). Tema gelap memakai versi berlatar **lingkaran** lavender `#E6DFF0` (`logo-with-bg.svg`). Kedua file disiapkan pemilik proyek. Dashboard (`apps/web`) tetap memakai logo lama.

Keputusan pemilik proyek 2 Des 2026, diubah 3 Des 2026: setelah halaman di-scroll lebih dari 24 px, pill navbar **memendek dari kedua sisi** dengan animasi pegas (sedikit memantul, seperti dynamic island) dan memanjang lagi saat kembali ke atas. **Tinggi pill tidak berubah**; yang berubah hanya panjang horizontalnya. Tulisan `JagaBox` memudar sehingga hanya logo yang tampil (nama tetap dibacakan pembaca layar). Semua menu dan tombol tetap tampil. Panjang pill ringkas: sekitar `51rem` di desktop, `25.5rem` di tablet, `18rem` di ponsel, tetapi tidak pernah lebih pendek dari yang dibutuhkan kontrolnya (bahasa ID bisa sedikit lebih panjang). Saat menu ponsel terbuka, pill tetap ukuran penuh, dan **scroll lebih dari beberapa piksel menutup menu** (3 Des 2026). Menu dropdown di tablet dan ponsel membuka dengan fade dan pegas dari pojok kanan atas, lalu link-nya muncul berurutan; saat ditutup ia memudar. Dengan kurangi animasi, semua perubahan ini terjadi tanpa transisi.

Keputusan pemilik proyek 14 Des 2026, menggantikan pemendekan pill di tablet dan ponsel (< 1024px): di bagian atas halaman navbar tampil sebagai **bar biasa selebar layar** (menempel ke atas dan kedua sisi, sudut lurus, garis tipis di bawah). Setelah halaman di-scroll lebih dari 24 px, bar berubah menjadi **pill** di dalam gutter, dengan sudut membulat dan soft shadow, lalu kembali menjadi bar saat halaman di atas lagi. **Ukuran pill tidak berubah**: lebarnya tetap penuh (tidak memendek), tingginya sama, nama `JagaBox` tetap tampil, dan kontrol tidak bergeser. Yang berubah hanya permukaannya. Saat menu terbuka, keadaan bar/pill tidak berubah. Pemendekan pill di atas sekarang hanya berlaku di desktop (≥ 1024px).

Keputusan pemilik proyek 14 Des 2026 untuk laptop dan desktop (≥ 1024px, perangkat dengan mouse), menggantikan aturan memendek di atas: setelah di-scroll lebih dari 24 px, pill memendek dari kedua sisi sampai hanya memuat **logo + tulisan `JagaBox`, tombol bahasa, tombol tema, dan tombol GitHub**. Tulisan `JagaBox` **tidak lagi memudar**. Link navigasi memudar dan tidak bisa diklik selama pill pendek. Saat kursor berada di atas pill (atau fokus keyboard masuk ke navbar), pill memanjang lagi ke ukuran penuh dan link muncul kembali; saat kursor keluar, pill memendek lagi. Panjang pill pendek sekitar `28rem`, tetapi tidak pernah lebih pendek dari isinya. Hanya area pill yang terlihat yang memicu hover. Layar sentuh tanpa hover (misalnya tablet besar ≥ 1024px) tetap memakai pill ukuran penuh dengan semua link.

Catatan performa (3 Des 2026, keluhan lag di HP): animasi pill hanya memakai `transform` dan `opacity`. Permukaan pill terdiri dari dua ujung bulat yang bergeser ke tengah dan bagian tengah datar yang diskalakan, sehingga ujung bulatnya tidak berubah bentuk berapa pun panjang pill pendeknya. Bayangannya `drop-shadow` dari gabungan bagian-bagian itu, jadi selalu mengikuti garis pill yang sebenarnya, bukan bayangan yang ikut diskalakan (15 Des 2026). Hover pill dilacak lewat JS, bukan `:hover`, supaya pergantian tema (View Transition) tidak membuat pill menutup dan membuka sendiri dan navbar tidak di-layout ulang selama animasi. Permukaannya putih/surface **solid tanpa `backdrop-filter: blur`**, karena blur di elemen sticky digambar ulang setiap frame saat scroll.

### Desktop — 1440

- Frame navbar sekitar `1080 × 58px`, posisi x=`180px`, y=`24px`.
- Brand mark dan wordmark `JagaBox` di kiri.
- Anchor: `Home`, `About`, `Features`, `Demo`, `Tech`, `FAQ`.
- Tombol bahasa (lihat "Tombol bahasa" di bawah), lalu tombol GitHub.
- Tombol GitHub di kanan.

### Tablet — 768

- Frame navbar sekitar `680 × 58px`, posisi x=`44px`, y=`24px`.
- Brand mark dan wordmark di kiri.
- Tombol bahasa, tombol GitHub, dan **tombol hamburger** di kanan. Keputusan pemilik proyek (7 Nov 2026): frame tablet hanya menampilkan `About`, `Features`, dan `Demo`, sehingga `Home`, `Tech`, dan `FAQ` tidak terjangkau. Karena itu tablet memakai menu hamburger seperti mobile, berisi keenam anchor.
- Jangan memaksakan semua item menu desktop hingga saling berhimpitan.

### Mobile — 390

- Frame navbar sekitar `358 × 52px`, posisi x=`16px`, y=`24px`.
- Brand mark dan wordmark di kiri.
- Tombol bahasa, tombol GitHub, dan tombol hamburger di kanan.
- Item navigasi desktop masuk ke menu hamburger. Implementasikan buka/tutup menu; pastikan seluruh kontrol tetap berada di dalam lebar viewport.

### Hover menu dan tombol bahasa

Keputusan pemilik proyek (8 Nov 2026), menggantikan pemilih `EN / ID` di frame:

- **Hover menu:** saat kursor di atas link navbar (atau link mendapat fokus keyboard), teks berubah ke deep plum `#51475F` dengan glow lembut warna brand (`text-shadow: 0 2px 10px rgba(136, 123, 166, 0.45)`). Di menu hamburger, item yang di-hover juga mendapat latar soft surface.
- **Tombol bahasa:** hanya menampilkan bahasa yang aktif (ikon globe + `EN` atau `ID`), bukan keduanya berdampingan. Menekan tombol langsung berganti ke bahasa lain; kode bahasa baru masuk dengan animasi geser ke atas, dan ikon globe berputar saat hover dan ditekan. Animasi dimatikan bila pengguna memilih mengurangi animasi. Label aksesibilitas menyebut bahasa aktif dan aksinya, misalnya `Language: English. Switch to Bahasa Indonesia`.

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

Pemilih bahasa harus mengganti seluruh copy halaman, termasuk alt text dan atribut `lang` halaman. Bahasa awal adalah Inggris, sesuai frame. Pilihan pengunjung diingat di browser masing-masing; kalau penyimpanan browser tidak tersedia, halaman tetap berfungsi dalam bahasa Inggris. Semua copy ID ada di dokumen ini; copy yang ditandai "usulan" boleh dipakai, tetapi bisa diganti pemilik proyek.

## 6. Home / Hero

Hero memperkenalkan produk dengan headline besar, deskripsi singkat, satu CTA GitHub, status proyek, dan preview Dashboard.

### Copy

| Elemen | EN | ID |
|---|---|---|
| Eyebrow | `SMART SAFE MONITORING` | `PEMANTAUAN BRANKAS PINTAR` |
| Headline | `Know what happens to your safe, even when you are away.` | `Tahu apa yang terjadi pada brankasmu, bahkan saat kamu jauh.` |
| Description | `JagaBox watches the door, movement, temperature, and access attempts of a smart safe, records evidence photos, and alerts your Telegram group.` | `JagaBox memantau pintu, guncangan, suhu, dan percobaan akses pada brankas pintar, merekam foto bukti, dan memberi kabar ke grup Telegram.` |
| CTA | logo GitHub + `View project on GitHub` | logo GitHub + `Lihat proyek di GitHub` |
| Status | `In development · sample data shown` | `Dalam pengembangan · menampilkan data contoh` |
| Preview caption | `DASHBOARD PREVIEW / SAMPLE DATA` | `PRATINJAU DASHBOARD / DATA CONTOH` |

Terjemahan ID untuk eyebrow, CTA, dan preview caption adalah usulan.

Selama URL repository kosong, CTA tampil tidak aktif dengan keterangan `Repository coming soon` / `Repository segera tersedia` (bagian 2).

### Layout per breakpoint

- Desktop: teks di kiri, preview Dashboard di kanan. Preview sekitar `520 × 330px`; headline sekitar `490px` lebar. CTA tunggal berada di bawah deskripsi.
- Tablet: headline dan teks di kiri, preview di kanan. Preview sekitar `340 × 250px`; pertahankan jarak vertikal antara headline, deskripsi, CTA, dan status.
- Mobile: susun teks terlebih dahulu, CTA dan status berikutnya, lalu preview di bawah. Preview sekitar `358 × 210px`; tidak boleh ada horizontal overflow.

Preview hero menampilkan chip `SAMPLE DATA`. Saat implementasi, gunakan screenshot statis Dashboard yang diekspor dari frame Dashboard; jangan memakai video/GIF. Keputusan pemilik proyek 2 Des 2026 (tiket JB-017): preview hero menjadi **image comparison slider** Dashboard versi terang dan versi gelap. Pembatasnya bisa digeser dengan mouse, sentuhan, dan keyboard, posisi awal 50%, dengan label tema di tiap sisi. Ukuran preview per breakpoint tetap seperti di atas. Slider ini tambahan yang disetujui pemilik proyek di luar frame Figma. Implementasi (JB-017): sisi kiri terang dan sisi kanan gelap, dengan label `Light` / `Dark` (`Terang` / `Gelap`). Pegangan di tengah pembatas adalah `role="slider"`; panah kiri/kanan menggeser 5%, Home/End ke 0% dan 100%. Namanya `Compare the light and dark themes` / `Bandingkan tema terang dan gelap`, dan nilainya dibacakan sebagai `Light theme 50%, dark theme 50%` / `Tema terang 50%, tema gelap 50%`. Klik atau ketuk di mana saja dalam frame untuk memindahkan pembatas; scroll vertikal di layar sentuh tetap jalan. Tidak ada animasi petunjuk. Selama Dashboard belum punya kedua file, atau jika salah satu gagal dimuat, hero menampilkan preview biasa. Mockup browser yang terlihat sekarang di Figma adalah placeholder vektor editable, bukan screenshot final.

## 7. About

Heading pada frame: `Why JagaBox`. Subtitle: `A regular safe stays silent. JagaBox adds visibility, evidence, and alerts.` ID (usulan): `Brankas biasa tidak memberi kabar. JagaBox menambahkan pemantauan, bukti, dan notifikasi.`

### Problem dan solution

| Bagian | EN | ID |
|---|---|---|
| Problem | `A regular safe stays silent. If someone forces it, moves it, or keeps trying the wrong card, you only find out later.` | `Brankas biasa diam saja. Kalau ada yang memaksa, memindahkan, atau terus mencoba kartu yang salah, kamu baru tahu belakangan.` |
| Solution | `JagaBox adds sensors and a camera to the safe, sends what it sees to a secure server, and shows it in one dashboard.` | `JagaBox menambahkan sensor dan kamera ke brankas, mengirim datanya ke server yang aman, dan menampilkannya di satu dashboard.` |

### Grid komponen

Tampilkan ikon, nama perangkat, dan fungsi. Jangan menggambar ulang sebagai diagram wiring.

Keputusan pemilik proyek (8 Nov 2026): monogram teks di frame (`MC`, `CAM`, `RF`, …) diganti **ikon garis** yang mirip komponennya, di lingkaran berwarna lembut dari palet: chip untuk ESP32 dan kamera untuk ESP32-CAM, kartu tanpa kontak untuk RFID, pintu untuk reed switch, kotak bergetar untuk MPU6050, termometer dan tetes air untuk SHT31, gembok untuk solenoid, speaker untuk buzzer. Warna lingkaran: lavender brand (ESP32, solenoid), biru (ESP32-CAM, SHT31), hijau (RFID, reed switch), dan hangat (MPU6050, buzzer). Ikon dan teks sejajar di tengah secara vertikal pada setiap kartu.

| Komponen | EN | ID |
|---|---|---|
| ESP32 | Main controller | Pengendali utama |
| ESP32-CAM | Evidence photos | Foto bukti |
| RFID + PIN buttons | Access to open the safe | Akses untuk membuka brankas |
| Reed switch | Door open or closed | Pintu terbuka atau tertutup |
| MPU6050 | Movement and shock | Gerakan dan guncangan |
| SHT31 | Temperature and humidity | Suhu dan kelembapan |
| Solenoid | Lock | Kunci |
| Buzzer | Local alarm | Alarm di tempat |

Catatan **Build it yourself** (tambahan pemilik proyek, 8 Nov 2026), kotak lavender lembut dengan ikon kunci pas, tepat di bawah grid komponen. JagaBox adalah perangkat lunak, jadi pengunjung perlu tahu bahwa brankasnya dirakit sendiri:

| EN | ID |
|---|---|
| `Build it yourself` | `Rakit sendiri` |
| `JagaBox is software for a do-it-yourself smart safe, not a product you can buy. To use it, build the safe with the sensors and actuators above, or compatible parts. The ESP32 firmware is still in development.` | `JagaBox adalah perangkat lunak untuk brankas pintar rakitan sendiri, bukan produk siap beli. Untuk memakainya, rakit brankasnya dengan sensor dan aktuator di atas, atau komponen yang setara. Firmware ESP32 masih dalam pengembangan.` |

Kalimat terakhir mengikuti aturan kejujuran isi: firmware belum dibuat, jadi jangan menjanjikan panduan rakit yang belum ada. Ganti kalimat itu saat firmware dan panduan wiring tersedia.

Catatan fixed rules: `Alarm rules are fixed by the project team and cannot be changed from the dashboard.` / `Aturan alarm ditetapkan tim proyek dan tidak bisa diubah dari dashboard.`

### Layout per breakpoint

- Desktop: Problem dan Solution berdampingan; grid perangkat 4 kolom × 2 baris.
- Tablet: Problem dan Solution berdampingan; grid perangkat 2 kolom × 4 baris.
- Mobile: Problem dan Solution ditumpuk; grid perangkat tetap 2 kolom agar item tetap ringkas.

## 8. How it works

Frame menggunakan heading `Four steps. One safer view.` dan subtitle `From local sensing to a notification your group can act on.`. ID (usulan): `Empat langkah. Satu tampilan yang lebih aman.` dan `Dari sensor di brankas hingga notifikasi yang bisa ditindaklanjuti grupmu.`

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

Subtitle: `One place to watch the safe, review what happened, and get alerted.` / `Satu tempat untuk memantau brankas, memeriksa kejadian, dan menerima kabar.`

### Lima fitur utama

| # | Judul EN / ID | Deskripsi EN / ID | Status EN / ID | Layar preview |
|---|---|---|---|---|
| 01 | `Everything at a glance` / `Semua dalam satu layar` | `Recent alerts, the device map, sensors and actuators, and the latest evidence in one view.` / `Peringatan terbaru, peta perangkat, sensor dan aktuator, serta bukti terbaru dalam satu tampilan.` | `Available · sample data` / `Tersedia · data contoh` | Dashboard |
| 02 | `Sensor readings` / `Pembacaan sensor` | `Current readings, temperature and humidity trends, actuator status, and device health.` / `Pembacaan terkini, tren suhu dan kelembapan, status aktuator, dan kesehatan perangkat.` | `Available · sample data` / `Tersedia · data contoh` | Monitoring |
| 03 | `Every event, searchable` / `Semua event, bisa dicari` | `Search and filter by date, type, severity, and source.` / `Cari dan saring berdasarkan tanggal, jenis, tingkat, dan sumber.` | `Available · sample data` / `Tersedia · data contoh` | Alerts & Events |
| 04 | `Evidence photos` / `Foto bukti` | `Photos from the ESP32-CAM, linked to the event that triggered them.` / `Foto dari ESP32-CAM, terhubung ke event pemicunya.` | `Available · sample data` / `Tersedia · data contoh` | Camera & Evidence |
| 05 | `Alerts in your group` / `Kabar di grupmu` | `One bot, one group, and an On/Off switch per event type, with delivery history.` / `Satu bot, satu grup, dan sakelar On/Off per jenis event, lengkap dengan riwayat pengiriman.` | `Available (test messages) · device alerts in development` / `Tersedia (pesan uji) · notifikasi perangkat dalam pengembangan` | Settings / Notifications |

Label status harus terlihat dan tidak hanya disampaikan dengan warna.

### Empat fitur ringkas

Di bawah lima fitur utama, frame menampilkan empat kartu ringkas tanpa screenshot besar:

| Judul EN / ID | Deskripsi EN / ID | Status EN / ID |
|---|---|---|
| `Master and Members` / `Master dan Member` | `One Master manages the safe; Members get read-only access.` / `Satu Master mengelola brankas; Member hanya bisa melihat.` | `Available` / `Tersedia` |
| `Secure sign-in` / `Masuk dengan aman` | `Server-side sessions, required temporary-password changes, and email-code recovery.` / `Session di server, wajib ganti password sementara, dan pemulihan dengan kode email.` | `Available` / `Tersedia` |
| `Light and dark` / `Terang dan gelap` | `Follows your system, or pick one yourself.` / `Mengikuti sistem, atau pilih sendiri.` | `Available` / `Tersedia` |
| `On your phone` / `Di ponselmu` | `Sign in with biometrics and check the safe on the go.` / `Masuk dengan biometrik dan cek brankas di mana saja.` | `In development` / `Dalam pengembangan` |

**Catatan:** kartu `Light and dark` adalah klaim fitur dashboard. Sejak 9 Nov 2026 landing page sendiri juga punya tema gelap. Sebelum rilis publik, pastikan fitur aplikasi yang disebut `Available` memang sudah tersedia.

### Layout per breakpoint

- Desktop: lima fitur utama memakai pola zig-zag gambar/teks bergantian. Empat kartu ringkas ditempatkan dalam grid 2 × 2.
- Tablet: setiap fitur utama tampil sebagai baris preview dan teks berdampingan; empat kartu ringkas tetap grid 2 × 2.
- Mobile: preview berada di atas teks untuk setiap fitur. Kartu ringkas menjadi satu kolom sesuai frame mobile.

Gunakan screenshot statis untuk preview ketika aset tersedia. Figma saat ini berisi mockup vektor editable yang berfungsi sebagai placeholder. Jangan memakai satu screenshot generik untuk semua fitur; tiap preview harus memakai screenshot layar yang sesuai.

## 10. Demo

Heading: `A quick walkthrough` / `Tur singkat`.

Subtitle: `Four screens, from signing in to sending a Telegram test message.` / `Empat layar, dari masuk sampai mengirim pesan uji Telegram.`

Frame masih bertuliskan `…to getting a Telegram alert.` Keputusan pemilik proyek (7 Nov 2026): pakai kalimat di atas, karena notifikasi dari event perangkat belum berjalan. Setelah notifikasi perangkat aktif, subtitle boleh kembali ke versi frame (`Empat layar, dari masuk sampai menerima kabar Telegram.`).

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

Subtitle (ada di frame): `A practical stack across web, mobile, API, devices, and notifications.` / ID (usulan): `Teknologi yang dipakai di web, mobile, API, perangkat, dan notifikasi.`

Tampilkan enam lapisan dengan badge teknologi:

| Lapisan EN / ID | Badge |
|---|---|
| `Web dashboard` / `Dashboard web` | `React`, `TypeScript`, `Vite` |
| `Mobile app` / `Aplikasi mobile` | `Expo`, `React Native` |
| `API` / `API` | `Bun`, `Elysia` |
| `Database` / `Database` | `PostgreSQL`, `Prisma` |
| `Device` / `Perangkat` | `ESP32`, `ESP32-CAM` |
| `Notifications` / `Notifikasi` | `Telegram Bot API` |

- Desktop: tiga kolom × dua baris.
- Tablet: dua kolom × tiga baris.
- Mobile: dua kolom × tiga baris; jaga badge agar tidak keluar dari card.

Daftar ini adalah teknologi yang ditampilkan pada frame/brief. Detail implementasi dan status penggunaan aktual tetap mengikuti dokumentasi engineering proyek.

## 12. FAQ

Heading (ada di frame): `Questions, answered.` / ID (usulan): `Pertanyaan, terjawab.`

Subtitle (ada di frame): `A few things worth knowing before you connect a safe.` / ID (usulan): `Beberapa hal yang perlu diketahui sebelum menghubungkan brankas.`

Gunakan pola accordion: pertanyaan selalu terlihat dan jawaban dibuka saat dipilih. Pada frame, pertanyaan pertama tampak terbuka sebagai contoh state. Implementasikan kontrol keyboard dan state `aria-expanded` yang sesuai.

| Pertanyaan EN | Jawaban EN | Pertanyaan ID | Jawaban ID |
|---|---|---|---|
| `Can I open the safe from the dashboard?` | `No. It only opens at the safe, with a valid RFID card followed by a PIN on the buttons. This is on purpose.` | `Bisakah membuka brankas dari dashboard?` | `Tidak. Brankas hanya bisa dibuka di tempat, dengan kartu RFID yang valid lalu PIN lewat tombol. Ini disengaja.` |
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

- Logo asli JagaBox (bagian 5) dan wordmark `JagaBox`.
- Tagline EN: `Smart safe monitoring with a web dashboard, a mobile app, and Telegram alerts.`
- Tagline ID: `Pemantauan brankas pintar dengan dashboard web, aplikasi mobile, dan notifikasi Telegram.`
- Link: logo GitHub + `GitHub`, dan `MIT License`.
- Status: `IN DEVELOPMENT` / `DALAM PENGEMBANGAN`.
- Copyright: `© 2026 JagaBox · SmartSafe project`.

Link `GitHub` memakai konstanta URL repository dari bagian 2. `MIT License` mengarah ke file `LICENSE` di repository yang sama (`<URL repository>/blob/main/LICENSE`). Selama URL kosong, keduanya tampil tidak aktif.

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

Preview fitur memakai screenshot statis, bukan GIF atau video. Selama screenshot asli belum diambil, setiap area preview menampilkan placeholder yang jelas dengan nama layarnya dan teks `Screenshot coming soon` / `Screenshot segera hadir` (keputusan pemilik proyek, 7 Nov 2026). Jangan memakai mockup vektor dari Figma sebagai pengganti screenshot. Mockup browser/dashboard yang saat ini terlihat pada frame Figma adalah **placeholder vektor editable** untuk menunjukkan posisi dan komposisi preview. Itu bukan aset screenshot produk final.

Aset screenshot yang perlu diekspor/dipersiapkan:

| Area | Screenshot |
|---|---|
| Hero | Dashboard versi terang dan gelap (slider) |
| Feature 01 | Dashboard |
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
- Siapkan setiap screenshot dalam **versi terang dan gelap** (keputusan pemilik proyek 2 Des 2026, tiket JB-017; menggantikan aturan 7 Nov 2026 "satu screenshot terang untuk kedua tema"). Preview Features dan Demo mengikuti tema landing: tema terang menampilkan screenshot terang, tema gelap menampilkan screenshot gelap. Jika baru ada satu versi, versi itu dipakai di kedua tema. Nama file yang disarankan: `<layar>-light.webp` dan `<layar>-dark.webp` di `apps/landing/public/screens/`, lebar sekitar 2880 px, dengan data dummy dan framing yang sama di kedua versi supaya slider hero sejajar. Daftarkan di `apps/landing/src/screens.ts` sebagai `light` dan `dark`, misalnya `dashboard: { light: '/screens/dashboard-light.webp', dark: '/screens/dashboard-dark.webp', sampleData: true }`.
- Jangan menganggap mockup Figma sebagai data live. Beri label `Sample data` pada preview yang berisi nilai contoh.

## 16. Perilaku dan batas implementasi

- Navbar links melakukan scroll/anchor ke section yang sesuai. Navbar tetap dapat diakses saat scroll.
- Gerak (keputusan pemilik proyek, 8 Nov 2026), tanpa library animasi:
  - **Scroll ke section** memakai easing ala GSAP (cubic in-out, `power2.inOut`), 600–1400 ms tergantung jarak, berhenti di bawah navbar. Scroll dihentikan begitu pengunjung memutar roda mouse, menyentuh layar, atau menekan tombol. Alamat di address bar ikut berubah (`#about`, dst.) dan fokus pindah ke section tujuan.
  - **Animasi muncul**: judul section, kartu, baris fitur, item FAQ, dan footer naik dan memudar masuk saat terlihat di layar (0,7 s), berurutan dengan jeda 70 ms per item dalam satu daftar. Animasi diputar ulang setiap kali elemen masuk layar lagi: dari bawah saat scroll turun, dari atas saat scroll naik.
  - **Skeleton**: kerangka navbar dan hero yang berkilau tampil sampai halaman selesai dimuat, dan setiap screenshot menampilkan shimmer sampai gambarnya termuat (gagal dimuat kembali ke placeholder `Screenshot coming soon`).
  - Semua gerak mati bila pengunjung memilih mengurangi animasi; konten langsung tampil.
- Tombol bahasa mengganti seluruh copy EN/ID, bukan hanya label navbar.
- Tombol hamburger membuka/menutup navigasi pada mobile.
- GitHub di navbar, hero, dan footer mengarah ke repository resmi dari satu konstanta; selama kosong, tombol dan link tampil tidak aktif (bagian 2). Tidak ada link dashboard/login dari landing page.
- Landing page tidak memanggil API, tidak memakai cookie, dan tidak memiliki form. Satu-satunya data yang disimpan adalah pilihan bahasa di browser pengunjung.
- FAQ accordion berfungsi dan dapat dioperasikan dengan keyboard.
- Preview layar memakai gambar statis final jika sudah diekspor; tidak menggunakan video/GIF.
- Landing page tidak memiliki autentikasi, dashboard route, form sign-in, atau CTA `See the features`.
- Tombol tema di navbar mengganti terang/gelap dengan animasi lingkaran dari tengah atas (bagian 3, "Tema gelap"). Pilihan diingat di browser; tanpa pilihan, mengikuti pengaturan sistem.
- Data sensor, event, status, dan evidence dalam screenshot merupakan contoh kecuali dibuktikan sebagai data nyata oleh backend.
- Jangan mengklaim integrasi data perangkat, kamera, atau notifikasi sudah sepenuhnya tersedia bila status produk masih dalam pengembangan.

## 17. Implementasi dan validasi

Keputusan pemilik proyek (7 Nov 2026):

- Landing page adalah **aplikasi statis terpisah di `apps/landing/`**, satu repository dengan dashboard (workspace Bun yang sama). Bukan halaman di `apps/web`.
- Landing di-deploy ke **Vercel** (Root Directory `apps/landing`, output `dist`), sehingga tetap bisa dibuka walaupun VPS dashboard/API mati. Konfigurasi akun dan domain Vercel diatur pemilik proyek.
- Landing tidak bergantung pada `apps/web` maupun `apps/api` saat build atau saat dijalankan. Logo dan screenshot disalin ke `apps/landing/public/`. Font Inter **di-host sendiri** (`apps/landing/public/fonts/`, subset Latin dari font variabel Google Fonts, bobot 400–700, lisensi SIL OFL di folder yang sama) dan di-preload dari `index.html` (3 Des 2026), jadi landing tidak memuat apa pun dari server lain. Dashboard tetap memakai Google Fonts. Token warna dan shadow ditulis ulang di CSS landing dengan nilai yang sama dengan Dashboard.

Implementasi:

- Gunakan React + TypeScript + Vite dan Bun, seperti `apps/web`.
- Ikuti `AGENTS.md`, `docs/frontend.md`, dan dokumentasi engineering terkait. Jangan mengubah halaman Dashboard, Monitoring, Settings, Login, atau halaman lain sebagai bagian dari scope handoff ini.
- Bangun elemen halaman dari komponen React/CSS yang dapat diakses; jangan memakai screenshot penuh sebagai background untuk menggantikan UI halaman.
- Jalankan build dan lint untuk landing (`bun run build` dari `apps/landing`, `bun run lint` dari root repository).
- Uji tampilan pada 1440px, 768px, dan 390px; periksa juga lebar antara breakpoint, keyboard navigation, anchor links, language switch, menu mobile, dan FAQ accordion.
- Bandingkan browser dengan ekspor frame Figma terbaru. Jangan mengklaim validasi visual lulus jika belum benar-benar membandingkan hasil.

## 18. Catatan untuk coding agent

1. Baca root `AGENTS.md` terlebih dahulu.
2. Baca handoff ini secara penuh sebelum membuat komponen.
3. Implementasikan hanya landing page publik JagaBox.
4. Pertahankan keputusan final: tema terang dan gelap, GitHub-only; jangan menghidupkan kembali CTA Sign in, See the features, atau Live demo.
5. Jangan mengubah layout Figma atau halaman produk lain saat mengimplementasikan landing page.
6. Jangan menambahkan section tim/kontak/kampus tanpa brief baru dari pemilik proyek.
7. Jika screenshot final belum tersedia, pertahankan placeholder yang jelas dan laporkan aset yang masih dibutuhkan; jangan mengklaim mockup vektor sebagai screenshot produk.
8. Laporkan file yang diubah, hasil build/lint, breakpoint yang diuji, dan keterbatasan yang belum selesai.
