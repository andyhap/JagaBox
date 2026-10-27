# Dashboard SmartSafe — Design Handoff

## 1. Referensi

- Figma file: **SmartSafe Dashboard — Desktop**
- Page: `04 Dashboard Desktop`
- Frame: `Dashboard / Desktop — 1440`
- Node ID: `4:2`
- Figma URL: https://www.figma.com/design/dY7HjncxRnpJky5C4LCD3X/SmartSafe-Dashboard-%E2%80%94-Desktop?node-id=2-3&t=XYfcUxzBIqadtGMO-1
- Target utama: desktop dengan frame acuan sekitar **1440 × 1080 px**.
- Screenshot visual: `../reference/dashboard-reference.png`

## 2. Arah visual

Dashboard minimalis dengan warna dasar abu-abu terang bernuansa lavender, permukaan putih, aksen ungu lavender, shadow halus, kartu membulat, dan tipografi Inter. Pertahankan whitespace yang lega dan jangan menambahkan dekorasi yang tidak ada pada referensi.

### Warna yang teridentifikasi pada desain

| Token | Hex | Pemakaian |
|---|---|---|
| Canvas / background | `#f7f5f8` | Latar halaman utama |
| Surface | `#ffffff` | Sidebar dan kartu |
| Brand primary | `#887ba6` | Logo, aksen lavender, ikon utama |
| Background soft | `#f1edf5` | Menu aktif, badge dan area lembut |
| Brand deep | `#51475f` | Teks aksen pada permukaan soft |
| Text primary | `#302d36` | Judul dan isi penting |
| Text secondary | `#77727f` | Deskripsi dan label |
| Text tertiary | `#a6a0ac` | Metadata dan keterangan sekunder |
| Status info | `#8294b0` | Ikon/status informasi |
| Status warning | `#b9925f` | Event peringatan |
| Status critical | `#be7d8b` | Event kritis |

### Font, radius, shadow

- Font utama: **Inter**.
- Sidebar: radius luar sekitar `22px`; shadow lembut ke kanan.
- Navigasi aktif: radius sekitar `10px`.
- Kartu metrik: radius sekitar `16px`.
- Kartu device map: radius sekitar `18px`.
- Kartu alert: radius sekitar `12px`.
- Shadow umum: sangat halus, kira-kira `0 3px 7px rgba(73, 64, 84, 0.05)`.
- Panel utama dapat memiliki shadow sedikit lebih kuat, kira-kira `0 6px 12px rgba(73, 64, 84, 0.08)`.

Gunakan CSS variables agar warna, radius, dan shadow konsisten.

## 3. Layout utama

### Sidebar

- Di sisi kiri, permukaan putih, tinggi penuh pada desktop, lebar desain sekitar `236px`.
- Merek di bagian atas: logo kotak lavender berisi huruf `S`, teks `SmartSafe`, subteks `IOT SECURITY`.
- Grup `WORKSPACE`: `Dashboard` (aktif), `Monitoring`, `Alerts & Events`, `Camera & Evidence`.
- Grup `SYSTEM`: `Settings`.
- Menu aktif diberi latar lavender lembut.
- Kartu bagian bawah sidebar berisi `Demo workspace`, `No live device connected`, dan `Design preview only`.

### Header

- Berada di area konten sebelah kanan sidebar.
- Judul `Dashboard overview`.
- Subjudul `Monitor your SmartSafe device and review recent activity.`
- Di kanan header, chip perangkat dengan `SmartSafe 01`, `Demo device`, dan avatar berisi `H`.

### Banner status monitoring

Panel horizontal tepat di bawah header, selebar area konten desktop.

- Judul: `Monitoring preview`
- Deskripsi: `No live device connected. Values and event rows below are illustrative placeholders.`
- Badge: `Offline`
- Metadata: `Last sync: —`

### Kartu metrik

Empat kartu sejajar pada desktop dengan ukuran dan gap konsisten. Masing-masing kartu menonjolkan nilai/status dengan ukuran teks besar.

1. **Door status** — `Closed` — `Demo state · Reed switch`
2. **Temperature** — `27.4 °C` — `Demo value · SHT31`
3. **Humidity** — `58 %` — `Demo value · SHT31`
4. **Movement** — `Stable` — `Demo state · MPU6050`

### Grid konten utama

