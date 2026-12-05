'use client';
import { useState } from 'react';

export default function BootstrapButton() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function activate() {
    setBusy(true); setMessage(''); setError('');
    try {
      const response = await fetch('/api/admin/bootstrap', { method: 'POST' });
      const body = await response.json();
      if (!response.ok) { setError(body.error || 'Aktivasi belum berhasil.'); return; }
      setMessage(body.message || 'Super Admin berhasil diaktifkan.');
    } catch {
      setError('Layanan aktivasi belum dapat dihubungi.');
    } finally { setBusy(false); }
  }
  return <div className="mt-6 space-y-3">
    <button onClick={activate} disabled={busy} className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white disabled:opacity-60">
      {busy ? 'Memeriksa dan mengaktifkan...' : 'Aktifkan Super Admin pertama'}
    </button>
    {message && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
  </div>;
}
