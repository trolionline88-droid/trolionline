import {redirect} from 'next/navigation';
import Link from 'next/link';
import {createClient} from '../../lib/supabase/server';
import AdminSellerActions from './actions';
type SellerRecord={id:string;store_name:string;email:string|null;phone:string|null;seller_status:string;created_at:string};
export const dynamic='force-dynamic';
export default async function AdminPage(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/masuk');
 const {data:isAdmin,error:adminError}=await db.rpc('current_user_is_admin');if(adminError||!isAdmin)redirect('/seller');
 const {data:sellers,error}=await db.from('profiles').select('id,store_name,email,phone,seller_status,created_at').in('seller_status',['submitted','under_review','revision_required','approved','awaiting_payment']).order('created_at',{ascending:false}).limit(100);
 return <main className="min-h-screen bg-slate-50"><header className="border-b bg-white"><div className="mx-auto flex max-w-6xl justify-between px-5 py-4"><Link href="/" className="font-black">TroliOnline · Super Admin</Link><form action="/auth/signout" method="post"><button className="rounded-xl border px-4 py-2 font-bold">Keluar</button></form></div></header><div className="mx-auto max-w-6xl px-5 py-8"><p className="text-xs font-extrabold tracking-widest text-blue-600">PUSAT PENGELOLAAN</p><h1 className="mt-2 text-3xl font-black">Pemeriksaan Mitra</h1><div className="mt-4 flex flex-wrap gap-2"><Link href="/admin/keuangan" className="inline-flex rounded-xl border bg-white px-4 py-2 font-bold">Keuangan & verifikasi setoran →</Link><Link href="/admin/pengaturan" className="inline-flex rounded-xl border bg-white px-4 py-2 font-bold">Pengaturan platform →</Link></div><p className="mt-2 text-slate-600">Tinjau pendaftaran dan tentukan status mitra. Toko baru aktif setelah persetujuan dan pembayaran keanggotaan diverifikasi.</p>{error&&<p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Daftar mitra belum dapat dimuat.</p>}<AdminSellerActions sellers={(sellers||[]) as SellerRecord[]}/></div></main>;
}