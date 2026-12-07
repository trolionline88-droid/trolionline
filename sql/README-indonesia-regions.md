# Master wilayah Indonesia

- Tabel Supabase: `public.indonesia_regions`
- Data dimuat: 91.599 kode wilayah (38 provinsi, 514 kabupaten/kota, 7.285 kecamatan, 83.762 desa/kelurahan).
- Sumber data: `cahyadsn/wilayah`, file `db/wilayah.sql`, lisensi MIT.
- Dasar data: Kepmendagri No. 300.2.2-2138 Tahun 2025. Kepmendagri No. 300.2.2-2430 Tahun 2025 merupakan perubahan terbatas terkait data pulau Aceh/Sumatera Utara, bukan perubahan hirarki wilayah.
- Kolom `code` menggunakan kode Kemendagri bertingkat. `parent_code` menghubungkan provinsi → kabupaten/kota → kecamatan → desa/kelurahan.
- Master wilayah ini hanya untuk menampilkan pilihan administratif. Kode Kemendagri TIDAK boleh dipakai sebagai ID tujuan Mengantar.
- Saat pengguna memilih desa/kelurahan, API server mencocokkan nama dan hirarki wilayah ke `_id`, destination code, origin code, dan kode pos Mengantar. Jika tidak ada pasangan provider, sistem menandai bahwa wilayah administratif ada tetapi tujuan belum tersedia di Mengantar; sistem tidak mengarang ID kurir.

Contoh Makassar:
- Kota Makassar: kode `73.71`
- 15 kecamatan dan 153 kelurahan
- Bonto Duri: `73.71.10.1011`, Kecamatan Tamalate.
- Aroepala tidak tercatat sebagai kelurahan resmi di master wilayah; masukkan sebagai nama jalan/kawasan/patokan pada detail alamat bila itu lokasi yang dimaksud.

Untuk memperbarui data, tinjau rilis sumber dan dasar hukum terbaru, lalu jalankan proses import bertingkat agar parent_code tersedia sebelum child rows.
