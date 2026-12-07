import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../../lib/supabase/admin';

export const dynamic='force-dynamic';

export async function GET(request:Request){
 const params=new URL(request.url).searchParams;
 const level=Number(params.get('level'));
 const parentCode=params.get('parentCode')||'';
 if(!Number.isInteger(level)||level<1||level>4||(level>1&&!/^[0-9.]+$/.test(parentCode))){
  return NextResponse.json({error:'Tingkat atau induk wilayah tidak valid.'},{status:400});
 }
 try{
  const admin=createAdminClient();
  let query=admin.from('indonesia_regions').select('code,name,region_type').eq('level',level).order('name',{ascending:true}).limit(1000);
  if(level>1)query=query.eq('parent_code',parentCode);
  const {data,error}=await query;
  if(error){console.error('indonesia regions lookup failed',error.message);return NextResponse.json({error:'Data wilayah belum dapat dimuat.'},{status:500});}
  return NextResponse.json({data:data||[]},{headers:{'Cache-Control':'public, max-age=3600, stale-while-revalidate=86400'}});
 }catch(error){
  console.error('indonesia regions route failed',error);
  return NextResponse.json({error:'Layanan data wilayah sedang bermasalah.'},{status:500});
 }
}
