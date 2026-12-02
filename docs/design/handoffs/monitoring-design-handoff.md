# Monitoring — Design Handoff

## 1. Referensi

- Figma page: `04 Dashboard Desktop`
- Frame: `Monitoring / Desktop — 1440`
- Node ID: `28:2214`
- Ukuran frame: `1440 × 1080 px`
- Screenshot manual: `../reference/monitoring-reference.png`.

## 2. Tujuan halaman

Monitoring menyajikan pembacaan sensor saat ini, tren historis ilustratif, status koneksi perangkat, tabel pembacaan sensor, dan status aktuator. Screen ini masih merupakan design preview; nilai dan status di dalamnya bukan data live.

## 3. Shell bersama

Pertahankan sidebar `SmartSafe` yang sama dengan Dashboard, menu `Monitoring` aktif, device chip `SmartSafe 01 / Demo device` dengan avatar `H`, kartu `Demo workspace` di bagian bawah sidebar, dan footer `SmartSafe dashboard · Design preview`.

Header:

- Title: `Monitoring`
- Subtitle: `Current sensor readings, historical trends, and device health.`
- Monitoring preview banner: `No live device connected. Values and event rows below are illustrative placeholders.`; status `Offline`; `Last sync: —`.

## 4. Sensor trends

Panel: `Sensor trends`; subtitle `Illustrative readings · last 24 hours`.

- Dua seri/metrik ditunjukkan: Temperature dan Humidity.
- Temperature: `Temperature · 27.4 °C`; rentang sampel `24.1° — 28.6°`.
- Humidity: `Humidity · 58%`; rentang sampel `48% — 64%`.
- Label sumbu waktu: `00:00`, `12:00`, `24:00`.
- Chart memiliki gridline dan titik/garis tren yang ringan; tidak perlu menambah warna neon.
- Semua angka/rentang merupakan ilustrasi, bukan pembacaan perangkat.

## 5. Device health

Panel: `Device health`; subtitle `Connection state and freshness`.

- Status/info: `Live connectivity unavailable`.
- Guidance: `Status stays Unknown until a valid heartbeat is received.`
- Perangkat yang dicontohkan: `ESP32 controller` dengan `Wi-Fi / heartbeat`, dan `ESP32-CAM` dengan `Camera link / upload`.
- Timestamp: `Last seen: —`.
- Gunakan state `Unknown` bila belum ada heartbeat valid. Jangan menunjukkan Connected hanya karena halaman berhasil dibuka.

## 6. Sensor readings

Panel: `Sensor readings`; subtitle `Latest values reported by each sensor · sample data`.

Kolom: `SENSOR`, `LATEST VALUE`, `STATE`, `UPDATED`.

Contoh baris dari frame:

| Sensor | Detail | Nilai sampel | State | Updated sampel |
|---|---|---|---|---|
| SHT31 · Temperature | Ambient temperature | `27.4 °C` | Normal/sample | `—` atau waktu contoh bila dipertahankan dari frame |
| SHT31 · Humidity | Relative humidity | `58 %` | Normal/sample | `—` atau waktu contoh bila dipertahankan dari frame |
| Reed switch | Door open / closed | `Closed` | `Unknown` | `15 Oct · 18:41:58` |
| MPU6050 | Motion / shock | `Stable` | `Unknown` | `15 Oct · 18:41:55` |

Waktu yang ditampilkan di mock tidak boleh ditampilkan sebagai data baru/aktual tanpa backend. Bila backend belum siap, tampilkan label sample atau placeholder yang jelas.

## 7. Actuator status

Panel `Actuator status`; subtitle `Reported command state, not physical proof`.

- Solenoid lock: `Lock command / feedback not verified`.
- Buzzer: `Local alarm output · sample`; status contoh `Idle`.
- LED RGB: `Indicator output · sample`; status contoh `Configured`.
- TFT display: `Display health feedback unavailable`.

Jangan menyamakan perintah ke solenoid dengan bukti bahwa brankas secara fisik sudah terkunci. Feedback fisik belum ditentukan.

