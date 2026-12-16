// Every string on the page, in English and Indonesian.

export type Language = 'en' | 'id'

export type Status = 'available' | 'sample' | 'partial' | 'development'

// Hardware in "Why JagaBox", in the order of about.components.
export type DeviceId = 'esp32' | 'esp32Cam' | 'rfid' | 'reed' | 'mpu6050' | 'sht31' | 'solenoid' | 'buzzer'

// Screens that get a preview. Their images are listed in screens.ts.
export type ScreenId = 'dashboard' | 'monitoring' | 'alerts' | 'evidence' | 'notifications' | 'login'

type Widen<T> = T extends string
  ? string
  : T extends readonly (infer Item)[]
    ? readonly Widen<Item>[]
    : { readonly [Key in keyof T]: Widen<T[Key]> }

const en = {
  meta: {
    title: 'JagaBox — Smart safe monitoring',
    description:
      'JagaBox watches the door, movement, temperature, and access attempts of a smart safe, records evidence photos, and alerts your Telegram group.',
  },
  nav: {
    label: 'Main',
    home: 'Home',
    about: 'About',
    features: 'Features',
    demo: 'Demo',
    tech: 'Tech',
    faq: 'FAQ',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    // Describes what the language button does: it shows the current language.
    switchLanguage: 'Language: English. Switch to Bahasa Indonesia',
    toDark: 'Switch to dark mode',
    toLight: 'Switch to light mode',
    skip: 'Skip to content',
  },
  github: {
    label: 'GitHub',
    soon: 'Repository coming soon',
    opensInNewTab: '(opens in a new tab)',
  },
  status: {
    available: 'Available',
    sample: 'Available · sample data',
    partial: 'Available (test messages) · device alerts in development',
    development: 'In development',
  },
  preview: {
    sampleData: 'Sample data',
    comingSoon: 'Screenshot coming soon',
    compareLabel: 'Compare the light and dark themes',
    compareValue: 'Light theme {light}%, dark theme {dark}%',
    light: 'Light',
    dark: 'Dark',
  },
  screens: {
    dashboard: 'Dashboard',
    monitoring: 'Monitoring',
    alerts: 'Alerts & Events',
    evidence: 'Camera & Evidence',
    notifications: 'Settings / Notifications',
    login: 'Login',
  },
  screenAlt: {
    dashboard: 'The SmartSafe dashboard with recent alerts, the device map, sensors and actuators, and the latest evidence.',
    monitoring: 'The Monitoring page with current readings, temperature and humidity trends, actuator status, and device health.',
    alerts: 'The Alerts & Events log with search and filters for date, type, severity, and source.',
    evidence: 'The Camera & Evidence gallery with photos linked to the events that triggered them.',
    notifications: 'Telegram settings with one bot and one group, a delivery history, and on/off routing per event.',
    login: 'The SmartSafe sign-in page.',
  },
  hero: {
    eyebrow: 'Smart safe monitoring',
    title: 'Know what happens to your safe, even when you are away.',
    description:
      'JagaBox watches the door, movement, temperature, and access attempts of a smart safe, records evidence photos, and alerts your Telegram group.',
    cta: 'View project on GitHub',
    caption: 'Dashboard preview / sample data',
  },
  about: {
    label: 'About',
    title: 'Why JagaBox',
    subtitle: 'A regular safe stays silent. JagaBox adds visibility, evidence, and alerts.',
    problemLabel: 'The problem',
    problem:
      'A regular safe stays silent. If someone forces it, moves it, or keeps trying the wrong card, you only find out later.',
    solutionLabel: 'The solution',
    solution:
      'JagaBox adds sensors and a camera to the safe, sends what it sees to a secure server, and shows it in one dashboard.',
    components: [
      { name: 'ESP32', role: 'Main controller' },
      { name: 'ESP32-CAM', role: 'Evidence photos' },
      { name: 'RFID + PIN buttons', role: 'Access to open the safe' },
      { name: 'Reed switch', role: 'Door open or closed' },
      { name: 'MPU6050', role: 'Movement and shock' },
      { name: 'SHT31', role: 'Temperature and humidity' },
      { name: 'Solenoid', role: 'Lock' },
      { name: 'Buzzer', role: 'Local alarm' },
    ],
    note: 'Alarm rules are built into the ESP32 firmware and the server, so the dashboard cannot change them. To adjust them, edit the code in the repository.',
    buildTitle: 'Build it yourself',
    buildText:
      'JagaBox is software for a do-it-yourself smart safe, not a product you can buy. To use it, build the safe with the sensors and actuators above, or compatible parts. The ESP32 firmware is available in the GitHub repository.',
  },
  how: {
    label: 'How it works',
    title: 'Four steps. One safer view.',
    subtitle: 'From local sensing to a notification your group can act on.',
    steps: [
      { title: 'Sense', text: 'Sensors on the safe detect the door, movement, climate, and access.' },
      {
        title: 'Decide on the device',
        text: 'Fixed alarm rules run on the ESP32, so the local alarm works without the internet.',
      },
      { title: 'Record', text: 'The server stores readings, events, and evidence photos.' },
      { title: 'Notify', text: 'The dashboard shows it, and Telegram tells your group.' },
    ],
    note: 'Steps 3 and 4 for device data are in development.',
  },
  features: {
    label: 'Features',
    title: 'What JagaBox does',
    subtitle: 'One place to watch the safe, review what happened, and get alerted.',
    main: [
      {
        title: 'Everything at a glance',
        text: 'Recent alerts, the device map, sensors and actuators, and the latest evidence in one view.',
      },
      {
        title: 'Sensor readings',
        text: 'Current readings, temperature and humidity trends, actuator status, and device health.',
      },
      { title: 'Every event, searchable', text: 'Search and filter by date, type, severity, and source.' },
      { title: 'Evidence photos', text: 'Photos from the ESP32-CAM, linked to the event that triggered them.' },
      {
        title: 'Alerts in your group',
        text: 'One bot, one group, and an On/Off switch per event type, with delivery history.',
      },
    ],
    compact: [
      { title: 'Master and Members', text: 'One Master manages the safe; Members get read-only access.' },
      {
        title: 'Secure sign-in',
        text: 'Server-side sessions, required temporary-password changes, and email-code recovery.',
      },
      { title: 'Light and dark', text: 'Follows your system, or pick one yourself.' },
      { title: 'On your phone', text: 'Sign in with biometrics and check the safe on the go.' },
    ],
  },
  demo: {
    label: 'Demo',
    title: 'A quick walkthrough',
    subtitle: 'Four screens, from signing in to sending a Telegram test message.',
    steps: [
      { title: 'Login', text: 'Sign in, with email recovery if you forget the password.' },
      { title: 'Dashboard', text: 'Check the safe at a glance.' },
      { title: 'Camera & Evidence', text: 'Review events and evidence photos.' },
      { title: 'Notifications', text: 'Connect Telegram and send a test message.' },
    ],
  },
  tech: {
    label: 'Tech stack',
    title: 'Built with',
    subtitle: 'A practical stack across web, mobile, API, devices, and notifications.',
    layers: ['Web dashboard', 'Mobile app', 'API', 'Database', 'Device', 'Notifications'],
  },
  faq: {
    label: 'FAQ',
    title: 'Questions, answered.',
    subtitle: 'A few things worth knowing before you connect a safe.',
    items: [
      {
        question: 'Can I open the safe from the dashboard?',
        answer: 'No. It only opens at the safe, with a valid RFID card followed by a PIN on the buttons. This is on purpose.',
      },
      { question: 'Does the alarm work without the internet?', answer: 'Yes. The alarm rules run on the device itself.' },
      { question: 'Who can change the settings?', answer: 'The Master account. Member accounts can only view.' },
      { question: 'Where do the alerts go?', answer: 'To one Telegram group chosen by the Master.' },
      {
        question: 'Is the data on the dashboard real?',
        answer: 'Not yet. The screens show sample data until the device is connected.',
      },
      { question: 'Is there a mobile app?', answer:
          'Yes, built with Expo for Android and iOS, and still in development. JagaBox is self-hosted, so the app is not on the Play Store or App Store: you build it yourself from the repository and connect it to your own API. Installing it on an iPhone for longer than a test run needs a paid Apple Developer account.' },
    ],
  },
  footer: {
    tagline: 'Smart safe monitoring with a web dashboard, a mobile app, and Telegram alerts.',
    license: 'MIT License',
    status: 'In development',
    copyright: '© 2026 JagaBox · SmartSafe project',
  },
} as const

