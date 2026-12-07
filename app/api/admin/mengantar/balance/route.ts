import {NextResponse} from 'next/server';
import {createClient} from '../../../../../lib/supabase/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){
 try{
  const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:'Silakan masuk terlebih dahulu.'},{status:401});
  const {data:isAdmin,error}=await session.rpc('current_user_is_admin');if(error||!isAdmin)return NextResponse.json({error:'Akses hanya untuk Super Admin.'},{status:403});
  const apiKey=process.env.MENGANTAR_API_KEY;if(!apiKey)return NextResponse.json({error:'API Key Mengantar belum dikonfigurasi.'},{status:503});
  const endpoint=new URL('https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/invoices');
  endpoint.searchParams.set('page','1');endpoint.searchParams.set('size','1');
  const response=await fetch(endpoint,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
  const payload=await response.json() as {success?:boolean;message?:string;balance?:number;data?:unknown};
  if(!response.ok||!payload.success||typeof payload.balance!=='number'||!Number.isFinite(payload.balance))return NextResponse.json({error:payload.message||'Saldo Mengantar belum dapat dibaca dari akun.'},{status:502});
  return NextResponse.json({balance:payload.balance,currency:'IDR'},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){console.error('Mengantar balance lookup failed',error);return NextResponse.json({error:'Saldo Mengantar sedang tidak dapat diperiksa.'},{status:502});}
}
