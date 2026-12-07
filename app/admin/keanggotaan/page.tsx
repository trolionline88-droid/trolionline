import {redirect} from 'next/navigation';
import {createClient} from '../../../lib/supabase/server';
import {createAdminClient} from '../../../lib/supabase/admin';
import MembershipReview from './review';
import AdminSellerActions from '../actions';
export const dynamic='force-dynamic';
export default async function AdminMembershipPage(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/masuk');const {data:isAdmin,error:adminError}=await db.rpc('current_user_is_admin');if(adminError||!isAdmin)redirect('/seller');
 const [{data:payments,error},{data:sellers,error:sellersError}]=await Promise.all([
 db.from('membership_payments').select('id,seller_id,amount,period_days,submitted_at,proof_url').eq('status','pending').order('submitted_at',{ascending:true}).limit(100),
 db.from('profiles').select('id,store_name,email,phone,seller_status,created_at,seller_registration_details(full_name,personal_address,business_name,business_type,business_address,bank_name,bank_account_number,bank_account_name)').order('created_at',{ascending:false}).limit(200)
 ]);
 const sellerIds=(sellers||[]).map(x=>x.id);const {data:storefrontRows}=sellerIds.length?await db.from('storefronts').select('id,store_slug').in('id',sellerIds):{data:[]};const slugById=new Map((storefrontRows||[]).map(x=>[x.id,x.store_slug]));const sellerRows=(sellers||[]).map(x=>({...x,store_slug:slugById.get(x.id)||null}));
 const ids=(payments||[]).map(x=>x.seller_id);const {data:profiles}=ids.length?await db.from('profiles').select('id,store_name,email').in('id',ids):{data:[]};const profileMap=new Map((profiles||[]).map(p=>[p.id,p]));const admin=createAdminClient();
 const rows=await Promise.all((payments||[]).map(async p=>{const {data}=p.proof_url?await admin.storage.from('proofs').createSignedUrl(p.proof_url,600):{data:null};const seller=profileMap.get(p.seller_id);return {...p,store_name:seller?.store_name||'Toko mitra',email:seller?.email||null,signed_url:data?.signedUrl||null};}));
 return <main className="min-h-screen bg-slate-50"><div className="mx-auto max-w-6xl px-5 py-8"><p className="text-xs font-extrabold tracking-widest text-blue-600">KEANGGOTAAN & MEMBER</p><h1 className="mt-2 text-3xl font-black">Kelola Member</h1><p className="mt-2 text-slate-600">Periksa pembayaran, lihat data toko, dan atur status akun mitra.</p><div className="mt-7"><h2 className="text-xl font-black">Daftar seluruh mitra ({sellers?.length||0})</h2>{sellersError&&<p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">Data member belum dapat dimuat.</p>}<AdminSellerActions sellers={sellerRows as any}/></div><div className="mt-10 border-t pt-8"><h2 className="text-xl font-black">Pembayaran yang menunggu verifikasi</h2>{error&&<p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Data pembayaran belum dapat dimuat.</p>}<MembershipReview rows={rows}/></div></div></main>;
}