export type Copy = Widen<typeof en>

const id: Copy = {
  meta: {
    title: 'JagaBox — Pemantauan brankas pintar',
    description:
      'JagaBox memantau pintu, guncangan, suhu, dan percobaan akses pada brankas pintar, merekam foto bukti, dan memberi kabar ke grup Telegram.',
  },
  nav: {
    label: 'Utama',
    home: 'Beranda',
    about: 'Tentang',
    features: 'Fitur',
    demo: 'Demo',
    tech: 'Teknologi',
    faq: 'FAQ',
    openMenu: 'Buka menu',
    closeMenu: 'Tutup menu',
    switchLanguage: 'Bahasa: Indonesia. Ganti ke English',
    toDark: 'Ganti ke mode gelap',
    toLight: 'Ganti ke mode terang',
    skip: 'Langsung ke konten',
  },
  github: {
    label: 'GitHub',
    soon: 'Repository segera tersedia',
    opensInNewTab: '(terbuka di tab baru)',
  },
  status: {
    available: 'Tersedia',
    sample: 'Tersedia · data contoh',
    partial: 'Tersedia (pesan uji) · notifikasi perangkat dalam pengembangan',
    development: 'Dalam pengembangan',
  },
  preview: {
    sampleData: 'Data contoh',
    comingSoon: 'Screenshot segera hadir',
    compareLabel: 'Bandingkan tema terang dan gelap',
    compareValue: 'Tema terang {light}%, tema gelap {dark}%',
    light: 'Terang',
    dark: 'Gelap',
  },
  screens: {
    dashboard: 'Dashboard',
    monitoring: 'Monitoring',
    alerts: 'Alerts & Events',
    evidence: 'Camera & Evidence',
    notifications: 'Settings / Notifications',
    login: 'Login',
  },
  screenAlt: {
    dashboard: 'Dashboard SmartSafe dengan peringatan terbaru, peta perangkat, sensor dan aktuator, serta bukti terbaru.',
    monitoring: 'Halaman Monitoring dengan pembacaan terkini, tren suhu dan kelembapan, status aktuator, dan kesehatan perangkat.',
    alerts: 'Log Alerts & Events dengan pencarian dan filter tanggal, jenis, tingkat, dan sumber.',
    evidence: 'Galeri Camera & Evidence dengan foto yang terhubung ke event pemicunya.',
    notifications: 'Pengaturan Telegram dengan satu bot dan satu grup, riwayat pengiriman, dan routing on/off per event.',
    login: 'Halaman masuk SmartSafe.',
  },
  hero: {
    eyebrow: 'Pemantauan brankas pintar',
    title: 'Tahu apa yang terjadi pada brankasmu, bahkan saat kamu jauh.',
    description:
      'JagaBox memantau pintu, guncangan, suhu, dan percobaan akses pada brankas pintar, merekam foto bukti, dan memberi kabar ke grup Telegram.',
    cta: 'Lihat proyek di GitHub',
    caption: 'Pratinjau dashboard / data contoh',
  },
  about: {
    label: 'Tentang',
    title: 'Kenapa JagaBox',
    subtitle: 'Brankas biasa tidak memberi kabar. JagaBox menambahkan pemantauan, bukti, dan notifikasi.',
    problemLabel: 'Masalahnya',
    problem:
      'Brankas biasa diam saja. Kalau ada yang memaksa, memindahkan, atau terus mencoba kartu yang salah, kamu baru tahu belakangan.',
    solutionLabel: 'Solusinya',
    solution:
      'JagaBox menambahkan sensor dan kamera ke brankas, mengirim datanya ke server yang aman, dan menampilkannya di satu dashboard.',
    components: [
      { name: 'ESP32', role: 'Pengendali utama' },
      { name: 'ESP32-CAM', role: 'Foto bukti' },
      { name: 'RFID + PIN buttons', role: 'Akses untuk membuka brankas' },
      { name: 'Reed switch', role: 'Pintu terbuka atau tertutup' },
      { name: 'MPU6050', role: 'Gerakan dan guncangan' },
      { name: 'SHT31', role: 'Suhu dan kelembapan' },
      { name: 'Solenoid', role: 'Kunci' },
      { name: 'Buzzer', role: 'Alarm di tempat' },
    ],
    note: 'Aturan alarm tertanam di firmware ESP32 dan server, jadi tidak bisa diubah dari dashboard. Untuk mengubahnya, sunting kodenya di repositori.',
    buildTitle: 'Rakit sendiri',
    buildText:
      'JagaBox adalah perangkat lunak untuk brankas pintar rakitan sendiri, bukan produk siap beli. Untuk memakainya, rakit brankasnya dengan sensor dan aktuator di atas, atau komponen yang setara. Firmware ESP32 tersedia di repositori GitHub.',
  },
  how: {
    label: 'Cara kerja',
    title: 'Empat langkah. Satu tampilan yang lebih aman.',
    subtitle: 'Dari sensor di brankas hingga notifikasi yang bisa ditindaklanjuti grupmu.',
    steps: [
      { title: 'Deteksi', text: 'Sensor di brankas membaca pintu, gerakan, suhu, dan akses.' },
      {
        title: 'Putuskan di perangkat',
        text: 'Aturan alarm berjalan di ESP32, jadi alarm lokal tetap bekerja tanpa internet.',
      },
      { title: 'Catat', text: 'Server menyimpan pembacaan, event, dan foto bukti.' },
      { title: 'Kabari', text: 'Dashboard menampilkannya, dan Telegram memberi tahu grupmu.' },
    ],
    note: 'Langkah 3 dan 4 untuk data perangkat masih dalam pengembangan.',
  },
  features: {
    label: 'Fitur',
    title: 'Apa yang dilakukan JagaBox',
    subtitle: 'Satu tempat untuk memantau brankas, memeriksa kejadian, dan menerima kabar.',
    main: [
      {
        title: 'Semua dalam satu layar',
        text: 'Peringatan terbaru, peta perangkat, sensor dan aktuator, serta bukti terbaru dalam satu tampilan.',
      },
      {
        title: 'Pembacaan sensor',
        text: 'Pembacaan terkini, tren suhu dan kelembapan, status aktuator, dan kesehatan perangkat.',
      },
      { title: 'Semua event, bisa dicari', text: 'Cari dan saring berdasarkan tanggal, jenis, tingkat, dan sumber.' },
      { title: 'Foto bukti', text: 'Foto dari ESP32-CAM, terhubung ke event pemicunya.' },
      {
        title: 'Kabar di grupmu',
        text: 'Satu bot, satu grup, dan sakelar On/Off per jenis event, lengkap dengan riwayat pengiriman.',
      },
    ],
    compact: [
      { title: 'Master dan Member', text: 'Satu Master mengelola brankas; Member hanya bisa melihat.' },
      {
        title: 'Masuk dengan aman',
        text: 'Session di server, wajib ganti password sementara, dan pemulihan dengan kode email.',
      },
      { title: 'Terang dan gelap', text: 'Mengikuti sistem, atau pilih sendiri.' },
      { title: 'Di ponselmu', text: 'Masuk dengan biometrik dan cek brankas di mana saja.' },
    ],
  },
  demo: {
    label: 'Demo',
    title: 'Tur singkat',
    subtitle: 'Empat layar, dari masuk sampai mengirim pesan uji Telegram.',
    steps: [
      { title: 'Login', text: 'Masuk, dengan pemulihan lewat email kalau lupa password.' },
      { title: 'Dashboard', text: 'Lihat kondisi brankas sekilas.' },
      { title: 'Camera & Evidence', text: 'Periksa event dan foto bukti.' },
      { title: 'Notifications', text: 'Hubungkan Telegram dan kirim pesan uji.' },
    ],
  },
  tech: {
    label: 'Teknologi',
    title: 'Dibangun dengan',
    subtitle: 'Teknologi yang dipakai di web, mobile, API, perangkat, dan notifikasi.',
    layers: ['Dashboard web', 'Aplikasi mobile', 'API', 'Database', 'Perangkat', 'Notifikasi'],
  },
  faq: {
    label: 'FAQ',
    title: 'Pertanyaan, terjawab.',
    subtitle: 'Beberapa hal yang perlu diketahui sebelum menghubungkan brankas.',
    items: [
      {
        question: 'Bisakah membuka brankas dari dashboard?',
        answer: 'Tidak. Brankas hanya bisa dibuka di tempat, dengan kartu RFID yang valid lalu PIN lewat tombol. Ini disengaja.',
      },
      { question: 'Apakah alarm tetap jalan tanpa internet?', answer: 'Ya. Aturan alarm berjalan di perangkat itu sendiri.' },
      { question: 'Siapa yang bisa mengubah pengaturan?', answer: 'Akun Master. Akun Member hanya bisa melihat.' },
      { question: 'Ke mana notifikasinya dikirim?', answer: 'Ke satu grup Telegram yang dipilih Master.' },
      {
        question: 'Apakah data di dashboard sudah asli?',
        answer: 'Belum. Layar menampilkan data contoh sampai perangkat terhubung.',
      },
      { question: 'Ada aplikasi mobile?', answer:
          'Ada, dibuat dengan Expo untuk Android dan iOS, dan masih dalam pengembangan. Karena JagaBox self-hosted, aplikasinya tidak tersedia di Play Store atau App Store: build sendiri dari repositori dan hubungkan ke API milikmu. Untuk memasangnya di iPhone lebih dari sekadar uji coba, dibutuhkan akun Apple Developer berbayar.' },
    ],
  },
  footer: {
    tagline: 'Pemantauan brankas pintar dengan dashboard web, aplikasi mobile, dan notifikasi Telegram.',
    license: 'Lisensi MIT',
    status: 'Dalam pengembangan',
    copyright: '© 2026 JagaBox · Proyek SmartSafe',
  },
}

