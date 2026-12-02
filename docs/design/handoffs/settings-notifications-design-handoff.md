# Settings — Notifications Design Handoff

## 1. Tujuan dan batas cakupan

Dokumen ini menjadi handoff implementasi untuk **halaman Settings pada tab Notifications saja** berdasarkan frame Figma terbaru dan screenshot referensi yang tersedia.

Halaman ini mencakup tiga area:

1. Telegram integration untuk **satu bot dan satu grup Telegram**.
2. Delivery history untuk ringkasan dan riwayat pengiriman notifikasi ke grup tersebut.
3. Notification routing untuk memilih event yang dikirim ke Telegram.

**Di luar cakupan dokumen ini:**

- Tab Settings / Profile (Account); lihat `settings-account-design-handoff.md`.
- Tab Settings / Device Connection; lihat `settings-device-connection-design-handoff.md`.
- Integrasi Discord atau platform notifikasi lain.
- Pengelolaan banyak grup/channel Telegram.
- Pengubahan alarm threshold, trigger rule, aksi solenoid, buzzer, atau aturan fisik perangkat.
- Desain halaman terpisah untuk seluruh riwayat pengiriman; frame tersebut belum tersedia.

Dokumen ini mendeskripsikan kebutuhan UI dan batas perilakunya. Fitur backend untuk halaman ini sudah diimplementasikan dan web sudah terhubung ke API (7 Nov 2026); kontraknya ada di `docs/system-design/api-contracts.md` bagian 7.

## 2. Referensi desain

