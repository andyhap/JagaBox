# Forgot Password — Design Handoff

## 1. Referensi

- Figma page: `04 Dashboard Desktop`
- Frame: `Forgot Password / Desktop — 1440`
- Node ID: `109:610`
- Ukuran frame: `1440 × 1080 px`
- Screenshot manual: `../reference/forgot-password-reference.png`.

## 2. Komposisi halaman

Menggunakan brand panel kiri yang sama dengan Login dan form card di kanan. Panel form sekitar x=`745px`, y=`215px`, ukuran `570 × 650px`, surface putih, radius besar, dan shadow lembut.

### Panel brand kiri

- `SmartSafe`
- Descriptor: `SECURE DEVICE MONITORING`
- Headline: `Your valuables,` / `kept safe.`
- Copy: `Monitor your SmartSafe, keep track of important events,` / `and protect what matters most.`

### Form recovery

- Brand mark kecil di awal kartu.
- Eyebrow: `ACCOUNT RECOVERY`.
- Heading: `Forgot password?`.
- Copy: `Enter your name and registered email. We’ll send a verification code to your inbox.`
- Input `FULL NAME`, placeholder `Your full name`.
- Input `EMAIL ADDRESS`, placeholder `you@example.com`.
- Label `VERIFICATION CODE`, placeholder `Enter the 6-digit code`.
- Tombol `Send verification code` berada **di dalam container visual yang sama** dengan input kode.
- Helper text: `Check your email, then enter the code here.`
- Tombol `Verify code`.
- Link `Back to sign in`.
- Footer: `SMARTSAFE · ACCOUNT RECOVERY`.

## 3. Perilaku yang perlu ditangani

- Input nama, email, dan kode merupakan field terpisah secara data meskipun tombol send berada pada container visual yang sama dengan kode.
- Send verification code memicu operasi request code; tombol ini bukan bagian dari nilai input kode.
- Kode enam digit tidak boleh dicatat ke log atau tampil dalam URL.
- UI harus membedakan state idle, sending, request success, invalid code, expired code, rate limit, dan failure bila backend mendukungnya.
- Setelah code berhasil diverifikasi, password baru diisi lewat overlay di `/forgot-password` dengan field New password dan Confirm password. Overlay ini belum punya desain Figma, jadi mengikuti gaya auth yang ada. Setelah berhasil, semua session akun dicabut dan pengguna kembali ke `/login`. Jangan mengklaim recovery selesai sebelum proses ini diimplementasikan.
- Hindari mengungkap apakah alamat email terdaftar melalui perbedaan pesan yang sensitif.

## 4. Integrasi

Proyek sekarang menggunakan Bun + Elysia untuk backend. String di Figma `Verification and password recovery will be connected to Laravel.` merupakan copy yang tidak sesuai dengan stack proyek saat ini. Saat desain diperbarui atau teks dipindahkan ke aplikasi, ganti dengan copy netral seperti “Verification and password recovery will be connected to the backend.” Jangan menambahkan Laravel ke implementasi.

Halaman ini sudah terhubung ke API (`docs/system-design/api-contracts.md` bagian 5.4). Karena itu teks tersebut diganti menjadi `Accounts with a temporary password need a new account from the Master.`. Akun yang masih berpassword sementara tidak bisa memakai pemulihan, dan nama harus cocok dengan akun.

## 5. Responsivitas dan validasi

Pada layar kecil, kartu form harus muat dalam viewport tanpa overflow. Bangun komponen/input nyata dengan React dan CSS; screenshot tidak boleh dipakai sebagai background form. Jalankan `bun run build` dan `bun run lint` dari root.
