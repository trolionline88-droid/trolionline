'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/browser';

export default function MasukPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const db = createClient();
      const { data, error: signInError } = await db.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError || !data.user) {
        setError('Email atau kata sandi belum sesuai. Periksa kembali lalu coba lagi.');
        return;
      }

      const { data: isAdmin, error: roleError } = await db.rpc('current_user_is_admin');
      if (!roleError && isAdmin === true) {
        router.replace('/admin');
        router.refresh();
        return;
      }

      const { data: sellerProfile, error: profileError } = await db
        .from('profiles')
        .select('id')
        .eq('id', data.user.id)
        .maybeSingle();

      if (!profileError && sellerProfile) {
        router.replace('/seller');
      } else {
        router.replace('/akun');
      }
      router.refresh();
    } catch {
      setError('Layanan masuk belum siap. Coba kembali beberapa saat lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-orange-50 px-4 py-12">
      <section className="w-full max-w-md rounded-3xl border border-white bg-white p-8 shadow-xl shadow-slate-200/70">
        <Link href="/" className="text-2xl font-black tracking-tight">
          Troli<span className="text-blue-600">Online</span><span className="text-orange-500">.</span>
        </Link>
        <p className="mt-8 text-xs font-extrabold tracking-widest text-blue-600">SELAMAT DATANG KEMBALI</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">Masuk ke akunmu</h1>
        <p className="mt-2 leading-6 text-slate-500">Lanjutkan mengelola toko atau melihat pesananmu.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-sm font-bold">
            Email
            <input
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label className="block text-sm font-bold">
            Kata sandi
            <input
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              type="password"
              autoComplete="current-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button
            disabled={busy}
            className="w-full rounded-xl bg-blue-600 px-5 py-3.5 font-extrabold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Memeriksa akun...' : 'Masuk'}
          </button>
        </form>
        <div className="mt-6 space-y-2 text-sm text-slate-600">
          <p>Belum punya toko? <Link className="font-bold text-blue-700 hover:underline" href="/daftar">Daftar mitra</Link></p>
          <p>Ingin belanja? <Link className="font-bold text-blue-700 hover:underline" href="/daftar-pelanggan">Daftar pelanggan</Link></p>
        </div>
        <Link href="/" className="mt-7 inline-block text-sm font-semibold text-slate-500 hover:text-blue-700">← Kembali ke beranda</Link>
      </section>
    </main>
  );
}
