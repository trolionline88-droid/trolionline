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
  const features=[
    ['🏪','Toko online sendiri','Punya halaman toko dengan identitas, katalog, dan alamat toko yang mudah dibagikan.'],
    ['📦','Kelola produk dan stok','Atur foto, kategori, harga, variasi, serta persediaan produk dari satu tempat.'],
    ['🧾','Pesanan dan pembayaran','Pantau pesanan dan gunakan transfer langsung ke rekening toko.'],
    ['🤝','Program affiliate','Berikan tautan khusus untuk produk dan tentukan komisi bagi mitra promosi.'],
    ['🏷️','Harga grosir reseller','Tawarkan harga bertingkat berdasarkan jumlah pembelian.'],
    ['📊','Ringkasan usaha','Pantau pesanan, aktivitas toko, dan kewajiban setoran.'],
  ];
  const steps=[
    ['01','Daftar sebagai mitra','Isi data awal toko dan kirim pendaftaran untuk diperiksa.'],
    ['02','Selesaikan keanggotaan','Setelah disetujui, lakukan transfer dan kirim bukti pembayaran.'],
    ['03','Siapkan toko','Setelah pembayaran diverifikasi, lengkapi toko dan tambahkan produk.'],
    ['04','Mulai menerima pesanan','Bagikan alamat toko dan kelola pesanan dari dashboard.'],
  ];
  const faqs=[
    ['Apakah toko langsung aktif setelah mendaftar?','Belum. Pendaftaran mitra diperiksa terlebih dahulu. Toko aktif setelah persetujuan dan pembayaran keanggotaan diverifikasi.'],
    ['Bagaimana pelanggan membayar pesanan?','Pelanggan melakukan transfer langsung ke rekening yang ditampilkan oleh toko setelah penjual mengonfirmasi total akhir.'],
    ['Apakah ada beberapa paket keanggotaan?','Saat ini hanya tersedia satu paket keanggotaan dengan masa aktif 30 hari. Harga yang berlaku ditampilkan di halaman ini.'],
    ['Apakah setiap mitra memiliki toko sendiri?','Ya. Setiap mitra yang aktif mendapatkan halaman toko dengan alamat unik.'],
    ['Apakah tersedia affiliate dan reseller?','TROLIONLINE dirancang mendukung tautan affiliate per produk dan harga grosir reseller bertingkat. Ketersediaan pengaturan mengikuti fitur yang sudah diaktifkan pada toko.'],
  ];
  return <main className="min-h-screen overflow-hidden bg-white text-slate-900">
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4">
        <Link href="/" aria-label="TROLIONLINE beranda" className="text-2xl font-black tracking-tight">Troli<span className="text-blue-600">Online</span><span className="ml-1 text-orange-500">.</span></Link>
        <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-600 lg:flex"><Link href="/marketplace" className="hover:text-blue-700">Marketplace</Link><a href="#fitur" className="hover:text-blue-700">Fitur</a><a href="#cara-kerja" className="hover:text-blue-700">Cara Kerja</a><a href="#harga" className="hover:text-blue-700">Harga</a><a href="#faq" className="hover:text-blue-700">FAQ</a></nav>
        <div className="flex shrink-0 items-center gap-2"><Link href="/masuk" className="rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100">Masuk</Link><Link href="/daftar" className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700">Daftar Mitra</Link></div>
      </div>
    </header>

    <section className="relative isolate">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-blue-50 via-white to-orange-50"/>
      <div className="absolute -right-24 top-12 -z-10 h-72 w-72 rounded-full bg-orange-200/40 blur-3xl"/>
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 md:py-24 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/80 px-4 py-2 text-xs font-extrabold tracking-wide text-blue-700"><span className="h-2 w-2 rounded-full bg-orange-500"/> PLATFORM TOKO ONLINE UNTUK MITRA INDONESIA</span>
          <h1 className="mt-7 max-w-3xl text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">Punya toko online sendiri, <span className="text-blue-700">kelola jualan lebih leluasa.</span></h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">Bangun toko dengan alamat sendiri, tampilkan produk, terima pesanan, dan kelola aktivitas jualan dari satu dashboard.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/daftar" className="rounded-2xl bg-blue-600 px-7 py-4 font-extrabold text-white shadow-xl shadow-blue-200 transition hover:-translate-y-0.5 hover:bg-blue-700">Mulai Daftar Mitra <span className="ml-2">→</span></Link><Link href="/masuk" className="rounded-2xl border border-slate-200 bg-white px-7 py-4 font-extrabold text-slate-800 transition hover:bg-slate-50">Masuk ke Akun</Link></div>
          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-slate-600"><span>✓ Toko dengan alamat sendiri</span><span>✓ Pembayaran transfer manual</span><span>✓ Kelola dari satu dashboard</span></div>
        </div>
        <div className="relative mx-auto w-full max-w-xl">
          <div className="absolute -left-5 -top-5 h-24 w-24 rounded-3xl bg-orange-300/70 rotate-12"/>
          <div className="relative rounded-[2rem] border border-white bg-white p-4 shadow-2xl shadow-blue-900/10 sm:p-6">
            <div className="flex items-center justify-between border-b pb-4"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Pusat kendali toko</p><h2 className="mt-1 text-xl font-black">Ringkasan tokomu</h2></div><span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-100 text-2xl">🛍️</span></div>
            <div className="mt-5 grid grid-cols-2 gap-3">{[['📦','Produk','Kelola katalog'],['🧾','Pesanan','Pantau transaksi'],['🤝','Affiliate','Tautan produk'],['🏷️','Harga Grosir','Penawaran reseller']].map(([icon,title,desc])=><div key={title} className="rounded-2xl bg-slate-50 p-4"><span className="text-2xl">{icon}</span><p className="mt-3 font-extrabold">{title}</p><p className="mt-1 text-xs text-slate-500">{desc}</p></div>)}</div>
            <div className="mt-4 rounded-2xl bg-blue-700 p-5 text-white"><p className="text-xs font-bold uppercase tracking-wider text-blue-100">Etalase tokomu</p><p className="mt-1 text-xl font-black">Satu tautan untuk pelanggan</p><p className="mt-2 text-sm leading-6 text-blue-100">Bagikan alamat toko agar pelanggan dapat melihat katalog dan memesan produk.</p></div>
            <div className="mt-4 flex items-center justify-between rounded-2xl border border-orange-100 bg-orange-50 px-4 py-3"><span className="text-sm font-bold text-orange-900">Dibuat untuk usaha yang ingin berkembang</span><span className="text-xl">↗</span></div>
          </div>
          <div className="absolute -bottom-5 -right-4 -z-10 h-28 w-28 rounded-full bg-blue-300/50 blur-xl"/>
        </div>
      </div>
    </section>

    <section className="border-y border-slate-100 bg-white"><div className="mx-auto grid max-w-7xl gap-6 px-5 py-8 sm:grid-cols-3"><div><p className="text-sm font-extrabold text-blue-700">TOKO MILIKMU</p><p className="mt-1 text-sm text-slate-600">Identitas dan katalog toko sendiri.</p></div><div><p className="text-sm font-extrabold text-blue-700">KENDALI LEBIH JELAS</p><p className="mt-1 text-sm text-slate-600">Pantau pesanan dan pembayaran dalam satu tempat.</p></div><div><p className="text-sm font-extrabold text-blue-700">PILIHAN BERKEMBANG</p><p className="mt-1 text-sm text-slate-600">Dukungan konsep affiliate dan harga grosir.</p></div></div></section>

    <section className="mx-auto max-w-7xl px-5 py-20">
      <div className="mx-auto max-w-3xl text-center"><p className="text-xs font-black tracking-[.2em] text-orange-600">KENAPA TROLIONLINE</p><h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Jangan biarkan biaya dan banyaknya alat menghambat jualanmu</h2><p className="mt-4 leading-7 text-slate-600">Penjual sering harus mengelola katalog, pesanan, promosi, dan komunikasi dari banyak tempat. Di marketplace tertentu, potongan biaya juga dapat terasa besar, tergantung kategori dan program yang diikuti.</p></div>
      <div className="mt-10 grid gap-5 md:grid-cols-2"><article className="rounded-3xl border border-orange-100 bg-orange-50 p-7"><span className="text-3xl">😵‍💫</span><h3 className="mt-4 text-xl font-black">Tantangan penjual</h3><ul className="mt-4 space-y-3 text-sm leading-6 text-slate-700"><li>• Biaya dan potongan dari berbagai program sulit dipantau.</li><li>• Identitas toko kurang leluasa dibangun.</li><li>• Pengelolaan produk dan pesanan tersebar di banyak tempat.</li></ul></article><article className="rounded-3xl border border-blue-100 bg-blue-50 p-7"><span className="text-3xl">✨</span><h3 className="mt-4 text-xl font-black">Pendekatan TROLIONLINE</h3><ul className="mt-4 space-y-3 text-sm leading-6 text-slate-700"><li>• Miliki halaman toko dengan alamat yang dapat dibagikan.</li><li>• Kelola katalog dan pesanan melalui dashboard.</li><li>• Atur strategi promosi, affiliate, dan harga grosir sesuai fitur yang tersedia.</li></ul></article></div>
    </section>

    <section id="fitur" className="bg-slate-50 py-20"><div className="mx-auto max-w-7xl px-5"><div className="max-w-2xl"><p className="text-xs font-black tracking-[.2em] text-blue-700">FITUR UTAMA</p><h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Perlengkapan penting untuk mengelola toko</h2><p className="mt-4 leading-7 text-slate-600">Mulai dari menyiapkan etalase hingga memantau pesanan, semuanya dirancang dalam satu pengalaman yang mudah dipahami.</p></div><div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{features.map(([icon,title,desc])=><article key={title} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-2xl">{icon}</span><h3 className="mt-5 text-lg font-black">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{desc}</p></article>)}</div></div></section>

    <section className="mx-auto grid max-w-7xl gap-12 px-5 py-20 lg:grid-cols-2 lg:items-center">
      <div><p className="text-xs font-black tracking-[.2em] text-orange-600">ETALASE TOKO SENDIRI</p><h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Tampilkan produk dengan identitas tokomu</h2><p className="mt-4 leading-7 text-slate-600">Setiap mitra aktif memiliki halaman toko yang dapat dibagikan. Pelanggan dapat melihat informasi toko, menjelajahi katalog, dan melanjutkan pemesanan.</p><ul className="mt-6 space-y-3 text-sm font-semibold text-slate-700"><li>✓ Logo, banner, dan warna toko</li><li>✓ Kategori serta detail produk</li><li>✓ Informasi rekening pembayaran toko</li><li>✓ Halaman yang nyaman dibuka melalui ponsel</li></ul><Link href="/daftar" className="mt-8 inline-flex rounded-xl bg-blue-600 px-6 py-3 font-extrabold text-white">Buat Toko Saya →</Link></div>
      <div className="rounded-[2rem] border bg-white p-5 shadow-xl shadow-slate-200"><div className="rounded-2xl bg-gradient-to-r from-blue-700 to-blue-500 p-7 text-white"><p className="text-sm font-bold text-blue-100">SELAMAT DATANG DI</p><h3 className="mt-2 text-3xl font-black">Toko Pilihanmu</h3><p className="mt-2 text-sm text-blue-100">Etalase produk dalam satu halaman.</p></div><div className="mt-5 grid grid-cols-2 gap-3">{[['Produk pilihan','Katalog toko'],['Kategori','Jelajahi produk'],['Pembayaran','Transfer langsung'],['Pesanan','Pantau status']].map(([a,b],i)=><div key={a} className="rounded-2xl border p-4"><div className={`mb-4 grid h-20 place-items-center rounded-xl ${i%2?'bg-orange-50':'bg-blue-50'} text-3xl`}>{['🧴','👕','🎁','📦'][i]}</div><p className="font-extrabold">{a}</p><p className="mt-1 text-xs text-slate-500">{b}</p></div>)}</div></div>
    </section>

    <section className="bg-slate-900 py-20 text-white"><div className="mx-auto max-w-7xl px-5"><div className="mx-auto max-w-2xl text-center"><p className="text-xs font-black tracking-[.2em] text-orange-300">CARA KERJA</p><h2 className="mt-4 text-3xl font-black sm:text-4xl">Mulai dengan langkah yang jelas</h2><p className="mt-4 leading-7 text-slate-300">Pendaftaran dan pembayaran keanggotaan diperiksa sebelum toko diaktifkan.</p></div><div id="cara-kerja" className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{steps.map(([n,title,desc])=><article key={n} className="rounded-3xl border border-white/10 bg-white/5 p-6"><p className="text-3xl font-black text-orange-300">{n}</p><h3 className="mt-5 text-lg font-extrabold">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-300">{desc}</p></article>)}</div></div></section>

    <section id="harga" className="mx-auto max-w-7xl px-5 py-20"><div className="mx-auto max-w-3xl text-center"><p className="text-xs font-black tracking-[.2em] text-blue-700">PAKET MITRA</p><h2 className="mt-4 text-3xl font-black sm:text-4xl">Satu paket, fokus mengembangkan toko</h2><p className="mt-4 text-slate-600">Harga keanggotaan untuk masa aktif 30 hari.</p></div><div className="mx-auto mt-9 max-w-xl overflow-hidden rounded-[2rem] border border-blue-100 bg-white shadow-xl shadow-blue-100/70"><div className="bg-blue-700 px-8 py-6 text-white"><p className="text-sm font-extrabold uppercase tracking-widest text-blue-100">KEANGGOTAAN MITRA</p><h3 className="mt-2 text-2xl font-black">Paket TROLIONLINE</h3><p className="mt-1 text-sm text-blue-100">Akses toko online selama 30 hari setelah aktivasi.</p></div><div className="p-8 text-center"><p className="text-sm text-slate-400 line-through">{rupiah(regular)} / 30 hari</p><p className="mt-2 text-5xl font-black tracking-tight text-blue-700">{rupiah(price)}</p><p className="mt-2 text-sm font-semibold text-slate-500">per 30 hari {enabled?'· harga promo':''}</p><ul className="mx-auto mt-7 max-w-sm space-y-3 text-left text-sm text-slate-700"><li>✓ Halaman toko online sendiri</li><li>✓ Pengelolaan katalog dan pesanan</li><li>✓ Dashboard mitra</li><li>✓ Dukungan fitur sesuai ketersediaan platform</li></ul><p className="mt-6 text-xs leading-5 text-slate-500">Pembayaran dilakukan melalui transfer manual ke rekening resmi platform. Masa aktif dimulai setelah pembayaran diperiksa dan disetujui Super Admin.</p><Link href="/daftar" className="mt-7 inline-flex w-full justify-center rounded-2xl bg-orange-500 px-6 py-4 font-extrabold text-white transition hover:bg-orange-600">Daftar sebagai Mitra →</Link></div></div></section>

    <section id="faq" className="bg-slate-50 py-20"><div className="mx-auto max-w-4xl px-5"><div className="text-center"><p className="text-xs font-black tracking-[.2em] text-blue-700">FAQ</p><h2 className="mt-4 text-3xl font-black sm:text-4xl">Pertanyaan yang sering diajukan</h2></div><div className="mt-9 space-y-3">{faqs.map(([q,a])=><details key={q} className="group rounded-2xl border border-slate-200 bg-white p-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-extrabold"><span>{q}</span><span className="text-xl text-blue-700 transition group-open:rotate-45">+</span></summary><p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600">{a}</p></details>)}</div></div></section>

    <section className="mx-auto max-w-7xl px-5 py-16"><div className="flex flex-col items-start justify-between gap-6 rounded-[2rem] bg-gradient-to-r from-blue-700 to-blue-600 p-8 text-white sm:p-12 md:flex-row md:items-center"><div className="max-w-2xl"><p className="text-xs font-black tracking-[.2em] text-orange-200">WAKTUNYA MULAI</p><h2 className="mt-3 text-3xl font-black sm:text-4xl">Siapkan toko online milikmu hari ini</h2><p className="mt-3 leading-7 text-blue-100">Daftarkan toko, lengkapi informasi, dan ikuti proses pemeriksaan mitra.</p></div><Link href="/daftar" className="shrink-0 rounded-xl bg-orange-500 px-7 py-4 font-extrabold text-white hover:bg-orange-600">Daftar Mitra →</Link></div></section>

    <footer className="border-t border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between"><div><Link href="/" className="text-xl font-black">Troli<span className="text-blue-600">Online</span><span className="text-orange-500">.</span></Link><p className="mt-2 text-sm text-slate-500">Platform toko online untuk mitra Indonesia.</p></div><div className="flex flex-wrap gap-5 text-sm font-semibold text-slate-600"><Link href="/marketplace" className="hover:text-blue-700">Marketplace</Link><Link href="/masuk" className="hover:text-blue-700">Masuk</Link><Link href="/daftar" className="hover:text-blue-700">Daftar Mitra</Link><Link href="/daftar-pelanggan" className="hover:text-blue-700">Daftar Pelanggan</Link><a href="#faq" className="hover:text-blue-700">Bantuan</a></div><p className="text-xs text-slate-400">© 2026 TROLIONLINE</p></div></footer>
  </main>;
}
