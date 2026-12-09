import Link from 'next/link';
import {notFound} from 'next/navigation';
import {createAdminClient} from '../../../../../lib/supabase/admin';
import ProductDetailClient from './product-detail-client';
export const dynamic='force-dynamic';
export default async function StoreProductPage({params}:{params:Promise<{slug:string;id:string}>}){
 const {slug,id}=await params;const db=createAdminClient();
 const {data:store}=await db.from('storefronts').select('id,store_name,store_slug,store_description,store_logo_url,store_theme_color,phone').eq('store_slug',slug).maybeSingle();if(!store)notFound();
 const {data:membership}=await db.from('profiles').select('seller_status,membership_status,membership_expires_at').eq('id',store.id).maybeSingle();
 if(!membership||membership.seller_status!=='active'||membership.membership_status!=='active'||!membership.membership_expires_at||new Date(membership.membership_expires_at)<=new Date())notFound();
 const {data:p}=await db.from('storefront_products').select('id,name,category,description,price,stock,image_urls,sold_count,reseller_price,reseller_min_qty').eq('owner_id',store.id).eq('id',id).maybeSingle();if(!p)notFound();
 const {data:meta,error:metaError}=await db.from('products').select('id,type,warehouse_id,marketplace_links,reseller_tiers').eq('owner_id',store.id).eq('id',id).maybeSingle();if(metaError||!meta)notFound();
 const {data:variants}=await db.from('product_variants').select('id,name,price,stock,sku,is_active').eq('product_id',id).eq('is_active',true).order('created_at');
 const {data:warehouse}=meta.warehouse_id?await db.from('warehouses').select('name').eq('id',meta.warehouse_id).eq('owner_id',store.id).maybeSingle():{data:null};
 const images=Array.isArray(p.image_urls)?p.image_urls as string[]:[];
 const marketplaceLinks=Array.isArray(meta.marketplace_links)?meta.marketplace_links as {name:string;url:string;active:boolean}[]:[];
 const product={id:p.id,marketplaceLinks,resellerTiers:Array.isArray(meta.reseller_tiers)?meta.reseller_tiers:[],name:p.name,category:p.category||'',description:p.description||'',price:Number(p.price)||0,resellerPrice:p.reseller_price===null?null:Number(p.reseller_price)||null,resellerMinQty:p.reseller_min_qty===null?null:Number(p.reseller_min_qty)||null,stock:Number(p.stock)||0,productType:meta.type==='digital'?'digital':'fisik',images,warehouseName:warehouse?.name||'Gudang toko',soldCount:Number(p.sold_count)||0,variants:(variants||[]).map(v=>({id:v.id,name:v.name,price:Number(v.price)||0,stock:Number(v.stock)||0,sku:v.sku||null}))};
 return <main className="min-h-screen bg-slate-50 text-slate-900" style={{'--store-color':store.store_theme_color||'#2563eb'} as React.CSSProperties}><header className="border-b bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3"><Link href={'/toko/'+slug} className="flex items-center gap-2 font-black">{store.store_logo_url&&<img src={store.store_logo_url} alt="" className="h-9 w-9 rounded-lg object-cover"/>}{store.store_name}</Link><Link href="/keranjang" className="rounded-xl border px-4 py-2 text-sm font-bold">🛒 Keranjang</Link></div></header><div className="mx-auto max-w-6xl px-4 py-6 sm:py-10"><div className="mb-5 text-sm text-slate-500"><Link href={'/toko/'+slug} className="font-bold text-[var(--store-color)]">Beranda toko</Link> / {product.category||'Produk'} / {product.name}</div><ProductDetailClient product={product} storeSlug={slug} storeName={store.store_name}/><div className="mt-8 rounded-2xl border bg-white p-5"><h2 className="font-black">Informasi toko</h2><p className="mt-2 text-sm text-slate-600">{store.store_description||'Produk pilihan dari '+store.store_name}</p>{store.phone&&<p className="mt-2 text-sm text-slate-600">Kontak toko: {store.phone}</p>}</div></div></main>;
}
