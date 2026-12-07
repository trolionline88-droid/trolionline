import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '../../../lib/supabase/server';

const money=(value:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(value||0);

export default async function SellerDropshipProductsPage(){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/masuk');
 const {data:products,error}=await db.from('products').select('id,name,sku,price,modal_price,stock,is_active,created_at').eq('owner_id',user.id).not('source_dropship_product_id','is',null).order('created_at',{ascending:false});
 return <main className="mx-auto max-w-6xl px-4 py-7">
  <p className="text-xs font-black tracking-widest text-[#e96d2d]">MENU MULTIDROPSHIP</p>
  <div className="mt-2 flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-black text-[#14213d]">Produk Dropship Saya</h1><p className="mt-2 text-sm text-slate-600">Produk katalog dropship yang sudah ditambahkan ke toko Anda.</p></div><Link href="/seller/katalog-dropship" className="rounded-xl bg-[#14213d] px-4 py-3 text-sm font-bold text-white">Cari produk dropship</Link></div>
  {error?<p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">Produk dropship belum dapat dimuat. Silakan muat ulang halaman.</p>:<div className="mt-5 overflow-hidden rounded-2xl border bg-white"><div className="grid grid-cols-[1fr_auto] gap-3 border-b bg-slate-50 px-4 py-3 text-xs font-bold text-slate-600 sm:grid-cols-[1fr_auto_auto_auto]"><span>Produk</span><span>Harga jual</span><span className="hidden sm:block">Stok</span><span>Status</span></div>{(products||[]).map(p=><div key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-3 border-b px-4 py-4 last:border-0 sm:grid-cols-[1fr_auto_auto_auto]"><div className="min-w-0"><p className="truncate text-sm font-bold text-[#14213d]">{p.name}</p><p className="text-xs text-slate-500">SKU: {p.sku||'—'} · Modal {money(Number(p.modal_price||0))}</p></div><span className="text-sm font-bold">{money(Number(p.price||0))}</span><span className="hidden text-sm sm:block">{p.stock}</span><span className={'rounded-full px-2 py-1 text-xs font-bold '+(p.is_active?'bg-green-50 text-green-700':'bg-slate-100 text-slate-600')}>{p.is_active?'Aktif':'Nonaktif'}</span></div>)}{!products?.length&&<div className="px-4 py-10 text-center text-sm text-slate-500">Belum ada produk dropship di toko Anda. Tambahkan dari katalog dropship.</div>}</div>}
 </main>;
}
