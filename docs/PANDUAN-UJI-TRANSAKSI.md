# Panduan Akun dan Uji Transaksi TROLIONLINE

Dokumen ini untuk uji internal. Jangan gunakan rekening atau bukti transfer palsu untuk transaksi pelanggan sungguhan.

## Akun uji yang diperlukan

Gunakan tiga alamat email berbeda agar alur dan hak akses dapat diuji secara terpisah.

1. **Super Admin** — buat melalui halaman Daftar Pelanggan terlebih dahulu. Setelah akun berhasil dibuat dan email terkonfirmasi, pemilik proyek memberikan alamat email akun ini kepada pengelola teknis untuk didaftarkan sebagai admin pertama pada tabel `platform_admins`. Jangan pernah mengirim kata sandi atau OTP.
2. **Mitra/Seller** — buat melalui halaman Daftar Mitra. Gunakan nama toko khusus uji, misalnya `Toko Uji Transaksi TROLIONLINE`, dan nomor WhatsApp yang dapat dihubungi.
3. **Pelanggan/Buyer** — buat melalui halaman Daftar Pelanggan dengan email yang berbeda dari dua akun di atas.

Jika email konfirmasi tidak terkirim, jangan mematikan konfirmasi email secara global pada project produksi. Periksa batas layanan email Supabase atau buat akun uji melalui Supabase Dashboard dengan konfirmasi manual.

## Urutan pembuatan akun

1. Buka aplikasi TROLIONLINE pada alamat deployment yang sedang aktif.
2. Pilih **Daftar Pelanggan** untuk membuat akun khusus Super Admin. Catat emailnya dan jangan bagikan kata sandi.
3. Kirim hanya alamat email Super Admin kepada pemilik proyek/pengelola teknis. Akun admin pertama akan diotorisasi secara khusus; tidak ada pendaftaran admin publik.
4. Setelah diberi konfirmasi bahwa akses Super Admin sudah aktif, masuk menggunakan akun tersebut.
5. Buka **Daftar Mitra**, buat akun seller uji dengan nama toko unik.
6. Masuk sebagai seller, lengkapi rekening pembayaran khusus uji dan buat minimal dua produk dengan harga serta stok yang diketahui.
7. Buka **Daftar Pelanggan**, buat akun buyer uji dengan email ketiga.
8. Jangan melakukan transfer uang sungguhan. Untuk menguji unggah bukti, gunakan berkas yang jelas bertuliskan **BUKTI UJI — BUKAN TRANSFER** dan lakukan hanya setelah akun/lingkungan uji disetujui.

## Skenario pengujian transaksi

- Seller belum disetujui / membership belum aktif: checkout harus ditolak.
- Seller disetujui dan membership aktif serta belum kedaluwarsa: toko dapat menerima pesanan.
- Keranjang beberapa produk dari satu toko: satu pesanan berisi semua item dan jumlah yang benar.
- Keranjang dari beberapa toko: setiap toko dibuatkan pesanan terpisah.
- Produk tidak aktif, produk dari toko lain, ID produk palsu, kuantitas nol/negatif, dan stok tidak cukup: checkout harus ditolak.
- Buyer membuat pesanan: status awal menunggu konfirmasi ongkir; belum boleh transfer.
- Seller memasukkan ongkir: fee pengiriman = 4% dari ongkir, maksimal Rp3.000; total akhir dihitung server.
- Buyer melihat rekening toko, mengunggah bukti, dan status menjadi menunggu pemeriksaan.
- Seller memeriksa bukti. Jika disetujui, status pembayaran menjadi terverifikasi, pesanan diproses, dan stok berkurang sesuai jumlah item. Jika ditolak, status menjadi ditolak.
- Pastikan buyer tidak dapat membaca pesanan/bukti milik buyer lain dan seller tidak dapat membaca atau mengubah pesanan toko lain.

## Catatan penting sebelum uji uang sungguhan

Checkout saat ini memeriksa stok pada saat pembuatan pesanan dan pemeriksaan ulang ketika seller menyetujui pembayaran. Stok belum dikunci/reservasi selama buyer menunggu transfer. Karena itu, uji ini belum membuktikan perlindungan terhadap dua buyer yang membeli stok terakhir secara bersamaan. Mekanisme reservasi stok, kedaluwarsa reservasi, dan pelepasan stok harus dituntaskan sebelum transaksi publik.

## Bukti kelulusan

Catat kode pesanan, status sebelum/sesudah setiap langkah, total produk, ongkir, fee, asuransi, total akhir, stok sebelum/sesudah, serta hasil uji akses antar-akun. Jangan memasukkan kata sandi, OTP, token, atau bukti transfer asli ke laporan.
