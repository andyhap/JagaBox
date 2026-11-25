# Login — Design Handoff

## 1. Referensi

- Figma page: `04 Dashboard Desktop`
- Frame: `Login / Desktop — 1440`
- Node ID: `109:535`
- Ukuran frame: `1440 × 1080 px`
- Screenshot manual: `../reference/login-reference.png`.

## 2. Komposisi layar

Halaman autentikasi memakai layout dua area di desktop: panel branding/teks di sisi kiri dan kartu form putih di sisi kanan, di atas background sangat terang bernuansa lavender. Font utama Inter; warna utama menggunakan keluarga token SmartSafe, radius besar, dan shadow lembut. Jangan menambahkan ilustrasi dekoratif yang tidak terdapat pada desain.

### Area brand kiri

- Brand mark: kotak rounded lavender dengan huruf `S`.
- Brand: `SmartSafe`.
- Descriptor: `SECURE DEVICE MONITORING`.
- Headline dua baris: `Your valuables,` / `kept safe.`
- Body: `Monitor your SmartSafe, keep track of important events,` / `and protect what matters most.`
- Kelompok konten terletak sekitar x=`125px`, y=`363px`, lebar `550px`.

### Form card

- Posisi frame sekitar x=`745px`, y=`290px`.
- Dimensi sekitar `570 × 500px`.
- Border radius sekitar `26px`, surface putih dan shadow lembut.
- Heading: `Sign in to SmartSafe`.
- Supporting copy: `Enter your account details to continue to your dashboard.`
- Field `EMAIL ADDRESS`, placeholder `you@example.com`.
- Field `PASSWORD`, placeholder `Enter your password`, dilengkapi affordance untuk show/hide password.
- Checkbox `Remember me`.
- Link `Forgot password?`.
- Primary button `Sign in`.

## 3. Behavior yang diharapkan saat implementasi

- Email dan password adalah input form sesungguhnya, dengan label aksesibel.
- Show/hide password harus berfungsi jika affordance ditampilkan.
- `Remember me` memilih session server 30 hari; tanpa centang, session berlaku 7 hari.
- `Forgot password?` menuju halaman Forgot Password (`/forgot-password`, sudah ada).
- Submit tidak boleh otomatis masuk Dashboard. Navigasi terjadi setelah backend mengonfirmasi autentikasi berhasil.
- Jika backend melaporkan `must_change_password`, tetap di `/login` dan tampilkan overlay wajib ganti password. Overlay tidak bisa ditutup dan belum ada desain Figma-nya. Lihat `docs/system-design/authentication.md` bagian 5.1.
- Halaman ini sudah terhubung ke API. Kontraknya ada di `docs/system-design/api-contracts.md` bagian 5.3.

## 4. Responsivitas

Frame utama adalah desktop 1440 × 1080. Pada viewport sempit, kedua area harus ditumpuk atau disusun ulang tanpa horizontal overflow; pertahankan keterbacaan form dan jangan memaksa ukuran desktop ke mobile.

## 5. Implementasi dan validasi

Gunakan React + TypeScript + Vite di `apps/web/` dan CSS yang sudah ada; jangan memasang framework CSS baru hanya demi menyalin Figma. Jangan menggunakan screenshot sebagai background. Jalankan `bun run build` dan `bun run lint` dari root setelah implementasi.
