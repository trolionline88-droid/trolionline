'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {createClient} from '../../../lib/supabase/browser';

type Product={id:string;name:string;sku:string|null;price:number;modal_price:number|null;stock:number;is_active:boolean;created_at:string;image_urls:string[]|null;category:string|null};
const money=(value:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(value)||0);

export default function SellerDropshipProductsPage(){
 const [rows,setRows]=useState<Product[]>([]);
 const [uid,setUid]=useState('');
 const [editing,setEditing]=useState<string|null>(null);
 const [price,setPrice]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 async function load(){
  const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)return;setUid(user.id);
  const {data,error}=await db.from('products').select('id,name,sku,price,modal_price,stock,is_active,created_at,image_urls,category').eq('owner_id',user.id).not('source_dropship_product_id','is',null).order('created_at',{ascending:false});
  if(error)setError('Produk dropship belum dapat dimuat.');else setRows((data||[]) as Product[]);
 }
 useEffect(()=>{void load();},[]);
 function begin(p:Product){setEditing(p.id);setPrice(String(p.price));setError('');setMessage('');}
 async function save(e:React.FormEvent){e.preventDefault();const target=rows.find(p=>p.id===editing);const next=Number(price);if(!target||!Number.isSafeInteger(next)||next<Math.max(1,Number(target.modal_price||0))){setError('Harga jual harus berupa angka bulat dan tidak boleh di bawah harga modal.');return;}setBusy(true);setError('');const {error}=await createClient().from('products').update({price:next}).eq('id',target.id).eq('owner_id',uid);setBusy(false);if(error){setError('Harga jual belum berhasil diperbarui.');return;}setMessage('Harga jual produk berhasil diperbarui.');setEditing(null);await load();}
 return <main className="mx-auto max-w-6xl px-4 py-7">
  <p className="text-xs font-black tracking-widest text-[#e96d2d]">MENU MULTIDROPSHIP</p>
  <div className="mt-2 flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-black text-[#14213d]">Produk Dropship Saya</h1><p className="mt-2 text-sm text-slate-600">Atur harga jual produk dropship yang sudah ditambahkan ke toko Anda.</p></div><Link href="/seller/katalog-dropship" className="rounded-xl bg-[#14213d] px-4 py-3 text-sm font-bold text-white">Cari produk dropship</Link></div>
  {error&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}{message&&<p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
  {editing&&<form onSubmit={save} className="mt-4 rounded-2xl border bg-white p-4"><h2 className="font-black text-[#14213d]">Ubah harga jual</h2><label className="mt-3 block text-sm font-semibold">Harga jual toko (Rp)<input required type="number" min="1" step="1" value={price} onChange={e=>setPrice(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/></label><p className="mt-1 text-xs text-slate-500">Harga jual tidak boleh lebih rendah dari harga modal produk.</p><div className="mt-3 flex gap-2"><button disabled={busy} className="rounded-xl bg-[#14213d] px-4 py-2.5 text-sm font-bold text-white">{busy?'Menyimpan...':'Simpan harga'}</button><button type="button" onClick={()=>setEditing(null)} className="rounded-xl border px-4 py-2.5 text-sm font-bold">Batal</button></div></form>}
  <div className="mt-5 space-y-2">{rows.map(p=><article key={p.id} className="flex items-center gap-3 rounded-2xl border bg-white p-3">{p.image_urls?.[0]?<img src={p.image_urls[0]} alt={p.name} className="h-16 w-16 shrink-0 rounded-xl object-cover"/>:<div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-slate-100">📦</div>}<div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-[#14213d]">{p.name}</p><p className="text-xs text-slate-500">SKU: {p.sku||'—'} · {p.category||'Tanpa kategori'}</p><p className="mt-1 text-sm font-black">{money(Number(p.price||0))}</p><p className="text-xs text-slate-500">Stok {p.stock} · {p.is_active?'Aktif':'Nonaktif'}</p></div><button onClick={()=>begin(p)} className="shrink-0 rounded-lg border px-3 py-2 text-xs font-bold">Edit harga jual</button></article>)}{!rows.length&&<div className="rounded-xl border border-dashed bg-white px-4 py-10 text-center text-sm text-slate-500">Belum ada produk dropship di toko Anda. Tambahkan dari katalog dropship.</div>}</div>
 </main>;
}
