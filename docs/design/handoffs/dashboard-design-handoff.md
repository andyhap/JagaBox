# Dashboard SmartSafe — Design Handoff

## 1. Referensi

- Figma file: **SmartSafe Dashboard — Desktop**
- Page: `04 Dashboard Desktop`
- Frame: `Dashboard / Desktop — 1440`
- Node ID: `4:2`
- Target frame: `1440 × 1080 px`
- Screenshot manual: `../reference/dashboard-reference.png`.

## 2. Arah visual

Dashboard menggunakan canvas abu-abu terang bernuansa lavender, panel putih, aksen plum/lavender, permukaan tanpa border tegas, shadow halus, radius membulat, dan font Inter. Jaga whitespace dan hierarki teks. Jangan menambahkan neon/glow atau dekorasi yang tidak tampak di desain.

Acuan gaya yang tampak pada frame ini: Inter; canvas `#F7F5F8`; surface `#FFFFFF`; soft surface `#F1EDF5`; brand primary `#887BA6`; deep plum `#51475F`; text utama `#302D36`; teks sekunder `#77727F`; shadow ringan dan radius membulat. Nilai ini dirangkum dari frame web, bukan hasil ekspor halaman Foundations. Jika warna tampak berbeda pada screenshot Figma terbaru yang kamu ekspor, prioritaskan fill pada frame web yang sedang dikerjakan dan catat perbedaannya.

## 3. Shell halaman

### Sidebar

- Lebar sekitar `236px`, tinggi mengikuti viewport desktop.
- Brand mark kotak lavender berisi `S`; brand `SmartSafe`; descriptor `IOT SECURITY`.
- Grup `WORKSPACE`: `Dashboard` (aktif), `Monitoring`, `Alerts & Events`, `Camera & Evidence`.
- Grup `SYSTEM`: `Settings`.
- Di bagian bawah: `Demo workspace`, `No live device connected`, `Design preview only`.
- Gunakan state aktif pada Dashboard dan pertahankan item lain sebagai navigasi; jangan mengarang fungsionalitas halaman yang belum dibuat.

### Header

Area utama dimulai sekitar x=`270px`.

- Judul: `Dashboard overview`
- Subtitle: `Monitor your SmartSafe device and review recent activity.`
- Chip perangkat: `SmartSafe 01`, `Demo device`, avatar berisi `H`.

### Monitoring preview banner

- Judul: `Monitoring preview`
- Deskripsi: `No live device connected. Values and event rows below are illustrative placeholders.`
- Status: `Offline`
- Metadata: `Last sync: —`

Banner ini menjelaskan data di layar bersifat ilustratif dan belum berasal dari perangkat nyata.

## 4. Metric cards

Empat kartu horizontal pada desktop, masing-masing kurang lebih `260 × 142px`, pada baris dengan top sekitar `184px`.

| Label | Nilai | Detail |
|---|---|---|
| Door status | `Closed` | `Demo state · Reed switch` |
| Temperature | `27.4 °C` | `Demo value · SHT31` |
| Humidity | `58 %` | `Demo value · SHT31` |
| Movement | `Stable` | `Demo state · MPU6050` |

Angka/status merupakan konten sampel dari desain, bukan telemetry yang telah diverifikasi.

## 5. SmartSafe device map

Panel berjudul `SmartSafe device map` dengan subtitle `Illustrative sensor placement · not a physical pinout` dan badge `DEVICE OVERVIEW`.

- Ilustrasi safe di tengah menggunakan bentuk berlapis, radius membulat, handle, keypad/lock.
- Label perangkat: `SMARTSAFE`; subtitle `ESP32 · Smart access`.
- Sensor markers: `RFID` di kiri atas, `Reed switch` kiri bawah, `ESP32-CAM` atas tengah, `SHT31` kanan atas, `MPU6050` kanan bawah.
- Gunakan connector tipis lavender jika dapat disusun secara bersih.
- Ilustrasi ini bersifat konseptual. Jangan menganggapnya diagram wiring atau pinout yang tervalidasi.

## 6. Alerts & events preview

Panel berjudul `Alerts & events`, subtitle `Latest illustrative events`, dengan badge jumlah `03`. Isi tiga alert:

| Judul | Detail | Waktu/status sekunder |
|---|---|---|
| `Unexpected movement detected` | `MPU6050 · illustrative event` | `Today · demo data` |
| `Door state changed` | `Reed switch · illustrative event` | `Today · demo data` |
| `Camera evidence unavailable` | `ESP32-CAM · not connected` | `Preview placeholder` |

Ikuti pola visual alert item yang terlihat pada frame: ikon severity, judul, detail sumber, dan waktu/status sekunder. Sertakan label teks agar state tidak dikomunikasikan dengan warna saja; tidak diperlukan ekspor component-library terpisah.

## 7. Sensor & actuator inventory