- Halaman Figma: `04 Dashboard Desktop`.
- Tab aktif: `Notifications`.
- Frame: `Settings / Notifications / Desktop - 1440`.
- Figma node ID: `65:1464`.
- Ukuran frame: `1440 × 1080 px`.
- Referensi screenshot: `../reference/settings-notification-reference.png`.
- Sumber desain: [SmartSafe Dashboard — Desktop](https://www.figma.com/design/dY7HjncxRnpJky5C4LCD3X/SmartSafe-Dashboard--Desktop?node-id=65-1464).

Screenshot adalah acuan komposisi dan copy visual. Angka ringkasan, waktu, event, dan status pada Delivery History merupakan data ilustratif, bukan catatan pengiriman aktual.

## 3. Konteks aplikasi dan batas implementasi

- Frontend web: React + TypeScript + Vite.
- Package manager: Bun.
- Backend: Bun + Elysia.
- Database proyek: PostgreSQL dengan Prisma.
- Aplikasi mobile menggunakan Expo (React Native) di `apps/mobile/`.
- API menjadi trusted boundary untuk konfigurasi bot, pengiriman Telegram, routing, dan status riwayat.
- Pengiriman Telegram dilakukan oleh backend; browser tidak berkomunikasi langsung menggunakan Bot Token.
- Dashboard hanya mengatur tujuan notifikasi. Alarm threshold dan trigger rule ditetapkan oleh tim dan tidak dapat diedit pengguna dashboard.

Kontrak endpoint final ada di `docs/system-design/api-contracts.md` bagian 7 (diputuskan dan diimplementasikan 7 Nov 2026).

## 4. Struktur halaman

Halaman mempertahankan shell Settings yang sama dengan frame Settings lainnya:

- Sidebar kiri dan header perangkat di kanan atas.
- Judul halaman: `Settings`.
- Supporting text: `Manage Telegram notifications and delivery preferences.`
- Settings top navbar:
  - `Profile`
  - `Notifications` (aktif)
  - `Device connection`
- Footer: `SmartSafe dashboard · Design preview`.

Konten utama:

1. `Notification channels` — dua kartu dalam satu baris:
   - `Telegram` di kiri.
   - `Delivery history` di kanan.
2. `Notification routing` — satu tabel dengan kolom Event Category, Trigger Rule, dan Telegram.

Ukuran dan posisi pada frame desktop:

| Area | Posisi pada frame | Ukuran |
|---|---:|---:|
| Main content | x `270`, y mengikuti section | lebar `1100 px` |
| Notification channels section | x `270`, y `198` | `1100 × 386 px` |
| Telegram card | x `288`, y `266` | `520 × 282 px` |
| Delivery history card | x `832`, y `266` | `520 × 282 px` |
| Notification routing section | x `270`, y `604` | `1100 × 398 px` |

Nilai di atas adalah ukuran frame desktop Figma. Jangan menganggapnya sebagai breakpoint atau ukuran responsive.

## 5. Telegram integration

### 5.1 Elemen visual

Kartu kiri berjudul `Telegram`, dengan supporting text:

`Send SmartSafe notifications to a Telegram group.`

Header kartu menampilkan:

- Monogram `TG` di atas soft lavender background. Keputusan pemilik proyek (7 Nov 2026): monogram diganti ikon pesawat kertas Telegram (vektor dari logo Telegram, tanpa lingkaran) dengan latar yang sama. Kartu Delivery history memakai kotak serupa dengan ikon history, dan kedua header disejajarkan.
- Nama integrasi `Telegram`.
- Badge status `NOT CONFIGURED` pada screenshot.
- Tidak ada kartu Discord atau kartu integrasi provider lain.

Field konfigurasi:

| Label | Isi pada screenshot | Catatan |
|---|---|---|
| `BOT TOKEN` | Nilai tersamarkan dengan bullet | Credential rahasia bot Telegram |
| `CHAT ID (GROUP)` | `Enter Telegram group chat ID` | ID untuk satu grup Telegram tujuan |

Di bawah field terdapat:

- Toggle `Telegram group delivery enabled`.
- Tombol `Test Telegram`.
- Tombol utama `Configure Telegram`.

Semua teks di dalam tombol harus berada di tengah secara horizontal dan vertikal terhadap area tombol. Aturan ini berlaku untuk tombol `Test Telegram`, `Configure Telegram`, dan tombol `Refresh` pada kartu Delivery History. Label status/pill seperti `On`, `Off`, dan `Delivered` juga dipusatkan pada area masing-masing. Label field dan teks isi input tetap rata kiri; jangan memusatkan seluruh teks halaman.

### 5.2 Model integrasi yang dipilih

- Hanya ada **satu konfigurasi Telegram bot** untuk satu SmartSafe.
- Bot mengirim notifikasi ke **satu grup Telegram** yang ditentukan melalui `CHAT ID (GROUP)`.
- Tidak ada daftar tujuan tambahan, tombol `Add destination`, banyak grup, banyak channel, atau konfigurasi bot kedua.
- Tidak ada Discord integration.
- Toggle pada kartu mengaktifkan/menonaktifkan delivery Telegram secara global. Toggle per event di tabel Notification routing tetap mengatur apakah kategori tertentu dikirim ke grup yang sama.

### 5.3 Perilaku yang diharapkan

- Saat belum dikonfigurasi, tampilkan status `NOT CONFIGURED` seperti pada referensi.
- `Configure Telegram` memulai penyimpanan atau pembaruan Bot Token dan Group Chat ID. Token baru dicek ke Telegram sebelum disimpan; kolom token yang dikosongkan mempertahankan token lama; error tampil per kolom (api-contracts bagian 7.1).
- `Test Telegram` meminta backend mengirim pesan uji ke grup yang dikonfigurasi.
- Tampilkan hasil berhasil hanya setelah backend memberikan hasil yang dapat diverifikasi. Jika gagal, tampilkan status/pesan yang aman dan dapat ditindaklanjuti.
- Toggle global mengatur apakah backend boleh mengirim notifikasi Telegram. Toggle ini tidak mengubah aturan alarm lokal.
- Jangan menganggap tampilan `NOT CONFIGURED` sebagai status hardcoded setelah API terhubung. Status aktual harus berasal dari backend.

### 5.4 Keamanan credential

- Bot Token adalah secret dan hanya boleh digunakan di backend.
- Jangan memasukkan Bot Token ke bundle frontend, variabel `VITE_*`, URL, browser storage, analytics, atau log.
- Backend tidak boleh mengembalikan full Bot Token ketika konfigurasi dibaca.
- Jika UI perlu menunjukkan bahwa token sudah tersimpan, gunakan masked indicator atau status aman, bukan nilai token asli.
- Penyimpanan dan rotasi secret sudah diputuskan (7 Nov 2026): Bot Token dienkripsi AES-256-GCM di database dengan `NOTIFICATION_SECRET_KEY`; lihat `database.md` bagian 2.8.

## 6. Delivery history

### 6.1 Elemen visual

Kartu kanan berjudul `Delivery history`, dengan supporting text:

`Illustrative sample records · last 24 hours`

Setelah tersambung ke API (7 Nov 2026), teks ini menjadi `Telegram messages · summary of the last 24 hours`, karena datanya bukan contoh lagi.

Di kanan atas terdapat tombol `Refresh` dengan ikon refresh. Label dan ikon ditata sebagai satu kelompok yang berada di tengah area tombol.

Tiga summary cards:

| Angka contoh | Label |
|---:|---|
| `24` | `Sent · 24h` |
| `24` | `Delivered` |
| `0` | `Failed` |

Di bawah ringkasan terdapat tabel ringkas:

| TIME | EVENT | STATUS |
|---|---|---|
| `14:32` | `Unexpected movement detected` | `Delivered` |
| `13:17` | `RFID access denied` | `Delivered` |
| `10:04` | `Door state changed` | `Delivered` |
| `08:41` | `Camera evidence uploaded` | `Delivered` |

Di bawah tabel terdapat text link `View full history →`.

Angka `24`, `24`, `0`, keempat waktu, judul event, dan status pada screenshot adalah placeholder visual. Jangan hardcode sebagai hasil pengiriman nyata setelah API tersedia.

### 6.2 Perilaku yang diharapkan

- Saat kartu dimuat, tampilkan ringkasan dan beberapa record terbaru untuk periode yang dilabeli `last 24 hours`.
- `Refresh` meminta data terbaru dari backend dan memperbarui ringkasan serta row setelah response berhasil.
- Loading, empty, dan error state harus ditangani. Referensi Figma hanya menunjukkan state berisi data contoh; desain khusus untuk state kosong/loading/error belum tersedia.
- Baris riwayat menampilkan waktu, kategori/event, dan status hasil pengiriman yang berasal dari backend.
- `View full history` ditampilkan sebagai text link, bukan tombol besar. Keputusan pemilik proyek (7 Nov 2026): link membuka modal di halaman yang sama (gaya modal Settings yang sudah ada) berisi tabel Time, Event, Status, dengan alasan singkat yang aman untuk baris gagal. Tidak ada screen atau route baru. Modal memuat 20 baris per halaman dengan *Load more*, tanpa filter (sesuai implementasi, `api-contracts.md` bagian 7.3). Filter riwayat masih pertanyaan terbuka.
- Akses (keputusan pemilik proyek, 7 Nov 2026): Master melihat seluruh halaman. Member hanya melihat Delivery history (termasuk modal riwayat), tanpa kartu Telegram dan Notification routing; lihat `docs/system-design/authorization.md`.
- Jangan menampilkan `Delivered` hanya karena Telegram terkonfigurasi atau request pengiriman baru dimulai. Status harus mengikuti hasil yang benar-benar dapat diverifikasi oleh backend.
- Definisi status sudah diputuskan (7 Nov 2026, `database.md` bagian 2.10): Delivered berarti Telegram menjawab `ok: true` (masuk grup, bukan dibaca); Failed berarti semua percobaan gagal; Sent menghitung semua pesan yang diantrekan; selama retry tampil Sending.

### 6.3 Data dan persistensi

Delivery History memerlukan sumber data pengiriman yang dapat dibaca kembali, bukan daftar statis di frontend.

- Catatan sekurang-kurangnya perlu dapat mengidentifikasi event, waktu attempt, dan hasil/status yang aman untuk UI.
- Jangan simpan Bot Token atau response provider yang mengandung secret/sensitive data di riwayat.
- Skema, retensi 90 hari, metadata retry, pagination, dan response sudah diputuskan dan diimplementasikan (7 Nov 2026); lihat `database.md` bagian 2.10 dan api-contracts bagian 7.3.
- Konsep entity `NotificationDelivery` dibahas di `docs/system-design/database.md`; status skema final tetap mengikuti dokumen database dan keputusan tim.

## 7. Notification routing

### 7.1 Elemen visual

Section berjudul `Notification routing` dengan supporting text:

`Choose whether each event category is sent to the configured Telegram group. Alarm thresholds and trigger rules remain fixed.`

Tabel hanya memiliki tiga kolom:

- `EVENT CATEGORY`
- `TRIGGER RULE`
- `TELEGRAM`

**Tidak ada kolom Discord.**

Event dan state yang tampak pada frame:

| Event category | Trigger rule | Telegram |
|---|---|---|
| `Unexpected movement` | `Fixed MPU6050 alarm rule` | On |
| `RFID access denied` | `Fixed access policy` | On |
| `Door state changed` | `Reed switch state change` | Off |
| `Temperature / humidity alert` | `Fixed SHT31 threshold` | On |
| `Device offline / reconnected` | `Heartbeat timeout` | On |
| `Camera upload failed` | `Upload status event` | Off |

Teks `On` dan `Off` dipusatkan di pill/status masing-masing.

Catatan di bawah tabel:

`Alarm detection thresholds are not editable in this dashboard; notification routing only selects where an event is delivered.`

### 7.2 Aturan routing

- Setiap kategori event memiliki state delivery Telegram `On` atau `Off`.
- `On` berarti kategori tersebut diikutkan dalam pengiriman Telegram jika integrasi global aktif dan konfigurasi valid.
- `Off` berarti notifikasi kategori tersebut tidak dikirim ke Telegram.
- Perubahan routing tidak mengubah apakah event terdeteksi, alarm lokal aktif, solenoid bergerak, atau buzzer berbunyi.
- Threshold dan trigger rule tetap fixed; jangan menyediakan input untuk mengubah nilai `Fixed MPU6050 alarm rule`, `Fixed SHT31 threshold`, atau aturan lain.
- State On/Off pada screenshot adalah referensi visual. Nilai produksi harus dibaca/disimpan melalui backend dan tidak boleh hanya menjadi state lokal.

## 8. Visual implementation guidance

- Pertahankan shell Settings, sidebar, header, top navbar, footer, dan gaya card yang sudah digunakan project.
- Arah visual: canvas lavender-gray, surface putih, soft lavender input/pill, brand plum/lavender, shadow lembut, radius membulat, dan font Inter.
- Acuan warna yang terlihat pada frame: canvas `#F7F5F8`, surface `#FFFFFF`, soft surface `#F1EDF5`, brand primary `#887BA6`, deep plum `#51475F`, text utama `#302D36`, dan text sekunder `#77727F`.
- Notification channels menggunakan dua kartu dengan ukuran seimbang: Telegram di kiri dan Delivery History di kanan.
- Delivery History harus dibangun dari elemen UI asli (summary cards, text, rows, status pills), bukan screenshot/flattened image.
- Jaga ukuran teks tabel tetap terbaca; jangan mengecilkannya hanya untuk memaksakan seluruh konten.
- Tombol action memusatkan label dan icon secara visual dalam area tombol. Input dan field label tetap mengikuti alignment kiri.
- Hindari menambahkan Discord, multi-destination UI, kartu integrasi kedua, atau komponen yang tidak ditunjukkan oleh frame.

## 9. API integration boundary

Bagian 7 di `docs/system-design/api-contracts.md` memuat kontrak yang sudah diimplementasikan (7 Nov 2026), dan web memakainya lewat `apps/web/src/lib/api/endpoints.ts`.

Kebutuhan UI yang perlu dipetakan ke backend:

| Kebutuhan UI | Kebutuhan backend |
|---|---|
| Load Telegram configuration | Read status aman dan routing; tidak mengembalikan Bot Token penuh |
| Configure Telegram | Simpan/update secret bot dan satu group chat ID melalui server |
| Test Telegram | Kirim test message dan kembalikan hasil aman yang dapat diverifikasi |
| Global Telegram toggle | Simpan/read status delivery global |
| Notification routing | Simpan/read state Telegram per event category |
| Delivery history summary | Return summary Sent/Delivered/Failed untuk periode yang diminta |
| Recent delivery rows | Return record terbaru dengan waktu, event, dan status aman |
| Refresh | Baca ulang history/summary dari backend |
| View full history | Modal di halaman yang sama (7 Nov 2026); 20 baris per halaman dengan Load more; filter belum ditetapkan |

Web tetap menggunakan mekanisme autentikasi session yang telah ditetapkan proyek. Endpoint konfigurasi dan history harus mengikuti authentication/authorization boundary yang berlaku.

## 10. Responsive behavior

Screenshot hanya memberikan acuan desktop `1440 × 1080 px`. Aturan responsive berikut adalah requirement implementasi, bukan ukuran frame Figma yang sudah ditetapkan:

- Pada viewport lebih sempit, dua kartu `Telegram` dan `Delivery history` dapat ditumpuk secara vertikal.
- Notification routing harus tetap terbaca tanpa horizontal overflow; pada layar sempit gunakan pola responsive tabel yang konsisten dengan komponen frontend project.
- Tombol tidak boleh terpotong dan label tetap berada di tengah.
- Field token dan group chat ID harus tetap memiliki label yang jelas.
- Jangan mengubah struktur desktop hanya untuk menyelesaikan breakpoint mobile.

## 11. Accessibility

- Setiap input memiliki label programatik; placeholder tidak menggantikan label.
- Bot Token memakai input rahasia/masked pada UI dan tidak diumumkan ke accessibility tree sebagai nilai yang tidak perlu.
- Toggle memiliki accessible name yang menjelaskan fungsi global atau kategori event.
- Status `Not configured`, `On`, `Off`, `Delivered`, dan `Failed` disampaikan melalui teks, bukan warna saja.
- Semua action dapat dioperasikan dengan keyboard; fokus terlihat.
- Refresh dan Test Telegram memberikan feedback loading/success/failure yang dapat diumumkan secara aksesibel.
- Tabel history memiliki header kolom yang terasosiasi dengan isi.

## 12. Acceptance criteria

### Telegram integration
- [ ] Hanya ada satu Telegram bot configuration dan satu group destination.
- [ ] Tidak ada Discord card, Discord field, atau multi-destination UI.
- [ ] Bot Token tidak terekspos di client bundle, browser storage, URL, atau log.
- [ ] Group Chat ID ditandai jelas sebagai tujuan grup.
- [ ] Global delivery toggle terpisah dari per-event routing.
- [ ] Test Telegram tidak menampilkan sukses sebelum backend mengonfirmasi hasil.
- [ ] Semua label di tombol Test Telegram dan Configure Telegram berada di tengah horizontal/vertikal.

### Delivery history
- [ ] Summary menampilkan Sent, Delivered, dan Failed dari data backend setelah integrasi.
- [ ] Row history berasal dari data delivery yang dapat diverifikasi, bukan hardcoded sample.
- [ ] Refresh memuat ulang history dan summary.
- [ ] Loading, empty, dan error state ditangani.
- [ ] Status Delivered tidak berarti pesan dibaca oleh penerima kecuali sistem memiliki bukti tersebut.
- [ ] `View full history` membuka modal riwayat di halaman yang sama (keputusan 7 Nov 2026), tanpa screen atau route baru.
- [ ] Label tombol Refresh serta status pill berada di tengah.

### Notification routing
- [ ] Tabel hanya memiliki kolom Event Category, Trigger Rule, dan Telegram.
- [ ] Enam kategori event pada referensi tetap tersedia.
- [ ] State Telegram On/Off berasal dari backend setelah integrasi.
- [ ] Routing hanya mengatur delivery; fixed trigger/alarm threshold tidak dapat diedit.
- [ ] Tidak ada kolom atau tujuan Discord.

### General
- [ ] Shell Settings dan tab lain tidak berubah sebagai bagian pekerjaan ini.
- [ ] Tampilan dibandingkan dengan `../reference/settings-notification-reference.png`.
- [ ] Tidak ada horizontal overflow pada viewport sempit.
- [ ] Tidak ada data sample yang disajikan sebagai notifikasi atau delivery aktual.
- [ ] Build, lint, dan pengujian relevan dilaporkan berdasarkan hasil yang benar-benar dijalankan.

## 13. Open decisions

Semua keputusan di bawah diputuskan pemilik proyek pada 7 Nov 2026. Kontrak lengkapnya ada di `docs/system-design/api-contracts.md` bagian 7, dan penyimpanannya di `database.md` bagian 2.8 sampai 2.10.

1. Endpoint dan payload: rute di api-contracts bagian 7. Token baru dicek ke Telegram (`getMe`) sebelum disimpan; `bot_token` boleh dikosongkan untuk mempertahankan token lama.
2. Bot Token dienkripsi AES-256-GCM di database dengan kunci `NOTIFICATION_SECRET_KEY` dari `.env`. Ganti token lewat Configure Telegram; ganti kunci lalu masukkan ulang token.
3. Delivered = Telegram menjawab `ok: true` (masuk grup, bukan dibaca). Failed = semua percobaan gagal. Sent = semua pesan yang diantrekan. Selama retry tampil Sending.
4. Riwayat disimpan 90 hari, lalu dihapus pembersihan otomatis. Disimpan: kategori, waktu, status, jumlah percobaan, kode error. Tidak disimpan: token, chat ID, isi pesan, error mentah.
5. `View full history`: modal, 20 baris per halaman dengan Load more, tanpa filter dulu.
6. Empty/loading/error: teks di dalam kartu ("Loading…", "No notifications sent yet.", "Couldn't load delivery history."), coba lagi lewat Refresh.
7. Pesan berbahasa Inggris: pesan uji `✅ SmartSafe test message`, pesan event `🚨 SmartSafe · <kategori>` + detail singkat + waktu WIB.
8. Timeout 10 detik; percobaan pertama + maksimal 3 retry (5 detik, 30 detik, 2 menit) untuk timeout, jaringan, 429, dan 5xx; antrean di database; jarak antarpesan minimal 3 detik; best effort.
9. Enam kategori dari Figma dengan default On/Off sesuai frame. Pemetaan event perangkat ke kategori menunggu tabel aturan alarm resmi.

## 14. Catatan untuk coding agent

Sebelum implementasi:

1. Baca root `AGENTS.md`.
2. Baca `docs/frontend.md` dan `docs/backend.md` sesuai area pekerjaan.
3. Baca `docs/system-design/architecture.md`, `data-flow.md`, `database.md`, dan `api-contracts.md`.
4. Baca `settings-account-design-handoff.md` hanya untuk memahami shell Settings yang sudah ada; jangan mengubah tab Profile / Account.
5. Implementasikan hanya Settings / Notifications sesuai dokumen ini.
6. Jangan mengubah tab Device Connection.
7. Jangan menambahkan Discord atau dukungan banyak grup.
8. Cocokkan endpoint dengan API contract dan implementasi aktual di `apps/api/src/routes/notifications.ts`.
9. Jangan mengubah alarm threshold atau trigger rules.
10. Jalankan check yang relevan dan laporkan hasil aktualnya.

---

## Catatan 25 Nov 2026 — perlu revisi desain

Desain di dokumen ini **tidak diubah**. Keputusan perangkat 25 Nov 2026 (`docs/system-design/device-communication.md`) bertentangan dengan beberapa bagian di atas. Desainer perlu merevisinya; agen jangan mengimplementasikan versi lama untuk poin-poin ini:

- **Kategori ke-7:** baris `Safe forced open` (default On) belum ada di Figma. Pemilik proyek memutuskan (25 Nov 2026): baris ini paling atas di daftar routing, teks trigger rule di web `Fixed alarm rule`, label mobile Indonesia `Brankas dibuka paksa`. Sudah ada di kode (tiket JB-001); desain Figma masih perlu direvisi.
- **Label baru:** `RFID access denied` (bagian 7.1 dan contoh delivery history) diganti menjadi `Access denied (3 failed attempts)` (mobile Indonesia: `Akses ditolak (3x gagal)`), karena hanya akses gagal ke-3 yang memberi notifikasi. Sudah diubah di kode (tiket JB-001); desain Figma masih perlu direvisi.
- **Pemetaan event ke kategori** sudah diputuskan (`device-communication.md` bagian 3.1). Kalimat "Pemetaan event perangkat ke kategori menunggu tabel aturan alarm resmi" di butir 9 bagian sebelumnya sudah usang.
- **`Fixed SHT31 threshold`:** sekarang pengecekan di server atas telemetri (suhu > 45 °C, kelembapan > 80 % RH; `device-communication.md` bagian 9), bukan alarm lokal. Bagi pengguna dashboard tetap fixed dan tidak bisa diubah.

## Catatan 3 Des 2026 — revisi desain diselesaikan tanpa Figma

Pemilik proyek, yang juga desainernya, memutuskan Figma **tidak direvisi**. Catatan 25 Nov 2026 di atas dianggap selesai, dan kode mengikuti catatan itu:

- Baris `Safe forced open` / `Brankas dibuka paksa` ada di paling atas daftar routing (sejak JB-001).
- Label `Access denied (3 failed attempts)` / `Akses ditolak (3x gagal)` dipakai di web dan mobile (sejak JB-001).
- Teks trigger rule di web dan mobile menyebut aturan yang berlaku di server:
  - suhu dan kelembapan: `Server check: above 45 °C, or above 80 % RH for 60 min` / `Cek server: di atas 45 °C, atau di atas 80 % RH selama 60 menit`;
  - konektivitas: `No heartbeat for 90 seconds` / `Tanpa heartbeat selama 90 detik`;
  - foto: `No photo within 60 s of an alarm` / `Tidak ada foto dalam 60 detik setelah alarm`.
