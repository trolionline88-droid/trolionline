import {NextResponse} from 'next/server';
import {createClient} from '../../../../../lib/supabase/server';
import {createAdminClient} from '../../../../../lib/supabase/admin';
import {resolveFulfillmentOrigins} from '../../../../../lib/commerce/fulfillment-origin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
type OrderItem={product_id?:string;quantity?:number;warehouse_id?:string|null;name?:string};
type Rate={courier:string;service:string;serviceCode:string;price:number;estimatedDate:string;unsupportedCod:boolean;unsupported:boolean;unsupportedPickup:boolean;unsupportedOrigin:boolean;cargo:boolean;minimumWeightCargo:number};
const ALLOWED_COURIERS=new Map([['jne','JNE'],['sicepat','SiCepat'],['sap','Sap'],['idexpress','iDexpress'],['jt','JT'],['ninja','Ninja'],['lion','lion'],['anteraja','anteraja']]);
function parseRates(payload:unknown):Rate[]{
 const root=payload as {data?:unknown};const data=root?.data;
 const rows:Array<[string,Record<string,unknown>]>=Array.isArray(data)
  ?data.filter((x):x is Record<string,unknown>=>!!x&&typeof x==='object').map((x,i)=>[String(i),x])
  :data&&typeof data==='object'?Object.entries(data as Record<string,unknown>).filter((x):x is [string,Record<string,unknown>]=>!!x[1]&&typeof x[1]==='object'):[];
 return rows.map(([key,v])=>{const raw=String(v.courier||v.courier_code||v.code||v.COURIER_CODE||key);const cargo=/cargo$/i.test(raw)||/cargo$/i.test(key)||v.cargo===true;const base=raw.replace(/cargo$/i,'');return {courier:ALLOWED_COURIERS.get(base.toLowerCase())||base.toUpperCase(),service:String(v.service||v.service_name||v.SERVICE_NAME||v.SERVICE_CODE||v.service_code||(cargo?'Cargo':'')),serviceCode:String(v.SERVICE_CODE||v.service_code||''),price:Number(cargo?(v.cargoEstimatedSpecialPrice??v.cargoEstimatedPrice??v.estimatedSpecialPrice??v.estimatedPrice??v.price??0):(v.estimatedSpecialPrice??v.estimatedPrice??v.price??0)),estimatedDate:String(v.estimatedDate||v.estimate_delivery||''),unsupportedCod:v.unsupported_cod===true,unsupported:v.unsupported===true,unsupportedPickup:v.unsupportedPickup===true,unsupportedOrigin:v.unsupportedOriginSicepat===true,cargo,minimumWeightCargo:Number(v.minimumWeightCargo||0)};})
 // This platform currently creates NON-COD shipments (buyers transfer to the seller).
 // unsupported_cod only disables COD; it must not hide a courier that accepts NON-COD.
 .filter(x=>!!x.courier&&x.courier!=='UNKNOWN'&&!x.unsupported&&!x.unsupportedOrigin&&Number.isFinite(x.price)&&x.price>0);
}
export async function GET(request:Request){
 try{
  const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:'Silakan masuk terlebih dahulu.'},{status:401});
  const {data:isAdmin,error:adminError}=await session.rpc('current_user_is_admin');if(adminError||!isAdmin)return NextResponse.json({error:'Akses hanya untuk Super Admin.'},{status:403});
  const orderId=new URL(request.url).searchParams.get('orderId')||'';if(!/^[0-9a-f-]{36}$/i.test(orderId))return NextResponse.json({error:'Pesanan tidak valid.'},{status:400});
  const apiKey=process.env.MENGANTAR_API_KEY;if(!apiKey)return NextResponse.json({error:'API Key Mengantar belum dikonfigurasi.'},{status:503});
  const admin=createAdminClient();const {data:order,error:orderError}=await admin.from('orders').select('id,store_id,items,buyer_address_region_id,status,payment_status,is_cod').eq('id',orderId).maybeSingle();
  if(orderError||!order)return NextResponse.json({error:'Pesanan tidak ditemukan.'},{status:404});
  if(order.status!=='processing'||!(order.payment_status==='verified'||(order.is_cod===true&&order.payment_status==='cod_pending')))return NextResponse.json({error:'Estimasi tersedia setelah pembayaran diverifikasi dan pesanan siap diproses.'},{status:409});
  const items=Array.isArray(order.items)?order.items as OrderItem[]:[];
  if(!items.length||items.some(x=>!x.product_id||!Number.isInteger(x.quantity)||Number(x.quantity)<1))return NextResponse.json({error:'Detail produk pesanan belum valid.'},{status:409});
  const productIds=[...new Set(items.map(x=>String(x.product_id)))];
  const {data:products,error:productError}=await admin.from('products').select('id,owner_id,type,weight_gram,warehouse_id,source_dropship_product_id,name').eq('owner_id',order.store_id).in('id',productIds);
  if(productError||!products||products.length!==productIds.length)return NextResponse.json({error:'Data produk atau berat barang belum lengkap.'},{status:409});
  const origins=await resolveFulfillmentOrigins(admin,order.store_id,products);
  if(!origins.ok)return NextResponse.json({error:origins.error},{status:409});
  const productMap=new Map(products.map(x=>[x.id,x]));const grouped=new Map<string,OrderItem[]>();
  for(const item of items){const product=productMap.get(String(item.product_id));if(product?.type==='digital')continue;const warehouseId=product?origins.warehouseByProductId.get(product.id):null;if(!warehouseId||(item.warehouse_id&&item.warehouse_id!==warehouseId))return NextResponse.json({error:'Gudang asal pada rincian pesanan tidak cocok dengan gudang produk/supplier.'},{status:409});const list=grouped.get(warehouseId)||[];list.push(item);grouped.set(warehouseId,list);}
  if(grouped.size===0)return NextResponse.json({error:'Pesanan ini hanya berisi produk digital dan tidak memerlukan pengiriman.'},{status:409});
  if(!order.buyer_address_region_id)return NextResponse.json({error:'Wilayah tujuan pembeli belum lengkap.'},{status:409});
  const warehouseIds=[...grouped.keys()];
  const {data:warehouses,error:warehouseError}=await admin.from('warehouses').select('id,owner_id,name,address_region_id,mengantar_address_id,is_active').in('id',warehouseIds);
  if(warehouseError||!warehouses||warehouses.length!==warehouseIds.length)return NextResponse.json({error:'Satu atau lebih gudang pengiriman tidak ditemukan.'},{status:409});
  const {data:quotedRows,error:quotedError}=await admin.from('order_shipments').select('warehouse_id,courier,service,shipping_cost,request_state,cargo').eq('order_id',order.id);
  if(quotedError)return NextResponse.json({error:'Pilihan kurir yang disimpan penjual belum dapat dimuat.'},{status:500});
  const quoteMap=new Map((quotedRows||[]).map(x=>[x.warehouse_id,x]));
  const warehouseMap=new Map(warehouses.map(x=>[x.id,x]));const groups=[];
  for(const [warehouseId,groupItems] of grouped){
   const warehouse=warehouseMap.get(warehouseId);
   if(!warehouse||!warehouse.is_active||!warehouse.address_region_id||!warehouse.mengantar_address_id)return NextResponse.json({error:'Gudang '+(warehouse?.name||warehouseId)+' belum aktif atau alamat pickup belum disinkronkan ke Mengantar.'},{status:409});
   let weightGrams=0;for(const item of groupItems){const grams=Number(productMap.get(String(item.product_id))?.weight_gram||0);if(!Number.isSafeInteger(grams)||grams<=0)return NextResponse.json({error:'Berat produk '+(productMap.get(String(item.product_id))?.name||'')+' harus diisi dalam gram.'},{status:409});weightGrams+=grams*Number(item.quantity);}
   const weightKg=Math.max(0.1,Math.ceil(weightGrams/100)/10);
   const endpoint=new URL('https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/order/estimate');
   endpoint.searchParams.set('origin_id',warehouse.address_region_id);endpoint.searchParams.set('destination_id',order.buyer_address_region_id);endpoint.searchParams.set('courier','all');endpoint.searchParams.set('weight',String(weightKg));
   const response=await fetch(endpoint,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
   const payload=await response.json() as {success?:boolean;message?:string;data?:unknown};
   if(!response.ok||!payload.success||!payload.data)return NextResponse.json({error:'Tarif untuk gudang '+warehouse.name+' belum tersedia: '+(payload.message||'rute tidak dapat dihitung')},{status:502});
   const estimates=parseRates(payload).filter(rate=>(!order.is_cod||!rate.unsupportedCod)&&(!rate.cargo||weightKg>=Math.max(0,rate.minimumWeightCargo)));
   if(!estimates.length)return NextResponse.json({error:'Tidak ada kurir yang melayani rute COD/non-COD sesuai pesanan dari gudang '+warehouse.name+' ke alamat pembeli.'},{status:404});
   const savedQuote=quoteMap.get(warehouseId);
   groups.push({warehouseId,warehouse:warehouse.name,weightKg,weightGrams,quantity:groupItems.reduce((sum,x)=>sum+Number(x.quantity),0),selectedCourier:savedQuote?.courier||null,selectedServiceCode:savedQuote?.service||null,selectedCargo:savedQuote?.cargo===true,quotedShippingCost:savedQuote?.shipping_cost??null,estimates});
  }
  return NextResponse.json({data:groups},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){console.error('Mengantar estimate lookup error',error);return NextResponse.json({error:'Estimasi kurir Mengantar sedang tidak dapat dihubungi.'},{status:502});}
}
