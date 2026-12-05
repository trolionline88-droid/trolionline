import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase/server';
import DiagnosticsClient from './DiagnosticsClient';

export const dynamic = 'force-dynamic';

export default async function AdminDiagnosticsPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/masuk');
  const { data: isAdmin, error } = await db.rpc('current_user_is_admin');
  if (error || !isAdmin) redirect('/seller');
  return <main className="min-h-screen bg-slate-50 px-4 py-8">
    <div className="mx-auto max-w-3xl">
      <Link href="/admin" className="font-bold">← Dashboard Super Admin</Link>
      <h1 className="mt-5 text-3xl font-black">Pemeriksaan konfigurasi layanan</h1>
      <p className="mt-2 text-sm text-slate-600">Pemeriksaan ini hanya menampilkan status tersedia/tidak tersedia. Nilai kunci rahasia tidak pernah ditampilkan.</p>
      <DiagnosticsClient />
    </div>
  </main>;
}
