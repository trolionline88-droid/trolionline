'use client';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/browser';

export default function MasukPage(){
 const router=useRouter(); const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError('');
  try {const db=createClient();const {data,error}=await db.auth.signInWithPassword({email:email.trim(),password});if(error||!data.user){setError('Email atau kata sandi belum sesuai.');return;}const {data:profile}=await db.from('profiles').select('id').eq('id',data.user.id).maybeSingle();router.replace(profile?'/seller':'/akun');router.refresh();}
  catch {setError('Layanan masuk belum siap. Coba kembali beberapa saat lagi.');}
  finally {setBusy(false);}
 }
 return <main className="min-h-screen bg-slate-50 px-4 py-12"><section className="mx-auto max-w-md rounded-3xl border bg-white p-8 shadow-sm"><Link href="/" className="text-2xl font-black">Troli<span className="text-blue-600">Online</span></Link><p className="mt-8 text-xs font-extrabold tracking-widest text-blue-600">SELAMAT DATANG</p><h1 className="mt-2 text-3xl font-black">Masuk ke akunmu</h1><p className="mt-2 text-slate-500">Kelola toko dan pesananmu.</p><form onSubmit={submit} className="mt-7 space-y-4"><label className="block text-sm font-bold">Email<input className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="block text-sm font-bold">Kata sandi<input className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" type="password" autoComplete="current-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label>{error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button disabled={busy} className="w-full rounded-xl bg-blue-600 px-5 py-3 font-extrabold text-white disabled:opacity-60">{busy?'Memeriksa...':'Masuk'}</button></form><p className="mt-6 text-sm text-slate-600">Belum punya toko? <Link className="font-bold text-blue-700" href="/daftar">Daftar mitra</Link><br/>Ingin belanja? <Link className="font-bold text-blue-700" href="/daftar-pelanggan">Daftar pelanggan</Link></p><Link href="/" className="mt-5 inline-block text-sm text-slate-500">← Kembali ke beranda</Link></section></main>;
}