import {redirect} from 'next/navigation';
import Link from 'next/link';
import {createClient} from '../../../lib/supabase/server';
import {createAdminClient} from '../../../lib/supabase/admin';
import MembershipReview from './review';
export const dynamic='force-dynamic';
export default async function AdminMembershipPage(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/masuk');const {data:isAdmin,error:adminError}=await db.rpc('current_user_is_admin');if(adminError||!isAdmin)redirect('/seller');
 const {data:payments,error}=await db.from('membership_payments').select('id,seller_id,amount,period_days,submitted_at,proof_url').eq('status','pending').order('submitted_at',{ascending:true}).limit(100);
 const ids=(payments||[]).map(x=>x.seller_id);const {data:profiles}=ids.length?await db.from('profiles').select('id,store_name,email').in('id',ids):{data:[]};
 const profileMap=new Map((profiles||[]).map(p=>[p.id,p]));const admin=createAdminClient();
 const rows=await Promise.all((payments||[]).map(async p=>{const {data}=p.proof_url?await admin.storage.from('proofs').createSignedUrl(p.proof_url,600):{data:null};const seller=profileMap.get(p.seller_id);return {...p,store_name:seller?.store_name||'Toko mitra',email:seller?.email||null,signed_url:data?.signedUrl||null};}));
 return <main className="min-h-screen bg-slate-50"><header className="border-b bg-white"><div className="mx-auto max-w-6xl px-5 py-4"><Link href="/admin" className="font-black">← Super Admin</Link></div></header><div className="mx-auto max-w-6xl px-5 py-8"><p className="text-xs font-extrabold tracking-widest text-blue-600">KEANGGOTAAN</p><h1 className="mt-2 text-3xl font-black">Verifikasi pembayaran mitra</h1><p className="mt-2 text-slate-600">Periksa bukti dan mutasi rekening sebelum mengaktifkan atau memperpanjang keanggotaan 30 hari.</p>{error&&<p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Data pembayaran belum dapat dimuat.</p>}<MembershipReview rows={rows}/></div></main>;
}