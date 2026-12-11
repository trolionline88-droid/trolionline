import {NextResponse} from 'next/server';
import {createHash} from 'node:crypto';
import {createClient} from '../../../../lib/supabase/server';
import {createAdminClient} from '../../../../lib/supabase/admin';

export const runtime='nodejs';
export const dynamic='force-dynamic';

function phoneVariants(value:string):string[]{
 const raw=value.trim().replace(/[\s()-]/g,'');
 let international='';
 if(/^\+[1-9]\d{7,14}$/.test(raw))international=raw;
 else if(/^0\d{8,14}$/.test(raw))international='+62'+raw.slice(1);
 else if(/^62\d{8,14}$/.test(raw))international='+'+raw;
 else if(/^8\d{8,13}$/.test(raw))international='+62'+raw;
 if(!international)return [];
 const digits=international.slice(1);
 const national='0'+digits.slice(2);
 return Array.from(new Set([international,digits,national,digits.slice(2)]));
}

export async function POST(request:Request){
 try{
  const body=await request.json();
  const identifier=typeof body.identifier==='string'?body.identifier.trim():'';
  const password=typeof body.password==='string'?body.password:'';
  if(!identifier||password.length<8||password.length>256)return NextResponse.json({error:'Email/WhatsApp atau kata sandi belum sesuai.'},{status:400,headers:{'Cache-Control':'no-store'}});
  const admin=createAdminClient();
  const ip=request.headers.get('x-real-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown';
  const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
  const [identifierLimit,ipLimit]=await Promise.all([
   admin.rpc('consume_login_rate_limit',{p_key:'login:identifier:'+digest(identifier.toLowerCase()),p_limit:8}),
   admin.rpc('consume_login_rate_limit',{p_key:'login:ip:'+digest(ip),p_limit:30}),
  ]);
  if(identifierLimit.error||ipLimit.error)return NextResponse.json({error:'Layanan masuk sementara tidak tersedia.'},{status:503,headers:{'Cache-Control':'no-store'}});
  if(identifierLimit.data!==true||ipLimit.data!==true)return NextResponse.json({error:'Terlalu banyak percobaan masuk. Coba kembali dalam 15 menit.'},{status:429,headers:{'Cache-Control':'no-store','Retry-After':'900'}});
  let email='';
  if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)){
   email=identifier.toLowerCase();
  }else{
   const variants=phoneVariants(identifier);
   if(!variants.length)return NextResponse.json({error:'Email/WhatsApp atau kata sandi belum sesuai.'},{status:401,headers:{'Cache-Control':'no-store'}});
   const {data:matches,error:lookupError}=await admin.from('profiles').select('email').in('phone',variants).limit(2);
   if(lookupError||!matches||matches.length!==1||typeof matches[0].email!=='string'){
    return NextResponse.json({error:'Email/WhatsApp atau kata sandi belum sesuai.'},{status:401,headers:{'Cache-Control':'no-store'}});
   }
   email=matches[0].email.toLowerCase();
  }
  const supabase=await createClient();
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  if(error||!data.user)return NextResponse.json({error:'Email/WhatsApp atau kata sandi belum sesuai.'},{status:401,headers:{'Cache-Control':'no-store'}});
  const {data:isAdmin}=await supabase.rpc('current_user_is_admin');
  if(isAdmin===true)return NextResponse.json({ok:true,destination:'/admin'},{headers:{'Cache-Control':'no-store'}});
  const {data:profile}=await supabase.from('profiles').select('id').eq('id',data.user.id).maybeSingle();
  return NextResponse.json({ok:true,destination:profile?'/seller':'/akun'},{headers:{'Cache-Control':'no-store'}});
 }catch{
  return NextResponse.json({error:'Layanan masuk belum siap. Coba kembali beberapa saat lagi.'},{status:500,headers:{'Cache-Control':'no-store'}});
 }
}
