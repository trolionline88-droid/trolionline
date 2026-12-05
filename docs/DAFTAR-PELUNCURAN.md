# Checklist Peluncuran TROLIONLINE

Target dokumen ini adalah **aplikasi tampil online dan dapat dijelajahi publik**. Penyempurnaan fitur lanjutan setelah aplikasi tampil tidak boleh membuat target peluncuran dasar terus bergeser.

Status terakhir diperbarui 5 Desember 2026.

## Sudah selesai — 18/29

- [x] 1. Domain resmi sudah dimiliki (integrasi teknis masih pada poin 19–21).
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
- [x] 13. Halaman akun pelanggan dan daftar pesanan.
- [x] 14. Tampilan loading, error, dan halaman 404 berbahasa Indonesia.
- [x] 15. Metadata dasar, robots, sitemap, manifest PWA, dan ikon aplikasi.
- [x] 16. CI terbaru lulus: instalasi dependensi, audit kerentanan, pemeriksaan TypeScript, dan build Next.js.
- [x] 17. Pengelolaan produk seller: tambah, ubah, unggah foto, atur harga/stok, dan tampilkan/sembunyikan produk; perubahan lulus CI.

## Belum selesai — 11/29

- [ ] 18. Deployment produksi versi kode terbaru berhasil di project Vercel yang sudah ada.
- [ ] 19. Pastikan seluruh environment variables produksi benar; kunci service role hanya di server.
- [ ] 20. Hubungkan domain resmi ke project Vercel yang sudah ada.
- [ ] 21. Atur dan verifikasi DNS domain serta subdomain toko.
- [ ] 22. Verifikasi HTTPS/SSL dan pengalihan www/non-www sesuai domain resmi.
- [ ] 23. Uji tampilan dan navigasi di Android, tablet, laptop, serta browser utama.
- [ ] 24. Lengkapi pendaftaran mitra (data pribadi, alamat, usaha, toko, rekening) dan putuskan/aktifkan jalur login WhatsApp secara aman.
- [x] 25. Keranjang multi-produk tersimpan di perangkat, jumlah dapat diubah, produk dikelompokkan per toko, checkout per toko, dan harga/stok dihitung ulang di server; TypeScript dan build CI lulus.
- [ ] 26. Uji alur pesanan end-to-end: validasi stok saat transaksi, konfirmasi ongkir, total akhir, transfer, bukti bayar, verifikasi, dan status pesanan.
- [ ] 27. Selesaikan laporan keuangan, pencatatan setoran, fee, asuransi, dan rekonsiliasi.
- [ ] 28. Aktifkan fungsi affiliate, harga grosir/reseller, diskon, kupon, dan promo.
- [ ] 29. Selesaikan integrasi Mengantar.id, bootstrap Super Admin, konfigurasi rekening platform, dan smoke test produksi sebelum menerima transaksi publik.

## Aturan penyelesaian

- Satu poin dicentang hanya jika perubahan sudah diterapkan dan buktinya diperiksa.
- Halaman placeholder tidak dihitung sebagai fungsi transaksi selesai.
- Poin 1 berarti domain sudah dimiliki, bukan berarti domain sudah terhubung.
- CI lulus tidak berarti deployment produksi sudah berhasil; poin 18 tetap terbuka sampai Vercel mengonfirmasi deployment berhasil.
- Pengelolaan produk seller pada poin 17 dan keranjang/checkout multi-produk pada poin 25 sudah lulus CI; validasi stok dan transaksi nyata tetap diuji pada poin 26.
- Target tahap ini adalah menyelesaikan 18–23 agar aplikasi benar-benar tampil dengan domain resmi. Poin fungsi lanjutan tetap tercatat, tetapi tidak boleh dipakai untuk menunda target tampil online.
- Jangan membuat repository, project Vercel, atau project Supabase baru.
