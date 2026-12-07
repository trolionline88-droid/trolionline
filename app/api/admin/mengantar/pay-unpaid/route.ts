import {NextResponse} from 'next/server';
import {createClient} from '../../../../../lib/supabase/server';
import {createAdminClient} from '../../../../../lib/supabase/admin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(request:Request){
 try{
  const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:'Silakan masuk terlebih dahulu.'},{status:401});
  const {data:isAdmin,error:adminError}=await session.rpc('current_user_is_admin');if(adminError||!isAdmin)return NextResponse.json({error:'Akses hanya untuk Super Admin.'},{status:403});
  const body=await request.json();const orderId=typeof body.orderId==='string'?body.orderId:'';
  if(!/^[0-9a-f-]{36}$/i.test(orderId))return NextResponse.json({error:'Pesanan tidak valid.'},{status:400});
  const apiKey=process.env.MENGANTAR_API_KEY;if(!apiKey)return NextResponse.json({error:'API Key Mengantar belum dikonfigurasi.'},{status:503});
  const admin=createAdminClient();const {data:order,error:orderError}=await admin.from('orders').select('id,status,payment_status,mengantar_request_state').eq('id',orderId).maybeSingle();
  if(orderError||!order)return NextResponse.json({error:'Pesanan tidak ditemukan.'},{status:404});
  if(order.status!=='processing'||order.payment_status!=='verified')return NextResponse.json({error:'Pembayaran pesanan TROLIONLINE harus terverifikasi terlebih dahulu.'},{status:409});
  const {data:rows,error:rowsError}=await admin.from('order_shipments').select('id,warehouse_id,courier,mengantar_batch_id,request_state,resi').eq('order_id',orderId).eq('request_state','created_unpaid');
  if(rowsError||!rows?.length)return NextResponse.json({error:'Tidak ada pengiriman yang menunggu pembayaran saldo Mengantar.'},{status:409});
  // A partial multi-warehouse shipment can leave the parent order in `failed`
  // while other warehouse batches are still unpaid. Allow those batches to be
  // paid without reopening shipment creation; the failed child remains retryable.
  const {data:parentClaim,error:parentClaimError}=await admin.from('orders').update({mengantar_request_state:'submitting'}).eq('id',orderId).in('mengantar_request_state',['created_unpaid','failed']).select('id').maybeSingle();
  if(parentClaimError||!parentClaim)return NextResponse.json({error:'Pembayaran pengiriman sedang diproses. Periksa kembali sebelum mencoba lagi.'},{status:409});
  const results:Array<{shipmentId:string;status:string;trackingNumber:string|null}>=[];
  for(const row of rows){
   if(!row.mengantar_batch_id||!row.courier){results.push({shipmentId:row.id,status:'missing_batch',trackingNumber:null});continue;}
   const {data:claimed,error:claimError}=await admin.from('order_shipments').update({request_state:'submitting',updated_at:new Date().toISOString()}).eq('id',row.id).eq('request_state','created_unpaid').select('id').maybeSingle();
   if(claimError||!claimed){results.push({shipmentId:row.id,status:'busy',trackingNumber:null});continue;}
   const endpoint=new URL('https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/order/pay-unpaid');
   const response=await fetch(endpoint,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({courier:row.courier,batch_id:row.mengantar_batch_id}),cache:'no-store',signal:AbortSignal.timeout(25000)});
   const payload=await response.json() as {success?:boolean;message?:string;cnote_no?:string[];count?:number};
   const tracking=Array.isArray(payload.cnote_no)?payload.cnote_no[0]:null;
   if(!response.ok||!payload.success||!tracking){await admin.from('order_shipments').update({request_state:'created_unpaid',updated_at:new Date().toISOString()}).eq('id',row.id).eq('request_state','submitting');results.push({shipmentId:row.id,status:'created_unpaid',trackingNumber:null});continue;}
   const {error:saveError}=await admin.from('order_shipments').update({request_state:'created',resi:tracking,updated_at:new Date().toISOString()}).eq('id',row.id).eq('request_state','submitting');
   if(saveError){console.error('Mengantar unpaid shipment paid but tracking save failed',{orderId,shipmentId:row.id,batchId:row.mengantar_batch_id});return NextResponse.json({error:'Saldo sudah terpotong di Mengantar tetapi resi belum tersimpan. Jangan ulangi pembayaran; periksa akun Mengantar dan hubungi Super Admin.'},{status:500});}
   results.push({shipmentId:row.id,status:'created',trackingNumber:tracking});
  }
  const {data:all,error:allError}=await admin.from('order_shipments').select('request_state,resi,courier,service,mengantar_order_id,mengantar_batch_id').eq('order_id',orderId);
  if(allError||!all)return NextResponse.json({error:'Pembayaran berhasil diproses tetapi status pengiriman belum dapat dibaca. Jangan ulangi pembayaran.'},{status:500});
  const allPaid=all.length>0&&all.every(x=>x.request_state==='created'&&!!x.resi);
  const anySubmitting=all.some(x=>x.request_state==='submitting');
  const anyFailed=all.some(x=>x.request_state==='failed');
  // Keep partial failures retryable even after other warehouse batches are paid.
  const parentState=anyFailed?'failed':allPaid?'created':anySubmitting?'submitting':'created_unpaid';
  const trackingNumbers=all.map(x=>x.resi).filter((x):x is string=>!!x);
  const couriers=[...new Set(all.map(x=>x.courier).filter(Boolean))];
  const services=[...new Set(all.map(x=>x.service).filter(Boolean))];
  const {error:parentError}=await admin.from('orders').update({mengantar_request_state:parentState,resi:trackingNumbers.join(' / ')||null,courier:couriers.join(', ')||null,service:services.join(', ')||null,status:allPaid?'shipped':'processing',note:allPaid?'Seluruh ongkir pengiriman gudang telah dibayar melalui saldo Mengantar.':'Sebagian pengiriman masih menunggu pembayaran saldo Mengantar.'}).eq('id',orderId);
  if(parentError)return NextResponse.json({error:'Pembayaran diproses tetapi status pesanan belum tersinkron. Jangan ulangi pembayaran.'},{status:500});
  const failed=results.filter(x=>x.status!=='created');
  return NextResponse.json({ok:failed.length===0,results,message:allPaid?'Pembayaran saldo Mengantar berhasil. Semua resi sudah aktif.':'Sebagian pengiriman masih menunggu pembayaran atau pemeriksaan saldo.'},{status:failed.length?207:200});
 }catch(error){console.error('Mengantar pay unpaid error',error);return NextResponse.json({error:'Hasil pembayaran belum dapat dipastikan. Periksa saldo dan daftar pesanan Mengantar sebelum mencoba lagi.'},{status:502});}
}
