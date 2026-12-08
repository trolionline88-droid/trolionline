import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminClient } from '../../../../lib/supabase/admin';
import CheckoutForm from './CheckoutForm';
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
 if(!requested.length||requested.length>30||requested.some(x=>!x.id||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>100)||new Set(requested.map(x=>x.id+'|'+(x.variantId||''))).size!==requested.length)notFound();
 const db=createAdminClient();const {data:store}=await db.from('storefronts').select('id,store_name,store_slug').eq('store_slug',slug).maybeSingle();if(!store)notFound();
 const {data:membership}=await db.from('profiles').select('seller_status,membership_status,membership_expires_at').eq('id',store.id).maybeSingle();
 if(!membership||membership.seller_status!=='active'||membership.membership_status!=='active'||!membership.membership_expires_at||new Date(membership.membership_expires_at)<=new Date())notFound();
 const {data:products,error}=await db.from('storefront_products').select('id,name,price,stock,image_urls').eq('owner_id',store.id).in('id',requested.map(x=>x.id));
 if(error||!products||products.length!==new Set(requested.map(x=>x.id)).size)notFound();
 const byId=new Map(products.map(p=>[p.id,p]));
 const {data:variantRows,error:variantError}=await db.from('product_variants').select('id,product_id,name,price,stock,is_active').in('product_id',requested.map(x=>x.id));
 if(variantError||!variantRows)notFound();
 const variantById=new Map((variantRows||[]).map(v=>[v.id,v]));
 if(requested.some(x=>!x.variantId&&variantRows.some(v=>v.product_id===x.id)))notFound();
 if(requested.some(x=>x.variantId&&(!variantById.get(x.variantId)||variantById.get(x.variantId)?.product_id!==x.id||!variantById.get(x.variantId)?.is_active)))notFound();
 const {data:productMeta,error:productMetaError}=await db.from('products').select('id,type').eq('owner_id',store.id).in('id',requested.map(x=>x.id));
 if(productMetaError||!productMeta||productMeta.length!==new Set(requested.map(x=>x.id)).size)notFound();
 const typeById=new Map(productMeta.map(x=>[x.id,x.type||'fisik']));
 const {data:pricing}=await db.from('products').select('id,reseller_tiers,reseller_price,reseller_min_qty').eq('owner_id',store.id).in('id',requested.map(x=>x.id));
 const pricingById=new Map((pricing||[]).map(x=>[x.id,x]));
 const cartItems=requested.map(x=>{const p=byId.get(x.id)!;const variant=x.variantId?variantById.get(x.variantId):null;const basePrice=variant&&Number(variant.price)>0?Number(variant.price):Number(p.price);const rules=pricingById.get(p.id);const tiers=parseWholesaleTiers(rules?.reseller_tiers,basePrice);const legacyMin=Number(rules?.reseller_min_qty||5);const legacyPrice=Number(rules?.reseller_price||0);if(!tiers.length&&Number.isInteger(legacyMin)&&legacyMin>=2&&legacyPrice>0&&legacyPrice<basePrice)tiers.push({min_qty:legacyMin,price:legacyPrice});return {id:p.id,productType:(typeById.get(p.id)==='digital'?'digital':'fisik') as 'digital'|'fisik',variantId:variant?.id||null,variantName:variant?.name||null,name:p.name+(variant?' - '+variant.name:''),price:basePrice,stock:Number(variant?variant.stock:p.stock),image:Array.isArray(p.image_urls)?p.image_urls[0]||null:null,quantity:x.quantity,wholesaleTiers:tiers}});
 if(cartItems.some(x=>x.productType==='fisik'&&x.quantity>x.stock))notFound();
 return <main className="min-h-screen bg-slate-50 px-4 py-10"><div className="mx-auto max-w-2xl"><Link href="/keranjang" className="text-sm font-bold text-blue-700">← Kembali ke keranjang</Link><h1 className="mt-5 text-3xl font-black">Buat pesanan</h1><p className="mt-1 text-slate-600">{store.store_name}</p><CheckoutForm slug={slug} products={cartItems}/></div></main>;
}
