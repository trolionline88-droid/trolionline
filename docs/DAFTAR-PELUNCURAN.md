# Checklist Peluncuran TROLIONLINE

Target utama: aplikasi dapat diakses publik melalui domain resmi, lalu seluruh transaksi berjalan aman. **Pembeli tidak wajib mendaftar atau login.** Toko, marketplace, dan produk dapat dilihat publik; data pembeli dimasukkan saat checkout (*guest checkout*).

Status diperbarui 6 Desember 2026. Poin 24 selesai melalui uji responsif otomatis pada Chromium, Firefox, dan WebKit dengan viewport ponsel setara Android, tablet, dan laptop; pemeriksaan mencakup CTA, tautan navigasi, halaman 404, serta tidak adanya overflow horizontal. Program affiliate ditangguhkan sementara karena proses akun affiliate belum ditetapkan; menu, perhitungan checkout, dan pengajuan setoran affiliate dinonaktifkan. Data/riwayat lama dipertahankan. Poin 29–31 sudah diimplementasikan. Poin 33 kini dilengkapi buku kas kewajiban dan setoran, ringkasan harian/per jenis, rekonsiliasi per Seller, serta UI laporan Super Admin. Poin 25 kini memiliki formulir data pribadi, alamat, usaha, toko, dan rekening; data pribadi disimpan pada tabel privat ber-RLS dan hanya dapat dibaca pemilik atau Super Admin. Persetujuan seller diblokir oleh database bila data pendaftaran belum lengkap. Alur daftar/masuk email atau nomor WhatsApp + kata sandi sudah dibuat; pendaftaran WhatsApp mengirim OTP via Supabase channel `whatsapp` dan verifikasi OTP. Pengiriman nyata masih memerlukan provider Twilio/Twilio Verify pada project Auth. P35 kini memiliki alur bootstrap Super Admin pertama berbasis email pemilik terkonfirmasi dan RPC service-role-only, serta halaman pemeriksaan environment yang tidak menampilkan secret. P32 smoke test transaksi SQL rollback berhasil dijalankan langsung pada project Supabase aktif. Pemeriksaan lanjutan menemukan hak akses service_role yang dibutuhkan jalur checkout tamu dan unggah bukti belum lengkap; grant server-side minimum telah diterapkan dan diverifikasi. Unggah file melalui HTTP dan browser produksi masih belum teruji. Poin 34 selesai: harga grosir bertingkat, diskon produk/toko, kupon, dan promo kilat terhubung ke mesin harga server. Tes regresi mencakup ambang harga grosir, cakupan dan batas diskon, masa aktif promo, minimal belanja dan batas maksimum kupon, serta jadwal flash sale. CI #183 lulus seluruh tahap: audit dependensi, tes harga, TypeScript, build, dan tes browser responsif. Smoke test SQL rollback membuktikan kuota flash sale penuh ditolak, pembatalan melepas reservasi, dan kuota terpakai tidak dapat dijual ulang. Smoke test SQL berbasis transaksi rollback sudah dijalankan sukses; uji HTTP/browser lengkap tetap terbuka di poin 32. CI #112 lulus untuk perubahan laporan keuangan.

