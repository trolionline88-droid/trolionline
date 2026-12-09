'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/browser';
import { assertPasswordNotBreached, PasswordCheckError } from '../../lib/security/password-check';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    createClient().auth.getSession().then(({ data }) => {
      if (active) setReady(Boolean(data.session));
    });
    const { data: listener } = createClient().auth.onAuthStateChange((event, session) => {
      if (active && (event === 'PASSWORD_RECOVERY' || session)) setReady(true);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (password.length < 8) { setError('Kata sandi minimal 8 karakter.'); return; }
    if (password !== confirm) { setError('Konfirmasi kata sandi belum sama.'); return; }
    setBusy(true);
    try {
      await assertPasswordNotBreached(password);
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      router.replace('/masuk?reset=berhasil');
    } catch (caught) {
      setError(caught instanceof PasswordCheckError ? caught.message : 'Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru lalu coba kembali.');
    } finally { setBusy(false); }
  }

  return <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-orange-50 px-4 py-12"><section className="w-full max-w-md rounded-3xl border border-white bg-white p-8 shadow-xl shadow-slate-200/70">
    <Link href="/" className="text-2xl font-black tracking-tight">Troli<span className="text-blue-600">Online</span><span className="text-orange-500">.</span></Link>
    <p className="mt-8 text-xs font-extrabold tracking-widest text-blue-600">PEMULIHAN AKUN</p><h1 className="mt-2 text-3xl font-black tracking-tight">Buat kata sandi baru</h1>
    {!ready ? <div className="mt-5 space-y-3"><p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Sesi pemulihan belum ditemukan. Buka halaman ini melalui tautan terbaru yang dikirim ke email Anda.</p><Link href="/lupa-kata-sandi" className="inline-block font-bold text-blue-700">Minta tautan baru</Link></div> :
      <form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-sm font-bold">Kata sandi baru<input className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <label className="block text-sm font-bold">Ulangi kata sandi<input className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-blue-600 px-5 py-3.5 font-extrabold text-white disabled:opacity-60">{busy?'Menyimpan...':'Simpan kata sandi baru'}</button></form>}
    <Link href="/masuk" className="mt-7 inline-block text-sm font-semibold text-slate-500 hover:text-blue-700">← Kembali ke halaman masuk</Link>
  </section></main>;
}
