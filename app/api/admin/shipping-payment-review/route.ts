import {NextResponse} from 'next/server';
import {createClient} from '../../../../lib/supabase/server';
import {createAdminClient} from '../../../../lib/supabase/admin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(request:Request){
 const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:'Silakan masuk.'},{status:401});
 const {data:isAdmin,error:authError}=await session.rpc('current_user_is_admin');if(authError||!isAdmin)return NextResponse.json({error:'Khusus Super Admin.'},{status:403});
 const body=await request.json();const submissionId=String(body.submissionId||'');const approve=body.approve===true;const note=String(body.note||'').trim().slice(0,500);
 if(!/^[0-9a-f-]{36}$/i.test(submissionId))return NextResponse.json({error:'Bukti pembayaran tidak valid.'},{status:400});
 const admin=createAdminClient();const {data:submission,error}=await admin.from('order_shipping_payment_submissions').select('id,order_id,seller_id,amount,status').eq('id',submissionId).maybeSingle();
 if(error||!submission)return NextResponse.json({error:'Bukti transfer tidak ditemukan.'},{status:404});
 if(submission.status!=='pending')return NextResponse.json({error:'Bukti ini sudah pernah diperiksa.'},{status:409});
 const {data:order}=await admin.from('orders').select('id,store_id,status,payment_status,is_cod,shipping_cost,shipping_fee_platform,insurance_fee,cod_fee').eq('id',submission.order_id).maybeSingle();
 if(!order||order.store_id!==submission.seller_id||!(order.payment_status==='verified'||(order.is_cod===true&&order.payment_status==='cod_pending'))||!['processing','shipped'].includes(order.status))return NextResponse.json({error:'Status pesanan tidak memenuhi syarat verifikasi.'},{status:409});
 const expected=Number(order.shipping_cost||0)+Number(order.shipping_fee_platform||0)+Number(order.insurance_fee||0)+Number(order.cod_fee||0);
 if(expected!==Number(submission.amount))return NextResponse.json({error:'Nominal bukti tidak sama dengan rincian biaya pengiriman pesanan.'},{status:409});
 const {data:updated,error:updateError}=await admin.from('order_shipping_payment_submissions').update({status:approve?'verified':'rejected',reviewed_at:new Date().toISOString(),reviewed_by:user.id,review_note:note||null,updated_at:new Date().toISOString()}).eq('id',submissionId).eq('status','pending').select('id').maybeSingle();
 if(updateError||!updated)return NextResponse.json({error:'Status verifikasi gagal disimpan.'},{status:500});
 await admin.from('audit_logs').insert({actor_id:user.id,action:approve?'seller_shipping_payment_verified':'seller_shipping_payment_rejected',entity_type:'order',entity_id:submission.order_id,details:{submission_id:submissionId,amount:submission.amount,note:note||null}});
 return NextResponse.json({ok:true,message:approve?'Pembayaran biaya pengiriman diverifikasi. Pesanan siap dibuatkan pengiriman.':'Bukti ditolak. Seller dapat mengirim bukti baru.'});
}
