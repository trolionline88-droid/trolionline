import {notFound,redirect} from 'next/navigation';
import {createAdminClient} from '../../../lib/supabase/admin';
export const dynamic='force-dynamic';
export default async function LegacyProductPage({params}:{params:Promise<{id:string}>}){const {id}=await params;const db=createAdminClient();const {data:product}=await db.from('storefront_products').select('id,owner_id').eq('id',id).maybeSingle();if(!product)notFound();const {data:store}=await db.from('storefronts').select('store_slug').eq('id',product.owner_id).maybeSingle();if(!store)notFound();redirect('/toko/'+store.store_slug);}