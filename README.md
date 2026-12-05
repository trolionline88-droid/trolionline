# TroliOnline.com - Integrasi Vercel + Supabase

## 1. Supabase (15 menit)
1. Buat akun di supabase.com > New Project (Region: Singapore)
2. Di Supabase > SQL Editor > New Query, paste isi file `sql/01-schema.sql` > Run
3. Di Supabase > Authentication > Providers > aktifkan Email
4. Di Supabase > Storage > New Bucket:
   - `products` (Public)
   - `proofs` (Private)
   - `qris` (Public)
5. Di Supabase > Settings > API, salin URL + anon key + service_role key

## 2. GitHub + Vercel (10 menit)
1. Buat repo baru di GitHub `trolionline`
2. Upload semua file dari paket ini (kecuali .env.local)
3. Di vercel.com > Add New > Project > Import dari GitHub
4. Di Vercel > Settings > Environment Variables, isi:
   - NEXT_PUBLIC_SUPABASE_URL
   - NEXT_PUBLIC_SUPABASE_ANON_KEY
   - SUPABASE_SERVICE_ROLE_KEY
   - MENGANTAR_API_KEY, MENGANTAR_MERCHANT_ID, MENGANTAR_WEBHOOK_SECRET
5. Deploy > Selesai

## 3. Domain trolionline.com
1. Di Vercel > Domains > Add `trolionline.com` + `www.trolionline.com`
2. Di penyedia domain, pasang:
   - A Record @ -> IP dari Vercel
   - CNAME www -> cname.vercel-dns.com
   - CNAME * -> cname.vercel-dns.com (untuk tokoa.trolionline.com)
3. Domain seller custom: CNAME ke `cname.vercel-dns.com` + TXT verifikasi

## 4. Webhook Mengantar.id (1x saja, di Admin)
- Webhook URL baru: https://trolionline.com/api/webhook/mengantar
- Di Dashboard Mengantar.id > Pengaturan > Webhook, ganti ke URL baru di atas
- Sistem baca kode order TRL-NAMATOKO-2026-0001 untuk tahu toko siapa

## 5. Keamanan (sudah dikunci di SQL)
- Seller A TIDAK bisa lihat data Seller B (RLS by owner_id)
- Harga dihitung ulang di server (API route), bukan dari frontend
- API Key Mengantar hanya di server, tidak di frontend

## 6. Revisi setelah pindah
- Revisi lewat GitHub > edit > Push > Vercel deploy otomatis (1-2 menit)
- Data di Supabase TIDAK kehapus saat revisi
- Bisa rollback di Vercel > Deployments > Promote to Production

## Akun Demo (buat di Supabase Auth setelah deploy)
- Seller: seller@demo.com / seller123
- Admin: admin@demo.com / admin123 (set role admin di tabel profiles manual)
