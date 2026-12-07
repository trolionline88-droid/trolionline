'use client';

import { useEffect, useState } from 'react';

export type AddressRegion = {
  id: string;
  province: string;
  city: string;
  cityRaw: string;
  district: string;
  village: string;
  postalCode: string;
  destinationCode: string;
  originCode: string;
  label: string;
};

type Props = {
  value: AddressRegion | null;
  onChange: (value: AddressRegion | null) => void;
  required?: boolean;
  className?: string;
};

export default function MengantarAddressPicker({ value, onChange, required = false, className = '' }: Props) {
  const [keyword, setKeyword] = useState(value?.label || '');
  const [results, setResults] = useState<AddressRegion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (value?.label) setKeyword(value.label);
  }, [value?.label]);

  useEffect(() => {
    const query = keyword.trim();
    if (query.length < 3 || value?.label === query) {
      setResults([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const response = await fetch('/api/alamat/search?keyword=' + encodeURIComponent(query), {
          signal: controller.signal,
          cache: 'no-store',
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Pencarian wilayah gagal.');
        setResults(Array.isArray(payload.data) ? payload.data : []);
        setOpen(true);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Pencarian wilayah gagal.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [keyword, value?.label]);

  const field = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-normal';
  return <div className={className}>
    <label className="block text-sm font-bold">Cari provinsi, kota, kecamatan, kelurahan, atau kode pos
      <input required={required} value={keyword} onChange={(event) => {
        setKeyword(event.target.value);
        onChange(null);
      }} onFocus={() => setOpen(true)} placeholder="Ketik nama wilayah atau kode pos..." className={field} autoComplete="off" />
    </label>
    {loading && <p className="mt-1 text-xs text-slate-500">Mencari data wilayah...</p>}
    {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    {open && results.length > 0 && <div className="mt-1 max-h-56 overflow-y-auto rounded-xl border bg-white shadow-lg">
      {results.map((item) => <button type="button" key={item.id} onClick={() => {
        onChange(item);
        setKeyword(item.label);
        setResults([]);
        setOpen(false);
      }} className="block w-full border-b px-3 py-3 text-left text-sm last:border-0 hover:bg-slate-50">
        {item.label}
      </button>)}
    </div>}
    {open && !loading && keyword.trim().length >= 3 && results.length === 0 && !error && <p className="mt-1 text-xs text-slate-500">Belum ada wilayah yang cocok. Coba kata kunci lain.</p>}
    {value && <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-3">
      <p><span className="text-slate-500">Provinsi</span><br/><b>{value.province}</b></p>
      <p><span className="text-slate-500">Kota/Kabupaten</span><br/><b>{value.city}</b></p>
      <p><span className="text-slate-500">Kecamatan</span><br/><b>{value.district}</b></p>
      <p><span className="text-slate-500">Kelurahan/Desa</span><br/><b>{value.village}</b></p>
      <p><span className="text-slate-500">Kode pos</span><br/><b>{value.postalCode}</b></p>
    </div>}
  </div>;
}
