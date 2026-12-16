import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminClient } from '../../../../lib/supabase/admin';
import CheckoutForm from './CheckoutForm';
import { resolveFulfillmentOrigins } from '../../../../lib/commerce/fulfillment-origin';
type WholesaleTier={min_qty:number;price:number};
function parseWholesaleTiers(value:unknown,normalPrice:number):WholesaleTier[]{
 if(!Array.isArray(value))return [];
 return value.map((item:unknown)=>{
  if(typeof item!=='object'||item===null)return null;
  const raw=item as {min_qty?:unknown;price?:unknown};
  const min_qty=Number(raw.min_qty);const price=Number(raw.price);
  return Number.isInteger(min_qty)&&min_qty>=2&&Number.isSafeInteger(price)&&price>0&&price<normalPrice?{min_qty,price}:null;
 }).filter((tier):tier is WholesaleTier=>tier!==null).sort((a,b)=>a.min_qty-b.min_qty);
}
export const dynamic='force-dynamic';
export default async function CheckoutPage({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{product?:string;variant?:string;items?:string}>}){
 const [{slug},{product:singleProduct,variant:singleVariant,items:rawItems}]=await Promise.all([params,searchParams]);
 const requested=rawItems?rawItems.split(',').map(part=>{const [id,qty,variantId]=part.split(':');return {id,quantity:Number(qty),variantId:variantId||null}}):singleProduct?[{id:singleProduct,quantity:1,variantId:singleVariant||null}]:[];
 const fail=(reason:string):never=>{console.error('[checkout-page-not-found]',{reason,slug,productIds:requested.map(x=>x.id)});notFound();};
 if(!requested.length||requested.length>30||requested.some(x=>!x.id||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>100)||new Set(requested.map(x=>x.id+'|'+(x.variantId||''))).size!==requested.length)fail('invalid_requested_items');
 const db=createAdminClient();const {data:store}=await db.from('storefronts').select('id,store_name,store_slug,store_theme_color,store_logo_url').eq('store_slug',slug).maybeSingle();if(!store){console.error('[checkout-page-not-found]',{reason:'store_not_found',slug});notFound();}
 const {data:membership}=await db.from('profiles').select('seller_status,membership_status,membership_expires_at,store_background_color').eq('id',store.id).maybeSingle();
 if(!membership||membership.seller_status!=='active'||membership.membership_status!=='active'||!membership.membership_expires_at||new Date(membership.membership_expires_at)<=new Date()){console.error('[checkout-page-not-found]',{reason:'membership_inactive_or_expired',slug});notFound();}
 const {data:products,error}=await db.from('storefront_products').select('id,name,price,stock,image_urls').eq('owner_id',store.id).in('id',requested.map(x=>x.id));
 if(error||!products||products.length!==new Set(requested.map(x=>x.id)).size){console.error('[checkout-page-product-query]',error?.message||null,{found:products?.length||0,expected:new Set(requested.map(x=>x.id)).size});notFound();}
 const byId=new Map(products.map(p=>[p.id,p]));
 const {data:variantRows,error:variantError}=await db.from('product_variants').select('id,product_id,name,price,stock,is_active').in('product_id',requested.map(x=>x.id));
 if(variantError||!variantRows){console.error('[checkout-page-variant-query]',variantError?.message||null);notFound();}
 const variantById=new Map((variantRows||[]).map(v=>[v.id,v]));
 if(requested.some(x=>!x.variantId&&variantRows.some(v=>v.product_id===x.id)))fail('variant_required');
 if(requested.some(x=>x.variantId&&(!variantById.get(x.variantId)||variantById.get(x.variantId)?.product_id!==x.id||!variantById.get(x.variantId)?.is_active)))fail('variant_invalid_or_inactive');
 const {data:productMeta,error:productMetaError}=await db.from('products').select('id,type,warehouse_id,source_dropship_product_id,allow_cod').eq('owner_id',store.id).in('id',requested.map(x=>x.id));
 if(productMetaError||!productMeta||productMeta.length!==new Set(requested.map(x=>x.id)).size){console.error('[checkout-page-product-meta-query]',productMetaError?.message||null,{found:productMeta?.length||0,expected:new Set(requested.map(x=>x.id)).size});notFound();}
 const typeById=new Map(productMeta.map(x=>[x.id,x.type||'fisik']));
 const physicalProducts=productMeta.filter(x=>x.type!=='digital');
 const fulfillmentOrigins=await resolveFulfillmentOrigins(db,store.id,productMeta);
 const warehouseIdByProduct=fulfillmentOrigins.ok?fulfillmentOrigins.warehouseByProductId:new Map<string,string>();
 const warehouseIds=Array.from(new Set(physicalProducts.map(x=>warehouseIdByProduct.get(x.id)).filter((id):id is string=>!!id)));
 const {data:activeWarehouses,error:warehouseError}=warehouseIds.length?await db.from('warehouses').select('id,name,address,province,city,district,village,postal_code,pic_name,phone,is_active').in('id',warehouseIds):{data:[],error:null};
 const activeWarehouseIds=new Set((activeWarehouses||[]).filter(x=>x.is_active===true).map(x=>x.id));
 const missingWarehouse=!fulfillmentOrigins.ok||physicalProducts.some(x=>{const id=warehouseIdByProduct.get(x.id);return !id||!activeWarehouseIds.has(id)});
 const setupWarnings:string[]=[];
 if(missingWarehouse)setupWarnings.push(fulfillmentOrigins.ok?'Gudang asal produk belum aktif atau tidak cocok dengan data supplier.':'Produk dropship atau gudang asalnya belum dapat diverifikasi: '+fulfillmentOrigins.error);
 if(warehouseError)setupWarnings.push('Status gudang belum dapat diperiksa. Silakan coba kembali beberapa saat lagi.');
 const {data:pricing}=await db.from('products').select('id,reseller_tiers,reseller_price,reseller_min_qty').eq('owner_id',store.id).in('id',requested.map(x=>x.id));
 const {data:paymentMethods}=await db.from('seller_payment_methods').select('id,method_type,label,provider_name,account_number,account_holder,image_url').eq('seller_id',store.id).eq('is_active',true).order('sort_order').order('created_at');
 const pricingById=new Map((pricing||[]).map(x=>[x.id,x]));
 const cartItems=requested.map(x=>{const p=byId.get(x.id)!;const variant=x.variantId?variantById.get(x.variantId):null;const basePrice=variant&&Number(variant.price)>0?Number(variant.price):Number(p.price);const rules=pricingById.get(p.id);const tiers=parseWholesaleTiers(rules?.reseller_tiers,basePrice);const legacyMin=Number(rules?.reseller_min_qty||5);const legacyPrice=Number(rules?.reseller_price||0);if(!tiers.length&&Number.isInteger(legacyMin)&&legacyMin>=2&&legacyPrice>0&&legacyPrice<basePrice)tiers.push({min_qty:legacyMin,price:legacyPrice});return {id:p.id,warehouseId:warehouseIdByProduct.get(p.id)||null,productType:(typeById.get(p.id)==='digital'?'digital':'fisik') as 'digital'|'fisik',allowCod:productMeta.find(x=>x.id===p.id)?.allow_cod===true,variantId:variant?.id||null,variantName:variant?.name||null,name:p.name+(variant?' - '+variant.name:''),price:basePrice,stock:Number(variant?variant.stock:p.stock),image:Array.isArray(p.image_urls)?p.image_urls[0]||null:null,quantity:x.quantity,wholesaleTiers:tiers}});
 if(cartItems.some(x=>x.productType==='fisik'&&x.quantity>x.stock))fail('insufficient_stock');
 return <main className="min-h-screen px-3 py-5 text-slate-900 sm:px-4 sm:py-9" style={{'--store-color':store.store_theme_color||'#2563eb','--store-bg':membership.store_background_color||'#C8E6C9',backgroundColor:membership.store_background_color||'#C8E6C9'} as React.CSSProperties}><div className="mx-auto max-w-2xl"><header className="mb-6 flex items-center justify-between gap-3 rounded-2xl border bg-white p-4 shadow-sm"><Link href={'/toko/'+slug} className="flex min-w-0 items-center gap-3">{store.store_logo_url&&<img src={store.store_logo_url} alt="" className="h-10 w-10 rounded-xl object-cover"/>}<span className="truncate font-black">{store.store_name}</span></Link><Link href="/keranjang" className="text-xs font-bold text-[var(--store-color)] sm:text-sm">← Keranjang</Link></header><div className="mb-5"><p className="text-xs font-extrabold tracking-widest text-[var(--store-color)]">LANGKAH TERAKHIR</p><h1 className="mt-2 text-3xl font-black">Checkout pesanan</h1><p className="mt-1 text-sm text-slate-600">Isi data penerima dengan benar agar pesanan dapat diproses.</p><div className="mt-4 grid grid-cols-3 gap-2 text-center text-[10px] font-bold sm:text-xs"><span className="rounded-lg bg-[var(--store-color)] px-2 py-2 text-white">1. Pesanan</span><span className="rounded-lg bg-slate-200 px-2 py-2 text-slate-600">2. Konfirmasi ongkir</span><span className="rounded-lg bg-slate-200 px-2 py-2 text-slate-600">3. Pembayaran</span></div></div><CheckoutForm slug={slug} products={cartItems} paymentMethods={(paymentMethods||[]) as Array<{id:string;method_type:'bank'|'qris'|'ewallet';label:string;provider_name:string|null;account_number:string|null;account_holder:string|null;image_url:string|null}>} setupWarnings={setupWarnings} origins={(activeWarehouses||[]).map(w=>({id:w.id,name:w.name,address:w.address||'',province:w.province||'',city:w.city||'',district:w.district||'',village:w.village||'',postalCode:w.postal_code||'',picName:w.pic_name||'',phone:w.phone||''}))}/></div></main>;
}
