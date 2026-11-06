# SmartSafe Dashboard — Screen Handoff

Folder ini berisi dokumentasi Markdown dan screenshot acuan untuk **frame web SmartSafe**. Handoff tersedia untuk enam frame utama, Settings / Profile (Account), dan Settings / Notifications. Settings / Device Connection masih direvisi dan sengaja belum dibuatkan handoff. Kehadiran handoff mendokumentasikan desain dan batas implementasi; tidak otomatis berarti integrasi backend sudah tersedia.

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
│   └── settings-notification-reference.png
└── handoffs/
    ├── dashboard-design-handoff.md
    ├── monitoring-design-handoff.md
    ├── alerts-events-design-handoff.md
    ├── camera-evidence-design-handoff.md
    ├── login-design-handoff.md
    ├── forgot-password-design-handoff.md
    ├── settings-account-design-handoff.md
    └── settings-notifications-design-handoff.md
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

Sumber Figma: [SmartSafe Dashboard — Desktop](https://www.figma.com/design/dY7HjncxRnpJky5C4LCD3X/SmartSafe-Dashboard--Desktop).

## Stack dan instruksi agent

- Frontend: React + TypeScript + Vite di `apps/web/`.
- Package manager: Bun.
- Backend: Bun + Elysia di `apps/api/`.
- Instruksi coding agent: root `AGENTS.md`. Tidak menggunakan `CLAUDE.md` sebagai file instruksi proyek.

## Referensi gambar

Screenshot frame yang memiliki referensi ada di `reference/` dan berukuran 1440 × 1080 px. Jika desain Figma berubah, ekspor ulang frame terkait secara manual dengan nama file yang sama.

## Settings scope

- `settings-account-design-handoff.md` mendokumentasikan hanya tab Settings / Profile (Account) berdasarkan `reference/settings-profile-reference.png`.
- `settings-notifications-design-handoff.md` mendokumentasikan tab Settings / Notifications berdasarkan `reference/settings-notification-reference.png`: satu Telegram bot untuk satu grup, Delivery History, dan routing Telegram.
- Tab Device Connection masih direvisi dan belum memiliki handoff.
- Setiap handoff menetapkan kebutuhan UI dan batas perilaku; endpoint yang disebut tetap harus dicocokkan dengan API contract dan implementasi aktual.

## Batasan dokumentasi

- Nilai sensor, event, timestamp, dan status yang tampak di desain adalah contoh/mockup kecuali dinyatakan sebagai data nyata oleh backend.
- Tidak ada dokumen Foundations, Component Library, UI States, Design Review Notes terpisah, atau prompt khusus Claude dalam paket ini.
- Jika Figma berisi teks lama yang menyebut Laravel, sesuaikan saat implementasi dengan stack yang dipilih, Bun + Elysia.
