import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminClient } from '../../../../lib/supabase/admin';
import CheckoutForm from './CheckoutForm';
export const dynamic='force-dynamic';
export default async function CheckoutPage({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{product?:string;items?:string}>}){
 const [{slug},{product:singleProduct,items:rawItems}]=await Promise.all([params,searchParams]);
 const requested=rawItems?rawItems.split(',').map(part=>{const [id,qty]=part.split(':');return {id,quantity:Number(qty)}}):singleProduct?[{id:singleProduct,quantity:1}]:[];
 if(!requested.length||requested.length>30||requested.some(x=>!x.id||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>100)||new Set(requested.map(x=>x.id)).size!==requested.length)notFound();
 const db=createAdminClient();const {data:store}=await db.from('storefronts').select('id,store_name,store_slug').eq('store_slug',slug).maybeSingle();if(!store)notFound();
 const {data:products,error}=await db.from('storefront_products').select('id,name,price,stock,image_urls').eq('owner_id',store.id).in('id',requested.map(x=>x.id));
 if(error||!products||products.length!==requested.length||products.some(p=>Number(p.stock)<1))notFound();
 const byId=new Map(products.map(p=>[p.id,p]));
 const cartItems=requested.map(x=>{const p=byId.get(x.id)!;return {id:p.id,name:p.name,price:Number(p.price),stock:Number(p.stock),image:Array.isArray(p.image_urls)?p.image_urls[0]||null:null,quantity:x.quantity}});
 if(cartItems.some(x=>x.quantity>x.stock))notFound();
 return <main className="min-h-screen bg-slate-50 px-4 py-10"><div className="mx-auto max-w-2xl"><Link href="/keranjang" className="text-sm font-bold text-blue-700">← Kembali ke keranjang</Link><h1 className="mt-5 text-3xl font-black">Buat pesanan</h1><p className="mt-1 text-slate-600">{store.store_name}</p><CheckoutForm slug={slug} products={cartItems}/></div></main>;
}
