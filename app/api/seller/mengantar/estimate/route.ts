import {NextResponse} from 'next/server';
import {createClient} from '../../../../../lib/supabase/server';
import {createAdminClient} from '../../../../../lib/supabase/admin';
import {resolveFulfillmentOrigins} from '../../../../../lib/commerce/fulfillment-origin';

export const runtime='nodejs';
export const dynamic='force-dynamic';
type Item={product_id?:string;quantity?:number;warehouse_id?:string|null;name?:string};
type Rate={courier:string;service:string;serviceCode:string;price:number;estimatedDate:string;unsupportedCod:boolean;unsupported:boolean;unsupportedPickup:boolean;unsupportedOrigin:boolean;cargo:boolean;minimumWeightCargo:number};
const COURIERS=new Map([['jne','JNE'],['sicepat','SiCepat'],['sap','SAP'],['idexpress','iDexpress'],['jt','J&T'],['jnt','J&T'],['ninja','Ninja'],['lion','Lion Parcel'],['anteraja','AnterAja'],['pos','POS Indonesia'],['tiki','TIKI'],['wahana','Wahana'],['paxel','Paxel'],['sentral','Sentral Cargo']]);
function parseRates(data:unknown):Rate[]{
 const rows:Array<[string,Record<string,unknown>]>=Array.isArray(data)
  ?data.filter((x):x is Record<string,unknown>=>!!x&&typeof x==='object').map((x,i)=>[String(i),x])
  :data&&typeof data==='object'?Object.entries(data as Record<string,unknown>).filter((x):x is [string,Record<string,unknown>]=>!!x[1]&&typeof x[1]==='object'):[];
 return rows.map(([key,v])=>{const raw=String(v.courier||v.courier_name||v.courier_code||v.code||v.COURIER_CODE||v.COURIER_NAME||key);const cargo=/cargo$/i.test(raw)||/cargo$/i.test(key)||v.cargo===true;const base=raw.replace(/cargo$/i,'');return {courier:COURIERS.get(base.toLowerCase())||base.toUpperCase(),service:String(v.service||v.service_name||v.SERVICE_NAME||v.SERVICE_CODE||v.service_code||(cargo?'Cargo':'')),serviceCode:String(v.SERVICE_CODE||v.service_code||''),price:Number(cargo?(v.cargoEstimatedSpecialPrice??v.cargoEstimatedPrice??v.estimatedSpecialPrice??v.estimatedPrice??v.price??0):(v.estimatedSpecialPrice??v.estimatedPrice??v.price??0)),estimatedDate:String(v.estimatedDate||v.estimate_delivery||''),unsupportedCod:v.unsupported_cod===true,unsupported:v.unsupported===true,unsupportedPickup:v.unsupportedPickup===true,unsupportedOrigin:v.unsupportedOriginSicepat===true,cargo,minimumWeightCargo:Number(v.minimumWeightCargo||0)};})
  .filter(x=>!!x.courier&&x.courier!=='UNKNOWN'&&!x.unsupported&&!x.unsupportedPickup&&!x.unsupportedOrigin&&Number.isFinite(x.price)&&x.price>0);
}
async function getContext(orderId:string,userId:string){
 const admin=createAdminClient();
 const {data:order,error}=await admin.from('orders').select('id,store_id,items,buyer_address_region_id,status,payment_status').eq('id',orderId).eq('store_id',userId).maybeSingle();
 if(error||!order)return {error:'Pesanan tidak ditemukan atau bukan milik toko Anda.',status:404 as const};
 if(order.status!=='awaiting_shipping_quote'||order.payment_status!=='awaiting_transfer')return {error:'Ongkir hanya dapat dihitung sebelum pembayaran dilakukan.',status:409 as const};
 if(!order.buyer_address_region_id)return {error:'Wilayah tujuan pembeli belum lengkap.',status:409 as const};
 const items=Array.isArray(order.items)?order.items as Item[]:[];
 if(!items.length||items.some(x=>!x.product_id||!Number.isInteger(x.quantity)||Number(x.quantity)<1))return {error:'Detail barang pesanan belum valid.',status:409 as const};
 const productIds=[...new Set(items.map(x=>String(x.product_id)))];
 const {data:products,error:productError}=await admin.from('products').select('id,owner_id,type,weight_gram,warehouse_id,source_dropship_product_id,name').eq('owner_id',userId).in('id',productIds);
 if(productError||!products||products.length!==productIds.length)return {error:'Data produk atau berat barang belum lengkap.',status:409 as const};
 const origins=await resolveFulfillmentOrigins(admin,userId,products);
 if(!origins.ok)return {error:origins.error,status:409 as const};
 const productMap=new Map(products.map(x=>[x.id,x]));
 const grouped=new Map<string,Item[]>();
 for(const item of items){const product=productMap.get(String(item.product_id));if(product?.type==='digital')continue;const warehouseId=product?origins.warehouseByProductId.get(product.id):null;if(!warehouseId||(item.warehouse_id&&item.warehouse_id!==warehouseId))return {error:'Gudang asal pada rincian pesanan tidak cocok dengan gudang produk/supplier.',status:409 as const};const list=grouped.get(warehouseId)||[];list.push(item);grouped.set(warehouseId,list);}
 if(grouped.size===0)return {error:'Pesanan ini hanya berisi produk digital dan tidak memerlukan pengiriman.',status:409 as const};
 const ids=[...grouped.keys()];
 const {data:warehouses,error:warehouseError}=await admin.from('warehouses').select('id,name,address_region_id,mengantar_address_id,is_active').in('id',ids);
 if(warehouseError||!warehouses||warehouses.length!==ids.length)return {error:'Data gudang pesanan belum lengkap.',status:409 as const};
 return {admin,order,items,productMap,grouped,warehouses};
}
async function estimate(origin:string,destination:string,weightKg:number,apiKey:string){
 const url=new URL('https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/order/estimate');
 url.searchParams.set('origin_id',origin);url.searchParams.set('destination_id',destination);url.searchParams.set('courier','all');url.searchParams.set('weight',String(weightKg));
 const response=await fetch(url,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
 const payload=await response.json() as {success?:boolean;message?:string;data?:unknown};
 if(!response.ok||!payload.success||!payload.data)throw new Error(payload.message||'Tarif rute belum tersedia.');
 return parseRates(payload.data);
}
export async function GET(request:Request){
 try{
  const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:'Silakan masuk terlebih dahulu.'},{status:401});
  const orderId=new URL(request.url).searchParams.get('orderId')||'';if(!/^[0-9a-f-]{36}$/i.test(orderId))return NextResponse.json({error:'Pesanan tidak valid.'},{status:400});
  const apiKey=process.env.MENGANTAR_API_KEY;if(!apiKey)return NextResponse.json({error:'Integrasi ongkir belum diaktifkan.'},{status:503});
  const ctx=await getContext(orderId,user.id);if('error'in ctx)return NextResponse.json({error:ctx.error},{status:ctx.status});
  const groups=[];
  for(const [warehouseId,items] of ctx.grouped){
   const warehouse=ctx.warehouses.find(x=>x.id===warehouseId);
   if(!warehouse||!warehouse.is_active||!warehouse.address_region_id||!warehouse.mengantar_address_id)return NextResponse.json({error:'Gudang '+(warehouse?.name||'')+' belum aktif atau belum disinkronkan ke Mengantar.'},{status:409});
   let grams=0;for(const item of items){const weight=Number(ctx.productMap.get(String(item.product_id))?.weight_gram||0);if(!Number.isSafeInteger(weight)||weight<=0)return NextResponse.json({error:'Berat produk '+(ctx.productMap.get(String(item.product_id))?.name||'')+' harus diisi dalam gram.'},{status:409});grams+=weight*Number(item.quantity);}
   const kg=Math.max(.1,Math.ceil(grams/100)/10);
   const rates=await estimate(warehouse.address_region_id,ctx.order.buyer_address_region_id,kg,apiKey);
   const available=rates.filter(rate=>!rate.cargo||kg>=Math.max(0,rate.minimumWeightCargo));
   if(!available.length)return NextResponse.json({error:'Tidak ada layanan kurir NON-COD yang memenuhi berat minimum dari gudang '+warehouse.name+'.'},{status:404});
   groups.push({warehouseId,warehouse:warehouse.name,weightKg:kg,weightGrams:grams,quantity:items.reduce((n,x)=>n+Number(x.quantity),0),estimates:available});
  }
  return NextResponse.json({data:groups},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){console.error('Seller Mengantar estimate failed',error);return NextResponse.json({error:error instanceof Error?error.message:'Tarif Mengantar sedang tidak dapat dihubungi.'},{status:502});}
}
export async function POST(request:Request){
 try{
  const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:'Silakan masuk terlebih dahulu.'},{status:401});
  const body=await request.json();const orderId=typeof body.orderId==='string'?body.orderId:'';
  const selections=Array.isArray(body.shipments)?body.shipments as Array<{warehouseId?:string;courier?:string;serviceCode?:string;cargo?:boolean}>:[];
  if(!/^[0-9a-f-]{36}$/i.test(orderId)||!selections.length||selections.some(x=>!x.warehouseId||!x.courier||typeof x.serviceCode!=='string')||new Set(selections.map(x=>x.warehouseId)).size!==selections.length)return NextResponse.json({error:'Pilihan kurir belum lengkap.'},{status:400});
  const apiKey=process.env.MENGANTAR_API_KEY;if(!apiKey)return NextResponse.json({error:'Integrasi ongkir belum diaktifkan.'},{status:503});
  const ctx=await getContext(orderId,user.id);if('error'in ctx)return NextResponse.json({error:ctx.error},{status:ctx.status});
  if(selections.length!==ctx.grouped.size||[...ctx.grouped.keys()].some(id=>!selections.some(x=>x.warehouseId===id)))return NextResponse.json({error:'Pilih satu kurir untuk setiap gudang.'},{status:400});
  const rows=[];
  for(const [warehouseId,items] of ctx.grouped){
   const warehouse=ctx.warehouses.find(x=>x.id===warehouseId);const selection=selections.find(x=>x.warehouseId===warehouseId)!;
   if(!warehouse||!warehouse.is_active||!warehouse.address_region_id||!warehouse.mengantar_address_id)return NextResponse.json({error:'Gudang '+(warehouse?.name||'')+' belum aktif atau belum tersinkron ke Mengantar.'},{status:409});
   let grams=0;for(const item of items){const weight=Number(ctx.productMap.get(String(item.product_id))?.weight_gram||0);if(!Number.isSafeInteger(weight)||weight<=0)return NextResponse.json({error:'Berat produk belum lengkap.'},{status:409});grams+=weight*Number(item.quantity);}
   const kg=Math.max(.1,Math.ceil(grams/100)/10);
   const rates=await estimate(warehouse.address_region_id!,ctx.order.buyer_address_region_id!,kg,apiKey);
   const rate=rates.find(x=>x.courier.toLowerCase()===selection.courier!.toLowerCase()&&x.serviceCode.toLowerCase()===(selection.serviceCode||'').toLowerCase()&&x.cargo===(selection.cargo===true)&&(!x.cargo||kg>=Math.max(0,x.minimumWeightCargo)));
   if(!rate)return NextResponse.json({error:'Pilihan kurir '+selection.courier+' sudah tidak tersedia. Muat ulang tarif.'},{status:409});
   rows.push({order_id:orderId,warehouse_id:warehouseId,courier:rate.courier,service:rate.serviceCode||rate.service,cargo:rate.cargo,shipping_cost:rate.price,weight_gram:grams,quantity:items.reduce((n,x)=>n+Number(x.quantity),0),request_state:'not_requested',updated_at:new Date().toISOString()});
  }
  const totalShipping=rows.reduce((n,x)=>n+x.shipping_cost,0);
  const {error:saveError}=await ctx.admin.from('order_shipments').upsert(rows,{onConflict:'order_id,warehouse_id'});
  if(saveError){console.error('Seller shipping quote save failed',saveError.message);return NextResponse.json({error:'Pilihan kurir belum berhasil disimpan.'},{status:500});}
  return NextResponse.json({ok:true,totalShipping,groups:rows.map(x=>({warehouseId:x.warehouse_id,courier:x.courier,service:x.service,shippingCost:x.shipping_cost,cargo:x.cargo}))});
 }catch(error){console.error('Seller Mengantar quote save failed',error);return NextResponse.json({error:'Ongkir belum berhasil disimpan.'},{status:502});}
}
