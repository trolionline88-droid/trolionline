import Link from 'next/link';
import { createAdminClient } from '../../lib/supabase/admin';

type ProductRow={id:string;owner_id:string;name:string;category:string|null;description:string|null;price:number;stock:number|null;sold_count:number|null;rating:number|null;image_urls:string[]|null;created_at:string};
type StoreRow={id:string;store_name:string;store_slug:string;store_logo_url:string|null};
const money=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);
export const dynamic='force-dynamic';

export default async function MarketplacePage({searchParams}:{searchParams:Promise<{q?:string;category?:string}>}) {
  const params=await searchParams;
  const q=(params.q||'').trim().slice(0,80);
  const category=(params.category||'').trim().slice(0,80);
  let products:ProductRow[]=[];
  let stores:StoreRow[]=[];
  let unavailable=false;
  try {
    const db=createAdminClient();
    let query=db.from('storefront_products').select('id,owner_id,name,category,description,price,stock,sold_count,rating,image_urls,created_at').order('created_at',{ascending:false}).limit(60);
    if(q) query=query.ilike('name',`%${q.replace(/[%_]/g,'')}%`);
    if(category) query=query.eq('category',category);
    const result=await query;
    if(result.error) throw result.error;
    products=(result.data||[]) as ProductRow[];
    const ownerIds=[...new Set(products.map(p=>p.owner_id))];
    if(ownerIds.length){
      const storeResult=await db.from('storefronts').select('id,store_name,store_slug,store_logo_url').in('id',ownerIds);
      if(storeResult.error) throw storeResult.error;
      stores=(storeResult.data||[]) as StoreRow[];
    }
  } catch {
    unavailable=true;
  }
  const storeMap=new Map(stores.map(s=>[s.id,s]));
  const categories=[...new Set(products.map(p=>p.category).filter((value): value is string => Boolean(value)))].sort();
  return <main className="min-h-screen bg-slate-50 text-slate-900">
    <header className="border-b bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4"><Link href="/" className="text-xl font-black">Troli<span className="text-blue-600">Online</span><span className="text-orange-500">.</span></Link><div className="flex items-center gap-2"><Link href="/keranjang" className="rounded-xl border px-3 py-2 text-sm font-bold text-blue-700">Keranjang</Link><Link href="/masuk" className="rounded-xl border px-4 py-2 text-sm font-bold">Masuk</Link><Link href="/daftar" className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white">Daftar Mitra</Link></div></div></header>
    <section className="bg-gradient-to-r from-blue-700 to-blue-600 text-white"><div className="mx-auto max-w-7xl px-5 py-12"><p className="text-xs font-extrabold tracking-[.2em] text-orange-200">JELAJAHI TROLIONLINE</p><h1 className="mt-3 text-3xl font-black sm:text-4xl">Temukan produk dari toko mitra</h1><p className="mt-3 max-w-2xl text-blue-100">Jelajahi pilihan produk dan kunjungi toko untuk melihat informasi serta cara pemesanan.</p><form action="/marketplace" className="mt-7 flex max-w-2xl flex-col gap-2 rounded-2xl bg-white p-2 sm:flex-row"><input name="q" defaultValue={q} placeholder="Cari nama produk..." className="min-w-0 flex-1 rounded-xl px-4 py-3 text-slate-900 outline-none" aria-label="Cari produk"/><button className="rounded-xl bg-orange-500 px-6 py-3 font-extrabold text-white hover:bg-orange-600">Cari Produk</button></form></div></section>
    <div className="mx-auto max-w-7xl px-5 py-9">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-extrabold tracking-widest text-blue-700">KATALOG PRODUK</p><h2 className="mt-2 text-2xl font-black">Produk pilihan</h2></div><p className="text-sm text-slate-500">{products.length} produk ditemukan</p></div>
      {categories.length>0&&<div className="mt-5 flex flex-wrap gap-2"><Link href="/marketplace" className={`rounded-full border px-4 py-2 text-sm font-bold ${!category?'border-blue-600 bg-blue-600 text-white':'border-slate-200 bg-white text-slate-700'}`}>Semua kategori</Link>{categories.map(c=><Link key={c} href={`/marketplace?category=${encodeURIComponent(c)}`} className={`rounded-full border px-4 py-2 text-sm font-bold ${category===c?'border-blue-600 bg-blue-600 text-white':'border-slate-200 bg-white text-slate-700'}`}>{c}</Link>)}</div>}
      {unavailable?<div className="mt-7 rounded-3xl border bg-white p-10 text-center"><h3 className="text-xl font-black">Katalog belum dapat dimuat</h3><p className="mt-2 text-slate-500">Silakan coba kembali beberapa saat lagi.</p></div>:products.length?<div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{products.map(p=>{const store=storeMap.get(p.owner_id);const image=Array.isArray(p.image_urls)?p.image_urls[0]:null;return <article key={p.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-1 hover:shadow-lg">{image?<img src={image} alt={p.name} className="h-48 w-full object-cover"/>:<div className="grid h-48 place-items-center bg-gradient-to-br from-blue-50 to-orange-50 text-5xl text-slate-300">▧</div>}<div className="p-4"><p className="text-xs font-bold uppercase tracking-wide text-blue-700">{p.category||'Produk'}</p><h3 className="mt-2 line-clamp-2 min-h-12 font-extrabold">{p.name}</h3><p className="mt-2 text-lg font-black">{money(Number(p.price))}</p><p className="mt-2 truncate text-xs text-slate-500">Toko: {store?.store_name||'Toko Mitra'}</p><Link href={`/produk/${p.id}`} className="mt-4 inline-flex w-full justify-center rounded-xl bg-blue-600 px-4 py-3 text-sm font-extrabold text-white hover:bg-blue-700">Lihat Produk</Link></div></article>})}</div>:<div className="mt-7 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><span className="text-4xl">🛍️</span><h3 className="mt-4 text-xl font-black">{q||category?'Produk tidak ditemukan':'Produk mitra sedang disiapkan'}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{q||category?'Coba kata pencarian atau kategori lain.':'Produk akan tampil di sini setelah mitra mengaktifkan toko dan menerbitkan produknya.'}</p><Link href="/daftar" className="mt-5 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-bold text-white">Daftar sebagai Mitra</Link></div>}
    </div>
    <footer className="border-t bg-white py-7 text-center text-sm text-slate-500">© 2026 TROLIONLINE · Belanja dari toko mitra.</footer>
  </main>;
}
