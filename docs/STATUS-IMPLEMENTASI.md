# Status Implementasi TROLIONLINE

Dokumen ini mencatat kondisi yang sudah diverifikasi. Perbarui setelah perubahan nyata pada repository atau layanan.

## Infrastruktur yang dipertahankan

- Repository: `trolionline88-droid/trolionline`, branch `main`.
- Backend: Supabase project aktif yang sudah digunakan TROLIONLINE.
- Hosting: project Vercel yang sudah ada dan terhubung ke GitHub.
- Domain yang dimiliki: `TROLIONLINE.COM`; integrasi domain/DNS ke project Vercel belum diverifikasi.
- Pembayaran: transfer manual; tidak menggunakan payment gateway.
- Tidak membuat repository, proyek hosting, atau database baru.

## Aturan bisnis inti

- Satu paket keanggotaan: normal Rp399.000 per 30 hari; promo dan perpanjangan Rp99.000 per 30 hari.
- Seller aktif setelah pendaftaran disetujui dan pembayaran keanggotaan diverifikasi admin.
- Program affiliate ditangguhkan sementara; jangan tampilkan komisi atau alur affiliate aktif sampai proses akun ditetapkan.
- Reseller terbuka dengan harga grosir bertingkat.
- Fee pengiriman 4% dari ongkir, maksimal Rp3.000.
- Asuransi opsional 0,5% dari subtotal produk.
- Mengantar.id dikelola Super Admin untuk semua toko.
- Subdomain toko menggunakan slug otomatis dan harus unik.

## Sudah diterapkan dan diverifikasi

- Struktur Next.js 15, React 18, TypeScript, Tailwind, Supabase SSR, dan konfigurasi Vercel.
- Landing Page diperluas dengan bagian manfaat, tantangan penjual, fitur, etalase toko, cara kerja, harga, FAQ, dan ajakan pendaftaran.
- Metadata dasar SEO, Open Graph, bahasa Indonesia, dan viewport perangkat seluler ditambahkan.
- Halaman masuk mengarahkan Super Admin ke dashboard admin, seller ke dashboard seller, dan pelanggan ke halaman akun.
- Halaman Marketplace publik dibuat dengan pencarian nama produk, filter kategori, katalog toko aktif, dan keadaan katalog kosong.
- Halaman Detail Produk publik dibuat dan terhubung ke halaman toko serta checkout.
- Halaman status Affiliate, Harga Grosir/Reseller, Promo Seller, Pengiriman Admin, dan Promosi Marketplace disediakan. Halaman tersebut secara jelas menyatakan bahwa pengaturan/transaksi belum diaktifkan.
- Halaman global loading, error, dan 404 berbahasa Indonesia ditambahkan.
- SEO teknis awal: metadataBase mengikuti NEXT_PUBLIC_SITE_URL/VERCEL_PROJECT_PRODUCTION_URL, robots.txt melindungi dashboard privat dari indexing, sitemap publik untuk beranda dan marketplace, manifest PWA, dan ikon aplikasi ditambahkan.
- Form pendaftaran mitra mengumpulkan nama pemilik, nomor WhatsApp, email/kata sandi, alamat pribadi, nama/jenis/alamat usaha, nama toko, serta rekening toko. Login menggunakan email; login WhatsApp belum diaktifkan karena provider autentikasi WhatsApp belum dikonfigurasi. Data pribadi disimpan pada tabel seller_registration_details yang ber-RLS dan tidak dipakai dalam proyeksi etalase publik.
- Checkout menyimpan alamat penerima dalam struktur shipping_address dan menggunakan kode pesanan acak untuk mengurangi risiko benturan kode.
- Navigasi dashboard seller dan Super Admin diperluas menuju halaman-halaman yang sudah tersedia.
- CI GitHub pada commit `a6c5cb091f7b951547f729df3d03f1062acc39fa` berhasil: instalasi dependensi, audit dependensi (0 kerentanan terdeteksi), TypeScript, dan build Next.js.
- Deployment Vercel untuk commit `8e028b51f3ff15f1396f9906ea1616679540cb05` telah berstatus success. Perubahan setelah commit tersebut tetap memerlukan build dan deployment baru sebelum dinyatakan tayang.
- Database aktif sebelumnya memiliki migrasi keamanan seller, membership, order, pembayaran, setoran, dan audit.
- Trigger `membership_payment_submission_guard` telah diverifikasi aktif. Untuk pengajuan seller, database mengambil harga resmi dari pengaturan platform, memaksa masa 30 hari, dan mengabaikan nominal/durasi yang dikirim browser.
- Checkout server-side menghitung ulang harga dari database dan tidak menerima total belanja dari browser.
- Bukti pembayaran disimpan pada bucket privat.
- Endpoint webhook Mengantar.id gagal-tertutup (503) sampai verifikasi tanda tangan dan skema event resmi diimplementasikan.

