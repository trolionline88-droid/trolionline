import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '../../../lib/supabase/server';
export const dynamic='force-dynamic';
export default async function AdminNotifications(){const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/masuk');const {data:isAdmin,error:adminError}=await db.rpc('current_user_is_admin');if(adminError||!isAdmin)redirect('/seller');
const [m,d,o]=await Promise.all([
 db.from('membership_payments').select('id,seller_id,amount,submitted_at').eq('status','pending').order('submitted_at',{ascending:false}).limit(30),
 db.from('seller_deposits').select('id,seller_id,amount,purpose,submitted_at').eq('status','pending').order('submitted_at',{ascending:false}).limit(30),
 db.from('orders').select('id,code,store_id,status,total,created_at').in('status',['processing','awaiting_shipping_quote']).order('created_at',{ascending:false}).limit(30),
]);
const issues=[m.error,d.error,o.error].filter(Boolean);const items:{title:string;detail:string;date:string;href:string}[]=[];
(m.data||[]).forEach(x=>items.push({title:'Pembayaran membership menunggu pemeriksaan',detail:'Seller '+x.seller_id+' · Rp '+Number(x.amount||0).toLocaleString('id-ID'),date:x.submitted_at,href:'/admin/keuangan'}));
(d.data||[]).forEach(x=>items.push({title:'Setoran seller menunggu pemeriksaan',detail:'Seller '+x.seller_id+' · '+x.purpose+' · Rp '+Number(x.amount||0).toLocaleString('id-ID'),date:x.submitted_at,href:'/admin/keuangan'}));
(o.data||[]).forEach(x=>items.push({title:x.status==='awaiting_shipping_quote'?'Pesanan menunggu ongkir':'Pesanan siap diproses',detail:x.code+' · Rp '+Number(x.total||0).toLocaleString('id-ID'),date:x.created_at,href:'/admin/pengiriman'}));

return <main className="min-h-screen bg-slate-50"><div className="mx-auto max-w-5xl px-5 py-8"><Link href="/admin" className="font-bold">← Dashboard Super Admin</Link><p className="mt-6 text-xs font-extrabold tracking-widest text-[#c85b20]">PUSAT INFORMASI</p><h1 className="mt-2 text-3xl font-black text-[#101d38]">Notifikasi Platform</h1><p className="mt-2 text-slate-600">Antrean pembayaran membership, setoran, dan pesanan yang memerlukan tindakan admin.</p>{issues.length>0&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Sebagian antrean tidak dapat dimuat. Periksa akses database.</p>}<section className="mt-6 space-y-3">{items.length?items.sort((a,b)=>b.date.localeCompare(a.date)).map((x,i)=><Link key={i} href={x.href} className="block rounded-2xl border bg-white p-4 hover:border-orange-300"><b className="text-[#101d38]">{x.title}</b><p className="mt-1 text-sm text-slate-600">{x.detail}</p><p className="mt-2 text-xs text-slate-400">{new Date(x.date).toLocaleString('id-ID')}</p></Link>):<div className="rounded-2xl border bg-white p-8 text-center text-slate-500">Tidak ada antrean yang memerlukan tindakan.</div>}</section></div></main>;}