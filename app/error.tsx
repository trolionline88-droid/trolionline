'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function ErrorPage({error,reset}:{error:Error & {digest?:string};reset:()=>void}) {
  useEffect(()=>{console.error('Application page error:',error);},[error]);
  return <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 via-white to-orange-50 px-5 py-12">
    <section className="w-full max-w-lg rounded-3xl border border-white bg-white p-9 text-center shadow-xl shadow-slate-200/70">
      <div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-orange-100 text-4xl">🛠️</div>
      <p className="mt-7 text-xs font-black tracking-[.2em] text-orange-600">TERJADI KENDALA</p>
      <h1 className="mt-3 text-3xl font-black">Halaman belum dapat ditampilkan</h1>
      <p className="mt-3 leading-7 text-slate-600">Ada gangguan saat menyiapkan halaman. Coba muat ulang. Jika kendala berlanjut, silakan kembali beberapa saat lagi.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3"><button onClick={()=>reset()} className="rounded-xl bg-blue-600 px-5 py-3 font-extrabold text-white">Coba Lagi</button><Link href="/" className="rounded-xl border px-5 py-3 font-bold text-slate-700">Kembali ke Beranda</Link></div>
    </section>
  </main>;
}
