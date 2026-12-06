'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/browser';

type Review={id:string;author_name:string;business_name:string|null;quote:string;is_published:boolean;display_order:number};
type Draft={author_name:string;business_name:string;quote:string;is_published:boolean;display_order:string};
const blank:Draft={author_name:'',business_name:'',quote:'',is_published:false,display_order:'0'};

export default function AdminTestimonialsPage(){
  const router=useRouter();
  const [rows,setRows]=useState<Review[]>([]);
  const [draft,setDraft]=useState<Draft>(blank);
  const [editing,setEditing]=useState<string|null>(null);
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  async function load(){
    const db=createClient();
    const {data:{user}}=await db.auth.getUser();
    if(!user){router.replace('/masuk');return;}
    const {data:isAdmin,error:adminError}=await db.rpc('current_user_is_admin');
    if(adminError||!isAdmin){router.replace('/seller');return;}
    const {data,error}=await db.from('platform_testimonials').select('id,author_name,business_name,quote,is_published,display_order').order('display_order').order('created_at',{ascending:false});
    if(error){setError('Daftar ulasan belum dapat dimuat.');setReady(true);return;}
    setRows((data||[]) as Review[]);setReady(true);
  }
  useEffect(()=>{void load();},[]);
  function change(key:keyof Draft,value:string|boolean){setDraft(old=>({...old,[key]:value}));}
  function reset(){setDraft(blank);setEditing(null);}
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError('');setMessage('');
    const db=createClient();
    const payload={author_name:draft.author_name.trim(),business_name:draft.business_name.trim()||null,quote:draft.quote.trim(),is_published:draft.is_published,display_order:Number(draft.display_order)||0,updated_at:new Date().toISOString()};
    const result=editing?await db.from('platform_testimonials').update(payload).eq('id',editing):await db.from('platform_testimonials').insert(payload);
    setBusy(false);
    if(result.error){setError('Ulasan belum berhasil disimpan. Periksa nama dan isi ulasan.');return;}
    setMessage(editing?'Ulasan berhasil diperbarui.':'Ulasan berhasil ditambahkan.');
    reset();await load();
  }
  async function remove(id:string){
    if(!window.confirm('Hapus ulasan ini?'))return;
    const db=createClient();
    const {error}=await db.from('platform_testimonials').delete().eq('id',id);
    if(error){setError('Ulasan belum dapat dihapus.');return;}
    setRows(old=>old.filter(x=>x.id!==id));setMessage('Ulasan berhasil dihapus.');
  }
  if(!ready)return <main className="min-h-screen bg-slate-50 p-6 text-sm">Memuat ulasan...</main>;
  return <main className="min-h-screen bg-slate-50">
    <header className="border-b bg-white"><div className="mx-auto max-w-5xl px-4 py-3"><Link href="/admin" className="font-bold text-[#14213d]">← Dashboard Super Admin</Link></div></header>
    <div className="mx-auto max-w-5xl px-4 py-6">
      <p className="text-xs font-bold uppercase tracking-widest text-[#e96d2d]">Konten landing page</p><h1 className="mt-1 text-2xl font-black text-[#14213d]">Kelola ulasan mitra</h1>
      <p className="mt-1 text-sm text-slate-600">Tambahkan, ubah, tampilkan, atau sembunyikan ulasan. Hanya ulasan yang dipublikasikan yang muncul di landing page.</p>
      {error&&<p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message&&<p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
      <div className="mt-4 grid gap-4 lg:grid-cols-[.9fr_1.1fr]">
        <form onSubmit={save} className="rounded-xl border bg-white p-4">
          <h2 className="font-black">{editing?'Edit ulasan':'Tambah ulasan'}</h2>
          <label className="mt-3 block text-xs font-bold">Nama pemberi ulasan<input required minLength={2} maxLength={100} value={draft.author_name} onChange={e=>change('author_name',e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 font-normal"/></label>
          <label className="mt-3 block text-xs font-bold">Nama usaha (opsional)<input maxLength={120} value={draft.business_name} onChange={e=>change('business_name',e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 font-normal"/></label>
          <label className="mt-3 block text-xs font-bold">Isi ulasan<textarea required minLength={12} maxLength={700} rows={5} value={draft.quote} onChange={e=>change('quote',e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 font-normal"/></label>
          <label className="mt-3 block text-xs font-bold">Urutan tampil<input type="number" value={draft.display_order} onChange={e=>change('display_order',e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 font-normal"/></label>
          <label className="mt-3 flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={draft.is_published} onChange={e=>change('is_published',e.target.checked)}/> Tampilkan di landing page</label>
          <button disabled={busy} className="mt-4 w-full rounded-lg bg-[#14213d] px-4 py-2.5 text-sm font-bold text-white">{busy?'Menyimpan...':editing?'Simpan perubahan':'Tambahkan ulasan'}</button>
          {editing&&<button type="button" onClick={reset} className="mt-2 w-full rounded-lg border px-4 py-2 text-sm font-bold">Batal edit</button>}
        </form>
        <section className="space-y-3">
          {rows.length?rows.map(row=><article key={row.id} className="rounded-xl border bg-white p-4">
            <div className="flex items-start justify-between gap-3"><div><p className="font-bold text-[#14213d]">{row.author_name}</p><p className="text-xs text-slate-500">{row.business_name||'Tanpa nama usaha'}</p></div><span className={'rounded-full px-2 py-1 text-[10px] font-bold '+(row.is_published?'bg-emerald-50 text-emerald-700':'bg-slate-100 text-slate-600')}>{row.is_published?'Tayang':'Disembunyikan'}</span></div>
            <p className="mt-3 text-sm leading-6 text-slate-700">{row.quote}</p>
            <div className="mt-3 flex gap-2"><button onClick={()=>{setEditing(row.id);setDraft({author_name:row.author_name,business_name:row.business_name||'',quote:row.quote,is_published:row.is_published,display_order:String(row.display_order)});}} className="rounded-lg border px-3 py-1.5 text-xs font-bold">Edit</button><button onClick={()=>void remove(row.id)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-700">Hapus</button></div>
          </article>):<div className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-slate-500">Belum ada ulasan. Tambahkan pengalaman asli dari mitra.</div>}
        </section>
      </div>
    </div>
  </main>;
}
