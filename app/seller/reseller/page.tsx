'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase/browser';
import { isValidResellerTiers } from '../../../lib/commerce/reseller-tiers';

type Tier = { min_qty: number; price: number };
type Product = { id: string; name: string; price: number; reseller_tiers: Tier[] | null; reseller_price?: number | null; reseller_min_qty?: number | null };

const money = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n || 0);
const normalize = (value: unknown): Tier[] => Array.isArray(value) ? value.map((x) => ({ min_qty: Number(x?.min_qty), price: Number(x?.price) })).filter((x) => Number.isInteger(x.min_qty) && x.min_qty >= 2 && Number.isSafeInteger(x.price) && x.price > 0).sort((a,b) => a.min_qty-b.min_qty) : [];

export default function SellerResellerPage() {
  const [rows, setRows] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [minQty, setMinQty] = useState('3');
  const [tierPrice, setTierPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) { setError('Silakan masuk kembali.'); return; }
    const { data, error: loadError } = await db.from('products')
      .select('id,name,price,reseller_tiers,reseller_price,reseller_min_qty')
      .eq('owner_id', user.id).order('name');
    if (loadError) { setError('Daftar produk belum dapat dimuat.'); return; }
    const products = (data || []).map((p) => ({ ...p, reseller_tiers: normalize(p.reseller_tiers) })) as Product[];
    setRows(products);
    if (selected) {
      const refreshed = products.find((p) => p.id === selected.id);
      if (refreshed) { setSelected(refreshed); setTiers(refreshed.reseller_tiers || []); }
    }
  }

  useEffect(() => { void load(); }, []);

  function edit(product: Product) {
    setSelected(product);
    setTiers(normalize(product.reseller_tiers));
    setMinQty('3');
    setTierPrice('');
    setError('');
    setNotice('');
  }

  function addTier() {
    if (!selected) return;
    const q = Number(minQty);
    const p = Number(tierPrice);
    if (!Number.isInteger(q) || q < 2 || q > 100000 || !Number.isSafeInteger(p) || p < 1 || p >= selected.price) {
      setError('Jumlah minimal harus 2 atau lebih. Harga grosir harus positif dan lebih rendah dari harga normal.');
      return;
    }
    if (tiers.some((t) => t.min_qty === q)) { setError('Jumlah minimal tersebut sudah digunakan.'); return; }
    if (tiers.length >= 10) { setError('Maksimal 10 tingkat harga untuk satu produk.'); return; }
    const candidate = [...tiers, { min_qty: q, price: p }].sort((a,b) => a.min_qty-b.min_qty);
    if (!isValidResellerTiers(candidate, selected.price)) { setError('Harga per pcs harus semakin murah ketika jumlah minimal pembelian meningkat.'); return; }
    setTiers(candidate);
    setMinQty('3');
    setTierPrice('');
    setError('');
  }

  async function save() {
    if (!selected) return;
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) { setError('Silakan masuk kembali.'); return; }
    if (!isValidResellerTiers(tiers, selected.price)) {
      setError('Periksa kembali jumlah minimal dan harga setiap tingkat.'); return;
    }
    setBusy(true); setError(''); setNotice('');
    const { error: saveError } = await db.from('products').update({ reseller_tiers: tiers }).eq('id', selected.id).eq('owner_id', user.id);
    setBusy(false);
    if (saveError) { setError('Harga grosir belum berhasil disimpan.'); return; }
    setNotice('Harga grosir berhasil disimpan dan akan dihitung saat pembeli memenuhi jumlah minimal.');
    await load();
  }

  return <main className="min-h-screen bg-slate-50">
    <header className="border-b bg-white"><div className="mx-auto max-w-5xl px-5 py-4"><Link href="/seller" className="font-black">← Dashboard Mitra</Link></div></header>
    <div className="mx-auto max-w-5xl px-5 py-8">
      <p className="text-xs font-extrabold tracking-widest text-blue-700">PENGELOLAAN TOKO</p>
      <h1 className="mt-2 text-3xl font-black">Harga Grosir</h1>
      <p className="mt-2 max-w-2xl text-slate-600">Atur harga khusus berdasarkan jumlah pembelian. Pembeli otomatis mendapat harga tingkat tertinggi yang memenuhi jumlah minimal.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="text-xl font-black">Pilih produk</h2>
          <div className="mt-3 divide-y">{rows.map((p) => <button key={p.id} onClick={() => edit(p)} className={'flex w-full items-center justify-between gap-3 py-4 text-left '+(selected?.id===p.id?'text-blue-700':'')}>
            <span><b>{p.name}</b><span className="block text-sm text-slate-500">{money(p.price)} · {(p.reseller_tiers||[]).length} tingkat grosir</span></span><span className="font-bold">Atur →</span>
          </button>)}
          {!rows.length && <p className="py-6 text-sm text-slate-500">Belum ada produk. Tambahkan produk terlebih dahulu.</p>}</div>
        </section>
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="text-xl font-black">Tingkat harga grosir</h2>
          {!selected ? <p className="mt-4 text-sm text-slate-500">Pilih produk untuk mengatur harga grosir.</p> : <>
            <p className="mt-1 text-sm text-slate-500">{selected.name} · Harga normal {money(selected.price)}</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-sm font-bold">Minimal beli<input type="number" min="2" max="100000" value={minQty} onChange={(e)=>setMinQty(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/></label>
              <label className="text-sm font-bold">Harga per produk (Rp)<input type="number" min="1" max={selected.price-1} value={tierPrice} onChange={(e)=>setTierPrice(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/></label>
            </div>
            <button type="button" onClick={addTier} className="mt-3 w-full rounded-xl border px-4 py-3 font-bold">Tambah tingkat harga</button>
            <div className="mt-4 divide-y">{tiers.map((t) => <div key={t.min_qty} className="flex items-center justify-between gap-3 py-3"><div><b>Beli {t.min_qty} atau lebih</b><p className="text-sm text-slate-500">{money(t.price)} per produk</p></div><button type="button" onClick={()=>setTiers(tiers.filter((x)=>x.min_qty!==t.min_qty))} className="rounded-lg border px-3 py-2 text-sm font-bold">Hapus</button></div>)}
            {!tiers.length && <p className="py-4 text-sm text-slate-500">Belum ada harga grosir untuk produk ini.</p>}</div>
            <button disabled={busy} onClick={save} className="mt-5 w-full rounded-xl bg-blue-600 px-4 py-3 font-bold text-white disabled:opacity-60">{busy?'Menyimpan...':'Simpan harga grosir'}</button>
          </>}
        </section>
      </div>
    </div>
  </main>;
}
