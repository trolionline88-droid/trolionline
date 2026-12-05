'use client';
import { useState } from 'react';

export default function PaymentProofForm({ code, token }: { code: string; token: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) return;
    setBusy(true); setMessage('');
    const data = new FormData();
    data.set('token', token); data.set('proof', file); data.set('note', note);
    try {
      const response = await fetch('/api/pesanan/' + encodeURIComponent(code) + '/bukti', { method: 'POST', body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Bukti transfer belum berhasil dikirim.');
      setSuccess(true); setMessage(result.message || 'Bukti transfer berhasil dikirim.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Terjadi kendala. Silakan coba kembali.');
    } finally { setBusy(false); }
  }

  if (success) return <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800" role="status">{message}</div>;
  return <form onSubmit={submit} className="mt-5 space-y-3">
    <label className="block text-sm font-bold">Bukti transfer (JPG, PNG, WEBP, atau PDF; maksimal 5 MB)
      <input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} className="mt-2 block w-full rounded-xl border p-3 text-sm" />
    </label>
    <label className="block text-sm font-bold">Catatan (opsional)
      <textarea value={note} onChange={e => setNote(e.target.value)} maxLength={500} rows={2} className="mt-2 w-full rounded-xl border p-3 text-sm font-normal" placeholder="Contoh: transfer dari rekening atas nama ..." />
    </label>
    {message && <p className="text-sm text-red-700" role="alert">{message}</p>}
    <button disabled={!file || busy} className="w-full rounded-xl bg-blue-600 px-4 py-3 font-bold text-white disabled:opacity-50">{busy ? 'Mengirim bukti...' : 'Kirim bukti transfer'}</button>
  </form>;
}
