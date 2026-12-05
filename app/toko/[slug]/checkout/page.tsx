import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminClient } from '../../../../lib/supabase/admin';
import CheckoutForm from './CheckoutForm';
export const dynamic='force-dynamic';
export default async function CheckoutPage({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{product?:string}>}){
 const [{slug},{product:productId}]=await Promise.all([params,searchParams]);if(!productId)notFound();
 const db=createAdminClient();const {data:store}=await db.from('storefronts').select('id,store_name,store_slug').eq('store_slug',slug).maybeSingle();if(!store)notFound();
 const {data:product}=await db.from('storefront_products').select('id,name,price,stock,image_urls').eq('id',productId).eq('owner_id',store.id).maybeSingle();if(!product||Number(product.stock)<1)notFound();
 return <main className="min-h-screen bg-slate-50 px-4 py-10"><div className="mx-auto max-w-2xl"><Link href={'/toko/'+slug} className="text-sm font-bold text-blue-700">← Kembali ke toko</Link><h1 className="mt-5 text-3xl font-black">Buat pesanan</h1><p className="mt-1 text-slate-600">{store.store_name}</p><CheckoutForm slug={params.slug} product={{id:product.id,name:product.name,price:Number(product.price),stock:Number(product.stock)}}/></div></main>;
}