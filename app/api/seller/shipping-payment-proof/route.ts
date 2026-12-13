import {NextResponse} from 'next/server';
import {createClient} from '../../../../lib/supabase/server';
import {createAdminClient} from '../../../../lib/supabase/admin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
async function context(orderId:string,userId:string){
 const admin=createAdminClient();
 const {data:order,error}=await admin.from('orders').select('id,code,store_id,status,payment_status,is_cod,shipping_cost,shipping_fee_platform,insurance_fee,cod_fee').eq('id',orderId).eq('store_id',userId).maybeSingle();
 if(error||!order)return {error:'Pesanan tidak ditemukan.',status:404 as const};
 if(!((order.payment_status==='verified')||(order.is_cod===true&&order.payment_status==='cod_pending'))||!['processing','shipped'].includes(order.status))return {error:'Pembayaran pembeli atau pilihan COD harus dikonfirmasi sebelum biaya pengiriman ditransfer.',status:409 as const};
 const amount=Number(order.shipping_cost||0)+Number(order.shipping_fee_platform||0)+Number(order.insurance_fee||0)+Number(order.cod_fee||0);
 if(!Number.isSafeInteger(amount)||amount<=0)return {error:'Total biaya pengiriman tidak valid.',status:409 as const};
 const [{data:settings},{data:submission}]=await Promise.all([
  admin.from('public_platform_settings').select('admin_bank_accounts,admin_qris_url').eq('id',1).maybeSingle(),
  admin.from('order_shipping_payment_submissions').select('id,status,amount,submitted_at,review_note').eq('order_id',orderId).order('submitted_at',{ascending:false}).limit(1).maybeSingle()
 ]);
 return {admin,order,amount,settings,submission};
}
export async function GET(request:Request){
 const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return json({error:'Silakan masuk.'},401);
 const orderId=new URL(request.url).searchParams.get('order')||'';if(!/^[0-9a-f-]{36}$/i.test(orderId))return json({error:'Pesanan tidak valid.'},400);
 const ctx=await context(orderId,user.id);if('error'in ctx)return json({error:ctx.error},ctx.status);
 const banks=Array.isArray(ctx.settings?.admin_bank_accounts)?ctx.settings.admin_bank_accounts:[];
 return json({orderCode:ctx.order.code,isCod:ctx.order.is_cod===true,amount:ctx.amount,breakdown:{shipping:Number(ctx.order.shipping_cost||0),platformFee:Number(ctx.order.shipping_fee_platform||0),insurance:Number(ctx.order.insurance_fee||0),cod:Number(ctx.order.cod_fee||0)},banks,qris:ctx.settings?.admin_qris_url||null,submission:ctx.submission||null});
}
export async function POST(request:Request){
 const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return json({error:'Silakan masuk.'},401);
 const form=await request.formData();const orderId=String(form.get('orderId')||'');const file=form.get('proof');const note=String(form.get('note')||'').trim().slice(0,500);
 if(!/^[0-9a-f-]{36}$/i.test(orderId)||!(file instanceof File)||file.size<1||file.size>5*1024*1024||!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))return json({error:'Pilih bukti transfer JPG, PNG, WEBP, atau PDF maksimal 5 MB.'},400);
 const ctx=await context(orderId,user.id);if('error'in ctx)return json({error:ctx.error},ctx.status);
 if(ctx.submission?.status==='verified')return json({error:'Biaya pengiriman untuk pesanan ini sudah diverifikasi.'},409);
 if(ctx.submission?.status==='pending')return json({error:'Bukti transfer sedang menunggu verifikasi admin.'},409);
 const ext=file.type==='application/pdf'?'pdf':file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
 const path='shipping-remittance/'+user.id+'/'+orderId+'/'+crypto.randomUUID()+'.'+ext;
 const admin=ctx.admin;
 const {error:uploadError}=await admin.storage.from('proofs').upload(path,await file.arrayBuffer(),{contentType:file.type,upsert:false});
 if(uploadError)return json({error:'Bukti transfer gagal diunggah.'},500);
 const {error:insertError}=await admin.from('order_shipping_payment_submissions').insert({order_id:orderId,seller_id:user.id,amount:ctx.amount,proof_path:path,note,status:'pending'});
 if(insertError){await admin.storage.from('proofs').remove([path]);return json({error:'Bukti transfer gagal disimpan. Periksa apakah ada bukti yang masih menunggu.'},409);}
 return json({ok:true,message:'Bukti transfer biaya pengiriman dikirim dan menunggu verifikasi admin.'});
}
