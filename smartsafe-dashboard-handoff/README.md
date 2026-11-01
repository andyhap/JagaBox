# SmartSafe Dashboard — Screen Handoff

Folder ini berisi dokumentasi Markdown dan screenshot acuan untuk **frame web SmartSafe**. Enam frame utama sudah diimplementasikan sebagai UI frontend; Settings / Profile (Account) kini memiliki handoff khusus tetapi UI-nya belum diimplementasikan. Settings / Notifications dan Device Connection masih direvisi dan sengaja tidak dibuatkan handoff.

## Struktur

```text
smartsafe-dashboard-handoff/
├── README.md
├── reference/
│   ├── dashboard-reference.png
│   ├── monitoring-reference.png
│   ├── alerts-events-reference.png
│   ├── camera-evidence-reference.png
│   ├── login-reference.png
│   ├── forgot-password-reference.png
│   └── settings-profile-reference.png
└── docs/
    ├── dashboard-design-handoff.md
    ├── monitoring-design-handoff.md
    ├── alerts-events-design-handoff.md
    ├── camera-evidence-design-handoff.md
    ├── login-design-handoff.md
    ├── forgot-password-design-handoff.md
    └── settings-account-design-handoff.md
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

Sumber Figma: [SmartSafe Dashboard — Desktop](https://www.figma.com/design/dY7HjncxRnpJky5C4LCD3X/SmartSafe-Dashboard--Desktop).

## Stack dan instruksi agent

- Frontend: React + TypeScript + Vite di root repository `JagaBox/`.
- Package manager: Bun.
- Backend: Bun + Elysia di `api/`.
- Instruksi coding agent: root `AGENTS.md`. Tidak menggunakan `CLAUDE.md` sebagai file instruksi proyek.

## Referensi gambar

Screenshot ketujuh frame ada di `reference/` dan berukuran 1440 × 1080 px. Jika desain Figma berubah, ekspor ulang frame terkait secara manual dengan nama file yang sama.

## Settings scope

- `settings-account-design-handoff.md` mendokumentasikan hanya tab Settings / Profile (Account) berdasarkan `reference/settings-profile-reference.png`.
- Tab Notifications dan Device Connection sengaja tidak memiliki handoff karena desainnya masih direvisi.
- Account handoff menetapkan kebutuhan UI dan perilaku; endpoint yang disebut tetap harus dicocokkan dengan API contract dan implementasi aktual.

## Batasan dokumentasi

- Nilai sensor, event, timestamp, dan status yang tampak di desain adalah contoh/mockup kecuali dinyatakan sebagai data nyata oleh backend.
- Tidak ada dokumen Foundations, Component Library, UI States, Design Review Notes terpisah, atau prompt khusus Claude dalam paket ini.
- Jika Figma berisi teks lama yang menyebut Laravel, sesuaikan saat implementasi dengan stack yang dipilih, Bun + Elysia.
