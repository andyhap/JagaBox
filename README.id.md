<p align="center">
  <img src="apps/web/public/logo-with-bg.svg" width="160" alt="Logo JagaBox">
</p>

<p align="center">
  <a href="README.md">English</a> | <strong>Bahasa Indonesia</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-887BA6?style=flat" alt="Lisensi: MIT"></a>
  <img src="https://img.shields.io/badge/status-in%20development-887BA6?style=flat" alt="Status: dalam pengembangan">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Bun-000000?style=flat&logo=bun&logoColor=white" alt="Bun">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white" alt="Vite">
  <img src="docs/assets/badges/elysia.svg" alt="Elysia">
  <img src="https://img.shields.io/badge/Prisma-2D3748?style=flat&logo=prisma&logoColor=white" alt="Prisma">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Expo-000020?style=flat&logo=expo&logoColor=white" alt="Expo">
</p>

# SmartSafe (JagaBox)

SmartSafe adalah sistem brankas IoT berbasis dua board ESP32: ESP32 Controller sebagai pengontrol utama (akses kartu RFID dan PIN tombol, sensor pintu, sensor getaran/gerak, sensor suhu dan kelembapan, serta alarm lokal) dan ESP32-CAM terpisah yang mengambil foto bukti saat alarm aktif.

Repositori ini berisi dashboard web, backend API, aplikasi mobile Expo, landing page statis, firmware Arduino, file deployment self-hosting, dan dokumentasi sistem.

> [!NOTE]
> Dashboard web, API, dan aplikasi mobile sudah berjalan. ESP32-CAM sudah mengirim heartbeat dan foto alarm ke API; firmware ESP32 Controller masih menunggu pembaruan dari tim hardware.

## Fitur

- **Dashboard web (`apps/web/`):** Dashboard, Monitoring, Alerts & Events, Camera & Evidence, Settings (Profile, Notifications, Device Connection), Login, dan Forgot Password, dengan tema terang dan gelap serta pilihan bahasa Inggris/Indonesia.
- **Backend API (`apps/api/`):** login dan pemulihan kata sandi lewat Resend, akun Master dan Member, notifikasi Telegram beserta riwayat pengirimannya, registrasi SmartSafe, Device Key per board, heartbeat dan telemetri, event perangkat, foto bukti privat yang disimpan 90 hari, sinkronisasi Safe PIN, dan endpoint baca untuk dashboard.
- **Aplikasi mobile (`apps/mobile/`):** login, pemulihan kata sandi, kunci biometrik, Settings (Profile, Accounts, Telegram, Device Connection), dan empat tab monitoring, semuanya memakai API yang sama.
- **Firmware (`firmware/`):** sketch Arduino untuk ESP32 Controller dan ESP32-CAM, lengkap dengan wiring dan langkah flash.

## Stack teknologi

| Bagian | Teknologi | Lokasi |
|---|---|---|
| Dashboard web | React + TypeScript + Vite SPA | `apps/web/` |
| Backend API | Bun + Elysia + Prisma | `apps/api/` |
| Aplikasi mobile | Expo (React Native) + Expo Router | `apps/mobile/` |
| Landing page | Situs statis React + TypeScript + Vite | `apps/landing/` |
| Firmware | Arduino pada ESP32 dan ESP32-CAM | [`firmware/`](./firmware/README.md) |

Backend menyimpan data aplikasi di PostgreSQL lewat Prisma dan menulis foto alarm ke direktori privat `EVIDENCE_DIR` di luar folder web server. Autentikasi memakai sesi PostgreSQL sisi server dengan cookie `HttpOnly` di web dan opaque Bearer token di mobile. Board perangkat keras berkomunikasi lewat HTTPS dengan token per board; detailnya ada di [`docs/system-design/device-communication.md`](./docs/system-design/device-communication.md) dan [`docs/system-design/architecture.md`](./docs/system-design/architecture.md).

## Struktur proyek

Folder hasil generate seperti `node_modules/` dan `dist/` tidak ditampilkan. Seluruh workspace berbagi satu `bun.lock` di root repositori.