## Sudah selesai — 27/35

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
- [x] 16. CI GitHub lulus: instalasi dependensi, audit kerentanan, pemeriksaan TypeScript, dan build Next.js (run #94 sukses; run #109 juga lulus untuk perubahan terbaru).
- [x] 17. Pengelolaan produk seller: tambah, ubah, unggah foto, atur harga/stok, dan tampilkan/sembunyikan produk; perubahan lulus CI.
- [x] 18. Keranjang multi-produk tersimpan di perangkat, jumlah dapat diubah, produk dikelompokkan per toko, checkout per toko, dan harga/stok dihitung ulang di server; CI run #90 lulus.

## Belum selesai — 8/35

### A. Rilis dan akses publik

- [ ] 19. Deployment produksi versi kode terbaru berhasil di project Vercel yang sudah ada. (Menunggu pemulihan batas build Vercel; pekerjaan lain tetap berjalan.)
- [ ] 20. Endpoint dan halaman diagnostik environment sudah tersedia untuk memeriksa variabel inti dan koneksi tanpa membocorkan secret. Belum bisa diverifikasi sampai deployment terbaru aktif dan Super Admin dapat membuka `/admin/diagnostik`.
- [ ] 21. Hubungkan domain resmi ke project Vercel yang sudah ada.
- [ ] 22. Atur dan verifikasi DNS domain serta subdomain toko.
- [ ] 23. Verifikasi HTTPS/SSL dan pengalihan www/non-www sesuai domain resmi.
- [x] 24. Uji responsif dan navigasi otomatis pada viewport ponsel setara Android (390×844), tablet (768×1024), dan laptop (1440×900) di Chromium, Firefox, dan WebKit; pemeriksaan CTA, tautan navigasi, halaman 404, dan overflow horizontal. GitHub Actions CI #181 lulus seluruh 3 browser engine.

### B. Mitra dan autentikasi

- [ ] 25. Form pendaftaran mengumpulkan data pribadi, alamat, usaha, toko, dan rekening. Data privat ber-RLS; persetujuan ditolak database bila data belum lengkap. Alur email atau nomor WhatsApp + kata sandi sudah tersedia di form daftar dan masuk. Jalur WhatsApp menggunakan OTP Supabase `channel: whatsapp`; masih perlu mengaktifkan Twilio/Twilio Verify pada Auth project dan uji OTP nyata.

### C. Guest checkout dan transaksi aman

- [x] 26. Backend checkout menerima pembeli tanpa login (`buyer_id` tetap null untuk tamu), tetap memvalidasi toko aktif, membership, kepemilikan dan status produk, harga, jumlah, serta stok di server. Form checkout tidak lagi mensyaratkan login dan mengarahkan pembeli ke halaman konfirmasi dengan kode pesanan. CI #100 lulus.
- [x] 27. Token privat pesanan dibuat dengan 32 byte acak kriptografis; hanya hash SHA-256 disimpan di database; token memiliki masa berlaku 30 hari dan kolom pencabutan. Tabel dilindungi RLS tanpa kebijakan akses publik.
- [x] 28. Halaman pelacakan pesanan publik berbasis kode + token privat menampilkan status, item, total, dan informasi transfer yang diperlukan ketika pesanan menunggu pembayaran; akses memakai validasi hash, masa berlaku, dan kode pesanan.
- [x] 29. Unggah bukti transfer tanpa akun melalui token privat telah tersedia. Endpoint memvalidasi token dan status pesanan di server, membatasi file 5 MB, memeriksa signature file (JPG/PNG/WEBP/PDF), menyimpan ke bucket privat `proofs`, mencatat submission pending, dan membersihkan file bila pencatatan gagal.
- [x] 30. Kontrol akses guest order diverifikasi: tidak ada hak SELECT/INSERT anon pada orders, payment submissions, atau token; token table RLS aktif tanpa akses publik; seller hanya membaca submission untuk order tokonya; admin melalui kebijakan admin; bukti berada di bucket privat. Seller dashboard menghasilkan signed URL sementara untuk bukti yang berhak dilihat. CI #109 lulus. Uji skenario runtime token salah/kedaluwarsa dan akses silang masih masuk uji end-to-end poin 32.
- [x] 31. Reservasi stok atomik dibuat saat checkout dengan penguncian baris produk dan perhitungan stok yang sudah direservasi; masa awal 48 jam, diperpanjang 24 jam ketika seller mengonfirmasi ongkir, kedaluwarsa otomatis tidak lagi dihitung sebagai stok terpesan, pembatalan melepas reservasi melalui trigger, dan stok fisik baru dikurangi saat pembayaran disetujui. Fungsi reservasi hanya dapat dipanggil service role; tabel RLS tanpa akses anon/authenticated.
- [ ] 32. Uji transaksi end-to-end: checkout tamu, ongkir, fee 4% maksimal Rp3.000, asuransi opsional 0,5%, total akhir, transfer manual, bukti bayar, verifikasi seller, status pesanan, pembatalan, dan konsistensi stok. Smoke test database rollback sudah dijalankan langsung pada Supabase aktif dan lulus untuk reservasi, konfirmasi ongkir, fee 4%, asuransi, verifikasi, konsumsi stok satu kali, pembatalan, serta rekonsiliasi ledger. Hak akses service_role untuk query profil/produk/promo, pembuatan pesanan/token, pembacaan token, penyimpanan bukti, dan audit log telah diperbaiki melalui migrasi `restore_guest_checkout_service_role_grants` dan diverifikasi. Uji RLS negatif dengan transaksi rollback juga lulus: pengguna biasa tidak dapat membaca pesanan milik pembeli lain, membaca audit log, membaca token pesanan, atau mengirim bukti untuk pesanan milik orang lain. Seluruh data fixture di-rollback. CI #223 dan #224 lulus. Pengujian tambahan terhadap empat RPC admin (`admin_review_membership_payment`, `admin_review_seller_deposit`, `admin_review_seller`, `admin_update_platform_settings`) memakai identitas authenticated non-admin dan transaksi rollback berhasil: keempatnya menolak akses dengan SQLSTATE 42501 sebelum mengubah data. Dua RPC seller (`seller_confirm_order_shipping` dan `seller_review_order_payment`) belum dapat diuji lintas pemilik karena database aktif saat pengujian belum memiliki order maupun submission uji; tidak dibuat data bisnis palsu. Endpoint unggah file dan browser nyata belum teruji.

### D. Keuangan dan fitur pertumbuhan

- [x] 33. Laporan keuangan platform tersedia: kewajiban setoran tercatat ketika pembayaran order disetujui, setoran terverifikasi mengurangi kewajiban per jenis, dan Super Admin dapat melihat ringkasan harian, ringkasan per jenis, saldo kewajiban/setoran per Seller, serta antrean verifikasi. View laporan memakai security_invoker dan RLS buku kas admin-only; smoke test SQL menguji pencatatan dan rekonsiliasi.
- [x] 34. Harga grosir bertingkat, diskon produk/toko, kupon, promo toko, dan promo kilat/flash sale telah terhubung ke perhitungan harga server. Tes regresi memeriksa ambang kuantitas, cakupan produk, batas potongan, masa aktif promo, minimum belanja, kupon invalid, jadwal flash sale, dan prioritas diskon. Kuota flash sale dikunci atomik bersama reservasi stok; smoke test SQL rollback membuktikan kuota penuh ditolak, pembatalan melepas reservasi, dan kuota yang sudah terpakai tidak dijual ulang. CI #183 lulus audit dependensi, tes harga, TypeScript, build, serta tes browser responsif. **Affiliate dikeluarkan sementara dari ruang lingkup** sampai proses pendaftaran dan pengelolaan akun affiliate ditetapkan.
- [ ] 35. Alur bootstrap Super Admin pertama kini dibuat dan RPC-nya sudah diterapkan di Supabase; masih perlu email pemilik terkonfirmasi dan `BOOTSTRAP_SUPER_ADMIN_EMAIL` di Vercel. Rekening platform belum diisi, daftar kurir masih kosong. Mengantar menyediakan Public API Key mandiri melalui Pengaturan Akun + OTP email, tetapi kontrak endpoint dan signature webhook belum berhasil diverifikasi; webhook TROLIONLINE tetap fail-closed.

## Aturan penyelesaian

- Satu poin hanya dicentang setelah implementasi dan bukti pengujian diperiksa.
- Halaman placeholder atau dokumentasi saja tidak dihitung sebagai implementasi fitur.
- Pembeli tidak perlu membuat akun. Akun yang diperlukan untuk pengujian operasional hanya Super Admin dan Seller; pembeli disimulasikan lewat browser tanpa login.
- Poin 13 adalah halaman akun pelanggan lama, bukan ketentuan bahwa pembeli harus login. Fitur itu tidak boleh menghalangi guest checkout.
- Poin 1 berarti domain sudah dimiliki, bukan berarti domain sudah terhubung.
- CI lulus tidak berarti deployment produksi atau uji transaksi end-to-end browser/API berhasil; poin 19 dan 32 tetap terbuka.
- Program affiliate saat ini ditangguhkan; jangan tampilkan menu, tautan, komisi, atau tagihan affiliate dalam alur aktif. Kolom/data lama dipertahankan agar tidak merusak riwayat.
- Token pesanan adalah rahasia pembeli. Jangan memasukkan token, kata sandi, OTP, atau bukti transfer asli ke laporan.
- Reservasi stok kedaluwarsa tidak boleh dianggap transaksi siap dibayar; seller hanya dapat melanjutkan pesanan yang masih memiliki reservasi aktif.
- Vercel build-rate-limit menunda deployment, bukan pekerjaan GitHub/Supabase yang tidak bergantung pada deployment.
- Jangan membuat repository, project Vercel, atau project Supabase baru.
