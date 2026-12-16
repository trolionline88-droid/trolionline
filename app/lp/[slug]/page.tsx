import {notFound} from 'next/navigation';\nimport type {Metadata} from 'next';
import PublicLandingPage from '../../../components/public-landing-page';
import {createAdminClient} from '../../../lib/supabase/admin';
export const dynamic='force-dynamic';\nexport async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{const {slug}=await params;const db=createAdminClient();const {data}=await db.from('store_landing_pages').select('title,seo_title,seo_description,og_image,status').eq('slug',slug).eq('status','published').maybeSingle();if(!data)return {title:'Halaman tidak ditemukan'};const title=data.seo_title||data.title;const description=data.seo_description||'Lihat penawaran produk di TROLIONLINE.';return {title,description,openGraph:{title,description,images:data.og_image?[data.og_image]:[]},twitter:{card:'summary_large_image',title,description,images:data.og_image?[data.og_image]:[]}}}
export default async function LandingPagePublic({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;if(!/^[a-z0-9-]{2,80}$/.test(slug))notFound();const db=createAdminClient();
 const {data:page}=await db.from('store_landing_pages').select('id,owner_id,product_id,slug,title,content,status,seo_title,seo_description,og_image').eq('slug',slug).eq('status','published').maybeSingle();if(!page)notFound();
 const [{data:profile},{data:store},{data:product},{data:variants}]=await Promise.all([
 db.from('profiles').select('seller_status,membership_status,membership_expires_at').eq('id',page.owner_id).maybeSingle(),
 db.from('storefronts').select('store_slug,store_name').eq('id',page.owner_id).maybeSingle(),
 db.from('storefront_products').select('id,name,price,stock,image_urls').eq('id',page.product_id).eq('owner_id',page.owner_id).maybeSingle(),
 db.from('product_variants').select('id,name,price,stock,is_active').eq('product_id',page.product_id)
 ]);
 if(!profile||profile.seller_status!=='active'||profile.membership_status!=='active'||!profile.membership_expires_at||new Date(profile.membership_expires_at)<=new Date()||!store||!product)notFound();
 const content=page.content&&typeof page.content==='object'?page.content as {blocks?:unknown}:{};const blocks=Array.isArray(content.blocks)?content.blocks as Array<{id:string;type:string;title:string;text:string;image?:string;visible?:boolean}>:[];
 return <PublicLandingPage slug={store.store_slug} storeName={store.store_name||'Toko'} product={{id:product.id,name:product.name,price:Number(product.price),stock:Number(product.stock||0),image_urls:Array.isArray(product.image_urls)?product.image_urls:null}} blocks={blocks} variants={(variants||[]) as Array<{id:string;name:string;price:number;stock:number;is_active:boolean}>}/>;
}
