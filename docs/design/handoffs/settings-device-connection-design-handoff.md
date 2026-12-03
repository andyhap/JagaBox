# Settings — Device Connection Design Handoff

## 1. Tujuan dan batas cakupan

Dokumen ini menjadi handoff implementasi untuk **Settings pada tab Device Connection saja** berdasarkan frame Figma terbaru dan keputusan pemilik proyek pada 29–30 Nov 2026. Koreksi dan keputusan tambahan 30 Nov 2026 sudah dimasukkan (lihat bagian 17).

Halaman ini adalah satu pusat pengelolaan dan pemantauan **satu SmartSafe** yang terdiri dari dua board:

- ESP32 Controller sebagai board utama.
- ESP32-CAM sebagai board kamera.

Semua fungsi berada di satu halaman. Tidak ada sub-halaman dan tidak ada tab Settings keempat.

Lima bagian halaman:

1. Registered Devices.
2. Device Components.
3. Device Provisioning (Master only).
4. Device Diagnostics.
5. Safe PIN (Master only).

**Di luar cakupan dokumen ini:**

- Tab Settings / Profile (Account); lihat `settings-account-design-handoff.md`.
- Tab Settings / Notifications; lihat `settings-notifications-design-handoff.md`.
- Desain ulang seluruh shell Settings atau sidebar aplikasi.
- Pengaturan Wi-Fi dan API Endpoint; kedua nilai tersebut berada di firmware melalui `secrets.h`.
- Tombol Test Sensor atau Test Connection.
- Tampilan nilai sensor suhu, kelembapan, pintu, atau kunci. Nilai tersebut tetap menjadi bagian Dashboard dan Monitoring.
- Registrasi lebih dari satu SmartSafe.
- Kontrol jarak jauh untuk membuka brankas.

Dokumen ini menetapkan kebutuhan UI dan batas perilakunya. Dokumen ini **bukan** bukti bahwa API device, firmware, atau proses provisioning sudah diimplementasikan.

## 2. Referensi desain

