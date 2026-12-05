export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-5 py-4 flex items-center justify-between">
          <div className="text-2xl font-black tracking-tight">🛒 Troli<span className="text-blue-600">Online</span><span className="text-sm text-slate-400 font-medium">.com</span></div>
          <nav className="hidden md:flex gap-7 text-sm font-medium text-slate-600"><a href="#fitur">Fitur</a><a href="#harga">Harga</a><a href="#testimoni">Testimoni</a></nav>
          <div className="flex gap-2"><a href="#harga" className="px-4 py-2.5 rounded-xl border font-semibold text-sm">Masuk</a><a href="#daftar" className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-lg shadow-blue-600/20">Coba Gratis 14 Hari</a></div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5">
        <section className="text-center pt-16 pb-10">
          <span className="inline-flex items-center gap-2 bg-blue-100 text-blue-700 px-4 py-2 rounded-full text-sm font-bold">✨ GRATIS 14 HARI • TANPA KARTU KREDIT • BATALKAN KAPAN SAJA</span>
          <h1 className="text-5xl md:text-6xl font-black leading-[1.05] mt-6">Jualan Online Jadi<br/><span className="text-blue-600">Gampang, Cepat, & Laris.</span></h1>
          <p className="text-lg md:text-xl text-slate-500 max-w-2xl mx-auto mt-5 leading-relaxed">Buat toko online profesional dalam 5 menit. Upload produk, terima pesanan WhatsApp, dan kelola stok — semua dari HP, tanpa perlu skill coding.</p>
          <div className="flex flex-wrap justify-center gap-3 mt-8">
            <a href="#daftar" className="bg-blue-600 text-white px-8 py-4 rounded-2xl font-extrabold text-base shadow-xl shadow-blue-600/25">Buat Toko Gratis →</a>
            <a href="#fitur" className="bg-white border px-8 py-4 rounded-2xl font-bold text-base">Lihat Fitur ↓</a>
          </div>
          <p className="mt-6 text-sm text-slate-400">⭐⭐⭐⭐⭐ <b className="text-slate-700">4.9/5</b> dari 2.300+ seller • Sudah dipakai di seluruh Indonesia</p>
          <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto mt-10">
            {[["2.300+","Seller Aktif"],["125rb+","Pesanan Diproses"],["5 Menit","Toko Langsung Jadi"]].map(([n,l])=>(
              <div key={l} className="bg-white rounded-2xl p-5 shadow-sm border"><div className="text-2xl font-black">{n}</div><div className="text-sm text-slate-500">{l}</div></div>
            ))}
          </div>
        </section>

        <section id="fitur" className="py-10">
          <h2 className="text-3xl font-black text-center">Semua yang Kamu Butuhin Buat Jualan</h2>
          <p className="text-center text-slate-500 mt-2">Nggak perlu aplikasi ribet, semua jadi satu di TroliOnline.</p>
          <div className="grid md:grid-cols-4 gap-5 mt-8">
            {[
              ["⚡","Super Cepat","Toko langsung jadi, link langsung bisa dishare ke WhatsApp & Instagram."],
              ["📦","Kelola Stok Gampang","Tambah produk, foto, harga, dan stok semudah update status WA."],
              ["💬","Order via WhatsApp","Pembeli checkout langsung masuk ke WhatsApp kamu, tanpa ribet."],
              ["💳","Semua Pembayaran","Transfer bank, QRIS, e-wallet — tinggal aktifkan sekali."],
            ].map(([i,t,d])=>(
              <div key={t} className="bg-white p-6 rounded-3xl shadow-sm border hover:shadow-lg transition"><div className="text-4xl">{i}</div><h3 className="font-bold text-lg mt-4">{t}</h3><p className="text-slate-500 text-sm leading-relaxed mt-1">{d}</p></div>
            ))}
          </div>
        </section>

        <section id="harga" className="py-10">
          <h2 className="text-3xl font-black text-center">Harga Jujur, Tanpa Biaya Tersembunyi</h2>
          <p className="text-center text-slate-500 mt-2">Mulai gratis, upgrade kapan aja kalau udah laris.</p>
          <div className="grid md:grid-cols-3 gap-5 mt-8 items-stretch">
            <div className="bg-white p-7 rounded-3xl border"><b className="text-slate-500">STARTER</b><div className="text-4xl font-black my-3">Gratis</div><p className="text-slate-500 text-sm">14 hari pertama, buat coba-coba</p><ul className="mt-5 space-y-2 text-sm text-slate-600"><li>✅ 10 Produk</li><li>✅ Order via WhatsApp</li><li>✅ Link toko sendiri</li></ul><a href="#daftar" className="block text-center mt-6 border py-3 rounded-xl font-bold">Mulai Gratis</a></div>
            <div className="bg-slate-900 text-white p-7 rounded-3xl shadow-2xl md:scale-[1.03]"><b className="text-blue-300">⭐ PALING LARIS — PRO</b><div className="text-4xl font-black my-3">Rp 49.900<span className="text-base font-normal text-slate-400">/bulan</span></div><p className="text-slate-300 text-sm">Untuk yang serius jualan</p><ul className="mt-5 space-y-2 text-sm"><li>✅ Produk Tanpa Batas</li><li>✅ Domain .com Gratis*</li><li>✅ Laporan Penjualan</li><li>✅ Prioritas Support</li></ul><a href="#daftar" className="block text-center mt-6 bg-blue-600 py-3.5 rounded-xl font-extrabold">Pilih PRO →</a></div>
            <div className="bg-white p-7 rounded-3xl border"><b className="text-slate-500">BISNIS</b><div className="text-4xl font-black my-3">Rp 99.000<span className="text-base font-normal text-slate-400">/bulan</span></div><p className="text-slate-500 text-sm">Untuk tim & reseller</p><ul className="mt-5 space-y-2 text-sm text-slate-600"><li>✅ Semua di PRO</li><li>✅ 3 Akun Admin</li><li>✅ Multi Cabang</li></ul><a href="#daftar" className="block text-center mt-6 border py-3 rounded-xl font-bold">Pilih Bisnis</a></div>
          </div>
        </section>

        <section id="testimoni" className="py-6">
          <div className="grid md:grid-cols-3 gap-5">
            {[["“Baru 3 hari udah ada 12 order masuk dari IG. Gila sih secepat ini.”","Rina — Jualan Hijab, Bandung"],["“Dulu pake marketplace potongannya gede. Di sini untungnya full buat saya.”","Budi — Jualan Kopi, Lampung"],["“Bikin toko cuma 5 menit sambil ngopi. Customer langsung bisa checkout.”","Sari — Jualan Skincare, Jakarta"]].map(([q,n])=>(
              <div key={n} className="bg-white p-6 rounded-3xl border"><p className="leading-relaxed">{q}</p><b className="block mt-4 text-sm">{n}</b></div>
            ))}
          </div>
        </section>

        <section id="daftar" className="my-10 bg-blue-600 rounded-[2rem] p-8 md:p-12 text-center text-white shadow-2xl shadow-blue-600/30">
          <h2 className="text-3xl md:text-4xl font-black">Buat Toko Kamu Sekarang, Gratis!</h2>
          <p className="text-blue-100 mt-3">Isi nama toko, langsung jadi. Nggak perlu install apa-apa.</p>
          <div className="flex flex-wrap justify-center gap-3 mt-7"><input placeholder="Nama toko kamu, contoh: bajuku.id" className="px-5 py-4 rounded-2xl text-slate-900 w-[320px] max-w-full outline-none" /><button className="bg-slate-900 px-7 py-4 rounded-2xl font-extrabold">Buat Toko →</button></div>
          <p className="text-blue-200 text-sm mt-4">Gratis 14 hari • Bisa batalkan kapan saja • Tanpa kartu kredit</p>
        </section>

        <footer className="text-center text-slate-400 text-sm pb-10">© 2026 TroliOnline.com — Dibuat untuk seller Indonesia 🇮🇩</footer>
      </main>
    </div>
  );
}