```text
JagaBox/
├── AGENTS.md                        # Aturan bersama untuk coding agent
├── LICENSE                          # Lisensi MIT
├── README.md                        # Dokumentasi utama (bahasa Inggris)
├── README.id.md                     # Dokumentasi utama (bahasa Indonesia)
├── package.json                     # Workspace Bun, script bersama, dan dependensi ESLint
├── bun.lock                         # Satu lockfile bersama untuk semua workspace
├── eslint.config.js                 # Konfigurasi ESLint untuk web, API, dan landing
├── shell.nix                        # Versi Bun dan engine Prisma yang dipin
├── .dockerignore                    # Mengecualikan file rahasia dan output build dari image
├── .github/workflows/
│   ├── ci.yml                       # Lint, tes, build, dan migrasi di CI
│   └── images.yml                   # Build image API dan web (linux/amd64) ke GHCR
│
├── apps/
│   ├── web/                         # Dashboard web (React + Vite SPA)
│   │   ├── Containerfile            # Image produksi: nginx non-root + proxy /api
│   │   ├── deploy/                  # Konfigurasi nginx untuk fallback SPA dan proxy /api
│   │   └── src/
│   │       ├── components/          # Komponen UI bersama dan layout shell
│   │       ├── features/            # dashboard, monitoring, alerts, camera, settings, auth
│   │       └── lib/                 # Klien API, sesi, router, tema, kamus i18n EN/ID
│   │
│   ├── api/                         # Backend API (Bun + Elysia)
│   │   ├── Containerfile            # Image API non-root (juga dipakai untuk migrasi dan CLI)
│   │   ├── .env.example             # Contoh placeholder variabel lingkungan
│   │   ├── prisma/                  # Skema Prisma dan migrasi SQL
│   │   ├── scripts/create-master.ts # CLI sekali jalan untuk membuat akun Master pertama
│   │   └── src/
│   │       ├── routes/              # Rute auth, recovery, settings, dashboard, dan device
│   │       ├── services/            # Logika bisnis, notifikasi, telemetri, foto bukti, PIN
│   │       └── lib/                 # Validasi env, DB, token, rate limit, Telegram, mailer
│   │
│   ├── mobile/                      # Aplikasi Expo (React Native)
│   │   ├── .env.example             # Placeholder EXPO_PUBLIC_API_URL
│   │   ├── AGENTS.md                # Panduan agent khusus Expo
│   │   ├── LICENSE                  # Pemberitahuan MIT bawaan template Expo
│   │   └── src/
│   │       ├── app/                 # Layar Expo Router (tabs dan settings)
│   │       ├── components/          # Komponen UI bersama
│   │       ├── features/            # auth, dashboard, monitoring, alerts, camera, settings
│   │       └── lib/                 # Klien API, penyimpanan token aman, biometrik, i18n
│   │
│   └── landing/                     # Landing page statis publik (deploy ke Vercel)
│       ├── vercel.json              # Konfigurasi build Vercel, header keamanan, aturan cache
│       ├── public/                  # Logo, screenshot terang/gelap, font Inter self-hosted
│       └── src/                     # Teks EN/ID, tombol tema, section halaman, preview frame
│
├── deploy/                          # File self-hosting untuk VPS
│   ├── README.md                    # Panduan deploy, migrasi, backup, dan rollback
│   ├── compose.yaml                 # Docker atau Podman Compose (API, web, PostgreSQL)
│   ├── env.example                  # Contoh variabel lingkungan deployment
│   ├── postgres/init-roles.sh       # Inisialisasi role owner, migrasi, dan aplikasi DB
│   └── quadlet/                     # File unit Quadlet untuk Podman rootless
│
├── firmware/                        # Sketch Arduino untuk kedua board
│   ├── README.md                    # Daftar library, wiring pin, dan cara flash
│   ├── TLS.md                       # Persyaratan HTTPS/TLS untuk board
│   ├── esp32/                       # Sketch ESP32 Controller dan secrets.example.h
│   └── esp32-cam/                   # Sketch ESP32-CAM dan secrets.example.h
│
└── docs/
    ├── frontend.md                  # Panduan rekayasa dan keamanan frontend
    ├── backend.md                   # Panduan rekayasa dan keamanan backend
    ├── guides/                      # Panduan operasional (misalnya deregistrasi SmartSafe)
    └── system-design/               # Arsitektur, alur data, DB, auth, API, spesifikasi board
```

