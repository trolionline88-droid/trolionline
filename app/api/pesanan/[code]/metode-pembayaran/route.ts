import {NextResponse} from 'next/server';
import {createHash} from 'node:crypto';
import {createAdminClient} from '../../../../../lib/supabase/admin';
export async function POST(request:Request,{params}:{params:Promise<{code:string}>}){
 try{
  const {code}=await params;const body=await request.json();const token=String(body.token||'');const methodId=String(body.paymentMethodId||'');
  if(!/^TRL-[A-Z0-9-]{6,60}$/.test(code)||token.length<40||token.length>100||!methodId)return NextResponse.json({error:'Data pilihan pembayaran tidak valid.'},{status:400});
  const admin=createAdminClient();const hash=createHash('sha256').update(token).digest('hex');
  const {data:access}=await admin.from('order_access_tokens').select('order_id').eq('token_hash',hash).is('revoked_at',null).gt('expires_at',new Date().toISOString()).maybeSingle();
  if(!access)return NextResponse.json({error:'Tautan pesanan tidak valid atau sudah kedaluwarsa.'},{status:404});
  const {data:order}=await admin.from('orders').select('id,store_id,payment_status,is_cod,payment_method_id').eq('id',access.order_id).eq('code',code).maybeSingle();
  if(!order)return NextResponse.json({error:'Pesanan tidak ditemukan.'},{status:404});
  if(order.is_cod||!['awaiting_transfer','payment_rejected','rejected'].includes(order.payment_status))return NextResponse.json({error:'Metode pembayaran tidak dapat diubah pada status pesanan ini.'},{status:409});
  const {data:method}=await admin.from('seller_payment_methods').select('id,method_type,label,provider_name,account_number,account_holder,image_url').eq('id',methodId).eq('seller_id',order.store_id).eq('is_active',true).maybeSingle();
  if(!method)return NextResponse.json({error:'Metode pembayaran tidak tersedia. Muat ulang halaman.'},{status:409});
  const snapshot={id:method.id,method_type:method.method_type,label:method.label,provider_name:method.provider_name,account_number:method.account_number,account_holder:method.account_holder,image_url:method.image_url};
  const {error}=await admin.from('orders').update({payment_method_id:method.id,payment_method_snapshot:snapshot}).eq('id',order.id).is('payment_method_id',null);
  if(error){console.error('order payment method update failed',error.message);return NextResponse.json({error:'Pilihan pembayaran gagal disimpan.'},{status:500});}
  const {data:updated}=await admin.from('orders').select('payment_method_id').eq('id',order.id).maybeSingle();
  if(updated?.payment_method_id!==method.id)return NextResponse.json({error:'Metode pembayaran pesanan sudah dipilih sebelumnya. Muat ulang halaman.'},{status:409});
  return NextResponse.json({ok:true,method:snapshot});
 }catch(error){console.error('order payment method selection failed',error);return NextResponse.json({error:'Terjadi kendala saat menyimpan metode pembayaran.'},{status:500});}
}