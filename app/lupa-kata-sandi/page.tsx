'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/browser';

export default function LupaKataSandiPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const siteUrl = 'https://trolionline.vercel.app';
      const redirectTo = `${siteUrl}/auth/callback?next=/reset-password`;
      const { error: resetError } = await createClient().auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (resetError) throw resetError;
      setMessage('Jika email terdaftar, tautan untuk membuat kata sandi baru akan dikirim. Periksa kotak masuk dan folder spam.');
    } catch (caught) {
      console.error('Password recovery request failed:', caught);
      const authError = caught as { code?: string; status?: number; message?: string };
      if (authError.code === 'redirect_to_not_allowed' || authError.message?.toLowerCase().includes('redirect')) {
        setError('Alamat pemulihan belum diizinkan di pengaturan keamanan. Silakan hubungi pengelola.');
      } else if (authError.status === 429) {
        setError('Terlalu banyak permintaan. Tunggu beberapa menit sebelum mencoba kembali.');
      } else {
        setError('Permintaan pemulihan gagal dikirim. Silakan coba kembali beberapa saat lagi.');
      }
    } finally {
      setBusy(false);
    }
  }

  return <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-orange-50 px-4 py-12"><section className="w-full max-w-md rounded-3xl border border-white bg-white p-8 shadow-xl shadow-slate-200/70">
    <Link href="/" className="text-2xl font-black tracking-tight">Troli<span className="text-blue-600">Online</span><span className="text-orange-500">.</span></Link>
    <p className="mt-8 text-xs font-extrabold tracking-widest text-blue-600">BANTUAN AKUN</p><h1 className="mt-2 text-3xl font-black tracking-tight">Lupa kata sandi?</h1>
    <p className="mt-2 leading-6 text-slate-500">Masukkan email akun. Kami akan mengirim tautan untuk membuat kata sandi baru.</p>
    <form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-sm font-bold">Email<input className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@email.com"/></label>
      {message && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-blue-600 px-5 py-3.5 font-extrabold text-white disabled:opacity-60">{busy?'Mengirim tautan...':'Kirim tautan pemulihan'}</button>
    </form><Link href="/masuk" className="mt-7 inline-block text-sm font-semibold text-slate-500 hover:text-blue-700">← Kembali ke halaman masuk</Link>
  </section></main>;
}
