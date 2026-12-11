'use client';
import {useEffect,useState} from 'react';
import {createClient} from '../lib/supabase/browser';
type Rate={courier:string;service:string;serviceCode:string;price:number;estimatedDate:string;unsupportedCod:boolean;cargo:boolean};
type Group={warehouseId:string;warehouse:string;weightKg:number;weightGrams:number;quantity:number;estimates:Rate[]};
const money=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);
export default function SellerMengantarQuote({orderId,onSaved}:{orderId:string;onSaved:()=>void}){
 const [groups,setGroups]=useState<Group[]>([]);const [selected,setSelected]=useState<Record<string,number>>({});
 const [loading,setLoading]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [message,setMessage]=useState('');
 async function load(){
  setLoading(true);setError('');setMessage('');
  try{const response=await fetch('/api/seller/mengantar/estimate?orderId='+encodeURIComponent(orderId),{cache:'no-store'});const data=await response.json();if(!response.ok)throw new Error(data.error||'Tarif belum dapat dimuat.');
   const rows=Array.isArray(data.data)?data.data as Group[]:[];if(!rows.length)throw new Error('Belum ada pilihan kurir untuk rute ini.');
   setGroups(rows);setSelected(Object.fromEntries(rows.map(x=>[x.warehouseId,0])));setMessage('Tarif kurir berhasil dihitung dari alamat gudang dan alamat pembeli.');
  }catch(e){setGroups([]);setError(e instanceof Error?e.message:'Tarif Mengantar belum dapat dimuat.');}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[orderId]);
 async function confirm(){
  if(!groups.length||groups.some(g=>!g.estimates[selected[g.warehouseId]])){setError('Pilih layanan kurir untuk setiap gudang.');return;}
  setBusy(true);setError('');setMessage('');
  try{
   const shipments=groups.map(g=>{const r=g.estimates[selected[g.warehouseId]];return {warehouseId:g.warehouseId,courier:r.courier,serviceCode:r.serviceCode,cargo:r.cargo};});
   const response=await fetch('/api/seller/mengantar/estimate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId,shipments})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||'Pilihan ongkir belum berhasil disimpan.');
   const db=createClient();const {error:rpcError}=await db.rpc('seller_confirm_order_shipping',{p_order_id:orderId,p_shipping_cost:Number(data.totalShipping)});
   if(rpcError)throw new Error('Tarif tersimpan, tetapi total pesanan belum diperbarui. Tekan konfirmasi kembali atau hubungi admin.');
   setMessage('Ongkir '+money(data.totalShipping)+' berhasil dihitung dan disimpan. Total tagihan pembeli sudah diperbarui.');
   onSaved();
  }catch(e){setError(e instanceof Error?e.message:'Terjadi kendala saat menyimpan ongkir.');}
  finally{setBusy(false);}
 }
 const total=groups.reduce((sum,g)=>sum+(g.estimates[selected[g.warehouseId]]?.price||0),0);
 return <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-extrabold">Hitung ongkir otomatis</h3><button type="button" onClick={()=>void load()} disabled={loading||busy} className="rounded-lg border bg-white px-3 py-2 text-xs font-bold">{loading?'Menghitung...':'Hitung ulang'}</button></div>
  <p className="mt-1 text-xs text-slate-600">Tarif langsung dari Mengantar berdasarkan berat produk, gudang asal, dan alamat pembeli.</p>
  {groups.map(g=><section key={g.warehouseId} className="mt-3 rounded-xl border bg-white p-3">
   <div className="flex flex-wrap justify-between gap-2"><b className="text-sm">{g.warehouse}</b><span className="text-xs text-slate-500">{g.quantity} barang · {g.weightKg} kg</span></div>
   <label className="mt-2 block text-xs font-bold">Pilih kurir dan layanan<select value={selected[g.warehouseId]??0} onChange={e=>setSelected(v=>({...v,[g.warehouseId]:Number(e.target.value)}))} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm">{g.estimates.map((r,i)=><option key={r.courier+'-'+r.serviceCode+'-'+i} value={i}>{r.courier}{r.cargo?' Cargo':''} · {r.service||'Reguler'} · {money(r.price)}{r.estimatedDate?' · '+r.estimatedDate:''}</option>)}</select></label>
  </section>)}
  {groups.length>0&&<div className="mt-3 flex items-center justify-between rounded-lg bg-white p-3"><span className="text-sm font-bold">Total ongkir</span><b className="text-lg">{money(total)}</b></div>}
  <button type="button" onClick={()=>void confirm()} disabled={busy||loading||!groups.length} className="mt-3 w-full rounded-lg bg-blue-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?'Menyimpan ongkir...':'Gunakan ongkir ini & konfirmasi ke pembeli'}</button>
  {error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}{message&&<p role="status" className="mt-2 text-sm text-emerald-700">{message}</p>}
 </div>;
}