Gunakan dua kolom pada desktop: panel kiri lebih lebar (sekitar `710px`), panel kanan sekitar `370px`, dengan gap sekitar `20px`. Panel utama pertama berada di area sekitar `y=350px` setelah baris metrik; baris bawah dimulai sekitar `y=750px`. Ini adalah panduan proporsi agar hasil mendekati screenshot, bukan alasan untuk memakai absolute positioning pada seluruh elemen.

#### SmartSafe device map (panel kiri atas)

- Judul: `SmartSafe device map`
- Subjudul: `Illustrative sensor placement · not a physical pinout`
- Badge: `DEVICE OVERVIEW`
- Ilustrasi brankas di tengah, terdiri dari bidang berlapis dengan radius membulat, aksen lavender, handle/lock/keypad sederhana.
- Label di perangkat: `SMARTSAFE`, `ESP32 · Smart access`.
- Marker sensor di sekeliling perangkat:
  - kiri atas: `RFID`
  - kiri bawah: `Reed switch`
  - atas tengah: `ESP32-CAM`
  - kanan atas: `SHT31`
  - kanan bawah: `MPU6050`
- Gunakan garis konektor tipis berwarna lavender jika dapat dibuat dengan rapi.
- Diagram bersifat konseptual, **bukan pinout atau wiring elektronik yang tervalidasi**.

#### Alerts & events (panel kanan atas)

- Judul: `Alerts & events`
- Subjudul: `Latest illustrative events`
- Badge jumlah: `03`
- Tiga baris kartu event dengan ikon severity warna soft:

| Event | Keterangan | Waktu |
|---|---|---|
| `Unexpected movement detected` | `MPU6050 · illustrative event` | `Today · demo data` |
| `Door state changed` | `Reed switch · illustrative event` | `Today · demo data` |
| `Camera evidence unavailable` | `ESP32-CAM · not connected` | `Preview placeholder` |

#### Sensor & actuator inventory (panel kiri bawah)

Judul `Sensor & actuator inventory`. Susun 6 item dalam grid dua kolom pada desktop; setiap item menggunakan ikon kecil, nama komponen, deskripsi, dan status.

| Nama | Deskripsi | Status |
|---|---|---|
| `RFID reader` | `Access method` | `Available in design` |
| `Reed switch` | `Door state` | `Demo status` |
| `MPU6050` | `Motion / shock` | `Demo status` |
| `SHT31` | `Temperature + humidity` | `Demo values` |
| `Solenoid + buzzer` | `Lock / local alarm` | `Status not verified` |
| `LED RGB + TFT` | `Local indicators` | `Status not verified` |

#### Camera & evidence (panel kanan bawah)

- Judul: `Camera & evidence`
- Subjudul: `ESP32-CAM · photo evidence`
- Empty state dengan ikon kamera di lingkaran lavender.
- Judul empty state: `No evidence yet`
- Deskripsi: `Images will appear when the camera flow is connected.`
- Metadata bawah: `No live stream assumed`

### Footer

Teks kecil: `SmartSafe dashboard · Design preview`.

## 4. Perilaku dan batasan implementasi

- Gunakan React + TypeScript + Vite yang sudah ada di root repository (`src/`, `public/`, dan `package.json` root).
- Data metrik dan event adalah **placeholder/demo statis**.
- Tidak ada live device, data sensor nyata, streaming kamera, atau backend API yang diasumsikan tersedia.
- Jangan membuat atau mengimplementasikan halaman Monitoring, Alerts, Camera, Settings, atau Login pada tugas Dashboard ini.
- Jangan menggunakan screenshot referensi sebagai gambar latar. Bangun UI memakai komponen React dan CSS.
- Utamakan CSS/SVG sederhana untuk ilustrasi device map dan ikon; jangan menambah dependency baru tanpa alasan.
- Buat layout responsif, tetapi prioritaskan kesesuaian desktop dengan frame acuan. Tablet/mobile dapat mengurangi kolom dan menumpuk panel tanpa overflow horizontal.
- Navigasi nonaktif tetap tampil sebagai item navigasi, tanpa mengarang route/halaman baru.

## 5. Pengecekan hasil

1. Run the build script from the repository root using `bun run build`.
2. Run `bun run lint` from the repository root if the script is available.
3. Run `bun run dev` from the repository root.
4. Ambil screenshot browser pada viewport `1440 × 900` atau setara dan bandingkan dengan `../reference/dashboard-reference.png`.
5. Perbaiki alignment, whitespace, ukuran kartu, dan tipografi yang paling jauh berbeda.
6. Laporkan file yang berubah serta hasil build/lint yang benar-benar dijalankan.
