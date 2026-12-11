'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase/browser';

type Product = { id: string; name: string; price: number };
type Promo = { id: string; name: string; kind: string; code: string | null; discount_type: string; discount_value: number; minimum_order: number; max_discount: number | null; is_active: boolean; starts_at: string | null; ends_at: string | null; product_ids: string[] | null; flash_start: string | null; flash_end: string | null; flash_stock: number | null };
const money = (n:number) => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);

export default function SellerPromoPage() {
  const [products,setProducts]=useState<Product[]>([]);
  const [promos,setPromos]=useState<Promo[]>([]);
  const [kind,setKind]=useState<'kupon'|'diskon'|'flash_sale'>('kupon');
  const [name,setName]=useState('');
  const [code,setCode]=useState('');
  const [discountType,setDiscountType]=useState<'percent'|'fixed'>('percent');
  const [discountValue,setDiscountValue]=useState('10');
  const [minimumOrder,setMinimumOrder]=useState('0');
  const [maxDiscount,setMaxDiscount]=useState('');
  const [selectedProducts,setSelectedProducts]=useState<string[]>([]);
  const [startsAt,setStartsAt]=useState('');
  const [endsAt,setEndsAt]=useState('');
  const [flashStock,setFlashStock]=useState('10');
  const [busy,setBusy]=useState(false);
  const [editingId,setEditingId]=useState<string|null>(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  async function load(){
    const db=createClient();const {data:{user}}=await db.auth.getUser();
    if(!user){setError('Silakan masuk kembali.');return;}
    const [p,m]=await Promise.all([
      db.from('products').select('id,name,price').eq('owner_id',user.id).order('name'),
      db.from('promos').select('id,name,kind,code,discount_type,discount_value,minimum_order,max_discount,is_active,starts_at,ends_at,product_ids,flash_start,flash_end,flash_stock').eq('owner_id',user.id).order('created_at',{ascending:false})
    ]);
    if(p.error||m.error){setError('Data promo belum dapat dimuat. Periksa akses toko.');return;}
    setProducts((p.data||[]) as Product[]);setPromos((m.data||[]) as Promo[]);
  }
  useEffect(()=>{void load();},[]);

  function toggleProduct(id:string){setSelectedProducts((old)=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);}

  function resetForm(){
    setEditingId(null);setKind('kupon');setName('');setCode('');setDiscountType('percent');setDiscountValue('10');setMinimumOrder('0');setMaxDiscount('');setSelectedProducts([]);setStartsAt('');setEndsAt('');setFlashStock('10');
  }

  async function save(e:React.FormEvent){
    e.preventDefault();const value=Number(discountValue);const min=Number(minimumOrder);const cap=maxDiscount===''?null:Number(maxDiscount);
    const normalizedCode=code.trim().toUpperCase();
    if(!name.trim()||name.trim().length>100||!Number.isSafeInteger(value)||value<1||(discountType==='percent'&&value>100)||!Number.isSafeInteger(min)||min<0||(cap!==null&&(!Number.isSafeInteger(cap)||cap<1))){setError('Periksa nama dan nilai promo. Persentase maksimal 100%.');return;}
    if(kind==='kupon'&&!/^[A-Z0-9_-]{3,32}$/.test(normalizedCode)){setError('Kode kupon harus 3–32 karakter, hanya huruf, angka, garis bawah, atau tanda hubung.');return;}
    if(kind!=='kupon'&&!selectedProducts.length){setError('Pilih minimal satu produk untuk promo.');return;}
    const flashQuantity=Number(flashStock);
    if(kind==='flash_sale'&&(!startsAt||!endsAt||new Date(endsAt)<=new Date(startsAt)||!Number.isSafeInteger(flashQuantity)||flashQuantity<1||flashQuantity>1000000)){setError('Promo kilat wajib memiliki jadwal yang benar dan batas stok 1 sampai 1.000.000 unit.');return;}
    if(startsAt&&endsAt&&new Date(endsAt)<=new Date(startsAt)){setError('Waktu berakhir harus setelah waktu mulai.');return;}
    const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){setError('Silakan masuk kembali.');return;}
    setBusy(true);setError('');setNotice('');
    const payload={
      owner_id:user.id,kind,name:name.trim(),code:kind==='kupon'?normalizedCode:null,
      product_ids:kind!=='kupon'?selectedProducts:[],product_source:'toko',
      discount_type:discountType,discount_value:value,minimum_order:kind==='kupon'?min:0,
      max_discount:cap,starts_at:kind==='flash_sale'||!startsAt?null:new Date(startsAt).toISOString(),
      ends_at:kind==='flash_sale'||!endsAt?null:new Date(endsAt).toISOString(),
      flash_start:kind==='flash_sale'?new Date(startsAt).toISOString():null,
      flash_end:kind==='flash_sale'?new Date(endsAt).toISOString():null,
      flash_stock:kind==='flash_sale'?flashQuantity:null
    };
    const result=editingId
      ? await db.from('promos').update(payload).eq('id',editingId).eq('owner_id',user.id)
      : await db.from('promos').insert({...payload,is_active:true});
    const saveError=result.error;
    setBusy(false);
    if(saveError){setError(saveError.code==='23505'?'Kode kupon sudah digunakan di tokomu.':'Promo belum berhasil disimpan. Periksa data dan izin toko.');return;}
    setName('');setCode('');setDiscountValue('10');setMinimumOrder('0');setMaxDiscount('');setSelectedProducts([]);setStartsAt('');setEndsAt('');setFlashStock('10');
    setNotice(editingId?'Perubahan promo berhasil disimpan.':'Promo berhasil disimpan. Nilai promo akan divalidasi kembali saat checkout.');setEditingId(null);await load();
  }

  function edit(promo:Promo){
    setEditingId(promo.id);setKind(promo.kind as 'kupon'|'diskon'|'flash_sale');setName(promo.name);setCode(promo.code||'');
    setDiscountType(promo.discount_type as 'percent'|'fixed');setDiscountValue(String(promo.discount_value));setMinimumOrder(String(promo.minimum_order||0));setMaxDiscount(promo.max_discount==null?'':String(promo.max_discount));setSelectedProducts(promo.product_ids||[]);
    const start=promo.flash_start||promo.starts_at;const end=promo.flash_end||promo.ends_at;
    setStartsAt(start?new Date(start).toISOString().slice(0,16):'');setEndsAt(end?new Date(end).toISOString().slice(0,16):'');setFlashStock(String(promo.flash_stock||10));setError('');setNotice('Mode ubah promo: perbarui isian lalu simpan.');
    if(typeof window!=='undefined')window.scrollTo({top:0,behavior:'smooth'});
  }

  async function toggle(promo:Promo){
    const nextActive=!promo.is_active;
    const action=nextActive?'mengaktifkan kembali':'menonaktifkan';
    if(!window.confirm(`Yakin ingin ${action} promo “${promo.name}”?`))return;
    const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){setError('Silakan masuk kembali.');return;}
    const {error:updateError}=await db.from('promos').update({is_active:!promo.is_active}).eq('id',promo.id).eq('owner_id',user.id);
    if(updateError){setError('Status promo belum berhasil diubah.');return;}
    setNotice(promo.is_active?'Promo dinonaktifkan.':'Promo diaktifkan kembali.');await load();
  }

  return <main className="min-h-screen bg-slate-50"><header className="border-b bg-white"><div className="mx-auto max-w-5xl px-5 py-4"><Link href="/seller" className="font-black">← Dashboard Mitra</Link></div></header>
    <div className="mx-auto max-w-5xl px-5 py-8"><p className="text-xs font-extrabold tracking-widest text-blue-700">PROMO TOKO</p><h1 className="mt-2 text-3xl font-black">Diskon, Kupon, dan Promo Kilat</h1><p className="mt-2 max-w-2xl text-slate-600">Buat diskon produk, kupon, atau promo kilat dengan batas stok. Harga dan kuota diperiksa ulang oleh server saat pembeli memesan.</p>
      {error&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-black">Buat promo baru</h2>
          <form onSubmit={save} className="mt-4 space-y-3">
            <label className="block text-sm font-bold">Jenis promo<select value={kind} onChange={e=>setKind(e.target.value as 'kupon'|'diskon'|'flash_sale')} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"><option value="kupon">Kupon kode</option><option value="diskon">Diskon produk otomatis</option><option value="flash_sale">Promo kilat / Flash Sale</option></select></label>
            <label className="block text-sm font-bold">Nama promo<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/></label>
            {kind==='kupon'&&<label className="block text-sm font-bold">Kode kupon<input required maxLength={32} value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="HEMAT10" className="mt-1 w-full rounded-xl border px-3 py-3 uppercase font-normal"/></label>}
            <div className="grid grid-cols-2 gap-3"><label className="block text-sm font-bold">Potongan<select value={discountType} onChange={e=>setDiscountType(e.target.value as 'percent'|'fixed')} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"><option value="percent">Persentase (%)</option><option value="fixed">Nominal (Rp)</option></select></label><label className="block text-sm font-bold">Nilai<input required type="number" min="1" max={discountType==='percent'?100:undefined} step="1" value={discountValue} onChange={e=>setDiscountValue(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/></label></div>
            {kind==='flash_sale'&&<label className="block text-sm font-bold">Batas stok promo (unit)<input required type="number" min="1" max="1000000" step="1" value={flashStock} onChange={e=>setFlashStock(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/><span className="mt-1 block text-xs font-normal text-slate-500">Stok promo dikunci saat checkout dan kembali tersedia jika pesanan kedaluwarsa atau dibatalkan.</span></label>}
            {kind==='kupon'&&<div className="grid grid-cols-2 gap-3"><label className="block text-sm font-bold">Minimal belanja (Rp)<input type="number" min="0" value={minimumOrder} onChange={e=>setMinimumOrder(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/></label><label className="block text-sm font-bold">Maksimal potongan (Rp)<input type="number" min="1" value={maxDiscount} onChange={e=>setMaxDiscount(e.target.value)} placeholder="Opsional" className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/></label></div>}
            <div className="grid grid-cols-2 gap-3"><label className="block text-sm font-bold">{kind==='flash_sale'?'Mulai promo kilat':'Mulai (opsional)'}<input type="datetime-local" required={kind==='flash_sale'} value={startsAt} onChange={e=>setStartsAt(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/></label><label className="block text-sm font-bold">{kind==='flash_sale'?'Berakhir promo kilat':'Berakhir (opsional)'}<input type="datetime-local" required={kind==='flash_sale'} value={endsAt} onChange={e=>setEndsAt(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/></label></div>
            {kind!=='kupon'&&<div><p className="mb-2 text-sm font-bold">Pilih produk yang mendapat promo</p><div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border p-3">{products.map(p=><label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selectedProducts.includes(p.id)} onChange={()=>toggleProduct(p.id)}/><span className="flex-1">{p.name}</span><span className="text-slate-500">{money(p.price)}</span></label>)}{!products.length&&<p className="text-sm text-slate-500">Tambahkan produk terlebih dahulu.</p>}</div></div>}
            <button disabled={busy} className="w-full rounded-xl bg-blue-600 px-4 py-3 font-bold text-white disabled:opacity-60">{busy?'Menyimpan...':editingId?'Simpan perubahan':'Simpan promo'}</button>{editingId&&<button type="button" onClick={()=>{resetForm();setNotice('Perubahan dibatalkan.');}} className="w-full rounded-xl border px-4 py-3 font-bold">Batalkan perubahan</button>}
          </form>
        </section>
        <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-black">Promo tokomu</h2><div className="mt-3 space-y-3">{promos.map(p=><article key={p.id} className="rounded-xl border p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-extrabold">{p.name}</p><p className="mt-1 text-sm text-slate-500">{p.kind==='kupon'?'Kupon':p.kind==='flash_sale'?'Promo kilat':'Diskon produk'} · {p.discount_type==='percent'?p.discount_value+'%':money(p.discount_value)}</p>{p.code&&<p className="mt-1 font-mono text-sm font-bold">{p.code}</p>}{p.kind==='flash_sale'&&<p className="mt-1 text-xs text-slate-500">Batas {p.flash_stock} unit · {p.flash_start?new Date(p.flash_start).toLocaleString('id-ID'):''} – {p.flash_end?new Date(p.flash_end).toLocaleString('id-ID'):''}</p>}</div><span className={'rounded-full px-3 py-1 text-xs font-bold '+(p.is_active?'bg-green-50 text-green-700':'bg-slate-100 text-slate-600')}>{p.is_active?'Aktif':'Nonaktif'}</span></div><div className="mt-3 flex flex-wrap gap-2"><button onClick={()=>edit(p)} className="rounded-lg border px-3 py-2 text-sm font-bold">Ubah</button><button onClick={()=>void toggle(p)} className="rounded-lg border px-3 py-2 text-sm font-bold">{p.is_active?'Nonaktifkan':'Aktifkan'}</button></div></article>)}{!promos.length&&<p className="py-8 text-sm text-slate-500">Belum ada promo yang dibuat.</p>}</div>
        </section>
      </div>
    </div>
  </main>;
}