export const copy: Record<Language, Copy> = { en, id }

// Icon and tile colour per component, in the order of about.components. The tones come
// from the landing palette: brand lavender, preview blue, warm, and status green.
export const devices: { id: DeviceId; tone: 'brand' | 'blue' | 'warm' | 'green' }[] = [
  { id: 'esp32', tone: 'brand' },
  { id: 'esp32Cam', tone: 'blue' },
  { id: 'rfid', tone: 'green' },
  { id: 'reed', tone: 'green' },
  { id: 'mpu6050', tone: 'warm' },
  { id: 'sht31', tone: 'blue' },
  { id: 'solenoid', tone: 'brand' },
  { id: 'buzzer', tone: 'warm' },
]

// Order and screens are not translated, so they live outside the copy.
export const mainFeatures: { screen: ScreenId; status: Status }[] = [
  { screen: 'dashboard', status: 'sample' },
  { screen: 'monitoring', status: 'sample' },
  { screen: 'alerts', status: 'sample' },
  { screen: 'evidence', status: 'sample' },
  { screen: 'notifications', status: 'partial' },
]

export const compactFeatures: { mark: string; status: Status }[] = [
  { mark: 'M', status: 'available' },
  { mark: 'S', status: 'available' },
  { mark: '◐', status: 'available' },
  { mark: 'P', status: 'development' },
]

export const demoScreens: ScreenId[] = ['login', 'dashboard', 'evidence', 'notifications']

export const techBadges: string[][] = [
  ['React', 'TypeScript', 'Vite'],
  ['Expo', 'React Native'],
  ['Bun', 'Elysia'],
  ['PostgreSQL', 'Prisma'],
  ['ESP32', 'ESP32-CAM'],
  ['Telegram Bot API'],
]
