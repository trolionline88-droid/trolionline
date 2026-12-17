import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import PublicLandingPage from '../../../../../components/public-landing-page';
import {createAdminClient} from '../../../../../lib/supabase/admin';
export const dynamic='force-dynamic';
type Params={slug:string;landingSlug:string};
export async function generateMetadata({params}:{params:Promise<Params>}):Promise<Metadata>{
 const {slug,landingSlug}=await params;const db=createAdminClient();
 const {data:store}=await db.from('storefronts').select('id').eq('store_slug',slug).maybeSingle();
 if(!store)return {title:'Halaman tidak ditemukan'};
 const {data:page}=await db.from('store_landing_pages').select('title,seo_title,seo_description,og_image').eq('slug',landingSlug).eq('owner_id',store.id).eq('status','published').maybeSingle();
 if(!page)return {title:'Halaman tidak ditemukan'};
 const title=page.seo_title||page.title;const description=page.seo_description||'Lihat penawaran produk di toko ini.';
 return {title,description,openGraph:{title,description,images:page.og_image?[page.og_image]:[]},twitter:{card:'summary_large_image',title,description,images:page.og_image?[page.og_image]:[]}};
}
export default async function StoreDomainLandingPage({params,searchParams}:{params:Promise<Params>;searchParams?:Promise<{variant?:string}>}){
 const {slug,landingSlug}=await params;const search=await searchParams;
 if(!/^[a-z0-9-]{2,80}$/.test(slug)||!/^[a-z0-9-]{2,80}$/.test(landingSlug))notFound();
 const db=createAdminClient();
 const {data:store}=await db.from('storefronts').select('id,store_slug,store_name').eq('store_slug',slug).maybeSingle();if(!store)notFound();
 const {data:page}=await db.from('store_landing_pages').select('id,owner_id,product_id,slug,title,content,status,seo_title,seo_description,og_image').eq('slug',landingSlug).eq('owner_id',store.id).eq('status','published').maybeSingle();if(!page)notFound();
 const [{data:profile},{data:product},{data:variants}]=await Promise.all([
  db.from('profiles').select('seller_status,membership_status,membership_expires_at').eq('id',page.owner_id).maybeSingle(),
  db.from('storefront_products').select('id,name,price,stock,image_urls').eq('id',page.product_id).eq('owner_id',page.owner_id).maybeSingle(),
  db.from('product_variants').select('id,name,price,stock,is_active').eq('product_id',page.product_id)
 ]);
 if(!profile||profile.seller_status!=='active'||profile.membership_status!=='active'||!profile.membership_expires_at||new Date(profile.membership_expires_at)<=new Date()||!product)notFound();
 const content=page.content&&typeof page.content==='object'?page.content as {blocks?:unknown;theme?:unknown;relatedProductIds?:unknown;pixelId?:unknown;whatsappNumber?:unknown;orderBumpProductIds?:unknown;compareAtPrice?:unknown;abTest?:{enabled?:boolean;headlineB?:string;textB?:string}}:{};
 const blocks=Array.isArray(content.blocks)?content.blocks as Array<{id:string;type:string;title:string;text:string;image?:string;visible?:boolean}>:[];
 const variantKey:'a'|'b'=search?.variant==='b'&&content.abTest?.enabled===true?'b':'a';
 const publicBlocks=variantKey==='b'?blocks.map((b,i)=>i!==blocks.findIndex(x=>x.type==='hero')?b:{...b,title:content.abTest?.headlineB?.trim()||b.title,text:content.abTest?.textB??b.text}):blocks;
 const relatedIds=Array.isArray(content.relatedProductIds)?content.relatedProductIds.filter((x):x is string=>typeof x==='string'&&x!==page.product_id).slice(0,29):[];
 const [{data:relatedRows},{data:relatedVariantRows}]=relatedIds.length?await Promise.all([
  db.from('storefront_products').select('id,name,price,stock,image_urls').eq('owner_id',page.owner_id).in('id',relatedIds),
  db.from('product_variants').select('id,product_id,name,price,stock,is_active').in('product_id',relatedIds)
 ]):[{data:[]},{data:[]}];
 const variantsByRelated=new Map<string,Array<{id:string;name:string;price:number;stock:number;is_active:boolean}>>();
 for(const v of relatedVariantRows||[]){const list=variantsByRelated.get(v.product_id)||[];list.push(v);variantsByRelated.set(v.product_id,list)}
 return <PublicLandingPage slug={store.store_slug} storeName={store.store_name||'Toko'} product={{id:product.id,name:product.name,price:Number(product.price),stock:Number(product.stock||0),image_urls:Array.isArray(product.image_urls)?product.image_urls:null}} blocks={publicBlocks} variantKey={variantKey} variants={(variants||[]) as Array<{id:string;name:string;price:number;stock:number;is_active:boolean}>} theme={(content.theme&&typeof content.theme==='object'?content.theme:undefined) as {background:string;primary:string;text:string;font:string;contentWidth:number;mobileContentWidth?:number}|undefined} pixelId={typeof content.pixelId==='string'&&/^[0-9]{5,30}$/.test(content.pixelId)?content.pixelId:undefined} whatsappNumber={typeof content.whatsappNumber==='string'&&/^[0-9]{8,15}$/.test(content.whatsappNumber)?content.whatsappNumber:undefined} compareAtPrice={Number(content.compareAtPrice)>Number(product.price)?Math.min(100000000000,Math.round(Number(content.compareAtPrice))):undefined} relatedProducts={(relatedRows||[]).map(x=>({id:x.id,name:x.name,price:Number(x.price),stock:Number(x.stock||0),image_urls:Array.isArray(x.image_urls)?x.image_urls:null,variants:variantsByRelated.get(x.id)||[],orderBump:Array.isArray(content.orderBumpProductIds)&&content.orderBumpProductIds.includes(x.id)}))}/>;
}
