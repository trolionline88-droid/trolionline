import {NextResponse} from 'next/server';
import {createClient} from '../../../../../lib/supabase/server';
import {createAdminClient} from '../../../../../lib/supabase/admin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{
  const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:'Silakan masuk terlebih dahulu.'},{status:401});
  const {data:isAdmin,error:adminError}=await session.rpc('current_user_is_admin');if(adminError||!isAdmin)return NextResponse.json({error:'Akses hanya untuk Super Admin.'},{status:403});
  const orderId=new URL(request.url).searchParams.get('orderId')||'';if(!/^[0-9a-f-]{36}$/i.test(orderId))return NextResponse.json({error:'Pesanan tidak valid.'},{status:400});
  const apiKey=process.env.MENGANTAR_API_KEY;if(!apiKey)return NextResponse.json({error:'API Key Mengantar belum dikonfigurasi.'},{status:503});
  const admin=createAdminClient();const {data:order,error}=await admin.from('orders').select('id,resi,courier').eq('id',orderId).maybeSingle();
  if(error||!order)return NextResponse.json({error:'Pesanan tidak ditemukan.'},{status:404});
  const {data:shipments,error:shipmentError}=await admin.from('order_shipments').select('warehouse_id,courier,service,resi,request_state,warehouses(name)').eq('order_id',orderId);
  if(shipmentError)return NextResponse.json({error:'Daftar pengiriman gudang belum dapat dimuat.'},{status:500});
  const records=(shipments||[]).length?shipments:[{warehouse_id:'',courier:order.courier,service:'',resi:order.resi,request_state:'created',warehouses:{name:'Pengiriman'}}];
  const histories=await Promise.all(records.map(async shipment=>{
   const relation=(shipment as any).warehouses;
   const warehouseName=Array.isArray(relation)?relation[0]?.name:relation?.name;
   if(!shipment.resi)return [{date:'',description:(warehouseName||'Gudang')+': '+(shipment.request_state==='created_unpaid'?'Pengiriman dibuat, menunggu pembayaran saldo Mengantar.':'Nomor resi belum tersedia.')}];
   try{
    const endpoint=new URL('https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/order');endpoint.searchParams.set('tracking_id',shipment.resi);
    const response=await fetch(endpoint,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
    const payload=await response.json() as {success?:boolean;message?:string;data?:Array<Record<string,unknown>>};const record=Array.isArray(payload.data)?payload.data[0]:undefined;
    if(!response.ok||!payload.success||!record)return [{date:'',description:(warehouseName||'Gudang')+': riwayat resi '+shipment.resi+' belum tersedia.'}];
    const entries=Array.isArray(record.history)?record.history:[];
    return entries.map(entry=>{const item=entry as Record<string,unknown>;return {date:typeof item.date==='string'?item.date:'',description:(warehouseName?warehouseName+': ':'')+(typeof item.desc==='string'?item.desc:'Status diperbarui')}});
   }catch(error){
    console.warn('Mengantar tracking failed for shipment',shipment.resi,error);
    return [{date:'',description:(warehouseName||'Gudang')+': layanan pelacakan sementara tidak dapat dihubungi untuk resi '+shipment.resi+'.'}];
   }
  }));
  const history=histories.flat();history.sort((a,b)=>b.date.localeCompare(a.date));
  return NextResponse.json({trackingNumbers:records.map(x=>x.resi).filter(Boolean),courier:order.courier,history},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){console.error('Mengantar tracking lookup error',error);return NextResponse.json({error:'Layanan pelacakan Mengantar sedang bermasalah.'},{status:502});}
}