- Halaman Figma: `04 Dashboard Desktop`.
- Tab aktif: `Device Connection`.
- Frame: `Settings / Device Connection / Desktop - 1440`.
- Figma node ID: `65:1823`.
- Ukuran viewport desktop: `1440 × 1080 px`.
- Sumber desain: [SmartSafe Dashboard — Desktop, Device Connection](https://www.figma.com/design/dY7HjncxRnpJky5C4LCD3X/SmartSafe-Dashboard--Desktop?node-id=65-1823).
- Screenshot referensi lokal: `docs/design/reference/settings-device-connection-reference.png` (`1440 × 1199 px`). Gambar ini memperlihatkan seluruh halaman dari atas sampai footer seperti setelah di-scroll; viewport frame tetap `1440 × 1080 px`.

Frame memperlihatkan **Master state** dengan data ilustratif. Contoh seperti Device ID `JB-SAFE-0001`, waktu `Today, 18:24`, firmware `v1.2.3`, RSSI `-58 dBm` / `-62 dBm`, dan status saat ini bukan nilai produksi dan tidak boleh di-hardcode setelah integrasi API.

Kombinasi data contoh di frame tidak semuanya mungkin terjadi, dan **aturan di handoff ini yang berlaku**, bukan kombinasi di gambar:

- ESP32-CAM tampil `No Key` di Device Provisioning tetapi `Online` dengan heartbeat, firmware, RSSI, dan upload foto OK. Board tanpa key tidak bisa mengautentikasi ke API, jadi kartunya harus `Belum terhubung` dengan nilai `—` (bagian 6.2), dan Upload foto terakhir `Tidak ada data`.
- Safe PIN tampil `Menggunakan PIN bawaan firmware` bersamaan dengan `Menunggu brankas`, dan Sinkron PIN di Diagnostics `Peringatan`. Selama Master belum menyimpan PIN, status sinkronisasi adalah `Belum ada PIN baru` dan Sinkron PIN `Tidak ada data` (bagian 8.1 dan 9.2).

Figma saat ini menunjukkan komposisi utama halaman. State Member, loading, empty, error, dan modal tindakan dijelaskan dalam handoff ini, tetapi belum semuanya mempunyai frame/state Figma terpisah.

## 3. Konteks aplikasi dan batas implementasi

- Frontend web: React + TypeScript + Vite di `apps/web/`.
- Package manager: Bun.
- Backend/API: Bun + Elysia di `apps/api/`.
- Database: PostgreSQL dengan Prisma.
- Aplikasi mobile: Expo (React Native) di `apps/mobile/`; dokumen ini hanya untuk web desktop.
- Web menggunakan HTTPS dan session melalui HttpOnly Cookie sesuai `docs/system-design/authentication.md`.
- Backend adalah trusted boundary untuk autentikasi, otorisasi, registrasi perangkat, Device Key, dan Safe PIN.

Aturan komunikasi perangkat yang telah diputuskan:

- ESP32 Controller dan ESP32-CAM memulai komunikasi ke API melalui HTTPS. Server tidak dapat membuka koneksi langsung ke board.
- Setiap board mempunyai Device Key/token sendiri.
- Device Key ditulis ke `secrets.h` lokal yang tidak di-commit, kemudian firmware di-flash melalui USB.
- API menyimpan hash token, bukan token mentah.
- Keputusan teknis selengkapnya ada di `docs/system-design/device-communication.md`.

**Status implementasi:** menurut dokumen sistem yang disertakan, device routes dan integrasi firmware ke server belum diimplementasikan. Bentuk route dan payload device masih perlu disepakati di `docs/system-design/api-contracts.md` bagian 8 dan tiket terkait. Jangan menganggap desain ini sebagai kontrak API final.

## 4. Shell halaman dan perilaku scroll

Halaman mempertahankan shell Settings yang sama dengan tab lain:

- Sidebar kiri. Frame Figma masih memakai titik di menu; implementasi **mempertahankan sidebar aplikasi saat ini yang sudah memakai ikon**.
- Judul halaman `Settings`.
- Supporting text: `Manage your profile, notification, and device connection.`
- Account/device chip di kanan atas mengikuti komponen header yang sudah ada.
- Settings tab bar berisi tepat tiga tab:
  - `Profile`
  - `Notifications`
  - `Device Connection` (aktif)
- Footer halaman setelah konten Safe PIN.

### 4.1 Viewport dan scroll

- Frame Figma berukuran `1440 × 1080 px`.
- Sidebar memiliki lebar `236 px` dan **fixed** ketika konten utama di-scroll.
- Area konten di sebelah kanan melakukan vertical scrolling.
- Di frame Figma, `Sidebar` merupakan fixed child pertama; frame menggunakan vertical overflow dan clip content.
- Status SmartSafe mini di bagian bawah sidebar ikut tetap berada di sidebar.
- Header Settings, tab bar, dan kelima section berada di area kanan yang dapat di-scroll bersama.

Jangan membuat seluruh halaman ikut scroll sebagai satu bidang; perilaku yang diinginkan adalah sidebar tetap, area kanan yang bergerak.

### 4.2 Urutan konten

Urutan section pada frame:

1. Registered Devices.
2. Device Components.
3. Device Provisioning.
4. Device Diagnostics.
5. Safe PIN.

Main content menggunakan lebar sekitar `1100 px` pada posisi `x = 270 px` di frame desktop. Ukuran dan posisi ini adalah ukuran frame Figma, bukan breakpoint responsive.

## 5. Registered Devices

### 5.1 Elemen visual

Section berjudul `Registered Devices` dengan subtitle:

`Status pendaftaran brankas di sistem.`

Tampilkan **satu SmartSafe sebagai satu logical device**, bukan dua kartu terpisah untuk tiap board. Baris perangkat berisi:

- Nama perangkat: `SmartSafe`.
- Deskripsi: `Brankas pintar (ESP32 Controller + ESP32-CAM)`.
- `Device ID` dengan aksi salin/copy.
- `Registration Status` dengan status `Active` atau `Inactive`.
- `Last Sync (Controller)` yang berasal dari heartbeat ESP32 Controller sebagai board utama.

Gunakan satu ikon pada judul section. Jangan mengulang logo/ikon brankas di dalam baris SmartSafe. Tidak ada tombol menu tiga titik pada baris perangkat.

### 5.2 Perilaku dan status

- Hanya ada satu SmartSafe pada instalasi/workspace.
- Tombol `Register` hanya muncul ketika belum ada SmartSafe terdaftar dan hanya tersedia untuk Master.
- Member tidak mendapat tombol Register.
- `Active` / `Inactive` adalah **status pendaftaran**, bukan status koneksi.
- SmartSafe `Active` selama ESP32 Controller mempunyai Device Key yang valid; `Inactive` jika key board utama belum ada atau sudah dicabut (diputuskan 30 Nov 2026).
- UI harus membaca Registration Status dari backend dan tidak menghitungnya sendiri di client.
- Status koneksi harus dilihat dari `Last Sync` dan Device Status di kartu masing-masing komponen.
- Setelah tidak ada heartbeat selama 90 detik, koneksi board terkait menjadi Offline. Jangan mengganti arti Registration Status menjadi Online/Offline.
- Device ID dibuat server saat Register dengan format `JB-SAFE-` diikuti nomor urut 4 digit, misalnya `JB-SAFE-0001` (diputuskan 30 Nov 2026).

## 6. Device Components

### 6.1 Elemen visual

Section berjudul `Device Components` dengan subtitle:

`Detail teknis tiap modul pada SmartSafe.`

Gunakan satu ikon pada judul section. Di bawahnya tampilkan dua kartu terpisah dan setara:

**ESP32 Controller**

- Deskripsi: `Main controller (sensor, actuator, komunikasi)`.
- Heartbeat terakhir.
- Firmware version.
- Wi-Fi signal (`RSSI`).
- `Device Status`: `Online`, `Offline`, atau `Belum terhubung`.

**ESP32-CAM**

- Deskripsi: `Modul kamera (capture dan upload foto)`.
- Heartbeat terakhir.
- Firmware version.
- Wi-Fi signal (`RSSI`).
- `Device Status`: `Online`, `Offline`, atau `Belum terhubung`.

Setiap kartu tidak perlu ikon modul tambahan di dalam kartu; ikon cukup satu di judul section. Jangan menambahkan badge Online/Offline kedua di samping nama modul karena status koneksi sudah ditampilkan di metrik `Device Status`.

### 6.2 Status koneksi dan data

- Setiap board mempunyai heartbeat sendiri.
- Heartbeat dikirim setiap 30 detik.
- Board menjadi `Offline` setelah 90 detik tanpa heartbeat.
- Tampilkan waktu heartbeat terakhir, versi firmware, dan RSSI dari data yang benar-benar dilaporkan perangkat.
- **Kolom terakhir pada kedua kartu adalah `Device Status`, bukan `Device Key`.** Nilainya `Online`, `Offline`, atau `Belum terhubung` (diputuskan 30 Nov 2026).
- `Belum terhubung` dipakai untuk board yang belum punya Device Key aktif atau belum pernah mengirim heartbeat. Heartbeat, firmware, dan RSSI ditampilkan `—`. `Offline` hanya untuk board yang pernah terhubung lalu diam lebih dari 90 detik.
- Status apakah suatu board sudah memiliki Device Key ditampilkan pada bagian Device Provisioning, bukan di kartu Device Components.
- Status teks harus tetap terbaca tanpa mengandalkan warna saja.

## 7. Device Provisioning — Master only

### 7.1 Elemen visual

Section berjudul `Device Provisioning` dengan subtitle (tanpa badge `Master Only`; keputusan 30 Nov 2026):

`Kelola Device Key (device token) untuk tiap modul (create, rotate, revoke).`

Satu baris per board:

- ESP32 Controller.
- ESP32-CAM.

Setiap baris menampilkan status key dan action sesuai kondisi:

| Kondisi key | Status | Action yang tersedia |
|---|---|---|
| Key tersedia | `Key Configured` | Rotate, Revoke |
| Key belum tersedia | `No Key` | Create |

Action yang tidak relevan dengan kondisi key dibuat disabled, bukan dihilangkan dari posisi tombol pada baris. Status key hanya berada di section Provisioning; jangan menambahkannya kembali di Device Components.

Section juga menampilkan kotak info di kanan atas: `Rotate / Revoke perlu password Master.` dengan keterangan bahwa key lama langsung nonaktif dan brankas Offline sampai board di-flash ulang.

### 7.2 Create dan key ditampilkan satu kali

- Master dapat membuat Device Key untuk board yang belum memiliki key. Create juga meminta password Master kembali, sama seperti Rotate dan Revoke (diputuskan 30 Nov 2026).
- Setelah Create berhasil, tampilkan key mentah **hanya satu kali** di dialog/modal.
- Dialog memuat tombol `Copy`, peringatan bahwa key tidak dapat dilihat lagi setelah dialog ditutup, dan instruksi berikutnya:
  1. Tempel key ke `secrets.h` lokal untuk board yang sesuai.
  2. Flash ulang board melalui USB.
- Jangan tampilkan key mentah di halaman, tabel, log, response pembacaan status, atau dialog lain setelah kesempatan satu kali tersebut.
- Tutup dialog berarti key tidak dapat dilihat kembali. Jika hilang, Master harus membuat/mengganti key melalui proses yang disetujui.

### 7.3 Rotate dan Revoke

- Rotate dan Revoke meminta password Master kembali sebelum operasi dijalankan.
- Dialog konfirmasi harus menjelaskan bahwa key lama langsung berhenti bekerja.
- Setelah key lama dicabut, board tidak bisa mengautentikasi ke API. Brankas akan terlihat Offline sampai konfigurasi baru di-flash ke board jika operasi dilanjutkan dengan key baru.
- Rotate menghasilkan key baru dan mengikuti dialog one-time display, Copy, serta instruksi `secrets.h` dan flash board seperti Create.
- Revoke mencabut key dan tidak menampilkan key baru.
- Operasi sensitif ini harus menghasilkan audit record yang aman tanpa menyimpan atau mencatat nilai key mentah.


## 8. Device Diagnostics

### 8.1 Tujuan dan elemen visual

Bagian ini menjawab:

`Apakah perangkat dan aliran datanya sehat?`

Bagian ini **bukan** tempat untuk melihat kondisi sensor atau keadaan fisik brankas. Jangan menampilkan nilai suhu, kelembapan, status pintu, atau status kunci di sini; data tersebut tetap pada Dashboard dan Monitoring.

Tampilkan lima pemeriksaan berikut sebagai kartu ringkas:

| Pemeriksaan | Keterangan | Kondisi |
|---|---|---|
| `Telemetri diterima` | Waktu terakhir data telemetri diterima dari perangkat/controller. | `OK`; `Peringatan` jika data lebih lama dari 3 menit (Stale); `Tidak ada data` jika belum pernah diterima. |
| `Sensor melapor` | Apakah SHT31 mengirim nilai yang valid. | `OK` atau `Tidak ada data`; jangan tampilkan angka sensor. |
| `Waktu perangkat (NTP)` | Apakah event menggunakan waktu perangkat hasil sinkronisasi NTP atau hanya waktu penerimaan server (`received_at`). | `OK` jika timestamp event berasal dari waktu perangkat; `Peringatan` jika hanya memakai `received_at`; `Tidak ada data` jika sumber waktunya belum dapat diperiksa. |
| `Sinkron PIN` | Apakah versi konfigurasi PIN yang diterapkan brankas sama dengan versi terbaru di server. | `OK` jika sama; `Peringatan` saat PIN baru sudah disimpan tetapi brankas belum menerapkannya; `Tidak ada data` jika Master belum pernah menyimpan PIN atau status belum tersedia. |
| `Upload foto terakhir` | Hasil upload foto terakhir dari ESP32-CAM. | `OK` jika berhasil; `Peringatan` jika gagal; `Tidak ada data` jika belum ada hasil. |

Label status UI:

- `OK`
- `Peringatan`
- `Tidak ada data`

Kondisi Stale dijelaskan sebagai penyebab `Peringatan` pada pemeriksaan Telemetri diterima; jangan mengubah makna status Offline pada Device Components.

### 8.2 Grid, jarak, dan komponen

- Kartu disusun dalam grid **2–2–1**:
  - Baris 1: Telemetri diterima | Sensor melapor.
  - Baris 2: Waktu perangkat (NTP) | Sinkron PIN.
  - Baris 3: Upload foto terakhir di kolom kiri.
- Ukuran kartu desktop pada frame: sekitar `526 × 64 px`.
- Jarak horizontal antarkartu: `16 px`.
- Jarak vertikal antarbaris: `12 px`.
- Kartu memakai surface lavender-gray lembut, radius membulat, dan shadow halus yang sama dengan komponen dashboard. Tidak memakai garis tepi yang terlihat.
- Isi kartu disejajarkan menjadi kolom: ikon/status pemeriksaan dan nama/deskripsi di kiri, badge status, lalu detail di kanan.
- Teks panjang boleh membungkus ke baris berikutnya; jangan biarkan deskripsi atau detail menimpa kolom status.
- Jarak antara badge status dan detail berada dalam nested horizontal Auto Layout dengan `Item spacing` `8 px`. Jarak ini diatur terpisah dari jarak kolom parent.
- Komponen utama di Figma: `DeviceDiagnosticCard / OK` dan `DeviceDiagnosticCard / Warning`. Perubahan layout umum sebaiknya dilakukan pada main component agar seluruh instance konsisten.

Ukuran di atas adalah detail komposisi frame desktop, bukan breakpoint responsive.

### 8.3 Refresh dan batas interaksi

- Data diperbarui otomatis setiap 15 detik, mengikuti polling halaman live data. Judul section menampilkan `Terakhir diperbarui: <waktu>` dengan ikon refresh sebagai keterangan waktu polling terakhir; ini bukan tombol tes.
- Setiap pemeriksaan menampilkan keterangan waktu/detail terakhir bila tersedia.
- Tidak ada tombol `Test Sensor` atau `Test Connection`. Board memulai komunikasi ke server; server tidak dapat menghubungi board secara langsung.
- Jangan menampilkan status sehat hanya karena request baru dimulai. Status harus berasal dari heartbeat, telemetry, konfigurasi PIN yang diterapkan, atau hasil upload yang dapat diverifikasi.
- Payload untuk validitas sensor, provenance waktu NTP, dan kegagalan upload masih perlu disepakati pada tiket JB-003 dan JB-005. Sampai data yang dibutuhkan tersedia, tampilkan `Tidak ada data`.

## 9. Safe PIN — Master only

### 9.1 Elemen visual

Section berjudul `Safe PIN` dengan subtitle (tanpa badge `Master Only`):

`Atur PIN brankas (6 digit, tiap digit 1–4) dan sinkronkan ke perangkat.`

Baris status menampilkan:

- `Status PIN`.
- Indikator `Menggunakan PIN bawaan firmware` jika Master belum menetapkan PIN baru.
- `Status Sinkronisasi`.
- Status `Belum ada PIN baru`, `Menunggu brankas`, atau `Sudah diterapkan`, disertai waktu penerapan ketika tersedia.
- Tombol `Atur PIN`.

### 9.2 Mengatur dan menyinkronkan PIN

- Hanya Master yang dapat mengatur PIN.
- PIN berisi tepat **6 digit**.
- Setiap digit hanya boleh bernilai `1` sampai `4`, sesuai tombol fisik B1–B4.
- Master memasukkan PIN dua kali: PIN baru dan konfirmasi PIN.
- Validasi kedua input harus cocok sebelum disimpan.
- Setelah penyimpanan berhasil, PIN **tidak pernah ditampilkan lagi**. Jangan menaruh PIN dalam response pembacaan status, log, telemetry, atau audit metadata.
- Setelah PIN disimpan, server menaikkan config version. ESP32 mengambil konfigurasi melalui alur heartbeat dan melaporkan versi yang sudah diterapkan.
- Selama Master belum pernah menyimpan PIN, status sinkronisasi `Belum ada PIN baru` (tidak ada yang ditunggu dari brankas).
- Setelah PIN disimpan dan sampai versi pada brankas sama dengan versi terbaru server, tampilkan `Menunggu brankas`.
- Setelah versi yang benar dilaporkan, tampilkan `Sudah diterapkan` beserta waktunya.
- Sebelum PIN baru dikonfigurasi, tampilkan informasi bahwa brankas masih memakai PIN bawaan firmware.
- Pemeriksaan PIN dan keputusan membuka brankas tetap dilakukan secara lokal oleh ESP32. Server tidak pernah memutuskan untuk membuka solenoid.

**Keputusan yang masih perlu dikonfirmasi:** apakah pengubahan PIN juga meminta password Master kembali. Cara menyimpan PIN di server dan format data/config yang diterima ESP32 juga masih perlu disepakati di `device-communication.md` bagian 4.2 dan tiket JB-006.

Modal/form PIN belum mempunyai frame terpisah di Figma. Perilaku dan validasinya di atas adalah requirement handoff; implementasikan dengan pola modal/form dan design system Settings yang sudah ada tanpa mengklaim modal tersebut sebagai frame visual final.

## 10. Hak akses Master dan Member

| Bagian | Master | Member |
|---|---|---|
| Registered Devices | Lihat status; Register jika belum ada SmartSafe | Lihat status saja; tidak ada Register |
| Device Components | Lihat detail teknis dan status kedua board | Lihat detail teknis dan status kedua board secara read-only |
| Device Provisioning | Lihat status key; Create, Rotate, Revoke sesuai izin | Disembunyikan seluruhnya |
| Device Diagnostics | Lihat pemeriksaan dan status | Lihat pemeriksaan dan status secara read-only |
| Safe PIN | Lihat status dan mengatur PIN | Disembunyikan seluruhnya |

Frontend menyembunyikan Device Provisioning dan Safe PIN untuk Member. Registered Devices, Device Components, dan Device Diagnostics tidak menyediakan tindakan perubahan untuk Member.

Authorization tetap wajib dilakukan backend. Menyembunyikan tombol atau section di frontend bukan kontrol keamanan. Backend harus memeriksa role dari session server-side pada setiap operasi sensitif.

## 11. Keadaan UI yang harus ditangani

| State | Perilaku yang diharapkan |
|---|---|
| Loading | Tampilkan placeholder/loading yang mengikuti pola aplikasi; jangan menampilkan nilai contoh sebagai data aktual. |
| Belum ada SmartSafe terdaftar | Tampilkan empty state Registered Devices dan tombol Register hanya untuk Master. |
| Komponen belum memiliki key | Tampilkan `No Key` di Device Provisioning dan sediakan Create untuk Master. |
| Belum ada data | Pemeriksaan terkait menampilkan `Tidak ada data`. |
| Belum terhubung | Komponen tanpa key aktif atau belum pernah mengirim heartbeat: Device Status `Belum terhubung`, nilai lain `—`. |
| Offline | Tampilkan status komponen Offline setelah 90 detik tanpa heartbeat. |
| Stale | Telemetri lebih lama dari 3 menit menampilkan `Peringatan` dengan detail Stale. |
| Gagal memuat | Tampilkan pesan gagal memuat yang aman; jangan mengganti error dengan data contoh seolah-olah aktual. |

Modal key yang menampilkan secret sekali, konfirmasi Rotate/Revoke, dan form PIN merupakan state interaksi yang harus ditangani walaupun belum disediakan sebagai frame terpisah.

## 12. Batas API, firmware, dan data

- `docs/system-design/api-contracts.md` bagian 8 masih berstatus `PROPOSAL / TBD`; route shape dan payload belum final.
- Jangan mengarang route atau payload berdasarkan nama tombol di Figma.
- Rute device harus mengautentikasi masing-masing board melalui Device Key/token sendiri, bukan session user.
- Format token yang diputuskan: `jbx_dev_` diikuti 32 random bytes dalam base64url; server menyimpan SHA-256 hash saja.
- Token mentah hanya ditampilkan satu kali saat Create/Rotate. Jangan simpan di browser storage atau log.
- Wi-Fi SSID/password dan API base URL berada di `secrets.h`, bukan di Settings.
- Heartbeat: setiap 30 detik; Offline setelah 90 detik tanpa heartbeat.
- Telemetry: setiap 60 detik; data yang lebih tua dari 3 menit adalah Stale.
- Halaman web melakukan polling setiap 15 detik.
- Safe PIN dikirim ke ESP32 melalui mekanisme konfigurasi/heartbeat; detail route dan format data masih terbuka.
- Nilai sensor yang ditampilkan di Dashboard dan Monitoring tidak boleh diduplikasi di Device Diagnostics.

Lihat `docs/system-design/device-communication.md`, `docs/system-design/api-contracts.md`, `docs/system-design/authorization.md`, serta tiket JB-002, JB-003, JB-005, JB-006, dan JB-011 untuk rincian implementasi yang relevan.

## 13. Visual implementation guidance

- Pertahankan shell Settings yang sudah ada: sidebar, header, tiga tab, account/device chip, dan footer.
- Gunakan typography Inter dan design tokens project: canvas `#F7F5F8`, surface `#FFFFFF`, soft surface `#F1EDF5`, brand primary `#887BA6`, deep plum `#51475F`, text utama `#302D36`, dan text sekunder `#77727F`.
- Gunakan card putih dengan shadow halus yang sama dengan Dashboard; jangan menambahkan garis tepi mencolok.
- Kartu Device Components berdiri sendiri dengan white surface, tanpa border, radius dan soft shadow dari design system. Jangan mengulang ikon modul di dalam kartu.
- Kartu Device Diagnostics memakai soft lavender-gray surface, tanpa border, radius kecil, dan `Elevation/Soft` shadow.
- Gunakan alignment dan spacing konsisten; jangan mengecilkan font hanya untuk memaksakan satu baris.
- Status selalu mempunyai label teks. Warna hijau/amber/abu hanya pendukung, bukan satu-satunya pembeda.
- Gunakan komponen dan token frontend yang sudah ada. Jangan menambahkan dependency UI hanya untuk meniru frame.

## 14. Responsive behavior

Figma hanya menyediakan satu frame desktop `1440 × 1080 px`. Tidak ada frame tablet atau mobile untuk tab ini.

Aturan responsive di bawah adalah kebutuhan implementasi, bukan desain Figma yang sudah disahkan:

- Sidebar mengikuti pola navigasi responsive aplikasi pada viewport sempit.
- Dua kartu Device Components dapat ditumpuk ketika lebar tidak cukup.
- Grid Device Diagnostics dapat berubah menjadi satu kolom pada viewport sempit, dengan urutan pemeriksaan tetap sama.
- Registered Devices, status key, dan Safe PIN tidak boleh menyebabkan horizontal overflow.
- Tombol dan modal harus tetap dapat digunakan pada viewport sempit.
- Jangan mengubah komposisi desktop hanya untuk menyelesaikan breakpoint mobile.

## 15. Accessibility

- Semua aksi dapat dioperasikan dengan keyboard pada web dan memiliki visible focus.
- Setiap tombol icon-only (misalnya Copy) mempunyai accessible name.
- Modal memiliki heading, focus management, dan aksi Cancel/Close yang jelas sesuai tingkat risikonya.
- Field PIN mempunyai label programatik, input numerik terbatas 1–4, dan pesan validasi yang dapat dibaca screen reader.
- Status Online/Offline, Active/Inactive, OK/Peringatan/Tidak ada data, dan status key disampaikan melalui teks, bukan warna saja.
- Jangan menampilkan Device Key mentah di accessibility tree setelah dialog one-time display ditutup.
- Feedback loading, sukses, dan gagal diumumkan secara aksesibel.

## 16. Acceptance criteria

### Registered Devices
- [ ] Hanya satu SmartSafe ditampilkan sebagai logical device.
- [ ] Device ID, Registration Status, dan Last Sync (Controller) ditampilkan.
- [ ] Active/Inactive tidak dipakai sebagai pengganti status koneksi.
- [ ] Register hanya muncul ketika belum ada SmartSafe dan hanya untuk Master.

### Device Components
- [ ] Ada dua kartu: ESP32 Controller dan ESP32-CAM.
- [ ] Setiap kartu menampilkan heartbeat, firmware, RSSI, dan Device Status Online/Offline/Belum terhubung.
- [ ] Board tanpa key aktif atau tanpa heartbeat tampil `Belum terhubung` dengan nilai `—`.
- [ ] Tidak ada Device Key status di kartu komponen.
- [ ] Tidak ada badge Online/Offline duplikat di samping nama board.
- [ ] Status koneksi berasal dari heartbeat yang dapat diverifikasi.

### Device Provisioning
- [ ] Hanya Master yang dapat melihat section.
- [ ] Create, Rotate, dan Revoke tersedia sesuai status key per board.
- [ ] Create, Rotate, dan Revoke meminta password Master.
- [ ] Key baru/hasil Rotate hanya terlihat satu kali, dengan Copy, warning, dan instruksi `secrets.h` lalu flash board.
- [ ] Rotate dan Revoke meminta password Master.
- [ ] UI memperingatkan bahwa key lama langsung tidak berlaku dan board harus di-flash ulang.
- [ ] Key mentah tidak muncul pada halaman, log, atau status API.

### Device Diagnostics
- [ ] Lima pemeriksaan ditampilkan dalam grid 2–2–1 pada desktop.
- [ ] Status menggunakan OK, Peringatan, atau Tidak ada data.
- [ ] Telemetri lebih lama dari 3 menit menjadi Peringatan/Stale.
- [ ] Pemeriksaan SHT31 tidak menampilkan nilai sensor.
- [ ] Pemeriksaan NTP, Sinkron PIN, dan Upload foto memakai data backend yang dapat diverifikasi.
- [ ] Data diperbarui setiap 15 detik.
- [ ] Tidak ada tombol Test Sensor atau Test Connection.
- [ ] Tidak ada nilai suhu, kelembapan, pintu, atau kunci pada section ini.

### Safe PIN
- [ ] Hanya Master yang dapat melihat dan mengatur section.
- [ ] PIN berisi 6 digit dan setiap digit hanya 1–4.
- [ ] PIN dimasukkan dua kali dan kedua nilai harus cocok.
- [ ] PIN tidak pernah ditampilkan lagi setelah tersimpan.
- [ ] Status sinkronisasi menampilkan Belum ada PIN baru, Menunggu brankas, atau Sudah diterapkan beserta waktunya.
- [ ] Saat belum disetel, UI menjelaskan bahwa brankas masih memakai PIN bawaan firmware.

### General
- [ ] Settings tetap mempunyai tepat tiga tab.
- [ ] Sidebar tetap ketika area konten kanan di-scroll.
- [ ] Member hanya melihat Registered Devices, Device Components, dan Device Diagnostics secara read-only.
- [ ] Tidak ada pengaturan Wi-Fi/API Endpoint, test button, atau dukungan multi-safe.
- [ ] Tidak ada data sample yang disajikan sebagai data aktual setelah API terhubung.
- [ ] UI tidak mengklaim operasi berhasil sebelum backend mengonfirmasi hasil.

## 17. Open decisions / hal yang belum ditetapkan

Jangan menyelesaikan hal berikut dengan asumsi:

1. Apakah pengubahan Safe PIN meminta password Master kembali.
2. Format PIN/config yang dikirim ke ESP32 dan perlindungan nilai PIN di server.
3. Bentuk final route dan payload untuk registrasi, status perangkat, heartbeat/config, dan Device Key (`api-contracts.md` bagian 8; JB-002, JB-003, JB-006).
4. Payload yang dapat membuktikan validitas SHT31, sumber waktu NTP, dan kegagalan upload foto (JB-003 dan JB-005).

Diputuskan pemilik proyek 30 Nov 2026 (sebelumnya terbuka):

- Device ID: `JB-SAFE-` + nomor urut 4 digit, dibuat server saat Register.
- Schema: satu baris SmartSafe, satu baris tetap per board, dan riwayat Device Key terpisah (`database.md` bagian 2.3).
- `Active` selama ESP32 Controller punya Device Key valid.
- Create key pertama meminta password Master.
- Device Status ketiga `Belum terhubung`; status sinkronisasi PIN ketiga `Belum ada PIN baru`.
- Tanpa badge `Master Only`; sidebar memakai ikon seperti aplikasi saat ini.

Desain halaman dan batas UI-nya sudah tersedia. Hal yang masih terbuka di atas adalah keputusan teknis/API dan implementasi, bukan alasan untuk mengubah kembali komposisi visual yang sudah disetujui.

**Catatan 30 Nov 2026 (tiket JB-002, API sudah dibuat).** Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda:

- Kotak info di bagian 7.1 hanya menyebut `Rotate / Revoke perlu password Master.`, tetapi **Create juga meminta password Master** (bagian 7.2). API menolak ketiganya tanpa password yang benar. Register SmartSafe tidak meminta password, tetapi tetap dicatat di audit log. Penyesuaian teks kotak info diputuskan bersama desainer/pemilik proyek saat JB-011.
- Setelah **Revoke**, board tidak punya Device Key aktif, jadi Device Status-nya `Belum terhubung` (bukan Offline). Jika board itu ESP32 Controller, SmartSafe menjadi `Inactive`. Kalimat "Offline sampai board di-flash ulang" di bagian 7.1 dan 7.3 hanya berlaku untuk **Rotate**: board menjadi Offline 90 detik setelah heartbeat terakhir, sampai di-flash dengan key baru.
- Butir 3 di atas: route dan payload untuk registrasi, status perangkat, dan Device Key sudah ditetapkan dan diimplementasikan (`api-contracts.md` bagian 8). Yang masih terbuka hanya heartbeat/config (JB-003, JB-006). Catatan status implementasi di bagian 3 dan butir 6 bagian 18 dibaca dengan pembaruan ini.
- Nama SmartSafe selalu `SmartSafe` (tidak ada kolom nama). Respons status untuk Member tidak memuat status Device Key sama sekali.
- Deregister SmartSafe (lalu Register lagi dengan nomor berikutnya, misalnya `JB-SAFE-0002`) belum ada; perlu desain dan tiket sendiri.

**Catatan 30 Nov 2026 (tiket JB-003, API selesai).** Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda:

- Butir 3 dan 4 di atas: route dan payload heartbeat dan telemetri sudah ditetapkan (`api-contracts.md` bagian 4.1 dan 4.2). Validitas SHT31 dan sumber waktu NTP kini bisa dibuktikan, jadi kalimat terakhir bagian 8.3 hanya masih berlaku untuk kegagalan upload foto (JB-005) dan Sinkron PIN (JB-006). Yang masih terbuka di butir 3 hanya config/PIN (JB-006).
- `GET /api/v1/settings/device-connection` kini memuat `diagnostics` untuk Master dan Member, berisi fakta mentah dari telemetri terakhir, bukan label OK/Peringatan: `last_telemetry_at` (waktu server menerima telemetri terakhir; Stale > 3 menit dihitung di UI), `sensors_reporting` (suhu dan kelembapan sama-sama ada), dan `device_clock_synced` (telemetri terakhir membawa `occurred_at` dari NTP). Ketiganya `null` sebelum ada telemetri. Pemetaan ke `OK`, `Peringatan`, atau `Tidak ada data` dikerjakan di JB-011 sesuai tabel bagian 8.1.
- Pemeriksaan `Waktu perangkat (NTP)` di bagian 8.1 menyebut timestamp **event**. Event perangkat belum ada (JB-004), jadi API membaca `occurred_at` dari **telemetri** terakhir.
- `Belum terhubung` juga berlaku setelah Revoke sampai board mengirim heartbeat pertama dengan key baru; heartbeat itu tidak memicu notifikasi "kembali online". Notifikasi Offline dan kembali online dikirim per board (ESP32 Controller dan ESP32-CAM masing-masing).

**Catatan 30 Nov 2026 (tiket JB-004, event perangkat).** Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda:

- Event perangkat kini ada (`POST /api/v1/device/events`, `api-contracts.md` bagian 4.2.1), tetapi pemeriksaan `Waktu perangkat (NTP)` tetap membaca `occurred_at` dari **telemetri** terakhir, bukan dari event: telemetri datang tiap 60 detik, sedangkan event jarang dan tidak teratur (keputusan pemilik proyek, 30 Nov 2026). Alasan "event perangkat belum ada" pada catatan JB-003 di atas tidak berlaku lagi; kesimpulannya tetap.

**Catatan 1 Des 2026 (tiket JB-005, foto evidence).** Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda:

- Pemeriksaan `Upload foto terakhir` di bagian 8.1 kini punya data: `diagnostics.last_photo_at` (waktu server menerima foto terbaru) dan `diagnostics.last_photo_failed_at` (waktu event `camera.upload_failed` terbaru), keduanya `null` bila belum ada (`api-contracts.md` bagian 8.1). Kamera tidak melaporkan kegagalan; server mencatat `camera.upload_failed` bila alarm foto tidak mendapat foto dalam 60 detik dan ESP32-CAM punya key aktif. Yang lebih baru dari keduanya adalah hasil terakhir (`OK` untuk foto, `Peringatan` untuk gagal); pemetaan di UI dikerjakan di JB-011.
- Kalimat terakhir bagian 8.3 dan catatan JB-003 di atas ("hanya masih berlaku untuk kegagalan upload foto (JB-005) dan Sinkron PIN (JB-006)") kini hanya berlaku untuk Sinkron PIN (JB-006).

**Catatan 1 Des 2026 (tiket JB-006, API Safe PIN).** Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda:

- Keputusan terbuka butir 1 dan 2 di bagian 17 (dan kalimat "Keputusan yang masih perlu dikonfirmasi" di bagian 9.2) sudah diputuskan pemilik proyek 1 Des 2026: mengubah PIN **meminta password Master lagi**, dengan batas yang sama seperti Device Key (5 salah per 15 menit). Server hanya menyimpan salt acak 16 byte dan SHA-256(salt ‖ 6 digit), tersegel; ESP32 mengambilnya lewat `GET /api/v1/device/config`. Butir 3 untuk heartbeat/config juga sudah ditetapkan (`api-contracts.md` bagian 4.1, 4.2.3, 8.1, dan 8.4). Kalimat terakhir bagian 8.3 tidak berlaku lagi: Sinkron PIN kini punya data.
- Bagian 12, butir "Safe PIN dikirim ke ESP32 … detail route dan format data masih terbuka": kini ditetapkan. Jawaban heartbeat membawa `config_version`; bila berbeda, ESP32 Controller mengambil `GET /api/v1/device/config` (ESP32-CAM ditolak `403`) dan melaporkan versi yang diterapkan lewat `applied_config_version` (`api-contracts.md` bagian 4.2.3).
- Route: `PUT /api/v1/settings/device-connection/safe-pin` dengan `{ pin, confirm_pin, current_password }`; jawaban `{ safe_pin: { status, set_at, applied_at } }`. PIN tidak pernah dikembalikan.
- Status di `GET /api/v1/settings/device-connection`: `safe_pin.status` `not_set` = `Belum ada PIN baru`, `pending` = `Menunggu brankas`, `applied` = `Sudah diterapkan` dengan `applied_at`; `safe_pin` hanya untuk Master. `Sinkron PIN` di Diagnostics membaca `diagnostics.pin_in_sync` (Master dan Member): `true` = `OK`, `false` = `Peringatan`, `null` = `Tidak ada data`.
- Koreksi atas catatan di bagian 2: kombinasi `Menggunakan PIN bawaan firmware` bersama `Menunggu brankas` **bisa terjadi**, yaitu tepat setelah Master menyimpan PIN pertama dan sebelum brankas menerapkannya. Respons API saat `pending` (dengan `applied_at` `null`) tidak membedakan PIN pertama dari penggantian PIN berikutnya, saat brankas masih memakai PIN Master sebelumnya. Jadi indikator PIN bawaan hanya pasti benar untuk `not_set`; cara JB-011 menampilkan indikator saat `pending` perlu diputuskan pemilik proyek (atau API perlu menambah satu fakta).

**Catatan 1 Des 2026 (tiket JB-011, halaman web selesai).** Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda:

- Halaman ada di `/settings/device-connection`; Settings tetap tiga tab, dan tab ketiga kini tautan yang bisa dibuka semua akun. Master melihat kelima bagian; Member hanya Registered Devices, Device Components, dan Device Diagnostics.
- Keputusan pemilik proyek: (1) `Menggunakan PIN bawaan firmware` hanya tampil saat `safe_pin.status` `not_set`; saat `pending` halaman menampilkan baris netral tanpa menyebut PIN mana yang aktif, tanpa perubahan API (menutup catatan terbuka JB-006 di atas). (2) Teks dialog baru (membuat, merotasi, dan mencabut key; dialog key satu kali dengan langkah `secrets.h`; form Atur PIN; pesan) memakai bahasa Inggris; label status, diagnostik, dan status Safe PIN tetap bahasa Indonesia. (3) Kotak info Provisioning memakai teks `Create / Rotate / Revoke perlu password Master.` dan `Setelah Rotate, key lama langsung nonaktif dan brankas Offline sampai board di-flash ulang. Setelah Revoke, board Belum terhubung.` (menggantikan teks Figma di bagian 7.1). (4) Mini status sidebar dan chip header tetap statis (di luar cakupan; tindak lanjut). Tindak lanjut ini selesai di tiket JB-012 (1 Des 2026, lihat catatan di bawah).
- Pilihan implementer: polling 15 detik; galat pemuatan pertama menampilkan Try again, sedangkan kegagalan refresh berikutnya mempertahankan data terakhir dengan catatan "Couldn't refresh"; Last Sync `—` selama ESP32 Controller `Belum terhubung`; foto sukses dan gagal dengan waktu yang sama dihitung gagal; `sensors_reporting` `false` atau `null` menjadi `Tidak ada data`; tombol Atur PIN dan tombol key nonaktif sampai SmartSafe terdaftar; footer `SmartSafe · Settings`; key hanya ada di state dialog, Escape tidak menutupnya, dan Copy punya fallback.
- Perbandingan visual dengan frame Figma pada 1440 sudah diperiksa pemilik proyek (1 Des 2026): tampilan normal. Belum ada: menghapus PIN atau mengembalikannya ke PIN bawaan, dan deregister SmartSafe.

**Catatan 1 Des 2026 (tiket JB-012, status perangkat di shell).** Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda:

- Halaman ini tidak lagi menjalankan loop polling sendiri. Halaman membaca store bersama (`deviceConnectionStore.ts`) yang juga dipakai kartu sidebar dan chip header, dengan polling 15 detik selama pengguna masuk. Galat pemuatan pertama (Try again) dan catatan gagal refresh tidak berubah. Respons Register dan simpan PIN langsung diterapkan ke store lalu dimuat ulang, dan aksi key memicu muat ulang segera, sehingga shell ikut berubah. Membuka halaman menampilkan data bersama yang bisa berumur hingga 15 detik.

## 18. Catatan untuk coding agent

Sebelum implementasi:

1. Baca root `AGENTS.md`.
2. Baca `docs/frontend.md` dan `docs/backend.md` sesuai area pekerjaan.
3. Baca `docs/system-design/device-communication.md` bagian 3, 4.1–4.3, 5, 6, dan 7.
4. Baca `docs/system-design/architecture.md`, `database.md`, `api-contracts.md`, `data-flow.md`, dan `authorization.md`.
5. Baca tiket JB-002, JB-003, JB-006, dan JB-011 sebelum mengubah API atau UI.
6. Cocokkan setiap operasi dengan API contract dan implementasi aktual. Route di bagian 8 `api-contracts.md` masih proposal; jangan menebak nama route atau payload.
7. Implementasikan hanya tab Settings / Device Connection. Jangan mengubah Profile atau Notifications.
8. Jangan menambahkan Wi-Fi/API Endpoint settings, Test Sensor/Test Connection, atau flow untuk lebih dari satu SmartSafe.
9. Jangan menaruh Device Key mentah di client state yang persisten, browser storage, URL, atau log.
10. Jalankan test, lint, dan build yang relevan. Catat hasil sebenarnya dan hal yang belum bisa diverifikasi.

## Catatan 3 Des 2026 — reset ke PIN bawaan firmware (JB-013)

Tanpa revisi Figma, sesuai keputusan pemilik proyek (juga desainer):

- Di bagian Safe PIN, tombol sekunder `Kembalikan ke PIN bawaan` / `Reset to firmware PIN` ada di bawah `Atur PIN`. Tombol ini hanya untuk Master dan hanya tampil saat PIN dari web sedang dipakai.
- Dialog `Kembalikan ke PIN bawaan firmware?` meminta password Master, lalu tombol merah `Kembalikan PIN`.
- Setelah reset:
  - Status PIN: `Menunggu brankas kembali ke PIN bawaan firmware.`, dengan Sinkronisasi `Menunggu brankas` · `Dikembalikan <waktu> · belum diterapkan.`;
  - setelah board melapor versi baru: badge `Menggunakan PIN bawaan firmware` dan teks `Brankas kembali memakai PIN bawaan firmware.`.

## Catatan 3 Des 2026 — deregister SmartSafe (JB-014)

Tanpa revisi Figma, sesuai keputusan 3 Des 2026 (desainer menyetujui desain dari agent):

- Di baris SmartSafe pada Registered Devices, setelah Last Sync, ada tombol bergaris merah `Deregister` dengan ikon tempat sampah (gaya yang sama dengan `Revoke`). Hanya untuk Master. Di lebar HP tombol turun ke baris baru.
- Dialog `Deregister SmartSafe?` / `Deregister the SmartSafe?`:
  - teks peringatan: kedua Device Key langsung berhenti, board ditolak sampai di-flash dengan key baru, event/telemetri/foto tetap sebagai riwayat, daftar ulang memberi Device ID baru, dan brankas kembali ke PIN bawaan firmware;
  - kolom `Ketik JB-SAFE-0001 untuk konfirmasi` (huruf besar/kecil diabaikan) dan `Kata sandi Master`;
  - tombol `Batal` dan tombol merah `Deregister SmartSafe`.
- Setelah berhasil: halaman kembali ke `Belum ada SmartSafe yang terdaftar` dengan tombol `Daftarkan`, dan pesan `SmartSafe JB-SAFE-0001 sudah di-deregister. Daftarkan lagi untuk mendapatkan Device ID baru.`.
- Sidebar dan chip header menampilkan `SmartSafe belum terdaftar`. Dashboard dan Monitoring menampilkan banner belum terdaftar tanpa nilai live, sedangkan riwayat event dan foto tetap tampil.
- Penjelasan untuk pengguna (kapan memakai deregister, dan menambah brankas): [`docs/guides/smartsafe-deregister.md`](../../guides/smartsafe-deregister.md).
