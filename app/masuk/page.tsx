'use client';
import {FormEvent,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {createClient} from '../../lib/supabase/browser';

export default function MasukPage(){
 const router=useRouter();
 const [identifier,setIdentifier]=useState('');
 const [password,setPassword]=useState('');
 const [showPassword,setShowPassword]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');

 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setBusy(true);setError('');
  try{
   const db=createClient();
   const response=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifier,password})});
   const result=await response.json();
   if(!response.ok||!result.ok){setError(result.error||'Email/WhatsApp atau kata sandi belum sesuai.');return;}
   router.replace(result.destination||'/seller');router.refresh();
  }catch{
   setError('Layanan masuk belum siap. Coba kembali beberapa saat lagi.');
  }finally{setBusy(false);}
 }

 return <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-orange-50 px-4 py-12"><section className="w-full max-w-md rounded-3xl border border-white bg-white p-8 shadow-xl shadow-slate-200/70">
  <Link href="/" className="text-2xl font-black tracking-tight">Troli<span className="text-blue-600">Online</span><span className="text-orange-500">.</span></Link>
  <p className="mt-8 text-xs font-extrabold tracking-widest text-blue-600">SELAMAT DATANG KEMBALI</p>
  <h1 className="mt-2 text-3xl font-black tracking-tight">Masuk ke akunmu</h1>
  <p className="mt-2 leading-6 text-slate-500">Masuk menggunakan email atau nomor WhatsApp yang kamu daftarkan.</p>
  <form onSubmit={submit} className="mt-6 space-y-4">
   <label className="block text-sm font-bold">Email atau nomor WhatsApp<input className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" type="text" autoComplete="username" inputMode="text" placeholder="nama@email.com atau 081234567890" required value={identifier} onChange={e=>setIdentifier(e.target.value)}/></label>
   <div className="text-right"><Link href="/lupa-kata-sandi" className="text-sm font-semibold text-blue-700 hover:underline">Lupa kata sandi?</Link></div>
   <label className="block text-sm font-bold">Kata sandi<span className="relative mt-2 block"><input className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-16 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" type={showPassword?'text':'password'} autoComplete="current-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Sembunyikan kata sandi':'Lihat kata sandi'} className="absolute inset-y-0 right-0 px-4 text-slate-600">{showPassword?'🙈 Sembunyikan':'👁 Lihat'}</button></span></label>
   {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
   <button disabled={busy} className="w-full rounded-xl bg-blue-600 px-5 py-3.5 font-extrabold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">{busy?'Memeriksa akun...':'Masuk'}</button>
  </form>
  <div className="mt-6 space-y-2 text-sm text-slate-600"><p>Belum punya toko? <Link className="font-bold text-blue-700 hover:underline" href="/daftar">Daftar mitra</Link></p><p>Ingin belanja? <Link className="font-bold text-blue-700 hover:underline" href="/daftar-pelanggan">Daftar pelanggan</Link></p></div>
  <Link href="/" className="mt-7 inline-block text-sm font-semibold text-slate-500 hover:text-blue-700">← Kembali ke beranda</Link>
 </section></main>;
}
