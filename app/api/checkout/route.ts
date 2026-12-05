import { NextResponse } from 'next/server';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';

type RequestedItem={productId:string;quantity:number};
type PromoRecord={id:string;kind:string;code:string|null;product_ids:string[]|null;discount_type:string;discount_value:number;minimum_order:number;max_discount:number|null;starts_at:string|null;ends_at:string|null;is_active:boolean};
export async function POST(request:Request){
 try{
  const session=await createClient();const {data:{user}}=await session.auth.getUser();
  // Pembeli boleh checkout sebagai tamu; sesi yang ada hanya ditautkan bila tersedia.
  const body=await request.json();const slug=String(body.storeSlug||'').toLowerCase();
  const buyerName=String(body.buyerName||'').trim().slice(0,120);const promoCode=String(body.promoCode||'').trim().toUpperCase();const buyerPhone=String(body.buyerPhone||'').trim().slice(0,30);const buyerAddress=String(body.buyerAddress||'').trim().slice(0,500);
  const requested:RequestedItem[]=Array.isArray(body.items)?body.items.map((x:unknown)=>({productId:String((x as {productId?:unknown})?.productId||''),quantity:Number((x as {quantity?:unknown})?.quantity)})):[{productId:String(body.productId||''),quantity:Number(body.quantity)}];
  if(!/^[a-z0-9-]{2,60}$/.test(slug)||requested.length<1||requested.length>30||requested.some(x=>!x.productId||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>100)||new Set(requested.map(x=>x.productId)).size!==requested.length||!buyerName||!buyerPhone||!buyerAddress|| (promoCode!==''&&!/^[A-Z0-9_-]{3,32}$/.test(promoCode)))return NextResponse.json({error:'Periksa kembali data pesanan dan alamat penerima.'},{status:400});
  const admin=createAdminClient();
  const {data:store}=await admin.from('profiles').select('id,store_name,seller_status,membership_status,membership_expires_at').eq('store_slug',slug).maybeSingle();
  if(!store||store.seller_status!=='active'||store.membership_status!=='active'||!store.membership_expires_at||new Date(store.membership_expires_at)<=new Date())return NextResponse.json({error:'Toko sedang tidak menerima pesanan.'},{status:404});
  const ids=requested.map(x=>x.productId);
  const {data:products,error:productError}=await admin.from('products').select('id,owner_id,name,price,stock,is_active,image_urls,reseller_price,reseller_min_qty,reseller_tiers').eq('owner_id',store.id).in('id',ids);
  if(productError){console.error('checkout product lookup failed',productError.message);return NextResponse.json({error:'Produk belum dapat diperiksa. Silakan coba kembali.'},{status:500});}
  const byId=new Map((products||[]).map(p=>[p.id,p]));
  if(byId.size!==requested.length)return NextResponse.json({error:'Ada produk yang tidak tersedia di toko ini.'},{status:409});
  const {data:promoRows,error:promoError}=await admin.from('promos').select('id,kind,code,product_ids,discount_type,discount_value,minimum_order,max_discount,starts_at,ends_at,is_active').eq('owner_id',store.id).eq('is_active',true).in('kind',['diskon','kupon']);
  if(promoError){console.error('checkout promo lookup failed',promoError.message);return NextResponse.json({error:'Promo belum dapat diperiksa. Silakan coba kembali.'},{status:500});}
  const now=Date.now();const activePromos=(promoRows||[]) as PromoRecord[];
  const validPromo=(p:PromoRecord)=>{
   const value=Number(p.discount_value);const minimum=Number(p.minimum_order);const cap=p.max_discount===null?null:Number(p.max_discount);
   return p.is_active&&Number.isSafeInteger(value)&&value>0&&
    (p.discount_type==='fixed'||(p.discount_type==='percent'&&value<=100))&&
    Number.isSafeInteger(minimum)&&minimum>=0&&
    (cap===null||(Number.isSafeInteger(cap)&&cap>0))&&
    (!p.starts_at||new Date(p.starts_at).getTime()<=now)&&
    (!p.ends_at||new Date(p.ends_at).getTime()>now);
  };
  const activeDiscounts=activePromos.filter(p=>p.kind==='diskon'&&validPromo(p));
  const coupon=promoCode?activePromos.find(p=>p.kind==='kupon'&&p.code===promoCode&&validPromo(p)):null;
  if(promoCode&&!coupon)return NextResponse.json({error:'Kode kupon tidak berlaku atau sudah berakhir.'},{status:400});
  const items=[];let subtotal=0;let productDiscount=0;let discountedSubtotal=0;
  for(const requestedItem of requested){
   const product=byId.get(requestedItem.productId);
   if(!product||!product.is_active)return NextResponse.json({error:'Salah satu produk sudah tidak tersedia.'},{status:409});
   if(requestedItem.quantity>Number(product.stock||0))return NextResponse.json({error:'Stok '+product.name+' tidak mencukupi.'},{status:409});
   const tiers=Array.isArray(product.reseller_tiers)?product.reseller_tiers as Array<{min_qty?:unknown;price?:unknown}>:[];
   const eligible=tiers.map(t=>({min_qty:Number(t.min_qty),price:Number(t.price)}))
    .filter(t=>Number.isInteger(t.min_qty)&&t.min_qty>=2&&Number.isSafeInteger(t.price)&&t.price>0&&t.price<=Number(product.price))
    .sort((a,b)=>b.min_qty-a.min_qty);
   const selectedTier=eligible.find(t=>requestedItem.quantity>=t.min_qty);
   const legacyMin=Number(product.reseller_min_qty||5);const legacyPrice=Number(product.reseller_price||0);
   const useLegacy=!selectedTier&&Number.isInteger(legacyMin)&&legacyMin>=2&&requestedItem.quantity>=legacyMin&&Number.isSafeInteger(legacyPrice)&&legacyPrice>0&&legacyPrice<=Number(product.price);
   const unitPrice=selectedTier?.price||(useLegacy?legacyPrice:Number(product.price));const priceType=selectedTier||useLegacy?'harga_grosir':'normal';
   const grossLine=unitPrice*requestedItem.quantity;
   const bestProductPromo=activeDiscounts.filter(p=>!p.product_ids?.length||p.product_ids.includes(product.id))
    .map(p=>{
      const perUnit=p.discount_type==='percent'?Math.round(unitPrice*Number(p.discount_value)/100):Math.min(unitPrice,Number(p.discount_value));
      let amount=Math.min(grossLine,perUnit*requestedItem.quantity);
      if(p.max_discount!==null)amount=Math.min(amount,Number(p.max_discount));
      return {promo:p,amount:Math.max(0,amount)};
    }).sort((a,b)=>b.amount-a.amount)[0];
   const lineDiscount=bestProductPromo?.amount||0;
   const lineTotal=grossLine-lineDiscount;
   if(!Number.isSafeInteger(unitPrice)||unitPrice<1||!Number.isSafeInteger(grossLine)||!Number.isSafeInteger(lineTotal)||!Number.isSafeInteger(subtotal+grossLine))return NextResponse.json({error:'Harga atau jumlah pesanan tidak valid.'},{status:409});
   subtotal+=grossLine;productDiscount+=lineDiscount;discountedSubtotal+=lineTotal;
   items.push({product_id:product.id,name:product.name,quantity:requestedItem.quantity,unit_price:unitPrice,price_type:priceType,line_discount:lineDiscount,line_total:lineTotal,image_urls:product.image_urls||[]});
  }
  let couponDiscount=0;
  if(coupon){
   if(discountedSubtotal<Number(coupon.minimum_order||0))return NextResponse.json({error:'Belanja belum memenuhi minimal penggunaan kupon.'},{status:400});
   couponDiscount=coupon.discount_type==='percent'?Math.round(discountedSubtotal*Number(coupon.discount_value)/100):Math.min(discountedSubtotal,Number(coupon.discount_value));
   if(coupon.max_discount!==null&&coupon.max_discount!==undefined)couponDiscount=Math.min(couponDiscount,Number(coupon.max_discount));
   couponDiscount=Math.max(0,Math.min(discountedSubtotal,couponDiscount));
  }
  const discount=productDiscount+couponDiscount;const netSubtotal=Math.max(0,discountedSubtotal-couponDiscount);
  const insurance=body.insurance===true?Math.round(netSubtotal*0.005):0;const total=netSubtotal+insurance;
  const code='TRL-'+slug.slice(0,18).toUpperCase()+'-'+randomUUID().slice(0,8).toUpperCase();
  const {data:order,error}=await admin.from('orders').insert({store_id:store.id,buyer_id:user?.id??null,code,buyer_name:buyerName,buyer_phone:buyerPhone,buyer_address:buyerAddress,shipping_address:{recipient_name:buyerName,recipient_phone:buyerPhone,address:buyerAddress},items,subtotal,shipping_cost:0,discount,total,promo_id:coupon?.id||null,promo_code:coupon?promoCode:null,shipping_fee_platform:0,insurance_fee:insurance,affiliate_total:0,seller_remittance_total:0,status:'awaiting_shipping_quote',payment_status:'awaiting_transfer',note:'Ongkir belum dihitung. Penjual akan mengonfirmasi ongkir dan total akhir sebelum pembayaran.'}).select('id,code,total').single();
  if(error){console.error('checkout insert failed',error.message);return NextResponse.json({error:'Pesanan belum berhasil disimpan. Silakan coba kembali.'},{status:500});}
  const {error:reservationError}=await admin.rpc('reserve_order_stock',{p_order_id:order.id});
  if(reservationError){
   await admin.from('orders').delete().eq('id',order.id);
   console.warn('checkout stock reservation rejected',reservationError.message);
   return NextResponse.json({error:'Stok baru saja berubah atau tidak lagi tersedia. Silakan perbarui keranjang.'},{status:409});
  }
  const accessToken=randomBytes(32).toString('base64url');
  const tokenHash=createHash('sha256').update(accessToken).digest('hex');
  const expiresAt=new Date(Date.now()+30*24*60*60*1000).toISOString();
  const {error:tokenError}=await admin.from('order_access_tokens').insert({order_id:order.id,token_hash:tokenHash,expires_at:expiresAt});
  if(tokenError){
   await admin.from('orders').delete().eq('id',order.id);
   console.error('checkout access token creation failed',tokenError.message);
   return NextResponse.json({error:'Tautan pesanan belum dapat dibuat. Silakan ulangi pesanan.'},{status:500});
  }
  await admin.from('audit_logs').insert({actor_id:user?.id??null,action:'order_created',entity_type:'order',entity_id:order.id,details:{store_id:store.id,subtotal,discount,promo_id:coupon?.id||null,item_count:items.length}});
  return NextResponse.json({ok:true,id:order.id,code:order.code,total:order.total,discount,trackingToken:accessToken});
 }catch(error){console.error('checkout error',error);return NextResponse.json({error:'Terjadi kendala saat membuat pesanan.'},{status:500});}
}
