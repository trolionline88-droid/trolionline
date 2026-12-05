import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminClient } from '../../../lib/supabase/admin';

const money=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);
export const dynamic='force-dynamic';

export default async function ProductDetailPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const db=createAdminClient();
  const {data:product,error}=await db.from('storefront_products').select('id,owner_id,name,category,description,price,stock,sold_count,rating,image_urls').eq('id',id).maybeSingle();
  if(error||!product) notFound();
  const {data:store}=await db.from('storefronts').select('id,store_name,store_slug,store_logo_url').eq('id',product.owner_id).maybeSingle();
  if(!store) notFound();
  const image=Array.isArray(product.image_urls)?product.image_urls[0]:null;
  return <main className="min-h-screen bg-slate-50 text-slate-900">
    <header className="border-b bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4"><Link href="/" className="text-xl font-black">Troli<span className="text-blue-600">Online</span><span className="text-orange-500">.</span></Link><Link href="/marketplace" className="text-sm font-bold text-blue-700">Jelajahi produk</Link></div></header>
    <div className="mx-auto max-w-6xl px-5 py-7"><div className="mb-5 flex flex-wrap gap-2 text-sm text-slate-500"><Link href="/marketplace" className="hover:text-blue-700">Marketplace</Link><span>/</span><span>Detail Produk</span></div>
      <div className="grid gap-8 rounded-3xl border bg-white p-5 shadow-sm md:grid-cols-2 md:p-8">
        <div>{image?<img src={image} alt={product.name} className="aspect-square w-full rounded-2xl bg-slate-100 object-cover"/>:<div className="grid aspect-square w-full place-items-center rounded-2xl bg-gradient-to-br from-blue-50 to-orange-50 text-7xl text-slate-300">▧</div>}</div>
        <div className="flex flex-col"><p className="text-xs font-extrabold uppercase tracking-widest text-blue-700">{product.category||'Produk'}</p><h1 className="mt-3 text-3xl font-black leading-tight">{product.name}</h1><p className="mt-5 text-3xl font-black text-blue-700">{money(Number(product.price))}</p><div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-500"><span>Stok tersedia: {Number(product.stock||0)}</span>{Number(product.sold_count)>0&&<span>Terjual: {product.sold_count}</span>}{Number(product.rating)>0&&<span>Rating: {Number(product.rating).toFixed(1)}</span>}</div>
          <div className="my-6 border-t"/>
          <h2 className="font-extrabold">Deskripsi produk</h2><p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">{product.description||'Informasi produk belum ditambahkan oleh penjual.'}</p>
          <div className="mt-auto pt-8"><div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4">{store.store_logo_url?<img src={store.store_logo_url} alt="" className="h-12 w-12 rounded-xl object-cover"/>:<div className="grid h-12 w-12 place-items-center rounded-xl bg-blue-100 font-black text-blue-700">{store.store_name.slice(0,1)}</div>}<div className="min-w-0 flex-1"><p className="text-xs text-slate-500">Dijual oleh</p><p className="truncate font-extrabold">{store.store_name}</p></div><Link href={'/toko/'+store.store_slug} className="text-sm font-bold text-blue-700">Kunjungi toko</Link></div>
            {Number(product.stock)>0?<Link href={'/toko/'+store.store_slug+'/checkout?product='+product.id} className="mt-4 inline-flex w-full justify-center rounded-xl bg-orange-500 px-6 py-4 font-extrabold text-white hover:bg-orange-600">Pesan Produk</Link>:<p className="mt-4 rounded-xl bg-slate-100 px-5 py-4 text-center font-bold text-slate-500">Stok sedang habis</p>}
          </div>
        </div>
      </div>
    </div>
    <footer className="py-8 text-center text-sm text-slate-500">© 2026 TROLIONLINE</footer>
  </main>;
}
