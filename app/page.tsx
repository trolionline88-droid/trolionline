import Link from 'next/link';
import { createClient } from '../lib/supabase/server';

const rupiah=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);

export default async function Home(){
  let regular=399000, promo=99000, enabled=true;
  try {
    const db=await createClient();
    const {data}=await db.from('public_platform_settings').select('membership_price_regular,membership_price_promo,membership_promo_enabled').eq('id',1).maybeSingle();
    if(data){regular=Number(data.membership_price_regular)||regular;promo=Number(data.membership_price_promo)||promo;enabled=Boolean(data.membership_promo_enabled);}
  } catch {}
  const price=enabled?promo:regular;
  return <main className="min-h-screen bg-slate-50 text-slate-900">
    <header className="sticky top-0 z-20 border-b bg-white/95 backdrop-blur"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
      <Link href="/" className="text-2xl font-black tracking-tight">Troli<span className="text-blue-600">Online</span></Link>
      <nav className="hidden gap-6 text-sm font-semibold text-slate-600 md:flex"><a href="#fitur">Fitur</a><a href="#cara-kerja">Cara kerja</a><a href="#harga">Harga</a><a href="#faq">FAQ</a></nav>
      <div className="flex gap-2"><Link href="/masuk" className="rounded-xl border px-4 py-2 text-sm font-bold">Masuk</Link><Link href="/daftar" className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white">Daftar Mitra</Link></div>
    </div></header>
    <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2 md:items-center md:py-24">
      <div><span className="rounded-full bg-blue-100 px-4 py-2 text-xs font-extrabold tracking-wide text-blue-700">PLATFORM TOKO ONLINE MULTI-SELLER</span>
        <h1 className="mt-6 text-4xl font-black leading-tight md:text-6xl">Bangun toko online sendiri. <span className="text-blue-600">Kelola dengan lebih leluasa.</span></h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">Satu tempat untuk mengelola produk, pesanan, pembayaran transfer manual, affiliate, dan harga grosir. Setiap mitra memiliki halaman toko sendiri.</p>
        <div className="mt-8 flex flex-wrap gap-3"><Link href="/daftar" className="rounded-2xl bg-blue-600 px-7 py-4 font-extrabold text-white shadow-lg shadow-blue-200">Daftar jadi mitra →</Link><Link href="/masuk" className="rounded-2xl border bg-white px-7 py-4 font-bold">Masuk akun</Link></div>
        <p className="mt-4 text-sm text-slate-500">Pendaftaran mitra melalui pemeriksaan dan verifikasi pembayaran keanggotaan.</p>
      </div>
      <div className="rounded-[2rem] border bg-white p-6 shadow-xl shadow-slate-200/70">
        <div className="flex items-center justify-between"><div><p className="text-sm font-bold text-slate-500">Pusat kendali tokomu</p><h2 className="text-2xl font-black">Jualan dalam satu tempat</h2></div><span className="rounded-xl bg-orange-100 px-3 py-2 text-2xl">🛒</span></div>
        <div className="mt-6 grid grid-cols-2 gap-3">{[['📦','Kelola produk'],['🧾','Pantau pesanan'],['🤝','Affiliate'],['🏷️','Harga grosir'],['💳','Pembayaran'],['📊','Laporan toko']].map(([i,t])=><div key={t} className="rounded-2xl bg-slate-50 p-4"><span className="text-2xl">{i}</span><p className="mt-2 font-bold">{t}</p></div>)}</div>
        <div className="mt-5 rounded-2xl bg-blue-50 p-4"><p className="font-extrabold text-blue-900">Toko dengan alamat sendiri</p><p className="mt-1 text-sm text-blue-800">Bagikan tautan tokomu kepada pelanggan dan kelola aktivitasnya dari dashboard.</p></div>
      </div>
    </section>
    <section id="fitur" className="mx-auto max-w-6xl px-5 py-12"><div className="text-center"><p className="text-sm font-extrabold uppercase tracking-widest text-blue-600">FITUR UTAMA</p><h2 className="mt-3 text-3xl font-black md:text-4xl">Perlengkapan penting untuk mengembangkan toko</h2></div>
      <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[['Toko online sendiri','Halaman toko, katalog produk, detail produk, keranjang, dan proses pesanan.'],['Pengelolaan pesanan','Pantau pesanan, bukti transfer, dan konfirmasi pembayaran pelanggan.'],['Program affiliate','Berikan tautan unik produk dan atur komisi affiliate dari toko.'],['Harga grosir','Tawarkan harga khusus berdasarkan jumlah pembelian.'],['Promo toko','Siapkan diskon dan penawaran untuk produk tokomu.'],['Laporan dan setoran','Pantau transaksi, kewajiban setoran, dan aktivitas toko.']].map(([h,d])=><article key={h} className="rounded-3xl border bg-white p-6"><h3 className="text-xl font-extrabold">{h}</h3><p className="mt-2 leading-relaxed text-slate-600">{d}</p></article>)}</div>
    </section>
    <section id="cara-kerja" className="bg-slate-900 py-14 text-white"><div className="mx-auto max-w-6xl px-5"><h2 className="text-center text-3xl font-black">Mulai dengan langkah yang jelas</h2><div className="mt-8 grid gap-5 md:grid-cols-3">{[['01','Daftar mitra','Lengkapi informasi diri, usaha, toko, dan rekening.'],['02','Pemeriksaan dan pembayaran','Tim memeriksa pendaftaran. Setelah disetujui, selesaikan pembayaran keanggotaan.'],['03','Aktifkan toko','Setelah pembayaran diverifikasi, atur produk dan mulai menerima pesanan.']].map(([n,h,d])=><article key={n} className="rounded-2xl bg-white/10 p-6"><p className="text-3xl font-black text-orange-300">{n}</p><h3 className="mt-3 text-xl font-bold">{h}</h3><p className="mt-2 text-slate-300">{d}</p></article>)}</div></div></section>
    <section id="harga" className="mx-auto max-w-4xl px-5 py-16"><div className="rounded-[2rem] border bg-white p-8 text-center shadow-lg"><p className="font-extrabold uppercase tracking-widest text-blue-600">KEANGGOTAAN MITRA</p><h2 className="mt-3 text-3xl font-black">Satu paket untuk mulai berjualan</h2><div className="mt-6 text-slate-400 line-through">{rupiah(regular)} / 30 hari</div><p className="mt-1 text-5xl font-black text-blue-700">{rupiah(price)}</p><p className="mt-2 text-slate-500">per 30 hari {enabled?'· harga promo':''}</p><p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-600">Pembayaran keanggotaan dilakukan melalui transfer manual ke rekening resmi platform. Masa aktif dimulai setelah pembayaran diperiksa dan disetujui admin.</p><Link href="/daftar" className="mt-7 inline-flex rounded-2xl bg-blue-600 px-8 py-4 font-extrabold text-white">Daftar Mitra</Link></div></section>
    <section id="faq" className="mx-auto max-w-4xl px-5 pb-16"><h2 className="text-center text-3xl font-black">Pertanyaan umum</h2><div className="mt-7 space-y-3">{[['Apakah toko langsung aktif setelah daftar?','Belum. Pendaftaran diperiksa terlebih dahulu dan keanggotaan aktif setelah pembayaran diverifikasi.'],['Bagaimana pelanggan membayar pesanan?','Saat ini pembayaran pesanan dilakukan melalui transfer manual ke rekening seller yang ditampilkan saat checkout.'],['Apakah ada biaya keanggotaan?','Ada satu paket keanggotaan 30 hari. Harga yang berlaku ditampilkan di halaman ini.'],['Siapa yang mengelola pengiriman?','Pengaturan dan layanan pengiriman platform dikelola oleh Super Admin.']].map(([q,a])=><details key={q} className="rounded-2xl border bg-white p-5"><summary className="cursor-pointer font-bold">{q}</summary><p className="mt-3 leading-relaxed text-slate-600">{a}</p></details>)}</div></section>
    <footer className="border-t bg-white py-8 text-center text-sm text-slate-500">© 2026 TROLIONLINE · Platform toko online untuk mitra Indonesia.</footer>
  </main>;
}