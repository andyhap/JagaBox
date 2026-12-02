# Camera & Evidence — Design Handoff

## 1. Referensi

- Figma page: `04 Dashboard Desktop`
- Frame: `Camera & Evidence / Desktop — 1440`
- Node ID: `25:1485`
- Ukuran frame: `1440 × 1080 px`
- Screenshot manual: `../reference/camera-evidence-reference.png`.

## 2. Tujuan dan status

Halaman ini mendesain galeri metadata foto dari ESP32-CAM yang berkaitan dengan event. Mockup berisi contoh evidence dan thumbnail ilustratif. Teks frame secara eksplisit menunjukkan `SAMPLE FRAME — NOT A REAL PHOTO`; jangan menganggap gambar thumbnail sebagai foto perangkat sungguhan.

## 3. Shell dan header

- Sidebar bersama; menu `Camera & Evidence` aktif.
- Device chip `SmartSafe 01`, `Demo device`, avatar `H`.
- Judul halaman dan subtitle: `Photo records captured by ESP32-CAM and linked to security events.`
- Footer: `SmartSafe dashboard · Design preview`.

## 4. Summary cards

Contoh summary di bagian atas:

- `Evidence items`: `06` — `In this sample view`.
- `Linked events`: `05` — `Sample event references`.
- `Pending uploads`: `01` — `Illustrative queue status`.

Ketiga angka ini adalah data sample, bukan hasil query backend.

## 5. Filter toolbar dan gallery

Toolbar mencakup:

- Search: `Search evidence, event, or ID…`
- Date range: `Last 30 days`
- Trigger: `All triggers`
- Upload status: `All statuses`
- `Clear filters`.

Panel gallery berjudul `Evidence gallery` dengan petunjuk `Select an item to inspect metadata and open its related event.` Grid desktop menampilkan kartu sekitar `250 × 258px`, dua baris, tiga kolom. Frame memperlihatkan contoh ID dan item antara lain:

- `EV-0269` — Door opened — `Reed switch changed` — `15 Oct 2026 · 08:43:02 WIB`.
- `EV-0270` — Access attempt denied — `RFID access denied` — status `PENDING`.
- `EV-0265` — Door closed — `Reed switch changed` — `14 Oct 2026 · 21:16:41 WIB`.
- `EV-0262` — Movement near safe — `Motion warning` — `14 Oct 2026 · 20:05:14 WIB`.
- `EV-0257` — Camera upload interrupted — `Upload failed` — status `FAILED`.

Satu kartu lainnya tampil sebagai selected evidence `EV-0268`. Detail waktunya tercatat di panel detail di bawah. Semua identitas/waktu adalah data contoh desain.

## 6. Selected evidence details

Panel samping kanan kira-kira `302 × 534px` dengan title/eyebrow `SELECTED EVIDENCE`.

Contoh metadata yang ditampilkan:

- Title: `Unexpected movement detected`
- Reference: `EV-0268 · SAMPLE ITEM`
- Preview overlay: `SAMPLE FRAME — NOT A REAL PHOTO`
- Captured at: `15 Oct 2026, 08:42:12 WIB`
- Trigger: `MPU6050 movement`
- Source device: `ESP32-CAM · CAM-01`
- Upload status: `Uploaded · sample`
- Related event: `Unexpected movement`
- Storage key sample: `smartsafe-01/…/EV-0268.jpg`
- Note: `Storage key is a sample reference. Real object-storage metadata will come from [backend]`.

Catatan Figma masih dapat menyebut Laravel. Untuk implementasi proyek sekarang, backend yang dipilih adalah Bun + Elysia; gunakan copy netral seperti “backend” atau “API” dan jangan menyalin referensi Laravel ke UI.

Tombol aksi terlihat: `View event log` dan `Copy reference`. Implementasikan hanya sesuai behavior yang jelas: navigasi ke event terkait jika route/data tersedia, dan salin reference yang dipilih bila aksi clipboard diizinkan.

## 7. Visual dan state

- Thumbnail ilustratif di dalam area soft-lilac.
- Status upload: Uploaded/PENDING/FAILED adalah contoh status UI, bukan backend state aktual.
- Empty state ketika tidak ada evidence harus mengatakan tidak ada data, bukan menampilkan stream palsu.
- Search/filter/pagination harus benar-benar bekerja sebelum diklaim selesai.

## 8. Batas API dan keamanan

Belum ditetapkan protokol upload, storage provider, ukuran/tipe file, retention, event relation, private access, signed URLs, dan autentikasi perangkat. Jangan expose bucket publik, kredensial penyimpanan, atau storage key sensitif ke pengguna yang tidak berwenang.

## 9. Validasi

Implementasikan pola gallery card, search/filter controls, metadata panel, serta action buttons sesuai frame ini; tidak diperlukan ekspor component-library terpisah. Jalankan build/lint dari root dan bandingkan layout dengan screenshot Figma yang diekspor manual.

---

## Catatan 25 Nov 2026 — perlu revisi desain

