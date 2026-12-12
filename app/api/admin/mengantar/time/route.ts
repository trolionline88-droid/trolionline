import {NextResponse} from 'next/server';
import {createClient} from '../../../../../lib/supabase/server';
import {createAdminClient} from '../../../../../lib/supabase/admin';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function POST(request:Request){
 try{
  const session=await createClient();
  const {data:{user}}=await session.auth.getUser();
  if(!user)return NextResponse.json({error:'Silakan masuk terlebih dahulu.'},{status:401});
  const {data:isAdmin,error:adminError}=await session.rpc('current_user_is_admin');
  if(adminError||!isAdmin)return NextResponse.json({error:'Akses hanya untuk Super Admin.'},{status:403});
  const body=await request.json().catch(()=>null) as {warehouseId?:unknown;date?:unknown;time?:unknown}|null;
  const warehouseId=typeof body?.warehouseId==='string'?body.warehouseId:'';
  const date=typeof body?.date==='string'?body.date:'';
  const time=typeof body?.time==='string'?body.time:'';
  if(!/^[0-9a-f-]{36}$/i.test(warehouseId)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||! /^(09|1[0-8]):00$/.test(time)){
   return NextResponse.json({error:'Gudang, tanggal, atau jam pickup tidak valid.'},{status:400});
  }
  // Mengantar expects a date in MM-DD-YYYY format and rejects slots less than 90 minutes ahead.
  const pickupAt=new Date(date+'T'+time+':00+07:00');
  if(!Number.isFinite(pickupAt.getTime())||pickupAt.getTime()<Date.now()+90*60*1000){
   return NextResponse.json({error:'Jadwal pickup minimal 90 menit dari sekarang. Muat ulang pilihan jadwal.'},{status:400});
  }
  const apiKey=process.env.MENGANTAR_API_KEY;
  if(!apiKey)return NextResponse.json({error:'API Key Mengantar belum dikonfigurasi.'},{status:503});
  const admin=createAdminClient();
  const {data:warehouse,error:warehouseError}=await admin.from('warehouses')
   .select('id,name,mengantar_address_id,is_active')
   .eq('id',warehouseId).maybeSingle();
  if(warehouseError||!warehouse)return NextResponse.json({error:'Gudang tidak ditemukan.'},{status:404});
  if(!warehouse.is_active||!warehouse.mengantar_address_id)return NextResponse.json({error:'Alamat pickup gudang belum aktif atau belum disinkronkan ke Mengantar.'},{status:409});
  const [year,month,day]=date.split('-');
  const endpoint='https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/time';
  const response=await fetch(endpoint,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({address_id:warehouse.mengantar_address_id,date:month+'-'+day+'-'+year,time}),cache:'no-store',signal:AbortSignal.timeout(15000)});
  const result=await response.json().catch(()=>null) as {success?:boolean;message?:string;data?:{_id?:string}}|null;
  if(!response.ok||!result?.success||typeof result.data?._id!=='string'){
   return NextResponse.json({error:result?.message||'Mengantar tidak menerima jadwal pickup untuk gudang '+warehouse.name+'.'},{status:502});
  }
  return NextResponse.json({ok:true,warehouseId,timeId:result.data._id,date,time},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){
  console.error('Mengantar pickup time creation failed',error);
  return NextResponse.json({error:'Jadwal pickup Mengantar belum dapat dibuat.'},{status:502});
 }
}
