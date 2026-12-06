import Link from 'next/link';
import { createClient } from '../lib/supabase/server';

type Testimonial = { id: string; author_name: string; business_name: string | null; quote: string };
const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

export default async function Home() {
  let whatsapp = '';
  let membershipPrice = 49000;
  let testimonials: Testimonial[] = [];
  try {
    const db = await createClient();
    const [{ data: settings }, { data: reviews }] = await Promise.all([
      db.from('public_platform_settings')
        .select('support_whatsapp,membership_price_regular,membership_price_promo,membership_promo_enabled')
        .eq('id', 1).maybeSingle(),
      db.from('platform_testimonials')
        .select('id,author_name,business_name,quote')
        .eq('is_published', true).order('display_order', { ascending: true })
        .order('created_at', { ascending: false }).limit(6),
    ]);
    whatsapp = String(settings?.support_whatsapp || '').replace(/[^0-9]/g, '');
    const configuredPrice = settings?.membership_promo_enabled ? settings?.membership_price_promo : settings?.membership_price_regular;
    if (Number.isSafeInteger(Number(configuredPrice)) && Number(configuredPrice) > 0) membershipPrice = Number(configuredPrice);
    testimonials = (reviews || []) as Testimonial[];
  } catch {}
  const waMessage = 'Halo Admin TROLIONLINE 👋\n\nSaya tertarik untuk mengetahui lebih lanjut tentang TROLIONLINE.\n\nBoleh minta informasi mengenai:\n1. Cara bergabung menjadi member.\n2. Fitur dan fasilitas toko online.\n3. Biaya berlangganan dan masa aktif.\n4. Cara membuat toko online sendiri.\n\nSaya ingin mengenal TROLIONLINE lebih jauh dan mengetahui bagaimana platform ini dapat membantu saya membangun usaha serta mengembangkan branding bisnis.\n\nTerima kasih 😊';
  const wa = /^\\d{8,15}$/.test(whatsapp) ? 'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(waMessage) : null;
  const benefits = [
    ['01', 'Toko dengan brand sendiri', 'Nama toko, logo, banner, warna, dan alamat toko yang mudah dibagikan.'],
    ['02', 'Produk dan pesanan tertata', 'Kelola katalog, stok, variasi, pesanan, dan pembayaran dari satu dashboard.'],
    ['03', 'Integrasi pengiriman', 'Dukungan pengiriman melalui Mengantar.id. Aktivasi otomatis mengikuti kesiapan akun dan konfigurasi layanan.'],
    ['04', 'Custom domain', 'Gunakan alamat domain milik brand sendiri setelah pengaturan DNS dan verifikasi domain selesai.'],
    ['05', 'Multi gudang hingga 5 lokasi', 'Tambahkan dan kelola maksimal lima gudang atau lokasi penyimpanan dari dashboard mitra.'],
    ['06', 'Promosi dan harga grosir', 'Atur diskon, kupon, promo kilat, serta harga grosir bertingkat sesuai strategi tokomu.'],
  ];
  const scenarios = [
    { turnover: 'Rp1 juta', market: 'Rp150–200 ribu' },
    { turnover: 'Rp5 juta', market: 'Rp750 ribu–1 juta' },
    { turnover: 'Rp10 juta', market: 'Rp1,5–2 juta' },
  ];
  const faqs = [
    ['Apakah pendaftaran perlu persetujuan admin?', 'Tidak. Setelah proses pendaftaran dan verifikasi akun selesai, toko langsung aktif dan masa gratis 30 hari mulai berjalan.'],
    ['Berapa biaya setelah masa gratis?', 'Rp49.000 untuk setiap 30 hari. Perpanjangan dilakukan dengan transfer dan verifikasi pembayaran.'],
    ['Ke mana pembayaran pelanggan masuk?', 'Pelanggan transfer langsung ke rekening bank milik tokomu. Kamu memeriksa pembayaran dan mengelola pesanan dari dashboard.'],
    ['Apakah pelanggan harus membuat akun?', 'Tidak. Halaman toko dan katalog bersifat publik. Pelanggan dapat melihat produk tanpa masuk terlebih dahulu.'],
    ['Bisakah saya memiliki lebih dari satu gudang?', 'Bisa. Setiap mitra dapat menambahkan dan mengelola maksimal lima gudang.'],
    ['Bisakah memakai domain sendiri?', 'Bisa setelah domain diarahkan melalui DNS dan proses verifikasi serta pengaitan domain ke platform selesai.'],
  ];

  return (
    <main className="landing-page min-h-screen overflow-hidden bg-white text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <Link href="/" className="text-2xl font-black tracking-tight text-[#101d38]">troli<span className="text-[#f47732]">online.</span></Link>
          <nav className="hidden items-center gap-5 text-sm font-semibold text-slate-600 lg:flex">
            <a href="#biaya">Perbandingan biaya</a><a href="#keuntungan">Keuntungan</a><a href="#harga">Harga</a><a href="#testimoni">Ulasan</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/masuk" className="rounded-full px-3 py-2 text-sm font-bold text-[#14213d] hover:bg-slate-100">Masuk</Link>
            <Link href="/daftar" className="rounded-full bg-[#f47732] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[#e96520]">Daftar Gratis</Link>
          </div>
        </div>
      </header>

      <section className="bg-[#101d38] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-7 px-4 py-10 sm:px-5 sm:py-14 lg:grid-cols-[1.1fr_.9fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-orange-200">Rumah digital untuk usahamu</p>
            <h1 className="mt-3 max-w-2xl text-4xl font-black leading-tight tracking-tight sm:text-5xl">Bangun brand sendiri. Jualan lebih leluasa.</h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">Buat toko online dengan nama tokomu, kelola produk dan pesanan, lalu terima pembayaran langsung ke rekeningmu sendiri.</p>
            <div className="mt-6 flex max-w-xs flex-col items-stretch gap-2">
              <a href="#harga" className="rounded-full bg-[#f47732] px-6 py-3 text-center text-sm font-extrabold text-white hover:bg-[#e96520]">Lihat Cara Bergabung ↓</a>
              {wa ? <a href={wa} target="_blank" rel="noreferrer" className="rounded-full border border-white/30 px-6 py-3 text-center text-sm font-bold text-white hover:bg-white/10">Chat via WhatsApp</a> : <span aria-disabled="true" className="rounded-full border border-white/20 px-6 py-3 text-center text-sm font-semibold text-slate-400">Chat via WhatsApp · nomor belum diatur</span>}
            </div>
            <p className="mt-4 text-xs font-semibold text-slate-300">30 hari gratis · Setelahnya {money(membershipPrice)} / 30 hari</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white p-3 text-slate-900 shadow-xl sm:p-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div><p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Contoh tampilan toko</p><p className="font-black text-[#14213d]">Ruang Pilihan</p></div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Toko online</span>
            </div>
            <div className="mt-3 rounded-xl bg-[#14213d] p-5 text-white">
              <p className="text-[10px] font-bold uppercase tracking-widest text-orange-200">Koleksi pilihan</p>
              <h2 className="mt-2 text-2xl font-black">Tampilkan brand terbaikmu.</h2>
              <p className="mt-2 text-xs text-slate-300">Etalase online yang nyaman dibuka dari ponsel.</p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#f4f1eb] p-3"><div className="grid h-20 place-items-center rounded-lg bg-[#e6dfd3] text-3xl">👜</div><p className="mt-2 text-xs font-bold">Produk pilihan</p></div>
              <div className="rounded-xl bg-[#f4f1eb] p-3"><div className="grid h-20 place-items-center rounded-lg bg-[#e3e8e8] text-3xl">⌚</div><p className="mt-2 text-xs font-bold">Koleksi terbaru</p></div>
            </div>
            <p className="mt-3 text-center text-[10px] text-slate-400">Ilustrasi tampilan toko, katalog mengikuti produk mitra.</p>
          </div>
        </div>
      </section>

      <section id="biaya" className="mx-auto max-w-7xl px-4 py-9 sm:px-5 sm:py-12">
        <div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#e96d2d]">Hitung biaya jualanmu</p>
            <h2 className="mt-2 text-2xl font-black leading-tight text-[#14213d] sm:text-3xl">Jangan biarkan biaya menggerus margin.</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">Sebagai gambaran, biaya marketplace dapat berada di kisaran 15–20% dari nilai penjualan, bergantung kategori, program, dan ketentuan platform.</p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200">
            <div className="grid grid-cols-3 bg-[#14213d] px-3 py-3 text-[11px] font-bold text-white sm:px-4 sm:text-xs">
              <span>Omzet / bulan</span><span>Marketplace 15–20%</span><span>TROLIONLINE</span>
            </div>
            {scenarios.map(row => <div key={row.turnover} className="grid grid-cols-3 border-t border-slate-100 px-3 py-3 text-xs sm:px-4 sm:text-sm">
              <b className="text-[#14213d]">{row.turnover}</b><span className="text-slate-600">{row.market}</span><b className="text-emerald-700">{money(membershipPrice)}</b>
            </div>)}
            <p className="bg-orange-50 px-3 py-2 text-[10px] leading-5 text-orange-900 sm:px-4 sm:text-xs">Simulasi ilustratif, bukan tarif resmi semua marketplace. Biaya marketplace bervariasi. TROLIONLINE menampilkan biaya langganan tetap per 30 hari; ongkir dan layanan pihak ketiga mengikuti pemakaian.</p>
          </div>
        </div>
      </section>

      <section className="bg-[#fff3eb] px-4 py-8 sm:px-5">
        <div className="mx-auto grid max-w-7xl gap-3 rounded-2xl border border-orange-100 bg-white p-5 sm:grid-cols-[1.1fr_.9fr] sm:items-center sm:p-7">
          <div><p className="text-xs font-black uppercase tracking-widest text-[#e96d2d]">Keuntungan paling penting</p><h2 className="mt-2 text-2xl font-black leading-tight text-[#14213d] sm:text-3xl">Pembayaran pelanggan langsung ke rekening Anda.</h2><p className="mt-2 text-sm leading-6 text-slate-600">Tampilkan rekening toko sendiri saat checkout. Pelanggan transfer langsung kepadamu, lalu kamu memeriksa pembayaran dan mengelola pesanan.</p></div>
          <div className="rounded-xl bg-[#14213d] p-5 text-white"><p className="text-xs font-bold uppercase tracking-widest text-orange-200">Uang penjualan</p><p className="mt-2 text-xl font-black">Masuk ke rekening tokomu</p><p className="mt-2 text-xs leading-5 text-slate-300">Pembayaran pesanan tidak ditampung di saldo marketplace TROLIONLINE.</p></div>
        </div>
      </section>

      <section id="keuntungan" className="mx-auto max-w-7xl px-4 py-9 sm:px-5 sm:py-12">
        <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-widest text-[#e96d2d]">Fitur untuk mengembangkan usaha</p><h2 className="mt-2 text-2xl font-black text-[#14213d] sm:text-3xl">Lebih banyak kendali untuk tokomu.</h2><p className="mt-2 text-sm leading-6 text-slate-600">Bangun identitas, atur operasional, dan layani pelanggan melalui toko online milikmu.</p></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {benefits.map(([number,title,description]) => <article key={number} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-[10px] font-black tracking-widest text-[#f47732]">{number} / FITUR</p><h3 className="mt-2 text-base font-extrabold text-[#14213d]">{title}</h3><p className="mt-1 text-xs leading-5 text-slate-600">{description}</p></article>)}
        </div>
      </section>

      <section className="bg-[#f5f4f1] px-4 py-8 sm:px-5 sm:py-10">
        <div className="mx-auto grid max-w-7xl gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-[.8fr_1.2fr] sm:items-center sm:p-7">
          <div><p className="text-xs font-bold uppercase tracking-widest text-[#e96d2d]">Untuk perjalanan usahamu</p><h2 className="mt-2 text-2xl font-black leading-tight text-[#14213d]">Brand yang kuat dibangun, bukan ditunggu.</h2></div>
          <div><p className="text-sm font-semibold leading-6 text-[#14213d]">Setiap usaha besar berawal dari keberanian mengambil langkah pertama. Bangun nama dan identitas brand-mu sendiri, perjuangkan usahamu dengan konsisten, dan terus belajar memahami pelanggan.</p><p className="mt-2 text-xs leading-5 text-slate-600">Manfaatkan peluang dan teknologi untuk membuka jalan. Rawat kepercayaan pelanggan, kembangkan bisnismu sedikit demi sedikit. TROLIONLINE menyediakan rumah digitalnya — kamu yang menghidupkan cerita dan masa depan usahamu.</p></div>
        </div>
      </section>

      <section id="harga" className="bg-[#101d38] px-4 py-10 text-white sm:px-5 sm:py-14">
        <div className="mx-auto grid max-w-7xl gap-5 lg:grid-cols-[1fr_.8fr] lg:items-center">
          <div><p className="text-xs font-bold uppercase tracking-widest text-orange-200">Mulai sekarang</p><h2 className="mt-2 text-3xl font-black leading-tight sm:text-4xl">Bangun toko online-mu hari ini.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">Tidak perlu menunggu persetujuan admin. Daftar, verifikasi akun, dan mulai gunakan toko. Masa gratis 30 hari dihitung sejak pendaftaran dibuat.</p><Link href="/daftar" className="mt-5 inline-flex rounded-full bg-[#f47732] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#e96520]">Daftar & Mulai Gratis</Link></div>
          <div className="rounded-2xl bg-white p-5 text-[#14213d] sm:p-6">
            <div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-widest text-slate-400">Satu paket keanggotaan</p><span className="rounded-full bg-orange-100 px-3 py-1 text-[10px] font-black text-[#c65a22]">30 HARI GRATIS</span></div>
            <p className="mt-4 text-sm font-bold text-slate-500">30 hari pertama</p><p className="text-3xl font-black text-emerald-600">GRATIS</p>
            <div className="my-4 h-px bg-slate-100"/>
            <p className="text-sm font-bold text-slate-500">Setelah masa gratis</p><p className="mt-1 text-3xl font-black">{money(membershipPrice)}<span className="text-xs font-bold text-slate-500"> / 30 hari</span></p>
            <ul className="mt-4 space-y-2 text-xs font-semibold text-slate-700"><li>✓ Toko online publik</li><li>✓ Pembayaran langsung ke rekeningmu</li><li>✓ Kelola produk, stok, dan pesanan</li><li>✓ Maksimal 5 gudang</li></ul>
          </div>
        </div>
      </section>

      <section id="testimoni" className="mx-auto max-w-7xl px-4 py-9 sm:px-5 sm:py-12">
        <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-widest text-[#e96d2d]">Ulasan mitra</p><h2 className="mt-2 text-2xl font-black text-[#14213d] sm:text-3xl">Cerita dari pengguna TROLIONLINE.</h2></div>
        {testimonials.length ? <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">{testimonials.map(item => <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm leading-6 text-slate-700">“{item.quote}”</p><p className="mt-3 text-sm font-extrabold text-[#14213d]">{item.author_name}</p>{item.business_name && <p className="text-xs text-slate-500">{item.business_name}</p>}</article>)}</div> : <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5"><p className="text-sm font-bold text-[#14213d]">Ulasan asli akan ditampilkan di sini.</p><p className="mt-1 text-xs leading-5 text-slate-600">Super Admin dapat menambahkan dan mengedit ulasan. Kami tidak menampilkan testimoni rekaan.</p></div>}
      </section>

      <section className="px-4 pb-8 sm:px-5">
        <div className="mx-auto grid max-w-7xl gap-3 rounded-2xl bg-[#f47732] p-5 text-white sm:grid-cols-[1fr_auto] sm:items-center sm:p-7">
          <div><p className="text-xs font-bold uppercase tracking-widest text-orange-100">Belum punya produk?</p><h2 className="mt-1 text-xl font-black">Tidak ada product? Kami sediakan di Multidropship</h2><p className="mt-1 text-xs leading-5 text-orange-50">Temukan pilihan produk melalui layanan Multidropship. Ketersediaan dan ketentuan mengikuti layanan tersebut.</p></div>
          <a href="#footer" className="rounded-full bg-[#101d38] px-5 py-3 text-center text-xs font-extrabold text-white">Tanya lebih lanjut</a>
        </div>
      </section>

      <section id="faq" className="bg-[#f5f4f1] px-4 py-9 sm:px-5 sm:py-12">
        <div className="mx-auto max-w-4xl"><h2 className="text-2xl font-black text-[#14213d]">Pertanyaan umum</h2><div className="mt-4 space-y-2">{faqs.map(([question,answer]) => <details key={question} className="rounded-xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer text-sm font-extrabold text-[#14213d]">{question}</summary><p className="mt-2 text-xs leading-5 text-slate-600">{answer}</p></details>)}</div></div>
      </section>

      <footer id="footer" className="bg-[#0b152a] px-4 py-8 text-white sm:px-5">
        <div className="mx-auto grid max-w-7xl gap-5 sm:grid-cols-3">
          <div><Link href="/" className="text-2xl font-black">troli<span className="text-[#f47732]">online.</span></Link><p className="mt-2 max-w-sm text-xs leading-5 text-slate-400">Rumah digital untuk membangun brand, mengelola toko, dan melayani pelanggan.</p></div>
          <div><h3 className="text-sm font-bold">Jelajahi</h3><div className="mt-2 flex flex-col gap-2 text-xs text-slate-400"><a href="#biaya">Perbandingan biaya</a><a href="#keuntungan">Keuntungan</a><a href="#harga">Harga</a><a href="#faq">Pertanyaan umum</a></div></div>
          <div><h3 className="text-sm font-bold">Hubungi kami</h3><p className="mt-2 text-xs leading-5 text-slate-400">Alamat dan tautan media sosial resmi akan ditampilkan setelah dikonfigurasi.</p>{wa ? <a href={wa} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-bold text-orange-300">WhatsApp layanan pelanggan ↗</a> : <p className="mt-2 text-xs text-slate-500">Nomor WhatsApp belum diatur.</p>}</div>
        </div>
        <div className="mx-auto mt-6 max-w-7xl border-t border-white/10 pt-4 text-[10px] text-slate-500">© {new Date().getFullYear()} TROLIONLINE. Hak cipta dilindungi.</div>
      </footer>
    </main>
  );
}