Desain di dokumen ini **tidak diubah**. Sebagian besar hal yang di bagian 8 disebut "belum ditetapkan" sudah diputuskan pada 25 Nov 2026 (`docs/system-design/device-communication.md` bagian 6). Desainer perlu merevisi bagian berikut; agen jangan mengimplementasikan versi lama:

- **Foto hanya saat alarm.** Contoh `Door opened`, `Door closed`, dan `Movement evidence` bertentangan: pintu dibuka/ditutup biasa tidak mengambil foto. Nilai filter Trigger harus: pintu dipaksa (`PINTU`), guncangan (`GUNCANG`), dan akses gagal (`AKSES`).
- **`Pending uploads` / status `PENDING`** belum bisa diverifikasi: cara kamera melaporkan upload gagal belum diputuskan (`device-communication.md` bagian 10). Jangan tampilkan angka atau status itu sebelum ada sumber datanya.
- **Tidak ada kontrol hapus** untuk Master di desain. Diputuskan: Master dan Member boleh melihat foto, hanya Master yang menghapus.
- **Penyimpanan** adalah direktori/volume privat di VPS (disimpan 90 hari, ikut backup), bukan object storage. Teks `Storage key` / `object-storage metadata` di panel detail perlu disesuaikan. Cara API menyajikan file ke web/mobile (signed URL atau route proxy terotorisasi) masih terbuka.

## Catatan 1 Des 2026 — tiket JB-005 (upload foto di API)

Desain dan teks dari Figma di atas **tidak diubah**. Upload, penyimpanan, dan pengiriman foto ke Telegram kini ada di API (`docs/system-design/api-contracts.md` bagian 4.2.2 dan 9, `database.md` bagian 2.7); route baca untuk halaman ini belum ada (tiket JB-009). Bagian berikut bertentangan dengan implementasi:

- **`Pending uploads`, filter `Upload status`, dan status `PENDING`/`FAILED`/`Uploaded` per foto tidak punya sumber data.** Foto hanya punya baris bila sudah tersimpan; tidak ada status upload per foto. Upload gagal dideteksi server per alarm: alarm foto yang tidak mendapat foto dalam 60 detik dicatat sebagai event `camera.upload_failed` (bukan item evidence). Catatan 25 Nov 2026 di atas ("cara kamera melaporkan upload gagal belum diputuskan") sudah terjawab; kesimpulannya tetap: jangan tampilkan angka atau status itu. Penggantinya diputuskan bersama desainer saat revisi.
- **`Storage key`** di server berbentuk `<yyyy>/<mm>/<uuid>.jpg` di direktori privat `EVIDENCE_DIR`, dibuat server, dan tidak dikembalikan API. Contoh `smartsafe-01/…/EV-0268.jpg` bukan formatnya; apakah key ditampilkan sama sekali diputuskan di JB-009.
- **Trigger** hanya tiga nilai dari kamera: `PINTU` (pintu dipaksa), `GUNCANG` (guncangan), `AKSES` (3x akses gagal). Foto bisa tidak tertaut ke event (tidak ada alarm yang cocok dalam 60 detik); `Related event` harus punya keadaan kosong.
- **`Captured at`** bisa kosong bila jam kamera belum sinkron; waktu terima server selalu ada.


## Catatan 1 Des 2026 — tiket JB-012 (status perangkat nyata di shell)

Teks yang berasal dari Figma di atas tidak diubah; catatan ini yang berlaku bila berbeda. Kartu bawah sidebar dan chip perangkat di header kini menampilkan Device Status ESP32 Controller yang nyata (satu polling 15 detik bersama dengan halaman Device Connection), bukan `Demo workspace`, `No live device connected`, `Design preview only`, atau `SmartSafe 01` / `Demo device`:

- Belum ada SmartSafe: kartu `SmartSafe belum terdaftar` / `Daftarkan di Pengaturan > Koneksi perangkat` (Inggris: `Register it in Settings > Device connection`); chip `SmartSafe` / `Belum terdaftar`, titik abu-abu.
- Online / Offline: kartu `SmartSafe Online` atau `SmartSafe Offline` / `Last Sync: <waktu>`; chip `<Device ID>` / `Online` atau `Offline`, titik hijau atau merah (`--color-danger`).
- `Belum terhubung`: kartu `SmartSafe Belum terhubung` / `Last Sync: —`; chip `<Device ID>` / `Belum terhubung`, titik abu-abu.
- Sebelum data pertama tiba: `SmartSafe` / `Memuat status…`. Polling yang gagal mempertahankan nilai terakhir. Baris `Design preview only` di kartu sidebar dihapus. Avatar di chip tetap.
- Teks dalam dua bahasa lewat kamus i18n (kunci `shellDevice.*`).

## Catatan 3 Des 2026 — keputusan pemilik proyek (JB-009)

Pemilik proyek, yang juga desainernya, memutuskan Figma **tidak direvisi**. Catatan 25 Nov 2026 di atas dianggap selesai, dan kode JB-009 mengikuti keputusan di tiket `docs/tickets/JB-009-dashboard-read-api.md` (bagian Decisions), bukan desain lama.
