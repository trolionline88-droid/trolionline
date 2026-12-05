import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';

export async function POST(request:Request){
 try{
  const session=await createClient();const {data:{user}}=await session.auth.getUser();
  if(!user)return NextResponse.json({error:'Silakan masuk sebagai pelanggan terlebih dahulu.'},{status:401});
  const body=await request.json();const slug=String(body.storeSlug||'').toLowerCase();const productId=String(body.productId||'');const quantity=Number(body.quantity);
  const buyerName=String(body.buyerName||'').trim().slice(0,120);const buyerPhone=String(body.buyerPhone||'').trim().slice(0,30);const buyerAddress=String(body.buyerAddress||'').trim().slice(0,500);
  if(!/^[a-z0-9-]{2,60}$/.test(slug)||!productId||!Number.isInteger(quantity)||quantity<1||quantity>100||!buyerName||!buyerPhone||!buyerAddress)return NextResponse.json({error:'Periksa kembali data pesanan dan alamat penerima.'},{status:400});
  const admin=createAdminClient();
  const {data:store}=await admin.from('profiles').select('id,store_name,seller_status,membership_status,membership_expires_at').eq('store_slug',slug).maybeSingle();
  if(!store||store.seller_status!=='active'||store.membership_status!=='active'||(store.membership_expires_at&&new Date(store.membership_expires_at)<=new Date()))return NextResponse.json({error:'Toko sedang tidak menerima pesanan.'},{status:404});
  const {data:product}=await admin.from('products').select('id,owner_id,name,price,stock,is_active,image_urls').eq('id',productId).eq('owner_id',store.id).maybeSingle();
  if(!product||!product.is_active)return NextResponse.json({error:'Produk tidak tersedia.'},{status:404});
  if(quantity>Number(product.stock||0))return NextResponse.json({error:'Stok produk tidak mencukupi.'},{status:409});
  const unitPrice=Number(product.price);if(!Number.isSafeInteger(unitPrice)||unitPrice<1)return NextResponse.json({error:'Harga produk tidak valid.'},{status:409});
  const subtotal=unitPrice*quantity;if(!Number.isSafeInteger(subtotal))return NextResponse.json({error:'Jumlah pesanan terlalu besar.'},{status:400});
  const insurance=body.insurance===true?Math.round(subtotal*0.005):0;const total=subtotal+insurance;
  const code='TRL-'+slug.slice(0,18).toUpperCase()+'-'+crypto.randomUUID().slice(0,8).toUpperCase();
  const items=[{product_id:product.id,name:product.name,quantity,unit_price:unitPrice,line_total:subtotal,image_urls:product.image_urls||[]}];
  const {data:order,error}=await admin.from('orders').insert({store_id:store.id,buyer_id:user.id,code,buyer_name:buyerName,buyer_phone:buyerPhone,buyer_address:buyerAddress,shipping_address:{recipient_name:buyerName,recipient_phone:buyerPhone,address:buyerAddress},items,subtotal,shipping_cost:0,discount:0,total,shipping_fee_platform:0,insurance_fee:insurance,affiliate_total:0,seller_remittance_total:0,status:'awaiting_shipping_quote',payment_status:'awaiting_transfer',note:'Ongkir belum dihitung. Penjual akan mengonfirmasi ongkir dan total akhir sebelum pembayaran.'}).select('id,code,total').single();
  if(error){console.error('checkout insert failed',error.message);return NextResponse.json({error:'Pesanan belum berhasil disimpan. Silakan coba kembali.'},{status:500});}
  await admin.from('audit_logs').insert({actor_id:user.id,action:'order_created',entity_type:'order',entity_id:order.id,details:{store_id:store.id,subtotal,total,quantity}});
  return NextResponse.json({ok:true,id:order.id,code:order.code,total:order.total});
 }catch(error){console.error('checkout error',error);return NextResponse.json({error:'Terjadi kendala saat membuat pesanan.'},{status:500});}
}