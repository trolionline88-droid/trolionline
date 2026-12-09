import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '../../lib/supabase/server';

export const dynamic='force-dynamic';

export default async function RegistrationStatusPage(){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/masuk');
 const {data:profile}=await db.from('profiles').select('store_name,seller_status,seller_review_note,seller_submitted_at').eq('id',user.id).maybeSingle();
 if(!profile)redirect('/masuk');
 if(!['submitted','under_review','revision_required','rejected','draft'].includes(profile.seller_status||''))redirect('/seller');
 const status=profile.seller_status;
 const title=status==='rejected'?'Pendaftaran belum dapat diterima':status==='revision_required'?'Pendaftaran perlu diperbaiki':'Pendaftaran sedang diperiksa';
 const description=status==='rejected'?'Pendaftaran toko kamu belum dapat kami terima. Hubungi Super Admin untuk mengetahui langkah berikutnya.':status==='revision_required'?'Ada data pendaftaran yang perlu dilengkapi atau diperbaiki. Periksa catatan dari Super Admin.':'Terima kasih sudah mendaftar. Tim TROLIONLINE akan memeriksa data usaha dan toko sebelum akun seller diaktifkan.';
 return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10"><section className="w-full max-w-xl rounded-3xl border bg-white p-7 shadow-sm sm:p-9"><Link href="/" className="text-2xl font-black text-slate-900">Troli<span className="text-blue-600">Online</span></Link><div className="mt-8 rounded-2xl bg-amber-50 p-5"><p className="text-xs font-extrabold tracking-widest text-amber-800">STATUS PENDAFTARAN</p><h1 className="mt-2 text-2xl font-black text-slate-900">{title}</h1><p className="mt-3 text-sm leading-6 text-slate-700">{description}</p>{profile.seller_review_note&&<div className="mt-4 rounded-xl border border-amber-200 bg-white p-4"><b className="text-sm">Catatan dari Super Admin</b><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{profile.seller_review_note}</p></div>}</div><p className="mt-5 text-sm text-slate-600">Nama toko: <b>{profile.store_name||'Toko kamu'}</b></p><p className="mt-2 text-sm leading-6 text-slate-500">Fitur pengelolaan toko akan terbuka setelah pendaftaran disetujui. Kamu tidak perlu mendaftar ulang.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/masuk" className="rounded-xl border px-4 py-3 text-sm font-bold text-slate-700">Kembali ke masuk</Link><Link href="/" className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white">Kembali ke beranda</Link></div></section></main>;
}
