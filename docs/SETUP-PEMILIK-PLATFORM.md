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

Jangan mengirim token atau secret melalui chat. Kredensial Mengantar.id belum diperlukan untuk aktivasi akun dan baru boleh diisi saat integrasi pengiriman benar-benar akan diaktifkan.
