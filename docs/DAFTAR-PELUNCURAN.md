# Checklist Peluncuran TROLIONLINE

Target dokumen ini adalah **aplikasi tampil online dan dapat dijelajahi publik**. Penyempurnaan fitur lanjutan setelah aplikasi tampil tidak boleh membuat target peluncuran dasar terus bergeser.

Status terakhir diperbarui 5 Desember 2026.

## Sudah selesai — 16/29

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

## Belum selesai — 13/29

- [ ] 17. Deployment produksi versi kode terbaru berhasil di project Vercel yang sudah ada.
- [ ] 18. Pastikan seluruh environment variables produksi benar; kunci service role hanya di server.
- [ ] 19. Hubungkan domain resmi ke project Vercel yang sudah ada.
- [ ] 20. Atur dan verifikasi DNS domain serta subdomain toko.
- [ ] 21. Verifikasi HTTPS/SSL dan pengalihan www/non-www sesuai domain resmi.
- [ ] 22. Uji tampilan dan navigasi di Android, tablet, laptop, serta browser utama.
- [ ] 23. Lengkapi pendaftaran mitra (data pribadi, alamat, usaha, toko, rekening) dan putuskan/aktifkan jalur login WhatsApp secara aman.
- [ ] 24. Selesaikan alur produk seller: tambah, edit, foto, stok, publikasi, sembunyikan, dan validasi stok.
- [ ] 25. Selesaikan keranjang multi-produk dan checkout; tentukan penanganan produk dari beberapa toko.
- [ ] 26. Uji alur pesanan end-to-end: konfirmasi ongkir, total akhir, transfer, bukti bayar, verifikasi, dan status pesanan.
- [ ] 27. Selesaikan laporan keuangan, pencatatan setoran, fee, asuransi, dan rekonsiliasi.
- [ ] 28. Aktifkan fungsi affiliate, harga grosir/reseller, diskon, kupon, dan promo.
- [ ] 29. Selesaikan integrasi Mengantar.id, bootstrap Super Admin, konfigurasi rekening platform, dan smoke test produksi sebelum menerima transaksi publik.

## Aturan penyelesaian

- Satu poin dicentang hanya jika perubahan sudah diterapkan dan buktinya diperiksa.
- Halaman placeholder tidak dihitung sebagai fungsi transaksi selesai.
- Poin 1 berarti domain sudah dimiliki, bukan berarti domain sudah terhubung.
- CI lulus tidak berarti deployment produksi sudah berhasil; poin 17 tetap terbuka sampai Vercel mengonfirmasi deployment berhasil.
- Target tahap ini adalah menyelesaikan 17–22 agar aplikasi benar-benar tampil dengan domain resmi. Poin fungsi lanjutan tetap tercatat, tetapi tidak boleh dipakai untuk menunda target tampil online.
- Jangan membuat repository, project Vercel, atau project Supabase baru.
