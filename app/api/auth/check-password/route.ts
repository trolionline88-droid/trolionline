import {createHash} from 'node:crypto';
import {NextResponse,type NextRequest} from 'next/server';

export const runtime='nodejs';

export async function POST(request:NextRequest){
  let body:unknown;
  try{body=await request.json();}catch{return NextResponse.json({error:'Permintaan tidak valid.'},{status:400});}
  const password=body&&typeof body==='object'&&'password' in body?(body as {password?:unknown}).password:null;
  if(typeof password!=='string'||password.length<8||password.length>1024){
    return NextResponse.json({error:'Kata sandi tidak valid.'},{status:400});
  }

  // HIBP Pwned Passwords k-anonymity: only the first 5 SHA-1 hex characters leave this server.
  const digest=createHash('sha1').update(password,'utf8').digest('hex').toUpperCase();
  const prefix=digest.slice(0,5);
  const suffix=digest.slice(5);
  try{
    const response=await fetch('https://api.pwnedpasswords.com/range/'+prefix,{
      method:'GET',
      headers:{'Add-Padding':'true','User-Agent':'TROLIONLINE-Password-Safety/1.0'},
      cache:'no-store',
      signal:AbortSignal.timeout(7000)
    });
    if(!response.ok) return NextResponse.json({error:'Layanan pemeriksaan kata sandi sedang tidak tersedia.'},{status:503,headers:{'Cache-Control':'no-store'}});
    const ranges=await response.text();
    const compromised=ranges.split(/\r?\n/).some(line=>{
      const [candidate,count]=line.trim().split(':');
      return candidate?.toUpperCase()===suffix&&Number(count)>0;
    });
    return NextResponse.json({compromised},{headers:{'Cache-Control':'no-store'}});
  }catch{
    return NextResponse.json({error:'Layanan pemeriksaan kata sandi sedang tidak tersedia.'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
