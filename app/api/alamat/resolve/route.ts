import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { getPostalCodeForRegion } from '../../../../lib/postal-codes';

export const dynamic='force-dynamic';

type RegionRow={code:string;name:string;level:number;parent_code:string|null;region_type:string};
type ProviderRow={
 _id?:string;PROVINCE_NAME?:string;CITY_NAME?:string;CITY_NAME_SI?:string;DISTRICT_NAME?:string;SUBDISTRICT_NAME?:string;
 ZIP_CODE?:string;DESTINATION_CODE?:string;DESTINATION_CODE_SI?:string;ORIGIN_CODE?:string;ORIGIN_CODE_SI?:string;
 closedSi?:boolean;unsupportedSi?:boolean;
};
const norm=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('id-ID').replace(/[^a-z0-9]/g,'');
const stripPrefix=(value:string)=>value.replace(/^(?:kabupaten administrasi|kota administrasi|kabupaten|kota|kab\.?|kecamatan|kec\.?|kelurahan|kel\.?|desa)\s+/i,'').trim();
const same=(a:string|undefined,b:string)=>!!a&&(norm(a)===norm(b)||norm(stripPrefix(a))===norm(stripPrefix(b)));

export async function GET(request:Request){
 const params=new URL(request.url).searchParams;
 const code=params.get('code')||'';
 const postalCode=params.get('postalCode')||'';
 if(postalCode&&!/^\d{5}$/.test(postalCode))return NextResponse.json({error:'Kode pos harus terdiri dari lima angka.'},{status:400});
 if(!/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test(code))return NextResponse.json({error:'Kode kelurahan/desa tidak valid.'},{status:400});
 try{
  const admin=createAdminClient();
  const {data:leaf,error:leafError}=await admin.from('indonesia_regions').select('code,name,level,parent_code,region_type').eq('code',code).eq('level',4).maybeSingle();
  if(leafError||!leaf)return NextResponse.json({error:'Kelurahan/desa tidak ditemukan dalam master wilayah.'},{status:404});
  const {data:district}=await admin.from('indonesia_regions').select('code,name,parent_code,level').eq('code',leaf.parent_code).maybeSingle();
  const {data:city}=await admin.from('indonesia_regions').select('code,name,parent_code,level').eq('code',district?.parent_code||'').maybeSingle();
  const {data:province}=await admin.from('indonesia_regions').select('code,name,level').eq('code',city?.parent_code||'').maybeSingle();
  if(!district||!city||!province)return NextResponse.json({error:'Susunan wilayah tidak lengkap.'},{status:500});
  // Postal codes come from an independent Indonesia-wide reference dataset;
  // Mengantar remains responsible only for courier destination identifiers.
  const localPostalCode=postalCode||await getPostalCodeForRegion(leaf.code);
  const apiKey=process.env.MENGANTAR_API_KEY;
  if(!apiKey)return NextResponse.json({data:[],region:{code:leaf.code,name:leaf.name},postalCode:localPostalCode,providerMatched:false,providerError:'Pencocokan tujuan Mengantar belum diaktifkan.'});

  // Prefer narrow combinations first: a leaf name alone can match many regions nationwide
  // and may be truncated by the provider's search response before this city appears.
  const searchPostalCode=localPostalCode||postalCode;
  const keywords=Array.from(new Set([leaf.name+' '+district.name,leaf.name+' '+city.name,district.name+' '+city.name,leaf.name+' '+province.name,province.name+' '+city.name+' '+leaf.name,leaf.name+' '+searchPostalCode,searchPostalCode+' '+leaf.name,searchPostalCode+' '+city.name,leaf.name,city.name,...(searchPostalCode?[searchPostalCode]:[])]));
  // Search the provider's progressively broader keywords concurrently. Sequential
  // fallbacks could consume 4 x 10 seconds and exceed a serverless route's runtime,
  // leaving the buyer unable to finish selecting a village.
  const providerResults=await Promise.all(keywords.map(async keyword=>{
   const endpoint=new URL('https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/address/search');
   endpoint.searchParams.set('keyword',keyword);
   try{
    const response=await fetch(endpoint,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(7000)});
    if(!response.ok)return {ok:false,rows:[] as ProviderRow[]};
    const payload=await response.json() as {success?:boolean;data?:ProviderRow[]};
    if(!payload.success||!Array.isArray(payload.data))return {ok:false,rows:[] as ProviderRow[]};
    return {ok:true,rows:payload.data};
   }catch(error){
    console.warn('Mengantar address keyword lookup failed',{keyword,error:error instanceof Error?error.message:'unknown'});
    return {ok:false,rows:[] as ProviderRow[]};
   }
  }));
  // Do not disguise provider outages/timeouts as a valid "destination not found".
  // A partial successful search is still usable; fail only when every keyword failed.
  if(!providerResults.some(result=>result.ok)){
   return NextResponse.json({data:[],region:{code:leaf.code,name:leaf.name},postalCode:localPostalCode,providerMatched:false,providerError:'Layanan tujuan Mengantar sedang tidak merespons. Kode pos wilayah tetap dapat diisi dari data referensi.'});
  }
  const providerRows:ProviderRow[]=providerResults.flatMap(result=>result.rows);
  const seen=new Set<string>();
  const sameCity=(item:ProviderRow)=>[item.CITY_NAME_SI,item.CITY_NAME].some(name=>same(name||'',city.name));
  const sameVillage=(item:ProviderRow)=>same(item.SUBDISTRICT_NAME||'',leaf.name);
  const exactPostal=(item:ProviderRow)=>!!searchPostalCode&&String(item.ZIP_CODE||'').trim()===searchPostalCode;
  const strictMatches=providerRows.filter(item=>
   same(item.PROVINCE_NAME||'',province.name)&&sameCity(item)&&
   same(item.DISTRICT_NAME||'',district.name)&&sameVillage(item)
  );
  // First use the full administrative hierarchy. If Mengantar uses a different
  // province label, an exact postal + city + village match is still unambiguous
  // enough to identify the destination without accepting a village-only match.
  const strictPostalMatches=strictMatches.filter(exactPostal);
  const postalCityVillageMatches=providerRows.filter(item=>exactPostal(item)&&sameCity(item)&&sameVillage(item));
  const postalDistrictVillageMatches=providerRows.filter(item=>exactPostal(item)&&same(item.DISTRICT_NAME||'',district.name)&&sameVillage(item));
  // Keep postal-specific rows when the provider has multiple destinations for
  // the same village; otherwise retain the full valid provider match list.
  const relaxedMatches=providerRows.filter(item=>
   same(item.PROVINCE_NAME||'',province.name)&&sameCity(item)&&sameVillage(item)
  );
  const preferredMatches=strictPostalMatches.length?strictPostalMatches:
   strictMatches.length?strictMatches:
   postalCityVillageMatches.length?postalCityVillageMatches:
   postalDistrictVillageMatches.length?postalDistrictVillageMatches:
   relaxedMatches.filter(exactPostal).length?relaxedMatches.filter(exactPostal):relaxedMatches;
  const data=preferredMatches.filter(item=>{
   if(!item._id||seen.has(item._id))return false;
   seen.add(item._id);
   return true;
  }).map(item=>({
   id:item._id!,province:item.PROVINCE_NAME||province.name,city:item.CITY_NAME_SI||item.CITY_NAME||city.name,
   cityRaw:item.CITY_NAME||city.name,district:item.DISTRICT_NAME||district.name,village:item.SUBDISTRICT_NAME||leaf.name,
   postalCode:item.ZIP_CODE||localPostalCode||'',destinationCode:item.DESTINATION_CODE_SI||item.DESTINATION_CODE||'',
   originCode:item.ORIGIN_CODE_SI||item.ORIGIN_CODE||'',regionCode:leaf.code,
   closedSi:item.closedSi===true,unsupportedSi:item.unsupportedSi===true,
   label:[item.PROVINCE_NAME,item.CITY_NAME_SI||item.CITY_NAME,item.DISTRICT_NAME,item.SUBDISTRICT_NAME,item.ZIP_CODE].filter(Boolean).join(', ')
  }));
  return NextResponse.json({data,region:{code:leaf.code,name:leaf.name},postalCode:localPostalCode,providerMatched:data.length>0},{headers:{'Cache-Control':'private, max-age=300'}});
 }catch(error){
  console.error('Mengantar address resolve failed',error);
  return NextResponse.json({error:'Gagal mencocokkan kelurahan dengan data tujuan Mengantar.'},{status:502});
 }
}
