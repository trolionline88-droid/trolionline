import {NextResponse} from 'next/server';
import {createClient} from '../../../../../lib/supabase/server';
import {createAdminClient} from '../../../../../lib/supabase/admin';
import {resolveFulfillmentOrigins} from '../../../../../lib/commerce/fulfillment-origin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const validCourierCode=(value:string)=>/^[a-z0-9][a-z0-9_-]{1,39}$/i.test(value)&&!value.toLowerCase().endsWith('cargo');
type Item={product_id:string;name?:string;quantity:number;line_total?:number;unit_price?:number;warehouse_id?:string|null};
type Rate={courier:string;service:string;serviceCode:string;price:number;codFee:number;unsupported:boolean;unsupportedCod:boolean;unsupportedPickup:boolean;unsupportedOrigin:boolean;cargo:boolean;minimumWeightCargo:number};
function parseRates(data:unknown):Rate[]{
 const rows:Array<[string,Record<string,unknown>]>=Array.isArray(data)
  ?data.filter((x):x is Record<string,unknown>=>!!x&&typeof x==='object').map((x,i)=>[String(i),x])
  :data&&typeof data==='object'?Object.entries(data as Record<string,unknown>).filter((x):x is [string,Record<string,unknown>]=>!!x[1]&&typeof x[1]==='object'):[];
 return rows.map(([key,v])=>{const raw=String(v.courier||v.courier_code||v.code||v.COURIER_CODE||key);const cargo=/cargo$/i.test(raw)||/cargo$/i.test(key)||v.cargo===true;const base=raw.replace(/cargo$/i,'');return {courier:base,service:String(v.service||v.service_name||v.SERVICE_NAME||v.SERVICE_CODE||v.service_code||(cargo?'Cargo':'')),serviceCode:String(v.SERVICE_CODE||v.service_code||''),price:Number(cargo?(v.cargoEstimatedSpecialPrice??v.cargoEstimatedPrice??v.estimatedSpecialPrice??v.estimatedPrice??v.price??0):(v.estimatedSpecialPrice??v.estimatedPrice??v.price??0)),codFee:Math.round(Number(v.codFee||0)),unsupported:v.unsupported===true,unsupportedCod:v.unsupported_cod===true,unsupportedPickup:v.unsupportedPickup===true,unsupportedOrigin:v.unsupportedOriginSicepat===true,cargo,minimumWeightCargo:Number(v.minimumWeightCargo||0)};})
  // unsupported_cod is only a COD restriction. TROLIONLINE submits NON-COD orders.
  .filter(x=>!!x.courier&&x.courier!=='UNKNOWN'&&!x.unsupported&&Number.isFinite(x.price)&&x.price>0);
}
export async function POST(request:Request){
 try{
  const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:'Silakan masuk terlebih dahulu.'},{status:401});
  const {data:isAdmin,error:adminError}=await session.rpc('current_user_is_admin');if(adminError||!isAdmin)return NextResponse.json({error:'Akses hanya untuk Super Admin.'},{status:403});
  const body=await request.json();const orderId=typeof body.orderId==='string'?body.orderId:'';
  const pickupType=body.pickupType==='scheduledPickup'?'scheduledPickup':body.pickupType==='dropOff'?'dropOff':'';
  if(!pickupType)return NextResponse.json({error:'Metode penyerahan paket tidak valid.'},{status:400});
  const DROP_OFF_COURIERS=new Set(['jne','sicepat']);
  const volume=['volumeTruck','volumeMobil','volumeMotor'].includes(body.volume)?body.volume:'volumeMotor';
  if(!/^[0-9a-f-]{36}$/i.test(orderId))return NextResponse.json({error:'Pesanan tidak valid.'},{status:400});
  
  const selections=Array.isArray(body.shipments)?body.shipments as Array<{warehouseId?:string;courier?:string;serviceCode?:string;cargo?:boolean;timeId?:string}>:[];
  if(!selections.length)return NextResponse.json({error:'Pilih layanan kurir untuk setiap gudang.'},{status:400});
  if(pickupType==='dropOff'&&selections.some(x=>!x.courier||!DROP_OFF_COURIERS.has(x.courier.toLowerCase())))return NextResponse.json({error:'Drop-off belum didukung untuk salah satu kurir yang dipilih. Gunakan pickup, atau pilih JNE (cabang/perwakilan) atau SiCepat (gerai/SiCepat Point).'}, {status:400});
  if(selections.some(x=>!x.warehouseId||!/^[0-9a-f-]{36}$/i.test(x.warehouseId)||!x.courier||!validCourierCode(x.courier)||typeof x.serviceCode!=='string'||(pickupType==='scheduledPickup'&&(typeof x.timeId!=='string'||!x.timeId)))||new Set(selections.map(x=>x.warehouseId)).size!==selections.length)return NextResponse.json({error:'Pilihan gudang atau kurir tidak valid.'},{status:400});
  const validatedSelections=selections as Array<{warehouseId:string;courier:string;serviceCode:string;cargo?:boolean;timeId?:string}>;
  const apiKey=process.env.MENGANTAR_API_KEY;if(!apiKey)return NextResponse.json({error:'API Key Mengantar belum dikonfigurasi.'},{status:503});
  const admin=createAdminClient();
  const {data:order,error:orderError}=await admin.from('orders').select('id,store_id,code,buyer_name,buyer_phone,buyer_address,buyer_province,buyer_city,buyer_district,buyer_village,buyer_postal_code,buyer_address_region_id,items,subtotal,discount,shipping_cost,shipping_fee_platform,insurance_fee,cod_fee,is_cod,status,payment_status,mengantar_request_state').eq('id',orderId).maybeSingle();
  if(orderError||!order)return NextResponse.json({error:'Pesanan tidak ditemukan.'},{status:404});
  if(order.status!=='processing'||!(order.payment_status==='verified'||(order.is_cod===true&&order.payment_status==='cod_pending')))return NextResponse.json({error:'Pengiriman hanya dapat dibuat setelah pembayaran pembeli diverifikasi dan pesanan siap diproses.'},{status:409});
  const {data:shippingPayment,error:shippingPaymentError}=await admin.from('order_shipping_payment_submissions').select('id,status,amount').eq('order_id',order.id).eq('status','verified').order('reviewed_at',{ascending:false}).limit(1).maybeSingle();
  if(shippingPaymentError||!shippingPayment)return NextResponse.json({error:'Biaya pengiriman seller belum diverifikasi admin. Verifikasi bukti transfer ongkir terlebih dahulu.'},{status:409});
  const expectedRemittance=Number(order.shipping_cost||0)+Number((order as any).shipping_fee_platform||0)+Number((order as any).insurance_fee||0)+Number((order as any).cod_fee||0);
  if(Number(shippingPayment.amount)!==expectedRemittance)return NextResponse.json({error:'Nominal transfer biaya pengiriman tidak sesuai rincian pesanan. Periksa ulang sebelum membuat resi.'},{status:409});
  if(!['not_requested','failed'].includes(order.mengantar_request_state||'not_requested'))return NextResponse.json({error:'Pengiriman untuk pesanan ini sudah pernah diminta atau sedang diproses. Periksa daftar resi sebelum mencoba lagi.'},{status:409});
  const items=Array.isArray(order.items)?order.items as Item[]:[];
  if(!items.length||items.some(x=>!x.product_id||!Number.isInteger(x.quantity)||Number(x.quantity)<1))return NextResponse.json({error:'Detail produk pesanan belum memiliki referensi produk dan jumlah yang valid.'},{status:409});
  const productIds=[...new Set(items.map(x=>String(x.product_id)))];
  const {data:products,error:productError}=await admin.from('products').select('id,owner_id,name,type,weight_gram,warehouse_id,source_dropship_product_id').eq('owner_id',order.store_id).in('id',productIds);
  if(productError||!products||products.length!==productIds.length)return NextResponse.json({error:'Data produk atau berat barang belum lengkap.'},{status:409});
  const origins=await resolveFulfillmentOrigins(admin,order.store_id,products);
  if(!origins.ok)return NextResponse.json({error:origins.error},{status:409});
  const productMap=new Map(products.map(x=>[x.id,x]));const grouped=new Map<string,Array<{item:Item;product:typeof products[number]}>>();
  for(const item of items){const product=productMap.get(item.product_id);if(product?.type==='digital')continue;const warehouseId=product?origins.warehouseByProductId.get(product.id):null;if(!product||!warehouseId||(item.warehouse_id&&item.warehouse_id!==warehouseId))return NextResponse.json({error:'Gudang asal pada rincian pesanan tidak cocok dengan gudang produk/supplier.'},{status:409});const group=grouped.get(warehouseId)||[];group.push({item,product});grouped.set(warehouseId,group);}
  if(grouped.size===0)return NextResponse.json({error:'Pesanan ini hanya berisi produk digital dan tidak memerlukan pengiriman.'},{status:409});
  const warehouseIds=[...grouped.keys()];
  if(validatedSelections.length!==warehouseIds.length||warehouseIds.some(id=>!validatedSelections.some(s=>s.warehouseId===id)))return NextResponse.json({error:'Pilih satu layanan kurir untuk setiap gudang yang ada dalam pesanan.'},{status:400});
  const {data:warehouses,error:warehouseError}=await admin.from('warehouses').select('id,owner_id,name,address,address_region_id,phone,pic_name,mengantar_address_id,is_active').in('id',warehouseIds);
  if(warehouseError||!warehouses||warehouses.length!==warehouseIds.length)return NextResponse.json({error:'Satu atau lebih gudang tidak ditemukan.'},{status:409});
  const warehouseMap=new Map(warehouses.map(x=>[x.id,x]));
  const {data:existingRows,error:existingError}=await admin.from('order_shipments').select('id,warehouse_id,request_state,resi,courier,service,shipping_cost,cargo').eq('order_id',order.id);
  if(existingError)return NextResponse.json({error:'Status pengiriman sebelumnya belum dapat diperiksa.'},{status:500});
  const existingMap=new Map((existingRows||[]).map(x=>[x.warehouse_id,x]));
  const phone=String(order.buyer_phone||'').replace(/[^0-9]/g,'');
  if(phone.length<10||phone.length>15||!order.buyer_name||!order.buyer_address||!order.buyer_address_region_id)return NextResponse.json({error:'Nama, nomor telepon, alamat lengkap, dan wilayah tujuan pembeli wajib valid.'},{status:409});
  const addressParts=[order.buyer_address,order.buyer_village,order.buyer_district,order.buyer_city,order.buyer_province,order.buyer_postal_code].filter(Boolean);
  const prepared=[];
  for(const warehouseId of warehouseIds){
   const warehouse=warehouseMap.get(warehouseId);const group=grouped.get(warehouseId)!;const selection=validatedSelections.find(x=>x.warehouseId===warehouseId)!;
   if(!warehouse||!warehouse.is_active||!warehouse.address_region_id||!warehouse.mengantar_address_id||!warehouse.address||!warehouse.phone||!warehouse.pic_name)return NextResponse.json({error:'Gudang '+(warehouse?.name||'')+' belum aktif atau alamat pickup belum lengkap dan tersinkron.'},{status:409});
   let weightGrams=0;let quantity=0;let goodsValue=0;
   for(const {item,product} of group){const grams=Number(product.weight_gram||0);if(!Number.isSafeInteger(grams)||grams<=0)return NextResponse.json({error:'Berat produk '+(product.name||'')+' belum diisi dalam gram.'},{status:409});weightGrams+=grams*item.quantity;quantity+=item.quantity;goodsValue+=Number(item.line_total??(Number(item.unit_price||0)*item.quantity));}
   if(!Number.isSafeInteger(goodsValue)||goodsValue<=0)return NextResponse.json({error:'Nilai barang dari gudang '+warehouse.name+' tidak valid.'},{status:409});
   const weightKg=Math.max(0.1,Math.ceil(weightGrams/100)/10);
   const estimateUrl=new URL('https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/order/estimate');
   estimateUrl.searchParams.set('origin_id',warehouse.address_region_id);estimateUrl.searchParams.set('destination_id',order.buyer_address_region_id);estimateUrl.searchParams.set('courier','all');estimateUrl.searchParams.set('weight',String(weightKg));
   const estimateResponse=await fetch(estimateUrl,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
   const estimatePayload=await estimateResponse.json() as {success?:boolean;data?:unknown};
   const rate=parseRates(estimatePayload.data).find(x=>x.courier.toLowerCase()===selection.courier.toLowerCase()&&(!selection.serviceCode||x.serviceCode.toLowerCase()===selection.serviceCode.toLowerCase())&&x.cargo===(selection.cargo===true)&&(!x.cargo||weightKg>=Math.max(0,x.minimumWeightCargo))&&(pickupType!=='scheduledPickup'||(!x.unsupportedPickup&&!x.unsupportedOrigin)));
   if(!estimateResponse.ok||!estimatePayload.success||!rate)return NextResponse.json({error:'Kurir '+selection.courier+' tidak tersedia untuk rute dari gudang '+warehouse.name+'. Muat ulang tarif dan pilih layanan lain.'},{status:409});
   if(order.is_cod){
    if(rate.unsupportedCod)return NextResponse.json({error:'Kurir '+selection.courier+' tidak mendukung COD untuk gudang '+warehouse.name+'.'},{status:409});
    const codUrl=new URL(estimateUrl.toString());codUrl.searchParams.set('courier',selection.courier);codUrl.searchParams.set('COD_AMOUNT',String(goodsValue+rate.price));
    const codResponse=await fetch(codUrl,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});const codPayload=await codResponse.json() as {success?:boolean;data?:unknown};
    const codRate=parseRates(codPayload.data).find(x=>x.courier.toLowerCase()===selection.courier.toLowerCase()&&x.cargo===(selection.cargo===true));
    if(!codResponse.ok||!codPayload.success||!codRate||codRate.unsupportedCod)return NextResponse.json({error:'Tarif COD untuk '+selection.courier+' tidak tersedia pada rute gudang '+warehouse.name+'.'},{status:409});
    rate.codFee=codRate.codFee;
   }
   prepared.push({warehouse,warehouseId,group,selection,weightGrams,weightKg,quantity,goodsValue,rate});
  }
  if(order.is_cod&&prepared.reduce((sum,x)=>sum+x.rate.codFee,0)!==Number(order.cod_fee||0))return NextResponse.json({error:'Biaya COD Mengantar berubah dari nominal checkout. Jangan buat resi; periksa ulang pesanan.'},{status:409});
  // Keep the courier and price agreed with the buyer during seller checkout.
  // Re-estimate immediately before booking; do not silently charge a different rate.
  const savedQuotes=(existingRows||[]).filter(x=>Number(x.shipping_cost||0)>0);
  if(savedQuotes.length){
   for(const group of prepared){
    const saved=existingMap.get(group.warehouseId);
    if(!saved||!saved.courier||saved.courier.toLowerCase()!==group.selection.courier.toLowerCase()||
       (saved.service||'')!==((group.rate.serviceCode||group.rate.service)||'')||Boolean((saved as any).cargo)!==group.rate.cargo||
       Number(saved.shipping_cost)!==group.rate.price){
     return NextResponse.json({error:'Tarif atau pilihan kurir gudang '+group.warehouse.name+' berbeda dari ongkir yang disetujui pembeli. Jangan buat resi dengan biaya berbeda; periksa pesanan dan lakukan konfirmasi ulang.'},{status:409});
    }
   }
   const quotedTotal=savedQuotes.reduce((sum,x)=>sum+Number(x.shipping_cost||0),0);
   if(quotedTotal!==Number(order.shipping_cost||0))return NextResponse.json({error:'Total ongkir pesanan tidak sama dengan rincian ongkir per gudang. Periksa kembali sebelum membuat resi.'},{status:409});
  }else{
   const currentTotal=prepared.reduce((sum,x)=>sum+x.rate.price,0);
   if(currentTotal!==Number(order.shipping_cost||0))return NextResponse.json({error:'Tarif Mengantar saat ini berbeda dari ongkir yang dibayar pembeli. Hubungi penjual untuk memeriksa pesanan sebelum membuat resi.'},{status:409});
  }
  for(const id of warehouseIds){const existing=existingMap.get(id);if(existing&&existing.request_state==='submitting')return NextResponse.json({error:'Pengiriman gudang '+(warehouseMap.get(id)?.name||'')+' sedang diproses. Jangan kirim ulang sebelum hasilnya dipastikan.'},{status:409});}
  const amountToBook=prepared.reduce((sum,group)=>{
   const previous=existingMap.get(group.warehouseId);
   return sum+(!previous||['failed','not_requested'].includes(previous.request_state)?group.rate.price:0);
  },0);
  if(amountToBook>0){
   const balanceUrl=new URL('https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/invoices');
   balanceUrl.searchParams.set('page','1');balanceUrl.searchParams.set('size','1');
   const balanceResponse=await fetch(balanceUrl,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
   const balancePayload=await balanceResponse.json() as {success?:boolean;balance?:number;message?:string};
   if(!balanceResponse.ok||!balancePayload.success||typeof balancePayload.balance!=='number'||!Number.isFinite(balancePayload.balance))return NextResponse.json({error:'Saldo Mengantar belum dapat diverifikasi. Periksa saldo akun sebelum membuat pengiriman.'},{status:503});
   if(balancePayload.balance<amountToBook)return NextResponse.json({error:'Saldo Mengantar tidak mencukupi. Saldo saat ini '+Math.round(balancePayload.balance)+' sedangkan kebutuhan pengiriman baru sekitar '+Math.round(amountToBook)+'. Tambah saldo dahulu agar pesanan tidak tercatat tanpa resi.'},{status:409});
  }
  const {data:claimed,error:claimError}=await admin.from('orders').update({mengantar_request_state:'submitting'}).eq('id',order.id).in('mengantar_request_state',['not_requested','failed']).select('id').maybeSingle();
  if(claimError||!claimed)return NextResponse.json({error:'Pesanan sedang diproses oleh permintaan pengiriman lain.'},{status:409});
  const results:Array<{warehouse:string;status:string;trackingNumber:string|null}>=[];
  for(const group of prepared){
   const existing=existingMap.get(group.warehouseId);
   if(existing&&['created','created_unpaid'].includes(existing.request_state)){results.push({warehouse:group.warehouse.name,status:existing.request_state,trackingNumber:existing.resi});continue;}
   let shipmentId:string;
   if(existing){
    const {data:claim,error:childClaimError}=await admin.from('order_shipments').update({request_state:'submitting',courier:group.selection.courier,service:group.rate.serviceCode||group.rate.service,cargo:group.rate.cargo,weight_gram:group.weightGrams,quantity:group.quantity,updated_at:new Date().toISOString()}).eq('id',existing.id).in('request_state',['failed','not_requested']).select('id').maybeSingle();
    if(childClaimError||!claim){await admin.from('orders').update({mengantar_request_state:'failed'}).eq('id',order.id);return NextResponse.json({error:'Gudang '+group.warehouse.name+' sedang diproses oleh permintaan lain.'},{status:409});}shipmentId=claim.id;
   }else{
    const {data:created,error:insertError}=await admin.from('order_shipments').insert({order_id:order.id,warehouse_id:group.warehouseId,courier:group.selection.courier,service:group.rate.serviceCode||group.rate.service,request_state:'submitting',cargo:group.rate.cargo,weight_gram:group.weightGrams,quantity:group.quantity}).select('id').single();
    if(insertError||!created){await admin.from('orders').update({mengantar_request_state:'failed'}).eq('id',order.id);return NextResponse.json({error:'Catatan pengiriman gudang '+group.warehouse.name+' belum dapat dibuat.'},{status:409});}shipmentId=created.id;
   }
   const endpoint=new URL('https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/order');
   const providerOrder={courier:group.selection.courier,pickup:pickupType==='scheduledPickup'?{type:pickupType,address_id:group.warehouse.mengantar_address_id,time_id:group.selection.timeId,volume}:{type:pickupType,address_id:group.warehouse.mengantar_address_id},orders:[{...(order.is_cod?{COD:group.goodsValue+group.rate.price+group.rate.codFee}:{goodsValue:group.goodsValue}),customerAddress:addressParts.join(', '),customerName:order.buyer_name,customerAddressDataId:order.buyer_address_region_id,customerPhone:phone,parcelContent:group.group.map(x=>x.product.name||x.item.name||'Produk').join(', ').slice(0,250),weight:group.weightKg,quantity:group.quantity,...(group.rate.cargo?{cargo:true}:{})}]};
   const response=await fetch(endpoint,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify(providerOrder),cache:'no-store',signal:AbortSignal.timeout(25000)});
   const result=await response.json() as {success?:boolean;message?:string;data?:Array<Record<string,unknown>>;batch_id?:string};
   const first=Array.isArray(result.data)?result.data[0]:undefined;
   if(!response.ok||!result.success||!first){await admin.from('order_shipments').update({request_state:'failed',updated_at:new Date().toISOString()}).eq('id',shipmentId);results.push({warehouse:group.warehouse.name,status:'failed',trackingNumber:null});continue;}
   const providerOrderId=typeof first._id==='string'?first._id:null;const batchId=typeof result.batch_id==='string'?result.batch_id:(typeof first.batch_id==='string'?first.batch_id:null);const tracking=typeof first.cnote_no==='string'?first.cnote_no:null;const paid=first.isPaid===true&&Boolean(tracking);
   const {error:saveError}=await admin.from('order_shipments').update({mengantar_order_id:providerOrderId,mengantar_batch_id:batchId,resi:tracking,request_state:paid?'created':'created_unpaid',shipping_cost:group.rate.price,courier:group.selection.courier,service:typeof first.SERVICE_CODE==='string'?first.SERVICE_CODE:group.selection.serviceCode,updated_at:new Date().toISOString()}).eq('id',shipmentId);
   if(saveError){console.error('Mengantar shipment created but child save failed',{orderId:order.id,shipmentId,providerOrderId});return NextResponse.json({error:'Pengiriman gudang '+group.warehouse.name+' sudah dibuat di Mengantar tetapi pencatatan lokal gagal. Jangan ulangi; lakukan rekonsiliasi.'},{status:500});}
   results.push({warehouse:group.warehouse.name,status:paid?'created':'created_unpaid',trackingNumber:tracking});
  }
  const {data:allShipments,error:reloadError}=await admin.from('order_shipments').select('warehouse_id,request_state,resi,courier,service,mengantar_order_id,mengantar_batch_id,shipping_cost').eq('order_id',order.id);
  if(reloadError||!allShipments)return NextResponse.json({error:'Pengiriman sudah dikirim ke Mengantar tetapi status gabungan belum dapat dibaca. Jangan buat ulang.'},{status:500});
  const expectedComplete=warehouseIds.every(id=>allShipments.some(x=>x.warehouse_id===id&&['created','created_unpaid'].includes(x.request_state)));
  const allPaid=warehouseIds.every(id=>allShipments.some(x=>x.warehouse_id===id&&x.request_state==='created'&&!!x.resi));
  const anyFailed=warehouseIds.some(id=>allShipments.some(x=>x.warehouse_id===id&&x.request_state==='failed'));
  const parentState=anyFailed?'failed':!expectedComplete?'failed':allPaid?'created':'created_unpaid';
  const trackingNumbers=allShipments.map(x=>x.resi).filter((x):x is string=>!!x);
  const couriers=[...new Set(allShipments.map(x=>x.courier).filter(Boolean))];
  const services=[...new Set(allShipments.map(x=>x.service).filter(Boolean))];
  const {error:parentSaveError}=await admin.from('orders').update({mengantar_request_state:parentState,resi:trackingNumbers.join(' / ')||null,courier:couriers.join(', ')||null,service:services.join(', ')||null,mengantar_order_id:allShipments.length===1?allShipments[0].mengantar_order_id:null,mengantar_batch_id:allShipments.length===1?allShipments[0].mengantar_batch_id:null,mengantar_created_at:new Date().toISOString(),status:allPaid?'shipped':'processing',note:allPaid?'Semua pengiriman gudang berhasil dibuat melalui Mengantar.':anyFailed?'Sebagian pengiriman belum berhasil. Perbarui estimasi dan coba kembali untuk gudang yang gagal.':'Pengiriman tercatat di Mengantar; periksa saldo akun untuk menyelesaikan pembayaran yang belum lunas.'}).eq('id',order.id);
  if(parentSaveError)return NextResponse.json({error:'Pengiriman sudah dibuat, tetapi status pesanan belum tersinkron. Jangan buat ulang; hubungi Super Admin.'},{status:500});
  const failed=results.filter(x=>x.status==='failed');
  return NextResponse.json({ok:failed.length===0,status:parentState,results,message:failed.length?'Sebagian gudang berhasil diproses. Gudang yang gagal dapat dicoba kembali setelah periksa saldo dan layanan.':allPaid?'Semua pengiriman berhasil dibuat dan resi tersimpan.':'Pengiriman dibuat. Jika ada yang belum dibayar, selesaikan pembayaran melalui saldo Mengantar.'},{status:failed.length?207:200});
 }catch(error){
  console.error('Mengantar shipment creation error',error);
  // A timeout may occur after the provider accepted the shipment; keep the parent claim locked.
  return NextResponse.json({error:'Hasil permintaan belum dapat dipastikan. Pesanan dikunci sementara untuk mencegah resi ganda; periksa akun Mengantar sebelum mencoba lagi.'},{status:502});
 }
}
