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
- Seller dapat melihat pesanan tokonya, mengonfirmasi ongkir, dan memeriksa bukti pembayaran.
- Seller tidak dapat membaca atau mengubah pesanan toko lain; tautan/token yang tidak valid atau kedaluwarsa ditolak.

## Skenario seller dan Super Admin

- Seller belum disetujui / membership belum aktif: checkout harus ditolak.
- Seller aktif dan membership belum kedaluwarsa: toko dapat menerima pesanan.
- Seller memasukkan ongkir: fee pengiriman = 4% dari ongkir, maksimal Rp3.000; total akhir dihitung server.
- Seller memeriksa bukti. Jika disetujui, pembayaran terverifikasi dan pesanan diproses; jika ditolak, status diperbarui dengan alasan.
- Super Admin memeriksa keanggotaan, setoran seller, dan pencatatan keuangan sesuai kewenangannya.

## Catatan penting sebelum uji uang sungguhan

Checkout saat ini memeriksa stok saat pembuatan pesanan dan pemeriksaan ulang ketika seller menyetujui pembayaran. Stok belum dikunci/reservasi selama buyer menunggu transfer. Mekanisme reservasi stok, kedaluwarsa reservasi, dan pelepasan stok harus dituntaskan sebelum transaksi publik.

Alur checkout saat ini juga masih mewajibkan login. Implementasi guest checkout, token pelacakan privat, pengiriman bukti tanpa akun, dan pengujian akses harus diselesaikan sebelum fitur ini dinyatakan siap.

## Bukti kelulusan

Catat kode pesanan, status sebelum/sesudah setiap langkah, total produk, ongkir, fee, asuransi, total akhir, stok sebelum/sesudah, dan hasil uji akses. Jangan memasukkan kata sandi, OTP, token pelacakan, atau bukti transfer asli ke laporan.
