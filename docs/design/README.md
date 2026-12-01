# SmartSafe Dashboard — Screen Handoff

Folder ini berisi dokumentasi Markdown dan screenshot acuan untuk frame web SmartSafe serta landing page publik JagaBox. Handoff tersedia untuk enam frame utama, tiga tab Settings (Profile, Notifications, dan Device Connection), dan satu landing page dengan tiga breakpoint. Handoff Device Connection ditambahkan pada 30 Nov 2026 berdasarkan keputusan pemilik proyek di `docs/system-design/device-communication.md` bagian 4.3 dan frame Figma terbaru. Kehadiran handoff mendokumentasikan desain dan batas implementasi; tidak otomatis berarti integrasi backend atau firmware sudah tersedia.

## Struktur

```text
docs/design/
├── README.md
├── reference/
│   ├── dashboard-reference.png
│   ├── monitoring-reference.png
│   ├── alerts-events-reference.png
│   ├── camera-evidence-reference.png
│   ├── login-reference.png
│   ├── forgot-password-reference.png
│   ├── settings-profile-reference.png
│   ├── settings-notification-reference.png
│   ├── landing-page-desktop-reference.png
│   ├── landing-page-tablet-reference.png
│   └── landing-page-mobile-reference.png
└── handoffs/
    ├── dashboard-design-handoff.md
    ├── monitoring-design-handoff.md
    ├── alerts-events-design-handoff.md
    ├── camera-evidence-design-handoff.md
    ├── login-design-handoff.md
    ├── forgot-password-design-handoff.md
    ├── settings-account-design-handoff.md
    ├── settings-notifications-design-handoff.md
    ├── settings-device-connection-design-handoff.md
    └── landing-page-design-handoff.md
```

## Frame yang didokumentasikan

| Dokumen | Frame Figma | Node ID |
|---|---|---|
| `dashboard-design-handoff.md` | Dashboard / Desktop — 1440 | `4:2` |
| `monitoring-design-handoff.md` | Monitoring / Desktop — 1440 | `28:2214` |
| `alerts-events-design-handoff.md` | Alerts & Events / Desktop — 1440 | `19:1114` |
| `camera-evidence-design-handoff.md` | Camera & Evidence / Desktop — 1440 | `25:1485` |
| `login-design-handoff.md` | Login / Desktop — 1440 | `109:535` |
| `forgot-password-design-handoff.md` | Forgot Password / Desktop — 1440 | `109:610` |
| `settings-notifications-design-handoff.md` | Settings / Notifications / Desktop - 1440 | `65:1464` |
| `settings-account-design-handoff.md` | Settings / Profile / Desktop - 1440 | belum dicantumkan |
| `settings-device-connection-design-handoff.md` | Settings / Device Connection / Desktop - 1440 | `65:1823` |
| `landing-page-design-handoff.md` | JagaBox Landing / Desktop 1440, Tablet 768, Mobile 390 | `214:3`, `214:620`, `214:1233` |

Sumber Figma: [SmartSafe Dashboard — Desktop](https://www.figma.com/design/dY7HjncxRnpJky5C4LCD3X/SmartSafe-Dashboard--Desktop).

## Stack dan instruksi agent

- Frontend: React + TypeScript + Vite di `apps/web/`.
- Package manager: Bun.
- Backend: Bun + Elysia di `apps/api/`.
- Instruksi coding agent: root `AGENTS.md`. Tidak menggunakan `CLAUDE.md` sebagai file instruksi proyek.

## Referensi gambar

Screenshot frame yang memiliki referensi ada di `reference/`. Referensi layar dashboard berukuran 1440 × 1080 px. Referensi landing page adalah ekspor halaman penuh: 1440 × 4970 (desktop), 768 × 5769 (tablet), dan 390 × 7518 (mobile). Jika desain Figma berubah, ekspor ulang frame terkait secara manual dengan nama file yang sama.

## Settings scope

- `settings-account-design-handoff.md` mendokumentasikan hanya tab Settings / Profile (Account) berdasarkan `reference/settings-profile-reference.png`.
- `settings-notifications-design-handoff.md` mendokumentasikan tab Settings / Notifications berdasarkan `reference/settings-notification-reference.png`: satu Telegram bot untuk satu grup, Delivery History, dan routing Telegram.
- `settings-device-connection-design-handoff.md` mendokumentasikan tab Settings / Device Connection pada frame Figma `65:1823`: satu SmartSafe logis, dua kartu komponen dengan Device Status, provisioning Device Key, lima pemeriksaan diagnostics dalam grid 2–2–1, dan Safe PIN. Frame menggunakan sidebar fixed dan area kanan yang dapat di-scroll.
- Screenshot referensi Device Connection: `reference/settings-device-connection-reference.png` (seluruh halaman, 1440 × 1199). Data contohnya ilustratif; bila bertentangan, aturan di handoff yang berlaku.
- Desain Figma dan handoff tersedia. Sejak 30 Nov 2026 (tiket JB-002) API untuk registrasi, status, dan Device Key sudah ada (`docs/system-design/api-contracts.md` bagian 8); heartbeat, telemetri, dan data `diagnostics` sudah ada sejak JB-003; fakta foto sejak JB-005; API Safe PIN (`PUT …/safe-pin`, status `safe_pin`, `diagnostics.pin_in_sync`) sejak JB-006 (1 Des 2026). Halaman web sudah diimplementasikan (JB-011, 1 Des 2026; pemeriksaan visual pada 1440 oleh pemilik proyek masih terbuka); integrasi firmware belum. Setiap handoff menetapkan kebutuhan UI dan batas perilaku; endpoint yang disebut tetap harus dicocokkan dengan API contract dan implementasi aktual.

## Batasan dokumentasi

- Nilai sensor, event, timestamp, dan status yang tampak di desain adalah contoh/mockup kecuali dinyatakan sebagai data nyata oleh backend.
- Tidak ada dokumen Foundations, Component Library, UI States, Design Review Notes terpisah, atau prompt khusus Claude dalam paket ini.
- Jika Figma berisi teks lama yang menyebut Laravel, sesuaikan saat implementasi dengan stack yang dipilih, Bun + Elysia.

## Landing Page handoff

- `handoffs/landing-page-design-handoff.md` mendokumentasikan landing page publik JagaBox pada page Figma `05 Landing Page`: Desktop 1440 (`214:3`), Tablet 768 (`214:620`), dan Mobile 390 (`214:1233`).
- Landing page mengikuti revisi terakhir: tema terang dan gelap (gelap ditambahkan 9 Nov 2026, warna dari dark mode Dashboard), satu aksi eksternal ke GitHub, tanpa Sign in, CTA `See the features`, atau tombol `Live demo`.
- Tiga breakpoint berada dalam satu dokumen handoff; tidak dibuat folder atau struktur dokumentasi baru.
- Referensi ketiga frame ada di `reference/landing-page-*-reference.png`.
- Landing page adalah aplikasi statis terpisah di `apps/landing/`, di-deploy ke Vercel, tanpa API dan tanpa login (keputusan pemilik proyek, 7 Nov 2026). Tombol GitHub tampil tidak aktif sampai repository publik.
- Logo bulat berhuruf `J` dan mockup browser/dashboard di frame adalah placeholder: implementasi memakai logo asli dan, nantinya, screenshot statis asli.