## Temuan dan pekerjaan yang masih perlu ditangani

- Keranjang multi-produk belum terintegrasi; checkout saat ini menangani satu produk.
- Form pendaftaran mitra masih meminta email dan WhatsApp sekaligus; aturan bisnis mengizinkan salah satu.
- Form pendaftaran mitra belum menjadi wizard lengkap untuk data pribadi, alamat, usaha, toko, dan rekening.
- Affiliate, reseller, promosi, kupon, flash sale, laporan keuangan, dan alur refund belum terbukti terintegrasi end-to-end. Halaman awal untuk beberapa fitur sudah tersedia sebagai placeholder.
- Integrasi API Mengantar.id belum aktif; daftar kurir dan kredensial provider belum dikonfigurasi.
- Perlu pengujian konkurensi stok dan pencegahan pesanan ganda sebelum transaksi nyata.
- Perlu pengujian autentikasi dan alur transaksi end-to-end dengan akun uji.
- Domain milik pengguna sudah tersedia menurut konfirmasi pengguna. Integrasi domain/DNS ke project Vercel yang sudah ada dan verifikasi HTTPS masih belum dilakukan. Akses pengaturan domain Vercel belum tersedia melalui koneksi alat pada pemeriksaan ini.
- Environment variables Vercel belum dapat diperiksa dari koneksi yang tersedia. Pastikan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` terpasang dengan benar; service role wajib server-only dan tidak boleh memakai awalan `NEXT_PUBLIC_`.

## Snapshot Supabase

Query langsung pada database pada 5 Desember 2026 menunjukkan:
- PostgreSQL 17.12.
- 20 tabel utama pada schema public.
- Pengguna Auth: 0.
- Super Admin terdaftar: 0.
- Produk: 0.
- Pesanan: 0.
- Pengaturan publik: 1 baris.

Angka ini adalah snapshot pemeriksaan, bukan data yang harus di-seed dengan data palsu.

## Konfigurasi pemilik yang dibutuhkan sebelum operasi nyata

- Buat akun Super Admin pertama melalui prosedur aman dan daftarkan sebagai platform admin.
- Isi rekening resmi platform melalui pengaturan Super Admin.
- Pastikan tiga environment variables Supabase tersedia di Vercel dengan pemisahan public/server-only yang benar.
- Tambahkan domain `TROLIONLINE.COM` ke project Vercel dan selesaikan DNS/HTTPS.
- Tambahkan kredensial Mengantar.id dan implementasikan signature/event sesuai dokumentasi resmi provider.
- Uji alur transaksi lengkap dengan akun uji sebelum membuka pendaftaran dan transaksi publik.

## Batasan status

CI lulus bukan bukti bahwa semua fitur bisnis sudah selesai. Aplikasi boleh dinyatakan tampil online setelah deployment produksi, domain, HTTPS, halaman publik, navigasi, dan pemeriksaan perangkat diverifikasi. Status siap menerima transaksi hanya boleh dinyatakan setelah autentikasi per peran, alur transaksi, keamanan, konfigurasi produksi, dan pengujian end-to-end berhasil diverifikasi.