## 8. Komponen visual dan layout

- Pola visual yang perlu diimplementasikan dari frame ini: metric card, sensor-reading row, device-health row, status badge, dan section header. Buat komponen reusable di React bila dipakai lintas halaman; tidak diperlukan dokumen component-library terpisah.
- Susun trend, health, readings, dan actuator status dengan grid desktop yang mengikuti frame Figma.
- Gunakan gaya yang tampak pada frame: Inter, canvas `#F7F5F8`, surface putih, soft lilac `#F1EDF5`, brand `#887BA6`, text `#302D36`, secondary text `#77727F`, radius membulat, dan shadow lembut. Ini catatan per-frame agar tidak memerlukan ekspor halaman Foundations.
- Untuk layar kecil, tumpuk panel dan jaga tabel agar tetap terbaca tanpa memaksa horizontal overflow halaman.

## 9. Batas dan validasi

Belum ada API telemetry, heartbeat, query history, atau status aktuator nyata yang diimplementasikan. Jangan membuat nilai acak yang terlihat live. Sebelum merge, jalankan `bun run build` dan `bun run lint` dari root, lalu bandingkan dengan ekspor screenshot terbaru.

---

## Catatan 25 Nov 2026 — perlu revisi desain

Desain di dokumen ini **tidak diubah**. Keputusan perangkat 25 Nov 2026 (`docs/system-design/device-communication.md`) membuat beberapa elemen tidak punya sumber data. Desainer perlu merevisinya; agen jangan mengimplementasikan versi lama:

- **Baris pembacaan MPU6050 (`Motion / shock`, `Stable`)** tidak punya sumber data: guncangan hanya datang sebagai event alarm `alarm.shock`, bukan pembacaan terus-menerus.
- **Status kunci (software)** dikirim dalam telemetri 60 detik, tetapi belum punya tempat di desain. Hanya reed switch yang sensor fisik; status kunci bukan posisi baut yang terlihat.
- **State `Stale`** (pembacaan lebih dari 3 menit) belum punya desain, dan `Offline` dihitung setelah 90 detik tanpa heartbeat.

## Catatan 1 Des 2026 — tiket JB-012 (status perangkat nyata di shell)

Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda. Kartu bawah sidebar dan chip perangkat di header kini menampilkan Device Status ESP32 Controller yang nyata (satu polling 15 detik bersama dengan halaman Device Connection), bukan `Demo workspace`, `No live device connected`, `Design preview only`, atau `SmartSafe 01` / `Demo device`:

- Belum ada SmartSafe: kartu `SmartSafe belum terdaftar` / `Daftarkan di Pengaturan > Koneksi perangkat` (Inggris: `Register it in Settings > Device connection`); chip `SmartSafe` / `Belum terdaftar`, titik abu-abu.
- Online / Offline: kartu `SmartSafe Online` atau `SmartSafe Offline` / `Last Sync: <waktu>`; chip `<Device ID>` / `Online` atau `Offline`, titik hijau atau merah (`--color-danger`).
- `Belum terhubung`: kartu `SmartSafe Belum terhubung` / `Last Sync: —`; chip `<Device ID>` / `Belum terhubung`, titik abu-abu.
- Sebelum data pertama tiba: `SmartSafe` / `Memuat status…`. Polling yang gagal mempertahankan nilai terakhir. Baris `Design preview only` di kartu sidebar dihapus. Avatar di chip tetap.
- Teks dalam dua bahasa lewat kamus i18n (kunci `shellDevice.*`).

## Catatan 3 Des 2026 — keputusan pemilik proyek (JB-009)

Pemilik proyek, yang juga desainernya, memutuskan Figma **tidak direvisi**. Catatan 25 Nov 2026 di atas dianggap selesai, dan kode JB-009 mengikuti keputusan di tiket `docs/tickets/JB-009-dashboard-read-api.md` (bagian Decisions), bukan desain lama.
