# Checklist Peluncuran TROLIONLINE

Target utama: aplikasi dapat diakses publik melalui domain resmi, lalu seluruh transaksi berjalan aman. **Pembeli tidak wajib mendaftar atau login.** Toko, marketplace, dan produk dapat dilihat publik; data pembeli dimasukkan saat checkout (*guest checkout*).

Status diperbarui 6 Desember 2026. Guest checkout dasar dan pelacakan privat poin 27–28 telah diimplementasikan; migrasi token sudah diterapkan dan diverifikasi di Supabase. CI #100 lulus untuk perubahan guest checkout sebelumnya; perubahan token/pelacakan masih menunggu verifikasi CI.

## Sudah selesai — 21/35

- [x] 1. Domain resmi sudah dimiliki (integrasi teknis masih pada poin 20–22).
- [x] 2. Repository GitHub TROLIONLINE yang sudah ada dipertahankan.
- [x] 3. Project Supabase yang sudah ada dipertahankan.
- [x] 4. Project Vercel yang sudah ada terhubung dengan repository GitHub.
- [x] 5. Pemeriksaan struktur aplikasi, database, autentikasi, dan keamanan dasar.
- [x] 6. Landing Page publik dengan informasi produk, harga, manfaat, cara kerja, dan FAQ.
- [x] 7. Halaman dasar masuk, daftar mitra, dan daftar pelanggan.
- [x] 8. Marketplace publik dengan pencarian dan filter kategori.
- [x] 9. Halaman detail produk publik.
- [x] 10. Halaman toko online publik per slug toko.
- [x] 11. Dashboard dasar seller dan menu pengelolaan.
- [x] 12. Dashboard dasar Super Admin dan menu pengelolaan.
- [x] 13. Halaman akun pelanggan lama/legacy tersedia; bukan syarat transaksi dan tidak boleh menjadi alur wajib pembeli.
- [x] 14. Tampilan loading, error, dan halaman 404 berbahasa Indonesia.
- [x] 15. Metadata dasar, robots, sitemap, manifest PWA, dan ikon aplikasi.
- [x] 16. CI GitHub lulus: instalasi dependensi, audit kerentanan, pemeriksaan TypeScript, dan build Next.js (run #94 sukses).
- [x] 17. Pengelolaan produk seller: tambah, ubah, unggah foto, atur harga/stok, dan tampilkan/sembunyikan produk; perubahan lulus CI.
- [x] 18. Keranjang multi-produk tersimpan di perangkat, jumlah dapat diubah, produk dikelompokkan per toko, checkout per toko, dan harga/stok dihitung ulang di server; CI run #90 lulus.

## Belum selesai — 14/35

### A. Rilis dan akses publik

- [ ] 19. Deployment produksi versi kode terbaru berhasil di project Vercel yang sudah ada. (Menunggu pemulihan batas build Vercel; pekerjaan lain tetap berjalan.)
- [ ] 20. Pastikan seluruh environment variables produksi benar; kunci service role hanya di server.
- [ ] 21. Hubungkan domain resmi ke project Vercel yang sudah ada.
- [ ] 22. Atur dan verifikasi DNS domain serta subdomain toko.
- [ ] 23. Verifikasi HTTPS/SSL dan pengalihan www/non-www sesuai domain resmi.
- [ ] 24. Uji tampilan dan navigasi di Android, tablet, laptop, serta browser utama.

### B. Mitra dan autentikasi

- [ ] 25. Lengkapi pendaftaran mitra (data pribadi, alamat, usaha, toko, rekening), persetujuan admin, dan tetapkan jalur autentikasi WhatsApp yang benar-benar didukung; jangan mengklaim login WhatsApp aktif bila belum terintegrasi.

### C. Guest checkout dan transaksi aman — diperluas dari pekerjaan transaksi sebelumnya

- [x] 26. Backend checkout menerima pembeli tanpa login (`buyer_id` tetap null untuk tamu), tetap memvalidasi toko aktif, membership, kepemilikan dan status produk, harga, jumlah, serta stok di server. Form checkout tidak lagi mensyaratkan login dan mengarahkan pembeli ke halaman konfirmasi dengan kode pesanan. CI #100 lulus (npm install, npm audit, TypeScript, Next.js build).
- [x] 27. Token privat pesanan dibuat dengan 32 byte acak kriptografis; hanya hash SHA-256 disimpan di database; token memiliki masa berlaku 30 hari dan kolom pencabutan. Tabel dilindungi RLS tanpa kebijakan akses publik.
- [x] 28. Halaman pelacakan pesanan publik berbasis kode + token privat menampilkan status, item, total, dan informasi transfer yang diperlukan ketika pesanan menunggu pembayaran; akses memakai validasi hash, masa berlaku, dan kode pesanan.
- [ ] 29. Sediakan unggah bukti transfer tanpa akun melalui token; batasi ukuran/jenis file, gunakan penyimpanan privat, dan jangan mengekspos URL bukti secara publik.
- [ ] 30. Sesuaikan kebijakan akses database dan endpoint: pembeli hanya dapat mengakses pesanan dengan token sah; seller hanya pesanan tokonya; admin sesuai kewenangan. Uji token salah, kedaluwarsa, dan akses silang.
- [ ] 31. Terapkan reservasi stok atomik saat checkout, masa berlaku reservasi, dan pelepasan stok saat pesanan batal/kedaluwarsa; cegah stok terjual ganda dan pengurangan stok dua kali.
- [ ] 32. Uji transaksi end-to-end: checkout tamu, ongkir, fee 4% maksimal Rp3.000, asuransi opsional 0,5%, total akhir, transfer manual, bukti bayar, verifikasi seller, status pesanan, pembatalan, dan konsistensi stok.

### D. Keuangan dan fitur pertumbuhan

- [ ] 33. Selesaikan laporan keuangan, pencatatan setoran seller, fee, asuransi, affiliate, dan rekonsiliasi.
- [ ] 34. Aktifkan dan uji fungsi affiliate (tautan unik per produk, komisi ditetapkan seller dan pencatatannya), harga grosir/reseller bertingkat, diskon, kupon, serta promo.
- [ ] 35. Selesaikan integrasi Mengantar.id, bootstrap Super Admin yang aman, konfigurasi rekening platform, dan smoke test produksi sebelum transaksi publik.

## Aturan penyelesaian

- Satu poin hanya dicentang setelah implementasi dan bukti pengujian diperiksa.
- Halaman placeholder atau dokumentasi saja tidak dihitung sebagai implementasi fitur.
- Pembeli tidak perlu membuat akun. Akun yang diperlukan untuk pengujian operasional hanya Super Admin dan Seller; pembeli disimulasikan lewat browser tanpa login.
- Poin 13 adalah halaman akun pelanggan lama, bukan ketentuan bahwa pembeli harus login. Fitur itu tidak boleh menghalangi guest checkout.
- Poin 1 berarti domain sudah dimiliki, bukan berarti domain sudah terhubung.
- CI lulus tidak berarti deployment produksi berhasil; poin 19 tetap terbuka sampai Vercel mengonfirmasi deployment.
- Poin 27–28 sudah diimplementasikan. Unggah bukti transfer tanpa akun dan penyesuaian endpoint/RLS untuk alur pembayaran masih terbuka pada poin 29–30. Build CI terbaru untuk kode token/pelacakan belum terkonfirmasi.
- Database sudah memiliki kolom buyer_id nullable pada orders, tetapi hal tersebut sendiri belum cukup untuk guest checkout yang aman.
- Pemeriksaan stok saat checkout saat ini belum mengunci/reservasi stok; jangan menerima transaksi publik sampai poin 31–32 lulus.
- Vercel build-rate-limit menunda deployment, bukan pekerjaan GitHub/Supabase yang tidak bergantung pada deployment.
- Jangan membuat repository, project Vercel, atau project Supabase baru.
