'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';

type HistoryItem={date:string;description:string};
type Estimate={courier:string;service:string;serviceCode:string;price:number;estimatedDate:string;unsupportedCod:boolean};
const money=(value:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(value||0);

export default function AdminMengantarActions({orderId,canCreate,hasTracking}:{orderId:string;canCreate:boolean;hasTracking:boolean}){
 const router=useRouter();
 const [estimates,setEstimates]=useState<Estimate[]>([]);
 const [selectedIndex,setSelectedIndex]=useState(0);
 const [loadingEstimate,setLoadingEstimate]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const [history,setHistory]=useState<HistoryItem[]>([]);

 async function loadEstimates(){
  setLoadingEstimate(true);setError('');setMessage('');
  try{
   const response=await fetch('/api/admin/mengantar/estimate?orderId='+encodeURIComponent(orderId),{cache:'no-store'});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||'Daftar kurir belum dapat dimuat.');
   const rows=Array.isArray(data.data)?data.data as Estimate[]:[];
   if(!rows.length)throw new Error('Belum ada layanan kurir NON-COD untuk rute ini.');
   setEstimates(rows);setSelectedIndex(0);
   setMessage('Tarif terbaru berhasil dimuat dari Mengantar untuk gudang '+(data.warehouse||'')+'.');
  }catch(e){setEstimates([]);setError(e instanceof Error?e.message:'Terjadi kendala saat memuat kurir.');}
  finally{setLoadingEstimate(false);}
 }
 useEffect(()=>{if(canCreate)void loadEstimates();},[canCreate,orderId]);

 async function create(){
  const chosen=estimates[selectedIndex];
  if(!chosen){setError('Muat dan pilih layanan kurir yang tersedia terlebih dahulu.');return;}
  if(!window.confirm('Buat pengiriman NON-COD melalui saldo akun Mengantar untuk layanan '+chosen.courier+' '+chosen.service+' ('+money(chosen.price)+')? Tindakan ini mengirim permintaan nyata ke penyedia.'))return;
  setBusy(true);setError('');setMessage('');
  try{
   const response=await fetch('/api/admin/mengantar/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId,courier:chosen.courier,serviceCode:chosen.serviceCode})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||'Pengiriman belum berhasil dibuat.');
   setMessage(data.message||'Permintaan pengiriman berhasil.');router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Terjadi kendala.');}
  finally{setBusy(false);}
 }
 async function track(){
  setBusy(true);setError('');setMessage('');
  try{
   const response=await fetch('/api/admin/mengantar/track?orderId='+encodeURIComponent(orderId),{cache:'no-store'});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||'Riwayat belum tersedia.');
   setHistory(Array.isArray(data.history)?data.history:[]);setMessage('Riwayat pengiriman berhasil diperbarui.');
  }catch(e){setError(e instanceof Error?e.message:'Terjadi kendala.');}
  finally{setBusy(false);}
 }
 return <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50 p-4">
  <h3 className="font-extrabold">Pengiriman Mengantar.id</h3>
  {canCreate&&<div className="mt-2 space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-slate-600">Pilihan kurir dan layanan diambil langsung dari cakupan rute gudang ke alamat pembeli.</p><button type="button" onClick={()=>void loadEstimates()} disabled={loadingEstimate||busy} className="rounded-lg border border-orange-300 bg-white px-3 py-2 text-xs font-bold text-orange-800 disabled:opacity-50">{loadingEstimate?'Memuat tarif...':'Perbarui pilihan kurir'}</button></div>
   {estimates.length>0&&<div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
    <label className="text-xs font-bold">Kurir dan layanan yang tersedia
     <select value={selectedIndex} onChange={e=>setSelectedIndex(Number(e.target.value))} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm">
      {estimates.map((item,index)=><option key={item.courier+'-'+item.serviceCode+'-'+index} value={index}>{item.courier} · {item.service||'Layanan reguler'} · {money(item.price)}{item.estimatedDate?' · '+item.estimatedDate:''}</option>)}
     </select>
    </label>
    <button onClick={create} disabled={busy||loadingEstimate||!estimates.length} className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy?'Memproses...':'Buat pengiriman & resi'}</button>
   </div>}
   <p className="text-xs text-slate-600">Hanya layanan NON-COD yang tersedia untuk rute ini. Pembuatan resi menggunakan saldo akun Mengantar; pastikan saldo mencukupi.</p>
  </div>}
  {hasTracking&&<button onClick={track} disabled={busy} className="mt-2 rounded-lg border border-orange-300 bg-white px-4 py-2 text-sm font-bold text-orange-800 disabled:opacity-50">{busy?'Memuat...':'Perbarui riwayat pengiriman'}</button>}
  {error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  {message&&<p role="status" className="mt-2 text-sm text-emerald-700">{message}</p>}
  {history.length>0&&<ol className="mt-3 space-y-2 border-l-2 border-orange-300 pl-4">{history.map((item,index)=><li key={index} className="text-sm"><p className="font-bold">{item.description||'Status diperbarui'}</p><p className="text-xs text-slate-500">{item.date}</p></li>)}</ol>}
  {hasTracking&&history.length===0&&message&&<p className="mt-2 text-xs text-slate-600">Belum ada riwayat yang dikirim penyedia.</p>}
 </div>;
}
