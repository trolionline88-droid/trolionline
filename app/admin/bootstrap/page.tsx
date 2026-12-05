import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import BootstrapButton from './BootstrapButton';

export const dynamic = 'force-dynamic';

export default async function BootstrapAdminPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/masuk');
  return <main className="min-h-screen bg-slate-50 px-4 py-12">
    <section className="mx-auto max-w-xl rounded-3xl border bg-white p-7 shadow-sm">
      <Link href="/" className="font-black">TroliOnline</Link>
      <p className="mt-8 text-xs font-extrabold tracking-widest text-blue-700">AKTIVASI PEMILIK PLATFORM</p>
      <h1 className="mt-2 text-3xl font-black">Super Admin pertama</h1>
      <p className="mt-3 text-sm text-slate-600">Akun yang masuk harus memakai email pemilik yang sudah dikonfirmasi. Aktivasi hanya berhasil sekali dan tidak dapat digunakan untuk menambah admin berikutnya.</p>
      <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm"><b>Email masuk:</b> {user.email || 'Tidak tersedia'}</p>
      <BootstrapButton />
      <p className="mt-5 text-sm text-slate-500">Jika aktivasi berhasil, keluar lalu masuk kembali untuk membuka dashboard Super Admin.</p>
    </section>
  </main>;
}
