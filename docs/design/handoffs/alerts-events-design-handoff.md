# Alerts & Events — Design Handoff

## 1. Referensi

- Figma page: `04 Dashboard Desktop`
- Frame: `Alerts & Events / Desktop — 1440`
- Node ID: `19:1114`
- Ukuran frame: `1440 × 1080 px`
- Screenshot manual: `../reference/alerts-events-reference.png`.

## 2. Tujuan halaman

Menampilkan riwayat event keamanan/perangkat beserta source, severity, timestamp, dan evidence terkait jika ada. Semua event yang ada di frame adalah contoh desain, bukan catatan dari perangkat yang sudah terkoneksi.

## 3. Shell dan header

- Sidebar bersama; menu `Alerts & Events` aktif.
- Device chip: `SmartSafe 01`, `Demo device`, avatar `H`.
- Title: `Events`.
- Subtitle: `Complete history of access attempts, sensor alerts, alarms, and device activity.`
- Footer: `SmartSafe dashboard · Design preview`.

## 4. Toolbar filter

Toolbar kira-kira pada x=`270px`, y=`112px`, lebar `1100px`, tinggi `66px`.

- Search placeholder: `Search events, source, or message…`
- Date range: `Last 30 days`
- Event type filter (nilai default tampil sebagai semua tipe event).
- Severity filter: `All severities`
- Source filter: `All sources`
- Aksi `Clear filters`.

Komponen menggunakan input/filter surface berwarna soft-lilac, tanpa outline tegas. Ini adalah tampilan desain; fungsi search, filter, sorting, dan pagination harus diimplementasikan dan diuji secara nyata sebelum dianggap berfungsi.

## 5. Event log

Kolom:

- `EVENT`
- `SOURCE`
- `SEVERITY`
- `TIMESTAMP`
- `EVIDENCE`

Frame memperlihatkan baris contoh berikut:

| Event | Source | Severity contoh | Timestamp contoh | Evidence |
|---|---|---|---|---|
| RFID access granted | RFID reader | Success | `14 Oct 2026 · 21:14:09 WIB` | `—` |
| Solenoid unlock command sent | ESP32 controller | Info | `14 Oct 2026 · 21:14:12 WIB` | `—` |
| Door opened | Reed switch | Warning | `14 Oct 2026 · 21:15:02 WIB` | `—` |
| Door closed | Reed switch | Success | `14 Oct 2026 · 21:16:41 WIB` | `—` |
| Unexpected movement detected | MPU6050 | Critical | `15 Oct 2026 · 08:42:12 WIB` | `View photo ↗` pada mock |
| Camera evidence uploaded | ESP32-CAM | Info | `15 Oct 2026 · 08:42:16 WIB` | `View photo ↗` |
| Temperature alert triggered | SHT31 | Warning | `15 Oct 2026 · 09:12:05 WIB` | `—` |
| RFID access denied | RFID reader | Warning | `15 Oct 2026 · 10:28:42 WIB` | `—` |

Metadata event `Unexpected movement detected` diambil dari `../reference/alerts-events-reference.png`. Metadata pada seluruh baris adalah data ilustratif.

Catatan visual: frame Figma memuat baris `RFID access denied` yang tampak berulang pada posisi akhir daftar. Periksa apakah ini memang disengaja atau duplikasi sebelum menetapkan final data list.

## 6. Pagination dan behavior

- Kontrol pagination menampilkan contoh halaman `1`, `2`, `3`, tombol previous/next.
- Filter/search perlu memiliki state yang jelas, empty state, dan reset behavior ketika `Clear filters` dipilih.
- Event severity harus disertai label teks; jangan mengandalkan warna saja.
- Aksi `View photo` hanya boleh membuka evidence yang benar-benar tersedia dan diotorisasi API. Jangan membuat link yang berpura-pura berfungsi.

## 7. Data integrity / safety

- Timestamp harus memakai kebijakan timezone yang jelas (mock Figma memakai `WIB` pada contoh tertentu).
- Event code dan severity final belum dikunci di design handoff. Cocokkan dengan kontrak API dan aturan tetap tim, jangan menurunkannya hanya dari judul bahasa Inggris.
- Jangan masukkan RFID UID mentah atau data sensitif jika tidak dibutuhkan.

## 8. Validasi

Implementasikan pola search field, filter controls, event rows, severity badges, dan pagination yang terlihat di frame ini. Tidak diperlukan ekspor component-library terpisah. Jalankan `bun run build` serta `bun run lint`; periksa search/filter/pagination dengan data demo yang secara eksplisit diberi label sample.

---

## Catatan 25 Nov 2026 — perlu revisi desain

Desain di dokumen ini **tidak diubah**. Katalog event dan severity sudah diputuskan pada 25 Nov 2026 (`docs/system-design/device-communication.md` bagian 3.1), sehingga pernyataan di bagian 7 bahwa kode dan severity belum dikunci sudah usang. Desainer perlu merevisi contoh berikut; agen jangan mengimplementasikan versi lama:

- **Severity** hanya `Info`, `Warning`, `Critical`. `Success` tidak ada di kosakata; `RFID access granted` dan `Door closed` menjadi `Info`, dan `Door opened` juga `Info` (bukan `Warning`).
- **Contoh `Solenoid unlock command sent` dan `Camera evidence uploaded`** bukan event katalog: server tidak mengirim perintah ke brankas, dan upload foto tidak dicatat sebagai event.
- **Alert suhu** adalah pengecekan di server atas telemetri (`environment.threshold`, Warning), bukan event dari sensor.
- Katalog lengkap: `access.granted`, `access.denied`, `alarm.access_failed`, `alarm.door_forced`, `alarm.shock`, `alarm.cleared`, `door.opened`/`door.closed`, ditambah event dari server (offline/online, upload foto gagal, ambang suhu/kelembapan).

## Catatan 1 Des 2026 — tiket JB-012 (status perangkat nyata di shell)

Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda. Kartu bawah sidebar dan chip perangkat di header kini menampilkan Device Status ESP32 Controller yang nyata (satu polling 15 detik bersama dengan halaman Device Connection), bukan `Demo workspace`, `No live device connected`, `Design preview only`, atau `SmartSafe 01` / `Demo device`:

- Belum ada SmartSafe: kartu `SmartSafe belum terdaftar` / `Daftarkan di Pengaturan > Koneksi perangkat` (Inggris: `Register it in Settings > Device connection`); chip `SmartSafe` / `Belum terdaftar`, titik abu-abu.
- Online / Offline: kartu `SmartSafe Online` atau `SmartSafe Offline` / `Last Sync: <waktu>`; chip `<Device ID>` / `Online` atau `Offline`, titik hijau atau merah (`--color-danger`).
- `Belum terhubung`: kartu `SmartSafe Belum terhubung` / `Last Sync: —`; chip `<Device ID>` / `Belum terhubung`, titik abu-abu.
- Sebelum data pertama tiba: `SmartSafe` / `Memuat status…`. Polling yang gagal mempertahankan nilai terakhir. Baris `Design preview only` di kartu sidebar dihapus. Avatar di chip tetap.
- Teks dalam dua bahasa lewat kamus i18n (kunci `shellDevice.*`).

## Catatan 3 Des 2026 — keputusan pemilik proyek (JB-009)

Pemilik proyek, yang juga desainernya, memutuskan Figma **tidak direvisi**. Catatan 25 Nov 2026 di atas dianggap selesai, dan kode JB-009 mengikuti keputusan di tiket `docs/tickets/JB-009-dashboard-read-api.md` (bagian Decisions), bukan desain lama.
