# Aktivasi Pemilik Platform (Super Admin Pertama)

Database aktif saat dokumen ini dibuat belum memiliki akun Auth atau anggota Super Admin. Demi keamanan, aplikasi tidak menyediakan tombol pendaftaran Super Admin publik.

## Langkah aktivasi yang aman

1. Tambahkan environment variable `BOOTSTRAP_SUPER_ADMIN_EMAIL` pada project Vercel yang sudah ada, dengan email pemilik platform.
2. Pastikan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` telah diisi pada environment yang benar. Kunci service role harus server-only.
3. Buka situs TROLIONLINE, buat akun pemilik melalui halaman daftar akun pelanggan, lalu konfirmasi email.
4. Masuk menggunakan email pemilik yang sama, lalu buka `/admin/bootstrap`.
5. Tekan **Aktifkan Super Admin pertama**. Backend memeriksa email terkonfirmasi, mengunci proses secara atomik, dan hanya mengizinkan satu Super Admin pertama. Fungsi database hanya dapat dipanggil service role; pengguna publik tidak dapat memanggilnya.
6. Keluar lalu masuk kembali, kemudian buka dashboard `/admin`.

Aktivasi tidak dapat dijalankan dari chat karena email pemilik dan konfigurasi Vercel harus diisi oleh pemilik akun. Jangan mengirim kata sandi atau secret ke chat.

## Aktivasi WhatsApp mitra\n\nForm mitra kini mendukung pilihan email atau nomor WhatsApp + kata sandi. Jalur WhatsApp menggunakan OTP Supabase dengan `channel: whatsapp`; untuk mengirim pesan WhatsApp, project Auth harus memakai provider **Twilio** atau **Twilio Verify** dan sender WhatsApp yang telah disetujui. Konfigurasi ini berada pada Authentication → Providers → Phone di Supabase Dashboard. Gunakan sender WhatsApp Twilio yang sudah disetujui. Tambahkan URL callback `https://trolionline.com/auth/callback` dan URL preview yang dipakai ke daftar Redirect URLs Supabase Auth. Jangan mengaktifkan jalur WhatsApp di produksi sebelum pengiriman OTP berhasil diuji. Referensi: https://supabase.com/docs/guides/auth/phone-login\n\n## Setelah Super Admin aktif

1. Buka **Pengaturan platform** (`/admin/pengaturan`) dan isi rekening penerimaan platform.
2. Periksa harga membership: normal Rp399.000 per 30 hari; promo/perpanjangan Rp99.000 per 30 hari.
3. Gunakan **Pemeriksaan Mitra** untuk meninjau pendaftaran.
4. Gunakan **Keuangan & verifikasi setoran** untuk memeriksa bukti pembayaran membership dan setoran seller.

## Pemeriksaan environment Vercel\n\nSetelah Super Admin aktif dan kode terbaru ter-deploy, buka **Dashboard Super Admin → Pemeriksaan konfigurasi** (`/admin/diagnostik`). Halaman ini memeriksa keberadaan variabel inti dan koneksi database tanpa menampilkan nilai kunci rahasia. Status pada halaman ini menjadi bukti verifikasi; file `.env.example` hanya contoh, bukan bukti bahwa environment produksi sudah diisi.\n\n## Variabel Vercel

Pada project Vercel yang sudah terhubung, pastikan tersedia:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only, tidak boleh memakai prefix `NEXT_PUBLIC_`)\n- `BOOTSTRAP_SUPER_ADMIN_EMAIL` (email pemilik yang sudah dikonfirmasi; hapus setelah bootstrap pertama berhasil jika tidak diperlukan lagi)

Jangan mengirim token atau secret melalui chat.

## Persiapan integrasi Mengantar.id

Mengantar menyediakan pembuatan **Public API Key** secara mandiri melalui akun Mengantar Web:
1. Masuk ke **Pengaturan → Pengaturan Akun**.
2. Pilih **Generate API Key**.
3. Selesaikan verifikasi OTP email.
4. Salin API Key dan simpan langsung sebagai environment variable server-only `MENGANTAR_API_KEY` pada project Vercel yang sudah ada. Jangan menaruhnya pada variabel `NEXT_PUBLIC_*`, source code, atau chat.

Panduan resmi: https://help.mengantar.com/id/articles/14715369-mengantar-update-verifikasi-akun-pengiriman-full-darat-generate-api-key-dan-update-lainnya

**Batas integrasi saat ini:** dokumentasi publik yang berhasil diverifikasi menjelaskan pembuatan API Key, tetapi belum menyediakan kontrak endpoint, format autentikasi request, skema event webhook, dan aturan signature yang diperlukan untuk mengaktifkan pemesanan/pelacakan otomatis. Karena itu endpoint webhook TROLIONLINE tetap menolak callback dengan status 503; jangan mengarang URL endpoint atau menganggap API sudah aktif. Minta dokumen API resmi dari tim Mengantar sebelum melanjutkan implementasi request dan webhook.
