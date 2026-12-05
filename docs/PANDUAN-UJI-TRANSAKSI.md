# Panduan Akun dan Uji Transaksi TROLIONLINE

Dokumen ini untuk uji internal. **Pembeli tidak perlu mendaftar, login, atau membuat akun.** Toko dan halaman produk terbuka untuk umum; data penerima dimasukkan saat checkout.

Jangan gunakan rekening atau bukti transfer palsu untuk transaksi pelanggan sungguhan.

## Akun uji yang diperlukan

Hanya dua akun dengan alamat email berbeda:

1. **Super Admin** — buat melalui halaman Daftar Pelanggan terlebih dahulu. Setelah akun berhasil dibuat dan email terkonfirmasi, pemilik proyek memberikan alamat email akun ini kepada pengelola teknis untuk didaftarkan sebagai admin pertama pada tabel `platform_admins`. Jangan pernah mengirim kata sandi atau OTP.
2. **Mitra/Seller** — buat melalui halaman Daftar Mitra. Gunakan nama toko khusus uji, misalnya `Toko Uji Transaksi TROLIONLINE`, dan nomor WhatsApp yang dapat dihubungi.

**Tidak perlu membuat akun Customer/Buyer.** Skenario pembeli dilakukan melalui browser biasa tanpa login, menggunakan nama, nomor WhatsApp, dan alamat penerima saat checkout.

## Urutan persiapan

1. Buka aplikasi TROLIONLINE pada alamat deployment yang sedang aktif.
2. Pilih **Daftar Pelanggan** untuk membuat akun khusus Super Admin. Catat emailnya dan jangan bagikan kata sandi.
3. Kirim hanya alamat email Super Admin kepada pemilik proyek/pengelola teknis. Akun admin pertama akan diotorisasi secara khusus; tidak ada pendaftaran admin publik.
4. Setelah akses Super Admin aktif, masuk menggunakan akun tersebut.
5. Buka **Daftar Mitra**, buat akun seller uji dengan nama toko unik.
6. Masuk sebagai seller, lengkapi rekening pembayaran khusus uji dan buat minimal dua produk dengan harga serta stok yang diketahui.
7. Buka jendela samaran/incognito atau browser lain tanpa login untuk berperan sebagai pembeli.
8. Jangan melakukan transfer uang sungguhan. Untuk menguji unggah bukti, gunakan berkas yang jelas bertuliskan **BUKTI UJI — BUKAN TRANSFER** dan lakukan hanya setelah akun/lingkungan uji disetujui.

## Skenario pengujian pembeli tanpa akun

- Toko, daftar produk, dan detail produk dapat dibuka tanpa login.
- Pembeli dapat memasukkan produk ke keranjang dan checkout tanpa akun.
- Checkout meminta nama lengkap, nomor WhatsApp, dan alamat lengkap penerima.
- Checkout menolak toko yang belum disetujui, membership tidak aktif/kedaluwarsa, produk tidak aktif, produk milik toko lain, ID produk palsu, kuantitas tidak valid, dan stok tidak cukup.
- Keranjang beberapa produk dari satu toko menghasilkan satu pesanan; checkout toko berbeda menghasilkan pesanan terpisah.
- Setelah pesanan dibuat, pembeli menerima kode pesanan dan tautan pelacakan privat berbasis token acak. Tautan tidak boleh hanya memakai UUID atau kode pesanan yang mudah ditebak.
- Tautan pelacakan hanya menampilkan informasi pesanan yang diperlukan pembeli. Tidak boleh menampilkan data internal seller, data pembeli lain, atau informasi rahasia.
- Pembeli dapat melihat konfirmasi ongkir dan total akhir, informasi rekening seller, serta mengirim bukti transfer melalui tautan privat tanpa login.
- Form bukti menerima JPG, PNG, WEBP, atau PDF maksimal 5 MB. Uji juga file terlalu besar, ekstensi/MIME palsu, dan format yang tidak didukung.
- Uji token salah, token kedaluwarsa, token dicabut, kode pesanan yang tidak cocok, serta percobaan membuka pesanan lain.
- Seller dapat melihat pesanan tokonya, mengonfirmasi ongkir, dan memeriksa bukti pembayaran melalui tautan sementara yang dibuat setelah hak akses seller diperiksa.
- Seller tidak dapat membaca atau mengubah pesanan toko lain; tautan/token yang tidak valid atau kedaluwarsa ditolak.
- Pembeli tetap tidak perlu akun setelah mengirim bukti transfer; status pelacakan menunjukkan pembayaran sedang diperiksa.

## Skenario seller dan Super Admin

- Seller belum disetujui / membership belum aktif: checkout harus ditolak.
- Seller aktif dan membership belum kedaluwarsa: toko dapat menerima pesanan.
- Seller memasukkan ongkir: fee pengiriman = 4% dari ongkir, maksimal Rp3.000; total akhir dihitung server.
- Seller memeriksa bukti. Jika disetujui, pembayaran terverifikasi dan pesanan diproses; jika ditolak, status diperbarui dengan alasan.
- Super Admin memeriksa keanggotaan, setoran seller, dan pencatatan keuangan sesuai kewenangannya.
- Seller hanya dapat membaca pesanan tokonya; Super Admin hanya dapat melakukan tindakan admin sesuai kewenangan.
- Uji akses langsung ke tabel orders, payment submissions, token, dan storage menggunakan sesi anon: tidak boleh dapat membaca atau menulis data pesanan/bukti.
- Bukti transfer harus tetap berada di bucket privat; jangan membuat public URL permanen.

## Skenario reservasi stok

- Checkout membuat reservasi atomik untuk setiap produk selama 48 jam. Uji dua checkout bersamaan pada stok terbatas; total kuantitas yang berhasil direservasi tidak boleh melebihi stok.
- Reservasi mengurangi stok yang tersedia untuk checkout lain, tetapi tidak langsung mengurangi angka stok fisik.
- Saat seller mengonfirmasi ongkir, reservasi aktif diperpanjang 24 jam.
- Reservasi yang kedaluwarsa otomatis tidak lagi dihitung sebagai stok terpesan. Pesanan dengan reservasi kedaluwarsa tidak boleh dilanjutkan ke pembayaran.
- Saat pesanan dibatalkan, trigger melepas reservasi.
- Saat pembayaran disetujui seller, stok fisik dikurangi satu kali dan reservasi ditandai terpakai. Uji pengiriman bukti berulang dan verifikasi ganda untuk memastikan stok tidak dikurangi dua kali.

## Catatan penting sebelum uji uang sungguhan

Implementasi guest checkout, token pelacakan, unggah bukti tanpa akun, kontrol akses database, dan reservasi stok telah masuk ke kode dan migrasi Supabase. CI GitHub run #109 lulus untuk instalasi, audit dependensi, TypeScript, dan build Next.js.

Namun, CI bukan pengganti uji transaksi end-to-end. Sebelum menerima transaksi publik, selesaikan pengujian poin 32, verifikasi deployment produksi, environment variables, domain, dan seluruh alur pembayaran manual. Jangan menerima uang sungguhan sebelum uji tersebut lulus.

## Bukti kelulusan

Catat kode pesanan, status sebelum/sesudah setiap langkah, total produk, ongkir, fee, asuransi, total akhir, stok sebelum/sesudah, hasil uji token salah/kedaluwarsa, serta hasil uji akses seller/admin. Jangan memasukkan kata sandi, OTP, token pelacakan, atau bukti transfer asli ke laporan.
