# Status Implementasi TROLIONLINE

Dokumen ini mencatat kondisi yang sudah diverifikasi. Perbarui setelah perubahan nyata pada repository atau layanan.

## Infrastruktur yang dipertahankan

- Repository: `trolionline88-droid/trolionline`, branch `main`.
- Backend: Supabase project aktif yang sudah digunakan TROLIONLINE.
- Hosting: project Vercel yang sudah ada.
- Pembayaran: transfer manual; tidak menggunakan payment gateway.
- Tidak membuat repository, proyek hosting, atau database baru.

## Aturan bisnis inti

- Satu paket keanggotaan: normal Rp399.000 per 30 hari; promo dan perpanjangan Rp99.000 per 30 hari.
- Seller aktif setelah pendaftaran disetujui dan pembayaran keanggotaan diverifikasi admin.
- Komisi affiliate menjadi tanggungan seller; tautan affiliate unik per produk.
- Reseller terbuka dengan harga grosir bertingkat.
- Fee pengiriman 4% dari ongkir, maksimal Rp3.000.
- Asuransi opsional 0,5% dari subtotal produk.
- Mengantar.id dikelola Super Admin untuk semua toko.
- Subdomain toko menggunakan slug otomatis dan harus unik.

## Sudah diterapkan dan diverifikasi

- Struktur Next.js, halaman landing, pendaftaran/masuk, toko, checkout satu produk, akun pelanggan, dashboard seller, dan dashboard Super Admin.
- Dashboard seller: produk, pesanan, pengaturan toko, keanggotaan, dan pengajuan setoran.
- Dashboard admin: pemeriksaan mitra, pembayaran keanggotaan, setoran, dan pengaturan platform.
- CI GitHub pada commit `287de09` berhasil: audit dependensi, TypeScript, dan build Next.js.
- Status Vercel untuk commit `287de09` sukses; deployment untuk perubahan webhook dan dokumentasi terbaru masih menunggu pemeriksaan.
- Database aktif sebelumnya memiliki 18 migrasi; migrasi tambahan untuk mengamankan nominal dan durasi pengajuan membership kini berhasil diterapkan.
- Trigger `membership_payment_submission_guard` telah diverifikasi aktif. Untuk pengajuan seller, database mengambil harga resmi dari pengaturan platform, memaksa masa 30 hari, dan mengabaikan nominal/durasi yang dikirim browser.
- Checkout server-side menghitung ulang harga dari database dan tidak menerima total belanja dari browser.
- Bukti pembayaran disimpan pada bucket privat.
- Endpoint webhook Mengantar.id sekarang gagal-tertutup (503) sampai verifikasi tanda tangan dan skema event resmi diimplementasikan. Endpoint tidak lagi mengakui callback yang belum diverifikasi.

## Temuan integrasi yang masih perlu ditangani

- Keranjang multi-produk belum terintegrasi; checkout saat ini menangani satu produk.
- Form pendaftaran mitra saat ini meminta email dan WhatsApp sekaligus; aturan bisnis mengizinkan salah satu.
- Form pendaftaran mitra belum menjadi wizard lengkap untuk data pribadi, alamat, usaha, toko, dan rekening.
- Affiliate, reseller, promosi, kupon, flash sale, laporan keuangan, dan alur refund belum terbukti terintegrasi end-to-end.
- Konfirmasi ongkir dilakukan seller melalui alur manual; integrasi API Mengantar.id belum aktif.
- Perlu pengujian konkurensi stok dan pencegahan pesanan ganda sebelum transaksi nyata.
- Pemeriksaan Supabase sebelumnya mencatat fungsi SECURITY DEFINER dengan pemeriksaan otorisasi eksplisit serta kebijakan RLS permisif ganda yang perlu dirapikan secara terukur.

## Status operasional Supabase pada pemeriksaan 5 Desember 2026

Query langsung pada database menunjukkan:
- Pengguna Auth: 0.
- Super Admin terdaftar: 0.
- Produk: 0.
- Pesanan: 0.
- Pengaturan publik: 1 baris.
- Rekening bank platform terkonfigurasi: belum ada.

Angka ini adalah snapshot saat pemeriksaan, bukan data yang harus di-seed dengan data palsu.

## Konfigurasi pemilik yang dibutuhkan sebelum operasi nyata

- Buat akun Super Admin pertama melalui prosedur aman dan daftarkan sebagai platform admin.
- Isi rekening resmi platform melalui pengaturan Super Admin.
- Pastikan `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` tersedia di Vercel.
- Pasang `SUPABASE_SERVICE_ROLE_KEY` sebagai variabel server-only; jangan pernah memakai awalan `NEXT_PUBLIC_`.
- Tambahkan kredensial Mengantar.id dan implementasikan signature/event sesuai dokumentasi resmi provider.
- Uji alur transaksi lengkap dengan akun uji sebelum membuka pendaftaran dan transaksi publik.

## Batasan status

CI lulus bukan bukti bahwa semua fitur bisnis sudah selesai. Status production-ready hanya boleh dinyatakan setelah autentikasi per peran, alur transaksi, keamanan, konfigurasi produksi, dan pengujian end-to-end berhasil diverifikasi.