## Persyaratan

- [Bun](https://bun.com/) 1.4.3, versi yang dipin di `shell.nix` dan `.github/workflows/ci.yml`.
- PostgreSQL (dikembangkan secara lokal dengan versi 18).
- Kunci API [Resend](https://resend.com/) untuk domain pengirim terverifikasi (dipakai untuk email pemulihan kata sandi).

### Memasang Bun 1.4.3

Pakai versi yang persis sama. Rilis Bun lain bisa membaca atau menulis `bun.lock` dengan cara berbeda, sehingga `bun install --frozen-lockfile` bisa gagal atau hasilnya tidak sama dengan CI.

**Dengan Nix (opsional):** jalankan `direnv allow` sekali. [direnv](https://direnv.net/) memuat `shell.nix`, yang menyediakan Bun 1.4.3 dan engine Prisma dari nixpkgs. Tanpa direnv, awali perintah dengan `nix-shell --run '...'`. Kalau Nix tidak terpasang, `.envrc` tidak melakukan apa-apa.

**Tanpa Nix (Ubuntu, macOS, atau Linux lain):** pasang rilis yang dipin dengan skrip resmi Bun. Skrip ini memasang Bun ke `~/.bun` dan menimpa Bun yang sudah ada di sana:

```sh
curl -fsSL https://bun.sh/install | bash -s "bun-v1.4.3"
bun --version   # harus menampilkan 1.4.3
```

**Windows (PowerShell):**

```powershell
iex "& {$(irm https://bun.sh/install.ps1)} -Version 1.4.3"
bun --version
```

Kalau `bun --version` masih menampilkan versi lain, berarti ada Bun lama yang lebih dulu ditemukan di `PATH` (dari npm, snap, atau Homebrew); hapus Bun itu atau taruh `~/.bun/bin` di urutan pertama. Hindari `bun upgrade` di proyek ini, karena perintah itu memindahkan Bun dari versi yang dipin. Version manager seperti mise juga bisa dipakai, asalkan memilih versi 1.4.3.

## Menjalankan proyek secara lokal

Pasang dependensi untuk semua workspace dari root repositori:

```sh
bun install --frozen-lockfile
```

Jangan jalankan `bun install` polos atau mengubah `bun.lock` kecuali memang sedang menambah atau memperbarui dependensi.

### Dashboard web

Setiap halaman dashboard membutuhkan sesi aktif, jadi jalankan API lebih dulu. Dari root repositori:

```sh
bun run dev      # server dev Vite; meneruskan /api ke backend API
bun run build    # type-check dan build ke apps/web/dist/
bun run lint     # jalankan ESLint
bun run test     # jalankan unit test frontend di apps/web/src/
bun run preview  # pratinjau hasil build produksi
```

Untuk mengarahkan dev server web ke API bersama/remote alih-alih localhost, salin `apps/web/.env.example` ke `apps/web/.env.local` dan isi `API_PROXY_TARGET`. Gunakan Chrome atau Firefox untuk mode proxy lokal, karena Safari dapat menolak cookie sesi `Secure` di HTTP lokal.

| Rute | Halaman |
|---|---|
| `/` | Dashboard |
| `/monitoring` | Monitoring |
| `/alerts-events` | Alerts & Events |
| `/camera-evidence` | Camera & Evidence |
| `/settings` | Settings / Profile |
| `/settings/notifications` | Settings / Notifications (Member hanya melihat riwayat pengiriman) |
| `/settings/device-connection` | Settings / Device Connection (Master mengatur registrasi, Device Key, dan Safe PIN; Member melihat status) |
| `/login` | Login, termasuk kewajiban ganti kata sandi saat login pertama |
| `/forgot-password` | Forgot Password (kode pemulihan dikirim lewat Resend) |
| Path lainnya | Halaman tidak ditemukan di dalam shell aplikasi (pengunjung yang belum login diarahkan ke `/login`) |

### Backend API

Dari root repositori, `bun run dev:api` menjalankan API dan `bun run test:api` menjalankan pengujiannya.

Sebelum menjalankan API, salin `apps/api/.env.example` ke `apps/api/.env` dan ganti seluruh nilai placeholder, termasuk `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFICATION_SECRET_KEY`, dan `EVIDENCE_DIR`. Isi `EVIDENCE_DIR` dengan path absolut di luar repositori dan di luar direktori yang dilayani web server (misalnya `~/.local/share/jagabox/evidence`); API akan membuat folder tersebut secara otomatis jika belum ada.

Server API terhubung lewat `DATABASE_URL` menggunakan role aplikasi terbatas, sedangkan perintah CLI Prisma terhubung lewat `MIGRATION_DATABASE_URL` menggunakan role migrasi terpisah. Bagian 1.3 di [`docs/system-design/database.md`](./docs/system-design/database.md#13-local-development-setup) menjelaskan pembuatan database lokal beserta kedua role tersebut. Lakukan percent-encoding untuk karakter khusus pada kata sandi database (`@` menjadi `%40`, `$` menjadi `%24`), karena Bun menghapus karakter `$` mentah pada file `.env`.

Dari `apps/api/`:

```sh
cd apps/api
bun run db:generate                                              # generate Prisma client
bun run db:migrate:deploy                                        # terapkan migrasi
bun run db:migrate:dev                                           # buat migrasi baru (butuh SHADOW_DATABASE_URL)
bun run master:create --name "Nama Lengkap" --email you@example.com # sekali jalan: buat akun Master
bun run dev                                                      # jalankan API mode watch di http://localhost:3000
bun run start                                                    # jalankan API tanpa mode watch
bun run build                                                    # bundle ke apps/api/dist/
bun run typecheck                                                # type-check kode API
bun run test                                                     # jalankan pengujian API
```

Pengujian integrasi untuk autentikasi, pemulihan kata sandi, profil, akun, notifikasi, koneksi perangkat, Safe PIN, telemetri, event, dan foto bukti memerlukan database PostgreSQL sungguhan dan akan dilewati jika tidak tersedia. Arahkan `TEST_DATABASE_URL` ke database tes yang sudah dimigrasi dengan akhiran nama `_test`. **Seluruh baris di database tes akan dihapus setiap kali pengujian dijalankan**, jadi jangan pernah mengarahkannya ke database dev, staging, atau produksi.

PowerShell (Windows):

```powershell
# Sekali saja: buat jagabox_test dengan role yang sama seperti jagabox_dev (database.md, bagian 1.3).
# Jalankan dari apps/api/ dengan kata sandi yang sudah di-percent-encode. Tanda kutip tunggal mencegah PowerShell memproses $.
$env:MIGRATION_DATABASE_URL = 'postgresql://jagabox_dev_migrate:change-me@localhost:5432/jagabox_test'
$env:TEST_DATABASE_URL = 'postgresql://jagabox_dev_app:change-me@localhost:5432/jagabox_test'
bun run db:migrate:deploy
bun run test
Remove-Item Env:MIGRATION_DATABASE_URL, Env:TEST_DATABASE_URL
```

Bash atau shell POSIX:

```sh
# Sekali saja: buat jagabox_test dengan role yang sama seperti jagabox_dev (database.md, bagian 1.3).
# Jalankan dari apps/api/ dengan kata sandi yang sudah di-percent-encode. Tanda kutip tunggal mencegah shell memproses $.
export MIGRATION_DATABASE_URL='postgresql://jagabox_dev_migrate:change-me@localhost:5432/jagabox_test'
export TEST_DATABASE_URL='postgresql://jagabox_dev_app:change-me@localhost:5432/jagabox_test'
bun run db:migrate:deploy
bun run test
unset MIGRATION_DATABASE_URL TEST_DATABASE_URL
```

Daftar rute API yang sudah diimplementasikan tercantum di bagian 2.1 [`docs/system-design/api-contracts.md`](./docs/system-design/api-contracts.md).

### Aplikasi mobile

Salin `apps/mobile/.env.example` ke `apps/mobile/.env` dan isi `EXPO_PUBLIC_API_URL` dengan alamat API yang bisa dijangkau perangkat ponsel. Aplikasi mobile berfungsi untuk memantau brankas dan mengatur konfigurasi (khusus Master untuk pengaturan awal); aplikasi tidak dapat membuka kunci brankas.

Dari root repositori, `bun run dev:mobile` menjalankan dev server Expo dan `bun run lint:mobile` menjalankan ESLint. Dari `apps/mobile/`:

```sh
cd apps/mobile
bun run start              # jalankan dev server Expo
bunx expo install <pkg>    # pasang paket sesuai versi Expo SDK
bunx expo install --check  # cek kecocokan versi paket terhadap SDK
bunx tsc --noEmit          # type-check aplikasi
bun run lint               # jalankan ESLint dengan eslint-config-expo
```

### Landing page

`apps/landing/` adalah situs statis terpisah tanpa panggilan API, login, ataupun cookie, yang di-deploy ke Vercel agar tetap bisa diakses meski VPS sedang mati. Dari root repositori:

```sh
bun run dev:landing     # jalankan dev server Vite
bun run build:landing   # type-check dan build ke apps/landing/dist/
bun run test:landing    # cek teks EN/ID dan tautan repositori
```

Tombol GitHub tetap nonaktif sampai `REPOSITORY_URL` di `apps/landing/src/config.ts` diisi dengan URL repositori publik. Di Vercel, atur Root Directory proyek ke `apps/landing`; `apps/landing/vercel.json` mengatur perintah build, direktori output, header keamanan, serta aturan ignore (`apps/landing/scripts/vercel-ignore.sh`) untuk melewati build saat tidak ada perubahan di dalam `apps/landing/`.

## Deployment

VPS menjalankan dashboard web, backend API, dan PostgreSQL. Workflow `.github/workflows/images.yml` membangun dua container image `linux/amd64` dan memublikasikannya ke GHCR (tag `vX.Y.Z` untuk rilis; pemicu manual memublikasikan `:staging` dan `:sha-<short>`). Image web melayani SPA dengan fallback ke `index.html` dan meneruskan `/api` ke API pada origin yang sama. Migrasi database dijalankan secara eksplisit dari image API memakai `MIGRATION_DATABASE_URL`, bukan otomatis saat server mulai berjalan.

Lihat [`deploy/README.md`](./deploy/README.md) untuk panduan lengkap: pengaturan file lingkungan, migrasi awal dan pembuatan Master, Docker/Podman Compose atau Podman rootless dengan Quadlet, pembaruan, rollback, konfigurasi reverse proxy (beserta contoh Traefik), dan pengaturan di balik CDN atau tunnel untuk board perangkat keras.

CI (`.github/workflows/ci.yml`) menjalankan lint, unit test, build, dan migrasi Prisma terhadap database PostgreSQL sementara pada setiap pull request dan push ke `main` atau `staging`.

Aplikasi mobile dibuild terpisah (lewat EAS Build) dan mengakses API di `https://<domain>/api/v1`.

## Konfigurasi dan rahasia

Jangan pernah melakukan commit kredensial asli, token bot Telegram, device key, kata sandi database, atau kunci API Resend. File `.env` dan `secrets.h` pada firmware sudah diabaikan oleh Git. Gunakan `apps/api/.env.example`, `deploy/env.example`, dan `firmware/*/secrets.example.h` sebagai templat.

Di lingkungan produksi, jangan pasang `NODE_ENV=development` agar cookie sesi tetap memiliki atribut `Secure`, dan atur `TRUSTED_PROXY_IP_HEADER` saat berjalan di belakang reverse proxy.

## Dokumentasi

- [`AGENTS.md`](./AGENTS.md): aturan bersama untuk coding agent.
- [`docs/frontend.md`](./docs/frontend.md) dan [`docs/backend.md`](./docs/backend.md): panduan rekayasa frontend dan backend.
- [`docs/system-design/`](./docs/system-design/): arsitektur, alur data, skema PostgreSQL, autentikasi hibrida, otorisasi, kontrak API, komunikasi perangkat, deployment, dan tinjauan keamanan.
- [`docs/guides/`](./docs/guides/): panduan operasional, termasuk [cara deregistrasi SmartSafe](./docs/guides/smartsafe-deregister.md).
- [`deploy/README.md`](./deploy/README.md): panduan deployment VPS.
- [`firmware/README.md`](./firmware/README.md): panduan wiring, daftar library, dan cara flash perangkat keras.

## Lisensi

[MIT](./LICENSE). `apps/mobile/LICENSE` menyimpan pemberitahuan lisensi MIT bawaan dari template Expo yang digunakan untuk menginisialisasi aplikasi mobile.
