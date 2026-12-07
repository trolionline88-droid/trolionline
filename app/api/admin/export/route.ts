import {NextResponse} from 'next/server';
import {createClient} from '../../../../lib/supabase/server';
import {createAdminClient} from '../../../../lib/supabase/admin';
export const runtime='nodejs';export const dynamic='force-dynamic';
const datasets:Record<string,{table:string;label:string;date:string}> = {
 members:{table:'profiles',label:'member',date:'created_at'},
 member_details:{table:'seller_registration_details',label:'detail-member',date:'updated_at'},
 orders:{table:'orders',label:'pesanan',date:'created_at'},
 shipments:{table:'order_shipments',label:'pengiriman',date:'created_at'},
 customers:{table:'orders',label:'pelanggan-dari-pesanan',date:'created_at'},
 membership_payments:{table:'membership_payments',label:'pembayaran-membership',date:'submitted_at'},
 seller_deposits:{table:'seller_deposits',label:'setoran-seller',date:'submitted_at'},
 order_payment_submissions:{table:'order_payment_submissions',label:'bukti-pembayaran-pesanan',date:'submitted_at'},
 platform_ledger:{table:'platform_ledger',label:'buku-kas-platform',date:'created_at'},
 wallet_transactions:{table:'wallet_transactions',label:'mutasi-saldo',date:'created_at'},
 affiliate_commissions:{table:'affiliate_commissions',label:'komisi-affiliate',date:'created_at'},
 withdrawals:{table:'withdrawal_requests',label:'penarikan-saldo',date:'requested_at'},
 dropship_products:{table:'dropship_products',label:'produk-multidropship',date:'created_at'},
 dropship_orders:{table:'dropship_orders',label:'pesanan-multidropship',date:'created_at'},
 dropship_categories:{table:'dropship_categories',label:'kategori-multidropship',date:'created_at'},
 suppliers:{table:'warehouses',label:'supplier-gudang',date:'created_at'},
 products:{table:'products',label:'produk-toko-stok-penjualan',date:'created_at'}
};
const forbidden=new Set(['password','password_hash','token_hash','access_token','refresh_token','api_key','secret','service_role_key','raw_user_meta_data','raw_app_meta_data']);
function csvCell(value:unknown){if(typeof value==='number'||typeof value==='boolean')return String(value);let text=value===null||value===undefined?'':typeof value==='object'?JSON.stringify(value):String(value);if(/^[\s]*[=+@-]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}
export async function GET(request:Request){
 const session=await createClient();const {data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:'Silakan masuk terlebih dahulu.'},{status:401});
 const {data:isAdmin,error:adminError}=await session.rpc('current_user_is_admin');if(adminError||!isAdmin)return NextResponse.json({error:'Akses hanya untuk Super Admin.'},{status:403});
 const url=new URL(request.url);const key=url.searchParams.get('dataset')||'';const config=datasets[key];if(!config)return NextResponse.json({error:'Jenis data tidak dikenal.'},{status:400});
 const from=url.searchParams.get('from');const to=url.searchParams.get('to');if((from&&!/^\d{4}-\d{2}-\d{2}$/.test(from))||(to&&!/^\d{4}-\d{2}-\d{2}$/.test(to))||(from&&to&&from>to))return NextResponse.json({error:'Rentang tanggal tidak valid.'},{status:400});
 const exportDb=createAdminClient();let query:any=exportDb.from(config.table).select('*').order(config.date,{ascending:false}).limit(5000);
 if(from)query=query.gte(config.date,from+'T00:00:00.000Z');if(to)query=query.lt(config.date,new Date(new Date(to+'T00:00:00.000Z').getTime()+86400000).toISOString());
 if(key==='suppliers')query=query.eq('kind','supplier');
 const {data,error}=await query;if(error){console.error('Admin export query failed',config.table,error);return NextResponse.json({error:'Data belum dapat diekspor. Periksa hak akses dan coba kembali.'},{status:500});}
 let rows=(data||[]) as Array<Record<string,unknown>>;let fixedColumns:string[]|null=null;if(key==='customers'){const unique=new Map<string,Record<string,unknown>>();for(const row of rows){const identity=String(row.buyer_id||row.buyer_phone||row.buyer_name||row.id);if(!unique.has(identity))unique.set(identity,{buyer_id:row.buyer_id,buyer_name:row.buyer_name,buyer_phone:row.buyer_phone,buyer_address:row.shipping_address||row.buyer_address,buyer_province:row.buyer_province,buyer_city:row.buyer_city,buyer_district:row.buyer_district,buyer_village:row.buyer_village,buyer_postal_code:row.buyer_postal_code,buyer_destination_code:row.buyer_destination_code,latest_order_at:row.created_at});}rows=[...unique.values()];fixedColumns=['buyer_id','buyer_name','buyer_phone','buyer_address','buyer_province','buyer_city','buyer_district','buyer_village','buyer_postal_code','buyer_destination_code','latest_order_at'];}const columns=(fixedColumns||[...new Set(rows.flatMap(row=>Object.keys(row)))]).filter(column=>!forbidden.has(column.toLowerCase())&&!/(password|token|secret|api.?key)/i.test(column));
 const lines=[columns.map(csvCell).join(','),...rows.map(row=>columns.map(column=>csvCell(row[column])).join(','))];const body='\uFEFF'+lines.join('\r\n');
 const dateTag=new Date().toISOString().slice(0,10);return new NextResponse(body,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="trolionline-${config.label}-${dateTag}.csv"`,'Cache-Control':'no-store','X-Export-Row-Count':String(rows.length)}});
}