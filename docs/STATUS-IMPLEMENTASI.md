# Status Implementasi TROLIONLINE

Dokumen ini mencatat kondisi integrasi dan pekerjaan yang sudah diverifikasi. Perbarui setelah perubahan nyata pada repository atau layanan.

## Repository dan layanan

- Repository: `trolionline88-droid/trolionline`
- Branch kerja: `main`
- Backend: Supabase project yang sudah digunakan TROLIONLINE.
- Hosting target: project Vercel yang sudah ada (bukan project baru).
- Pembayaran: transfer manual; tidak menggunakan payment gateway.

## Aturan bisnis inti

- Hanya satu paket keanggotaan: harga normal Rp399.000 per 30 hari; harga promo dan perpanjangan Rp99.000 per 30 hari.
- Seller aktif setelah pendaftaran disetujui dan pembayaran keanggotaan diverifikasi admin.
- Komisi affiliate menjadi tanggungan seller.
- Fee pengiriman platform 4% dari ongkos kirim, maksimal Rp3.000.
- Asuransi opsional 0,5% dari subtotal produk.
- Integrasi pengiriman Mengantar.id dikelola Super Admin untuk seluruh toko.

## Status backend yang telah diterapkan

- Migrasi skema dan kebijakan akses Supabase telah diterapkan pada project aktif.
- Alur verifikasi seller, pembayaran keanggotaan, setoran seller, bukti pembayaran pesanan, dan pencatatan audit/ledger telah disiapkan di database.
- Pembuatan slug toko unik dilakukan secara atomik saat pendaftaran.
- Nilai dan masa keanggotaan (30 hari) dipaksakan oleh trigger database; browser tidak dapat mengirim nominal atau durasi keanggotaan sendiri.
- Dashboard admin menyediakan antrean verifikasi pendaftaran, pembayaran keanggotaan, dan setoran seller.
- Dashboard seller menyediakan pengelolaan produk, pesanan, pengaturan rekening toko, keanggotaan, dan setoran.
- Pelanggan dapat melihat pesanan serta mengunggah bukti transfer melalui akun mereka.
- CI GitHub menjalankan audit dependensi, pemeriksaan TypeScript, dan build Next.js. Perbaikan tipe middleware sudah menghasilkan satu run CI sukses pada commit `e710585`; pemeriksaan untuk perubahan halaman admin terbaru masih berjalan.
- Pembuatan pesanan harus melalui proses server-side; harga dan total tidak boleh dipercaya dari browser.
- Bucket bukti pembayaran bersifat privat.
- Pemeriksaan keamanan sebelumnya tidak menemukan temuan kritis. Peringatan fungsi SECURITY DEFINER dan kebijakan RLS duplikat/permisif masih perlu ditinjau saat integrasi aplikasi dan pengujian berjalan.

## Hal yang masih memerlukan konfigurasi pemilik

- Membuat akun Super Admin pertama melalui proses aman.
- Mengisi rekening resmi platform pada pengaturan.
- Menambahkan kredensial Mengantar.id jika integrasi akan diaktifkan.
- Memasang variabel lingkungan server-only pada Vercel, termasuk `SUPABASE_SERVICE_ROLE_KEY`; jangan pernah mengeksposnya ke browser.
- Menyelesaikan integrasi UI/API, build produksi, dan deployment setelah perubahan kode digabungkan.

## Batasan status

Dokumen ini bukan bukti bahwa aplikasi sudah production-ready. Build penuh, pengujian end-to-end, konfigurasi Vercel, dan deployment harus dicatat hanya setelah benar-benar dijalankan dan diverifikasi.
