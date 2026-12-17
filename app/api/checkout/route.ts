import { NextResponse } from 'next/server';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { calculateCheckoutPricing, CheckoutPricingError, type PricingProduct, type PricingPromo } from '../../../lib/commerce/pricing';
import { getStorefrontShippingQuotes } from '../../../lib/mengantar/checkout-estimate';
import { resolveFulfillmentOrigins } from '../../../lib/commerce/fulfillment-origin';

type RequestedItem={productId:string;variantId:string|null;quantity:number};
export async function POST(request:Request){
 try{
  const session=await createClient();const {data:{user}}=await session.auth.getUser();
  // Pembeli boleh checkout sebagai tamu; sesi yang ada hanya ditautkan bila tersedia.
  const body=await request.json();const slug=String(body.storeSlug||'').toLowerCase();const landingPageSlug=String(body.landingPageSlug||'').trim().slice(0,80);const attribution=body.attribution&&typeof body.attribution==='object'?body.attribution as Record<string,unknown>:{};const utmValue=(key:string)=>typeof attribution[key]==='string'?String(attribution[key]).trim().slice(0,120)||null:null;
  const paymentMode=body.paymentMode==='cod'?'cod':'transfer';const isCod=paymentMode==='cod';
  const buyerName=String(body.buyerName||'').trim().slice(0,120);const promoCode=String(body.promoCode||'').trim().toUpperCase();const buyerPhone=String(body.buyerPhone||'').trim().slice(0,30);const buyerAddress=String(body.buyerAddress||'').trim().slice(0,500);const buyerRegion=body.buyerRegion&&typeof body.buyerRegion==='object'?body.buyerRegion as Record<string,unknown>:null;const shippingSelections=Array.isArray(body.shippingSelections)?body.shippingSelections as Array<{warehouseId?:string;courier?:string;service?:string;serviceCode?:string;cargo?:boolean}>:[];
  const requested:RequestedItem[]=Array.isArray(body.items)?body.items.map((x:unknown)=>({productId:String((x as {productId?:unknown})?.productId||''),variantId:String((x as {variantId?:unknown})?.variantId||'')||null,quantity:Number((x as {quantity?:unknown})?.quantity)})):[{productId:String(body.productId||''),variantId:String(body.variantId||'')||null,quantity:Number(body.quantity)}];
  if(!/^[a-z0-9-]{2,60}$/.test(slug)||requested.length<1||requested.length>30||requested.some(x=>!x.productId||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>100)||new Set(requested.map(x=>x.productId+'|'+(x.variantId||''))).size!==requested.length||!buyerName||!buyerPhone||(promoCode!==''&&!/^[A-Z0-9_-]{3,32}$/.test(promoCode)))return NextResponse.json({error:'Periksa kembali data pesanan dan alamat penerima.'},{status:400});
  const admin=createAdminClient();
  const {data:store}=await admin.from('profiles').select('id,store_name,seller_status,membership_status,membership_expires_at').eq('store_slug',slug).maybeSingle();
  if(!store||store.seller_status!=='active'||store.membership_status!=='active'||!store.membership_expires_at||new Date(store.membership_expires_at)<=new Date())return NextResponse.json({error:'Toko sedang tidak menerima pesanan.'},{status:404});
  let landingPageId:string|null=null;let landingPageVariant:'a'|'b'='a';if(landingPageSlug){const {data:landingPage}=await admin.from('store_landing_pages').select('id,content').eq('slug',landingPageSlug).eq('owner_id',store.id).eq('status','published').maybeSingle();if(!landingPage)return NextResponse.json({error:'Sumber landing page tidak valid.'},{status:400});landingPageId=landingPage.id;const abTest=landingPage.content&&typeof landingPage.content==='object'?(landingPage.content as {abTest?:{enabled?:boolean}}).abTest:undefined;if(body.landingPageVariant==='b'&&abTest?.enabled===true)landingPageVariant='b';}
  let paymentMethod:{id:string;method_type:string;label:string;provider_name:string|null;account_number:string|null;account_holder:string|null;image_url:string|null}|null=null;
  if(!isCod){
   const paymentMethodId=String(body.paymentMethodId||'');
   if(!paymentMethodId)return NextResponse.json({error:'Pilih metode pembayaran sebelum membuat pesanan.'},{status:400});
   const {data:method,error:methodError}=await admin.from('seller_payment_methods').select('id,method_type,label,provider_name,account_number,account_holder,image_url').eq('id',paymentMethodId).eq('seller_id',store.id).eq('is_active',true).maybeSingle();
   if(methodError){console.error('checkout payment method lookup failed',methodError.message);return NextResponse.json({error:'Metode pembayaran belum dapat diperiksa.'},{status:500});}
   if(!method)return NextResponse.json({error:'Metode pembayaran sudah tidak tersedia. Muat ulang checkout dan pilih metode lain.'},{status:409});
   paymentMethod=method;
  }
  const ids=requested.map(x=>x.productId);
  const {data:products,error:productError}=await admin.from('products').select('id,owner_id,name,type,allow_cod,digital_link,price,stock,is_active,image_urls,reseller_price,reseller_min_qty,reseller_tiers,weight_gram,warehouse_id,source_dropship_product_id').eq('owner_id',store.id).in('id',ids);
  if(productError){console.error('checkout product lookup failed',productError.message);return NextResponse.json({error:'Produk belum dapat diperiksa. Silakan coba kembali.'},{status:500});}
  const byId=new Map((products||[]).map(p=>[p.id,p]));
  if(byId.size!==new Set(requested.map(x=>x.productId)).size)return NextResponse.json({error:'Ada produk yang tidak tersedia di toko ini.'},{status:409});
  const physicalProducts=(products||[]).filter(p=>p.type!=='digital');
  const hasPhysical=physicalProducts.length>0;
  if(isCod&&(!hasPhysical||(products||[]).some(p=>p.type==='digital')||physicalProducts.some(p=>p.allow_cod!==true)))return NextResponse.json({error:'COD hanya dapat dipilih jika semua produk fisik di keranjang mengizinkan COD dari penjual.'},{status:409});
  const regionNamesValid=!!buyerRegion&&['province','city','district','village'].every(key=>typeof buyerRegion[key]==='string'&&String(buyerRegion[key]).trim().length>0&&String(buyerRegion[key]).length<=120)&&typeof buyerRegion.postalCode==='string'&&/^\d{5}$/.test(buyerRegion.postalCode);
  const providerRegionValid=regionNamesValid&&typeof buyerRegion?.id==='string'&&/^[a-f0-9]{24}$/i.test(buyerRegion.id)&&(!buyerRegion.destinationCode||typeof buyerRegion.destinationCode==='string'&&buyerRegion.destinationCode.length<=80);
  let administrativeRegionValid=false;
  if(regionNamesValid&&buyerRegion&&buyerRegion.id===''&&buyerRegion.destinationCode===''&&buyerRegion.originCode===''&&typeof buyerRegion.regionCode==='string'&&/^\d{2}(?:\.\d{2}){1,3}$/.test(buyerRegion.regionCode)){
   const codes=buyerRegion.regionCode.split('.').map((_,i,a)=>a.slice(0,i+1).join('.'));
   const {data:regionRows,error:regionLookupError}=await admin.from('indonesia_regions').select('code,name,level').in('code',codes);
   const byCode=new Map((regionRows||[]).map(row=>[row.code,row]));
   const chain=codes.map(code=>byCode.get(code));
   const clean=(value:unknown)=>String(value||'').trim().toLocaleLowerCase('id-ID').replace(/^(kota|kabupaten|kab\.?|kabupaten administrasi)\s+/,'').replace(/\s+/g,' ');
   administrativeRegionValid=!regionLookupError&&chain.length===4&&chain.every(Boolean)&&chain.every((row,i)=>row?.level===i+1)&&clean(chain[0]?.name)===clean(buyerRegion.province)&&clean(chain[1]?.name)===clean(buyerRegion.city)&&clean(chain[2]?.name)===clean(buyerRegion.district)&&clean(chain[3]?.name)===clean(buyerRegion.village);
  }
  const validBuyerRegion=!!(providerRegionValid||administrativeRegionValid);
  if(hasPhysical&&(!buyerAddress||!validBuyerRegion))return NextResponse.json({error:'Pilih wilayah administratif dan kode pos yang valid.'},{status:400});
  let shippingCost=0;
  let shippingFeePlatform=0;
  let codFee=0;
  let selectedShipmentRows:Array<{warehouse_id:string;courier:string;service:string;shipping_cost:number;weight_gram:number;quantity:number;cargo:boolean;request_state:'not_requested';created_at:string;updated_at:string}>=[];
  if((products||[]).some(p=>p.type==='digital'&&(!p.digital_link||!/^https?:\/\//i.test(p.digital_link))))return NextResponse.json({error:'Tautan salah satu produk digital belum valid. Hubungi penjual.'},{status:409});
  const fulfillmentOrigins=await resolveFulfillmentOrigins(admin,store.id,products||[]);
  if(!fulfillmentOrigins.ok)return NextResponse.json({error:fulfillmentOrigins.error},{status:409});
  const warehouseIdByProduct=fulfillmentOrigins.warehouseByProductId;
  let variants: {id:string;product_id:string;name:string;price:number|null;stock:number|null;is_active:boolean|null}[]=[];
  const {data:variantRows,error:variantError}=await admin.from('product_variants').select('id,product_id,name,price,stock,is_active').in('product_id',ids);
  if(variantError){console.error('checkout variant lookup failed',variantError.message);return NextResponse.json({error:'Pilihan produk belum dapat diperiksa.'},{status:500});}
  variants=(variantRows||[]) as typeof variants;
  if((products||[]).some(p=>p.type==='digital'&&variants.some(v=>v.product_id===p.id)))return NextResponse.json({error:'Produk digital belum mendukung variasi. Hubungi penjual.'},{status:409});
  if(requested.some(x=>!x.variantId&&variants.some(v=>v.product_id===x.productId)))return NextResponse.json({error:'Pilih variasi produk terlebih dahulu.'},{status:400});
  if(requested.some(x=>x.variantId&&!variants.some(v=>v.id===x.variantId&&v.product_id===x.productId)))return NextResponse.json({error:'Pilihan produk sudah tidak tersedia.'},{status:409});
  const {data:promoRows,error:promoError}=await admin.from('promos').select('id,kind,code,product_ids,discount_type,discount_value,minimum_order,max_discount,starts_at,ends_at,is_active,flash_start,flash_end,flash_stock').eq('owner_id',store.id).eq('is_active',true).in('kind',['diskon','kupon','flash_sale']);
  if(promoError){console.error('checkout promo lookup failed',promoError.message);return NextResponse.json({error:'Promo belum dapat diperiksa. Silakan coba kembali.'},{status:500});}
  let pricing;
  try {
   pricing=calculateCheckoutPricing({
    products:(products||[]) as PricingProduct[],
    variants,
    requested,
    promos:(promoRows||[]) as PricingPromo[],
    promoCode,
    insurance:hasPhysical&&body.insurance===true,
   });
  } catch(error) {
   if(error instanceof CheckoutPricingError) {
    const messages:Record<string,string>={
     PRODUCT_UNAVAILABLE:'Salah satu produk sudah tidak tersedia.',
     INSUFFICIENT_STOCK:'Stok salah satu produk tidak mencukupi.',
     INVALID_PRICE:'Harga atau jumlah pesanan tidak valid.',
     INVALID_COUPON:'Kode kupon tidak berlaku atau sudah berakhir.',
     COUPON_MINIMUM_NOT_MET:'Belanja belum memenuhi minimal penggunaan kupon.',
    };
    const status=error.code==='INVALID_COUPON'||error.code==='COUPON_MINIMUM_NOT_MET'?400:409;
    return NextResponse.json({error:messages[error.code]},{status});
   }
   throw error;
  }
  const {items,subtotal,discount,total,insuranceFee,promoId, promoCode:appliedPromoCode}=pricing;
  const lineDiscountTotal=items.reduce((sum,item)=>sum+Number(item.line_discount||0),0);
  const couponDiscount=Math.max(0,discount-lineDiscountTotal);
  const discountedLineTotal=items.reduce((sum,item)=>sum+Number(item.line_total||0),0);
  let couponAllocated=0;
  const codLineTotals=items.map((item,index)=>{
   const share=index===items.length-1?couponDiscount-couponAllocated:(discountedLineTotal>0?Math.round(couponDiscount*Number(item.line_total||0)/discountedLineTotal):0);
   couponAllocated+=share;
   return Math.max(0,Number(item.line_total||0)-share);
  });
  const codGoodsValue=codLineTotals.reduce((sum,value)=>sum+value,0);
  if(hasPhysical){
   if(!providerRegionValid)return NextResponse.json({error:'Alamat tujuan belum memiliki ID tujuan Mengantar yang valid. Pilih kelurahan dan kode pos yang terverifikasi agar ongkir dapat dihitung otomatis.'},{status:400});
   const physicalGoodsValueByWarehouse:Record<string,number>={};
   for(const [index,item] of items.entries()){const warehouseId=warehouseIdByProduct.get(item.product_id);if(warehouseId)physicalGoodsValueByWarehouse[warehouseId]=(physicalGoodsValueByWarehouse[warehouseId]||0)+codLineTotals[index];}
   const quoteResult=await getStorefrontShippingQuotes(store.id,requested.map(x=>({productId:x.productId,quantity:x.quantity})),String(buyerRegion!.id),isCod?physicalGoodsValueByWarehouse:0);
   if(!quoteResult.ok)return NextResponse.json({error:quoteResult.error},{status:quoteResult.status});
   if(shippingSelections.some(selection=>!selection||typeof selection.warehouseId!=='string'||typeof selection.courier!=='string'||typeof selection.service!=='string'||typeof selection.serviceCode!=='string')||new Set(shippingSelections.map(selection=>selection.warehouseId)).size!==shippingSelections.length){
    return NextResponse.json({error:'Data pilihan kurir tidak valid. Muat ulang tarif lalu pilih layanan kembali.'},{status:400});
   }
   if(shippingSelections.length!==quoteResult.groups.length||quoteResult.groups.some(group=>!shippingSelections.some(selection=>selection.warehouseId===group.warehouseId))){
    return NextResponse.json({error:'Pilih layanan kurir untuk setiap gudang asal sebelum membuat pesanan.'},{status:400});
   }
   const now=new Date().toISOString();
   for(const group of quoteResult.groups){
    const selection=shippingSelections.find(x=>x.warehouseId===group.warehouseId)!;
    const selected=group.estimates.find(rate=>
     rate.courier.toLowerCase()===String(selection.courier||'').toLowerCase() &&
     rate.serviceCode.toLowerCase()===String(selection.serviceCode||'').toLowerCase() &&
     rate.service.toLowerCase()===String(selection.service||'').toLowerCase() &&
     rate.cargo===(selection.cargo===true)
    );
    if(!selected)return NextResponse.json({error:'Tarif kurir telah berubah atau tidak lagi tersedia. Muat ulang ongkir lalu pilih layanan kembali.'},{status:409});
    if(isCod&&selected.unsupportedCod)return NextResponse.json({error:'Kurir '+selected.courier+' tidak menerima COD untuk rute gudang '+group.warehouse+'. Pilih kurir lain atau gunakan pembayaran transfer.'},{status:409});
    if(isCod)codFee+=Number(selected.codFee||0);
    shippingCost+=selected.price;
    selectedShipmentRows.push({warehouse_id:group.warehouseId,courier:selected.courier,service:selected.serviceCode||selected.service,shipping_cost:selected.price,weight_gram:group.weightGrams,quantity:group.quantity,cargo:selected.cargo,request_state:'not_requested',created_at:now,updated_at:now});
   }
   shippingFeePlatform=Math.min(Math.round(shippingCost*0.04),3000);
  }

  const orderItems=items.map((item,index)=>({...item,line_total:isCod?codLineTotals[index]:item.line_total,product_type:byId.get(item.product_id)?.type==='digital'?'digital':'fisik',warehouse_id:byId.get(item.product_id)?.type==='digital'?null:(warehouseIdByProduct.get(item.product_id)||null)}));
  if(orderItems.some(item=>item.product_type!=='digital'&&!item.warehouse_id))return NextResponse.json({error:'Salah satu produk belum ditetapkan ke gudang. Hubungi penjual agar data pengiriman dilengkapi.'},{status:409});
  const code='TRL-'+slug.slice(0,18).toUpperCase()+'-'+randomUUID().slice(0,8).toUpperCase();
  const initialStatus='awaiting_payment';
  const shippingAddress=hasPhysical?{recipient_name:buyerName,recipient_phone:buyerPhone,address:buyerAddress,province:buyerRegion!.province,city:buyerRegion!.city,district:buyerRegion!.district,village:buyerRegion!.village,postalCode:buyerRegion!.postalCode,addressRegionId:buyerRegion!.id||null,destinationCode:buyerRegion!.destinationCode||''}:{};
  const {data:order,error}=await admin.from('orders').insert({store_id:store.id,buyer_id:user?.id??null,landing_page_id:landingPageId,landing_page_variant:landingPageId?landingPageVariant:null,utm_source:utmValue('source'),utm_medium:utmValue('medium'),utm_campaign:utmValue('campaign'),utm_content:utmValue('content'),utm_term:utmValue('term'),code,buyer_name:buyerName,buyer_phone:buyerPhone,buyer_address:hasPhysical?buyerAddress:null,buyer_province:hasPhysical?String(buyerRegion!.province):null,buyer_city:hasPhysical?String(buyerRegion!.city):null,buyer_district:hasPhysical?String(buyerRegion!.district):null,buyer_village:hasPhysical?String(buyerRegion!.village):null,buyer_postal_code:hasPhysical?String(buyerRegion!.postalCode):null,buyer_address_region_id:hasPhysical?(String(buyerRegion!.id||'')||null):null,buyer_destination_code:hasPhysical?String(buyerRegion!.destinationCode||''):null,shipping_address:shippingAddress,items:orderItems,subtotal,shipping_cost:shippingCost,discount,total:isCod?codGoodsValue+shippingCost+codFee:total+shippingCost+shippingFeePlatform,is_cod:isCod,cod_fee:codFee,payment_method_id:paymentMethod?.id||null,payment_method_snapshot:isCod?{method_type:'cod',label:'COD — Bayar di Tempat'}:paymentMethod?{id:paymentMethod.id,method_type:paymentMethod.method_type,label:paymentMethod.label,provider_name:paymentMethod.provider_name,account_number:paymentMethod.account_number,account_holder:paymentMethod.account_holder,image_url:paymentMethod.image_url}:{},promo_id:promoId,promo_code:appliedPromoCode,shipping_fee_platform:shippingFeePlatform,insurance_fee:insuranceFee,affiliate_total:0,seller_remittance_total:shippingCost+shippingFeePlatform+insuranceFee+codFee,status:isCod?'processing':initialStatus,payment_status:isCod?'cod_pending':'awaiting_transfer',note:isCod?'Pembeli memilih COD. Seller wajib membayar biaya pengiriman kepada admin sebelum resi dibuat.':hasPhysical?'Ongkir dihitung otomatis dari Mengantar dan layanan kurir dipilih pembeli. Silakan lakukan pembayaran sesuai total akhir.':'Pesanan produk digital. Tidak memerlukan pengiriman.'}).select('id,code,total').single();
  if(error){console.error('checkout insert failed',error.message);return NextResponse.json({error:'Pesanan belum berhasil disimpan. Silakan coba kembali.'},{status:500});}
  const {error:reservationError}=await admin.rpc('reserve_order_stock',{p_order_id:order.id});
  if(reservationError){
   const {error:cancelError}=await admin.from('orders').update({status:'cancelled',note:'Checkout otomatis dibatalkan karena stok berubah sebelum reservasi berhasil.'}).eq('id',order.id);
   if(cancelError)console.error('checkout failed-order retention update failed',cancelError.message);
   await admin.from('audit_logs').insert({actor_id:user?.id??null,action:'order_checkout_stock_rejected',entity_type:'order',entity_id:order.id,details:{store_id:store.id,reason:reservationError.message}});
   console.warn('checkout stock reservation rejected',reservationError.message);
   return NextResponse.json({error:'Stok baru saja berubah atau tidak lagi tersedia. Pesanan dibatalkan dan keranjang perlu diperbarui.'},{status:409});
  }
  if(selectedShipmentRows.length){
   const {error:shipmentError}=await admin.from('order_shipments').insert(selectedShipmentRows.map(row=>({...row,order_id:order.id})));
   if(shipmentError){
    const {error:releaseError}=await admin.from('order_stock_reservations').update({released_at:new Date().toISOString()}).eq('order_id',order.id).is('released_at',null);
    if(releaseError)console.error('checkout shipping quote stock release failed',releaseError.message);
    const {error:cancelError}=await admin.from('orders').update({status:'cancelled',note:'Checkout otomatis dibatalkan karena rincian ongkir tidak berhasil disimpan.'}).eq('id',order.id);
    if(cancelError)console.error('checkout shipping quote cancellation failed',cancelError.message);
    console.error('checkout shipping quote insert failed',shipmentError.message);
    return NextResponse.json({error:'Tarif ongkir gagal disimpan. Pesanan dibatalkan dan stok dilepas; silakan ulangi checkout.'},{status:500});
   }
  }
  const accessToken=randomBytes(32).toString('base64url');
  const tokenHash=createHash('sha256').update(accessToken).digest('hex');
  const expiresAt=new Date(Date.now()+30*24*60*60*1000).toISOString();
  const {error:tokenError}=await admin.from('order_access_tokens').insert({order_id:order.id,token_hash:tokenHash,expires_at:expiresAt});
  if(tokenError){
   const {error:releaseError}=await admin.from('order_stock_reservations').update({released_at:new Date().toISOString()}).eq('order_id',order.id).is('released_at',null);
   if(releaseError)console.error('checkout stock release failed after token error',releaseError.message);
   const {error:cancelError}=await admin.from('orders').update({status:'cancelled',note:'Checkout otomatis dibatalkan karena tautan akses pesanan gagal dibuat.'}).eq('id',order.id);
   if(cancelError)console.error('checkout failed-order retention update failed',cancelError.message);
   await admin.from('audit_logs').insert({actor_id:user?.id??null,action:'order_checkout_token_failed',entity_type:'order',entity_id:order.id,details:{store_id:store.id,stock_released:!releaseError}});
   console.error('checkout access token creation failed',tokenError.message);
   return NextResponse.json({error:'Tautan pesanan belum dapat dibuat. Pesanan dibatalkan; silakan ulangi.'},{status:500});
  }
  await admin.from('audit_logs').insert({actor_id:user?.id??null,action:'order_created',entity_type:'order',entity_id:order.id,details:{store_id:store.id,subtotal,discount,shipping_cost:shippingCost,shipping_fee_platform:shippingFeePlatform,total:total+shippingCost+shippingFeePlatform,promo_id:promoId,item_count:items.length}});
  return NextResponse.json({ok:true,id:order.id,code:order.code,total:order.total,discount,trackingToken:accessToken});
 }catch(error){console.error('checkout error',error);return NextResponse.json({error:'Terjadi kendala saat membuat pesanan.'},{status:500});}
}
