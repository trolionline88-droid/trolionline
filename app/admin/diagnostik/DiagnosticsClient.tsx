'use client';
import { useEffect, useState } from 'react';

type Report = {
  checkedAt: string;
  environment: Record<string, boolean>;
  connectivity: Record<string, boolean>;
  coreReady: boolean;\n  shippingReady: boolean;\n  readyForProduction: boolean;
};

const labels: Record<string, string> = {
  supabaseUrl: 'Alamat Supabase',
  supabaseAnonKey: 'Kunci publik Supabase',
  serviceRoleKeyServerOnly: 'Kunci server privat (server-only)',
  siteUrl: 'Alamat utama website',
  mengantarApiKey: 'API Key Mengantar',\n  mengantarMerchantId: 'ID merchant Mengantar',
  mengantarWebhookSecret: 'Secret webhook Mengantar',
  serviceRoleConnection: 'Koneksi server ke database',
  publicSettingsReadable: 'Koneksi publik ke pengaturan platform'
};

export default function DiagnosticsClient() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  async function load() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/admin/diagnostics', { cache: 'no-store' });
      if (!response.ok) throw new Error('Pemeriksaan tidak dapat dilakukan. Pastikan akun Super Admin aktif.');
      setReport(await response.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Pemeriksaan belum berhasil.');
    } finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);
  return <section className="mt-6 rounded-2xl border bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-extrabold">Status konfigurasi</h2>
      <button onClick={() => void load()} disabled={busy} className="rounded-xl border px-4 py-2 text-sm font-bold">Periksa ulang</button>
    </div>
    {busy && <p className="mt-4 text-sm text-slate-500">Sedang memeriksa...</p>}
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {report && <>
      <div className="mt-4 space-y-2">
        {Object.entries({ ...report.environment, ...report.connectivity }).map(([key, ok]) => <div key={key} className="flex items-center justify-between gap-3 border-b py-2 text-sm">
          <span>{labels[key] || key}</span><b className={ok ? 'text-green-700' : 'text-red-700'}>{ok ? 'Tersedia' : 'Belum tersedia'}</b>
        </div>)}
      </div>
      <p className="mt-4 text-xs text-slate-500">Diperiksa: {new Date(report.checkedAt).toLocaleString('id-ID')}</p>
      <p className={report.readyForProduction ? 'mt-3 rounded-xl bg-green-50 p-3 text-sm font-bold text-green-800' : 'mt-3 rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-800'}>
        {report.coreReady ? 'Konfigurasi inti platform tersedia.' : 'Konfigurasi inti platform masih perlu dilengkapi.'}
      </p>
    </>}
  </section>;
}
