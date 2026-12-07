import {redirect} from 'next/navigation';
import {createClient} from '../../../lib/supabase/server';

export const dynamic='force-dynamic';
export default async function AdminIntegrationStatusPage(){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/masuk');
 const {data:isAdmin,error}=await db.rpc('current_user_is_admin');
 if(error||!isAdmin)redirect('/seller');
 const checks=[
  {label:'Supabase Project URL',key:'NEXT_PUBLIC_SUPABASE_URL',required:true},
  {label:'Supabase Anon Key',key:'NEXT_PUBLIC_SUPABASE_ANON_KEY',required:true},
  {label:'Supabase Service Role Key',key:'SUPABASE_SERVICE_ROLE_KEY',required:true},
  {label:'Mengantar Public API Key',key:'MENGANTAR_API_KEY',required:true},
 ];
 const rows=checks.map(item=>({...item,configured:Boolean(process.env[item.key])}));
 const allConfigured=rows.every(item=>item.configured);
 return <main className="mx-auto max-w-4xl px-4 py-8">
  <p className="text-xs font-black tracking-widest text-[#e96d2d]">PENGATURAN PLATFORM</p>
  <h1 className="mt-2 text-3xl font-black text-[#14213d]">Status Integrasi</h1>
  <p className="mt-2 text-sm text-slate-600">Pemeriksaan ini hanya menampilkan apakah variabel server tersedia. Nilai API key dan rahasia tidak pernah ditampilkan.</p>
  <section className="mt-6 rounded-2xl border bg-white p-5">
   <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-black">Konfigurasi server</h2><span className={'rounded-full px-3 py-1 text-xs font-bold '+(allConfigured?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-800')}>{allConfigured?'Semua variabel tersedia':'Ada variabel yang belum tersedia'}</span></div>
   <div className="mt-4 divide-y">{rows.map(item=><div key={item.key} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-bold text-slate-800">{item.label}</p><p className="mt-1 text-xs text-slate-500">{item.key}</p></div><span className={'shrink-0 rounded-full px-3 py-1 text-xs font-bold '+(item.configured?'bg-emerald-50 text-emerald-700':'bg-red-50 text-red-700')}>{item.configured?'Tersedia':'Belum tersedia'}</span></div>)}</div>
  </section>
  <section className="mt-4 rounded-2xl border bg-white p-5"><h2 className="font-black">Catatan pemeriksaan</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-600"><li>Halaman ini memeriksa keberadaan variabel pada deployment yang sedang melayani permintaan ini.</li><li>Status tersedia tidak membuktikan bahwa API key masih valid atau layanan pihak ketiga sedang aktif.</li><li>WhatsApp OTP tetap harus diuji dengan pengiriman kode nyata karena pengaturannya berada pada provider autentikasi Supabase.</li><li>Sinkronisasi pickup, tarif, pembuatan resi, dan pelacakan Mengantar perlu diuji setelah tersedia gudang Seller yang aktif.</li></ul></section>
 </main>;
}
