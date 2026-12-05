# Aktivasi Pemilik Platform (Super Admin Pertama)

Database aktif saat dokumen ini dibuat belum memiliki akun Auth atau anggota Super Admin. Demi keamanan, aplikasi tidak menyediakan tombol pendaftaran Super Admin publik.

## Langkah aktivasi

1. Buka situs TROLIONLINE dan buat akun pemilik melalui halaman **Daftar akun pelanggan** menggunakan email milik pemilik platform.
2. Selesaikan konfirmasi email, lalu masuk sekali agar akun tercatat pada Supabase Auth.
3. Buka Supabase Dashboard untuk project TROLIONLINE yang sudah ada, lalu masuk ke SQL Editor.
4. Jalankan query berikut dengan mengganti alamat email contoh menjadi email pemilik yang baru didaftarkan:

```sql
insert into public.platform_admins (user_id)
select id
from auth.users
where lower(email) = lower('EMAIL-PEMILIK-ANDA')
on conflict (user_id) do nothing;
```

5. Keluar dari TROLIONLINE, lalu masuk kembali. Buka halaman `/admin`.

**Penting:** jalankan query tersebut hanya untuk akun pemilik platform yang benar. Jangan memberikan akses Super Admin kepada seller atau pelanggan biasa.

## Setelah Super Admin aktif

1. Buka **Pengaturan platform** (`/admin/pengaturan`) dan isi rekening penerimaan platform.
2. Periksa harga membership: normal Rp399.000 per 30 hari; promo/perpanjangan Rp99.000 per 30 hari.
3. Gunakan **Pemeriksaan Mitra** untuk meninjau pendaftaran.
4. Gunakan **Keuangan & verifikasi setoran** untuk memeriksa bukti pembayaran membership dan setoran seller.

## Variabel Vercel

Pada project Vercel yang sudah terhubung, pastikan tersedia:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only, tidak boleh memakai prefix `NEXT_PUBLIC_`)

Jangan mengirim token atau secret melalui chat.

## Persiapan integrasi Mengantar.id

Mengantar menyediakan pembuatan **Public API Key** secara mandiri melalui akun Mengantar Web:
1. Masuk ke **Pengaturan → Pengaturan Akun**.
2. Pilih **Generate API Key**.
3. Selesaikan verifikasi OTP email.
4. Salin API Key dan simpan langsung sebagai environment variable server-only `MENGANTAR_API_KEY` pada project Vercel yang sudah ada. Jangan menaruhnya pada variabel `NEXT_PUBLIC_*`, source code, atau chat.

Panduan resmi: https://help.mengantar.com/id/articles/14715369-mengantar-update-verifikasi-akun-pengiriman-full-darat-generate-api-key-dan-update-lainnya

**Batas integrasi saat ini:** dokumentasi publik yang berhasil diverifikasi menjelaskan pembuatan API Key, tetapi belum menyediakan kontrak endpoint, format autentikasi request, skema event webhook, dan aturan signature yang diperlukan untuk mengaktifkan pemesanan/pelacakan otomatis. Karena itu endpoint webhook TROLIONLINE tetap menolak callback dengan status 503; jangan mengarang URL endpoint atau menganggap API sudah aktif. Minta dokumen API resmi dari tim Mengantar sebelum melanjutkan implementasi request dan webhook.
