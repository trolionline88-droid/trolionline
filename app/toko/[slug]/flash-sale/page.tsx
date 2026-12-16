import Link from 'next/link';
import {notFound} from 'next/navigation';
import {createAdminClient} from '../../../../lib/supabase/admin';
export const dynamic='force-dynamic';
const money=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);
function promoPrice(price:number,promo:{discount_type:string;discount_value:number}){
 const value=Number(promo.discount_value)||0;
 const discount=promo.discount_type==='percent'?Math.round(price*Math.min(100,Math.max(0,value))/100):Math.min(price,Math.max(0,value));
 return Math.max(0,price-discount);
}
export default async function StoreFlashSalePage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const db=createAdminClient();
 const {data:store}=await db.from('storefronts').select('id,store_name,store_slug,store_logo_url,store_theme_color').eq('store_slug',slug).maybeSingle();if(!store)notFound();
 const {data:m}=await db.from('profiles').select('seller_status,membership_status,membership_expires_at,store_background_color').eq('id',store.id).maybeSingle();
 if(!m||m.seller_status!=='active'||m.membership_status!=='active'||!m.membership_expires_at||new Date(m.membership_expires_at)<=new Date())notFound();
 const now=new Date().toISOString();
 const {data:promos}=await db.from('promos').select('id,name,product_ids,discount_type,discount_value,flash_start,flash_end,flash_stock').eq('owner_id',store.id).eq('kind','flash_sale').eq('is_active',true).lte('flash_start',now).gt('flash_end',now);
 const activePromos=(promos||[]).filter(p=>Array.isArray(p.product_ids)&&p.product_ids.length>0);
 const ids=Array.from(new Set(activePromos.flatMap(p=>p.product_ids as string[])));
 const {data:rows}=ids.length?await db.from('storefront_products').select('id,name,category,description,price,stock,image_urls,sold_count').eq('owner_id',store.id).in('id',ids):{data:[]};
 const {data:meta}=ids.length?await db.from('products').select('id,type,warehouse_id').eq('owner_id',store.id).in('id',ids):{data:[]};
 const typeById=new Map((meta||[]).map(x=>[x.id,x.type||'fisik']));
 const promosByProduct=new Map<string,typeof activePromos[number][]>();
 for(const promo of activePromos){for(const id of promo.product_ids as string[]){const list=promosByProduct.get(id)||[];list.push(promo);promosByProduct.set(id,list);}}
 const products=(rows||[]).filter(p=>typeById.get(p.id)!=='digital').map(p=>{
  const applicable=promosByProduct.get(p.id)||[];
  const best=applicable.map(promo=>({promo,price:promoPrice(Number(p.price)||0,promo)})).sort((a,b)=>a.price-b.price)[0];
  return {...p,price:Number(p.price)||0,flashPrice:best?.price??(Number(p.price)||0),promoName:best?.promo.name||'',promoDiscount:best?.promo.discount_value||0,promoType:best?.promo.discount_type||'percent',flashEnd:best?.promo.flash_end||null,stock:Number(p.stock)||0,image:Array.isArray(p.image_urls)?p.image_urls[0]||null:null};
 }).filter(p=>p.flashPrice<p.price);
 return <main className="min-h-screen" style={{'--store-color':store.store_theme_color||'#2563eb','--store-bg':m.store_background_color||'#C8E6C9',backgroundColor:m.store_background_color||'#C8E6C9'} as React.CSSProperties}>
  <header className="border-b bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3"><Link href={'/toko/'+slug} className="font-black">{store.store_name}</Link><Link href="/keranjang" className="rounded-xl border px-4 py-2 text-sm font-bold">Keranjang</Link></div></header>
  <div className="mx-auto max-w-6xl px-4 py-8"><Link href={'/toko/'+slug} className="text-sm font-bold text-[var(--store-color)]">← Kembali ke toko</Link>
   <section className="mt-5 rounded-3xl bg-slate-950 p-6 text-white sm:p-9"><p className="text-xs font-extrabold tracking-[.2em] text-orange-300">PROMO WAKTU TERBATAS</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Flash Sale</h1><p className="mt-2 text-sm text-slate-300">Harga spesial untuk produk pilihan selama periode promo dan kuota masih tersedia.</p></section>
   {products.length?<section className="mt-6"><div className="mb-4 flex items-end justify-between gap-3"><div><h2 className="text-xl font-black">Produk Flash Sale</h2><p className="mt-1 text-sm text-slate-500">{products.length} produk sedang promo</p></div></div><div className="grid grid-cols-2 gap-3 lg:grid-cols-4 2xl:grid-cols-5">{products.map(p=><article key={p.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm"><Link href={'/toko/'+slug+'/produk/'+p.id} className="relative block aspect-square bg-slate-100">{p.image&&<img src={p.image} alt={p.name} className="h-full w-full object-cover"/>}<span className="absolute left-2 top-2 rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-black text-white">FLASH SALE</span></Link><div className="p-3"><p className="line-clamp-2 min-h-10 text-sm font-bold">{p.name}</p><p className="mt-2 text-xs text-slate-400 line-through">{money(p.price)}</p><p className="text-lg font-black text-rose-600">{money(p.flashPrice)}</p><p className="mt-1 text-[11px] text-slate-500">{p.promoName} · Stok {p.stock}</p><Link href={'/toko/'+slug+'/produk/'+p.id} className="mt-3 block rounded-xl bg-orange-500 px-3 py-2 text-center text-xs font-extrabold text-white">Lihat produk</Link></div></article>)}</div></section>:<p className="mt-7 rounded-2xl border border-dashed bg-white p-10 text-center text-sm text-slate-500">Belum ada produk Flash Sale aktif saat ini.</p>}
  </div></main>;
}