Panel `Sensor & actuator status`/`Sensor & actuator inventory` menampilkan enam item dalam grid dua kolom:

| Komponen | Deskripsi | Status sampel |
|---|---|---|
| RFID reader | `Access method` | `Available in design` |
| Reed switch | `Door state` | `Demo status` |
| MPU6050 | `Motion / shock` | `Demo status` |
| SHT31 | `Temperature + humidity` | `Demo values` |
| Solenoid + buzzer | `Lock / local alarm` | `Status not verified` |
| LED RGB + TFT | `Local indicators` | `Status not verified` |

Gunakan ikon sederhana, nama, deskripsi, dan status. Status aktuator tidak boleh diartikan sebagai bukti kondisi fisik yang terverifikasi.

## 8. Camera & evidence empty state

- Judul: `Camera & evidence`
- Subtitle: `ESP32-CAM · photo evidence`
- Empty-state title: `No evidence yet`
- Copy: `Images will appear when the camera flow is connected.`
- Note: `No live stream assumed`

Gunakan ikon kamera di lingkaran lavender dan surface lembut. Jangan menggambar feed live palsu atau mengklaim streaming tersedia.

## 9. Footer

`SmartSafe dashboard · Design preview`

## 10. Batas implementasi

- Frontend React + TypeScript + Vite berada di `apps/web/`.
- Gunakan CSS project yang ada; tidak perlu menambah Tailwind atau UI framework hanya untuk meniru desain.
- Bangun UI dari komponen nyata; jangan memakai screenshot sebagai background.
- Data metrik, event, status perangkat, dan evidence adalah placeholder.
- Jangan mengimplementasikan screen lain saat scope hanya Dashboard.
- Pertahankan layout responsif: desktop prioritas, panel dapat ditumpuk di tablet/mobile, tanpa horizontal overflow.

## 11. Validasi

Dari root repository jalankan `bun run build`, `bun run lint`, lalu `bun run dev`. Bandingkan browser pada viewport desktop dengan ekspor screenshot terbaru di `../reference/`. Catat mismatch visual dan jangan menyatakan validasi visual sudah dilakukan jika belum benar-benar memeriksa hasilnya.

---

## Catatan 25 Nov 2026 — perlu revisi desain

Desain di dokumen ini **tidak diubah**. Keputusan perangkat 25 Nov 2026 (`docs/system-design/device-communication.md`) membuat beberapa elemen tidak punya sumber data. Desainer perlu merevisinya; agen jangan mengimplementasikan versi lama:

- **Kartu `Movement: Stable`** (dan baris sensor MPU6050) tidak punya sumber data: guncangan hanya datang sebagai event alarm `alarm.shock`, bukan pembacaan terus-menerus. Telemetri hanya berisi suhu, kelembapan, status pintu, dan status kunci (software).
- **Status kunci (software)** ikut dikirim sebagai telemetri, tetapi belum punya tempat di desain.
- **State `Stale`** (pembacaan lebih dari 3 menit) belum punya desain; begitu juga `Offline` setelah 90 detik tanpa heartbeat.

## Catatan 1 Des 2026 — tiket JB-012 (status perangkat nyata di shell)

Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda. Kartu bawah sidebar dan chip perangkat di header kini menampilkan Device Status ESP32 Controller yang nyata (satu polling 15 detik bersama dengan halaman Device Connection), bukan `Demo workspace`, `No live device connected`, `Design preview only`, atau `SmartSafe 01` / `Demo device`:

- Belum ada SmartSafe: kartu `SmartSafe belum terdaftar` / `Daftarkan di Pengaturan > Koneksi perangkat` (Inggris: `Register it in Settings > Device connection`); chip `SmartSafe` / `Belum terdaftar`, titik abu-abu.
- Online / Offline: kartu `SmartSafe Online` atau `SmartSafe Offline` / `Last Sync: <waktu>`; chip `<Device ID>` / `Online` atau `Offline`, titik hijau atau merah (`--color-danger`).
- `Belum terhubung`: kartu `SmartSafe Belum terhubung` / `Last Sync: —`; chip `<Device ID>` / `Belum terhubung`, titik abu-abu.
- Sebelum data pertama tiba: `SmartSafe` / `Memuat status…`. Polling yang gagal mempertahankan nilai terakhir. Baris `Design preview only` di kartu sidebar dihapus. Avatar di chip tetap.
- Teks dalam dua bahasa lewat kamus i18n (kunci `shellDevice.*`).

## Catatan 3 Des 2026 — keputusan pemilik proyek (JB-009)

Pemilik proyek, yang juga desainernya, memutuskan Figma **tidak direvisi**. Catatan 25 Nov 2026 di atas dianggap selesai, dan kode JB-009 mengikuti keputusan di tiket `docs/tickets/JB-009-dashboard-read-api.md` (bagian Decisions), bukan desain lama.
