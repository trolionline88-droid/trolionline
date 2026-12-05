# TROLIONLINE

Aplikasi SaaS toko online multi-seller berbasis Next.js App Router dan Supabase. Repository ini adalah proyek yang sudah ada; jangan membuat repository, Supabase project, atau Vercel project baru untuk melanjutkannya.

## Stack

- Next.js 14 App Router, React 18, TypeScript, Tailwind CSS.
- Supabase Auth untuk sesi dan akun.
- Supabase Postgres + RLS untuk data toko, produk, pesanan, membership, dan setoran.
- Supabase Storage untuk media dan bukti pembayaran.
- Vercel untuk hosting aplikasi yang sudah terhubung ke repository ini.

## Pengembangan lokal

1. Gunakan Node.js 20 atau versi LTS yang kompatibel.
2. Jalankan `npm install`.
3. Salin `.env.example` menjadi `.env.local`, lalu isi URL Supabase dan anon/publishable key project aktif.
4. Isi `SUPABASE_SERVICE_ROLE_KEY` hanya di lingkungan server lokal/Vercel. Jangan pernah menambahkan prefix `NEXT_PUBLIC_` atau mengirim key ini ke browser.
5. Jalankan `npm run dev`.
6. Jalankan pemeriksaan `npm run typecheck` dan `npm run build` sebelum rilis.

## Konfigurasi Vercel yang sudah ada

Pastikan project Vercel yang saat ini terhubung ke repository memakai branch `main`. Atur environment variables berikut pada project tersebut:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only)

Kredensial Mengantar.id belum diaktifkan. Jangan mengisi nilai palsu; integrasi pengiriman tetap nonaktif sampai pemilik platform memberikan kredensial dan konfigurasi webhook yang sah.

## Aturan bisnis

- Satu paket membership 30 hari: harga normal Rp399.000; harga promo/perpanjangan Rp99.000 (dapat diubah oleh Super Admin).
- Seller aktif hanya setelah pendaftaran disetujui dan pembayaran membership diverifikasi.
- Pembayaran pesanan dilakukan melalui transfer manual langsung ke seller.
- Komisi affiliate menjadi tanggungan seller.
- Fee pengiriman platform sebesar 4% dari ongkir, maksimal Rp3.000.
- Asuransi pesanan bersifat opsional sebesar 0,5% dari subtotal produk.
- Pengiriman Mengantar.id dikelola Super Admin untuk semua toko.

## Keamanan

- Sesi diverifikasi melalui Supabase Auth pada server.
- Data tabel tetap dibatasi oleh RLS dan kepemilikan akun.
- Harga produk dan subtotal checkout dibaca ulang dari database pada server; browser tidak menjadi sumber kebenaran nilai transaksi.
- Bukti transfer disimpan pada bucket privat.
- Service role key hanya boleh dipakai di server.
- Jangan membuat akun demo dengan password yang ditulis di dokumentasi. Akun Super Admin pertama harus dipromosikan oleh pemilik setelah akun pemilik terdaftar, melalui prosedur aman di database.

## Status pekerjaan

Lihat [docs/STATUS-IMPLEMENTASI.md](docs/STATUS-IMPLEMENTASI.md). Build penuh, uji end-to-end, dan deployment hanya dinyatakan selesai setelah benar-benar dijalankan dan diverifikasi.
