import Link from 'next/link';

export default function CartPage(){
  return <main className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
    <header className="border-b bg-white"><div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4"><Link href="/" className="text-xl font-black">Troli<span className="text-blue-600">Online</span><span className="text-orange-500">.</span></Link><Link href="/marketplace" className="text-sm font-bold text-blue-700">Lanjut belanja</Link></div></header>
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 py-16 text-center">
      <div className="grid h-24 w-24 place-items-center rounded-[2rem] bg-blue-100 text-5xl">🛒</div>
      <p className="mt-7 text-xs font-extrabold tracking-[.2em] text-blue-700">KERANJANG BELANJA</p>
      <h1 className="mt-3 text-3xl font-black">Keranjangmu masih kosong</h1>
      <p className="mt-3 max-w-lg leading-7 text-slate-600">Pilih produk dari toko mitra untuk mulai berbelanja. Fitur menggabungkan beberapa produk dalam satu keranjang sedang disiapkan.</p>
      <Link href="/marketplace" className="mt-7 rounded-xl bg-blue-600 px-6 py-3.5 font-extrabold text-white hover:bg-blue-700">Jelajahi Produk</Link>
    </section>
    <footer className="border-t bg-white py-6 text-center text-sm text-slate-500">© 2026 TROLIONLINE</footer>
  </main>;
}
