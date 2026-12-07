import {NextResponse,type NextRequest} from 'next/server';
import {createClient} from '../../../lib/supabase/server';
export async function GET(request:NextRequest){
 const code=request.nextUrl.searchParams.get('code');const requestedNext=request.nextUrl.searchParams.get('next')||'/seller';
 const next=requestedNext.startsWith('/')&&!requestedNext.startsWith('//')?requestedNext:'/seller';
 if(!code)return NextResponse.redirect(new URL('/masuk?konfirmasi=gagal',request.url));
 const supabase=await createClient();const {error}=await supabase.auth.exchangeCodeForSession(code);
 if(error)return NextResponse.redirect(new URL('/masuk?konfirmasi=gagal',request.url));
 const {data:{user}}=await supabase.auth.getUser();
 if(user){await supabase.from('profiles').update({email:user.email||null,phone:user.phone||user.user_metadata?.phone||null}).eq('id',user.id);}
 return NextResponse.redirect(new URL(next,request.url));
}
