'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
type HistoryItem={date:string;description:string};
type Estimate={courier:string;service:string;serviceCode:string;price:number;estimatedDate:string;unsupportedCod:boolean;cargo:boolean};
type EstimateGroup={warehouseId:string;warehouse:string;weightKg:number;quantity:number;selectedCourier?:string|null;selectedServiceCode?:string|null;selectedCargo?:boolean;quotedShippingCost?:number|null;estimates:Estimate[]};
const money=(value:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(value||0);
export default function AdminMengantarActions({orderId,canCreate,hasTracking,canPayUnpaid}:{orderId:string;canCreate:boolean;hasTracking:boolean;canPayUnpaid:boolean}){
 const router=useRouter();const [groups,setGroups]=useState<EstimateGroup[]>([]);const [selected,setSelected]=useState<Record<string,number>>({});
 const [loadingEstimate,setLoadingEstimate]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [message,setMessage]=useState('');const [history,setHistory]=useState<HistoryItem[]>([]);
 async function loadEstimates(){
  setLoadingEstimate(true);setError('');setMessage('');
  try{const response=await fetch('/api/admin/mengantar/estimate?orderId='+encodeURIComponent(orderId),{cache:'no-store'});const data=await response.json();if(!response.ok)throw new Error(data.error||'Daftar kurir belum dapat dimuat.');
   const rows=Array.isArray(data.data)?data.data as EstimateGroup[]:[];if(!rows.length)throw new Error('Data rute gudang belum tersedia.');
   setGroups(rows);setSelected(Object.fromEntries(rows.map(group=>{const index=group.estimates.findIndex(rate=>rate.courier.toLowerCase()===(group.selectedCourier||'').toLowerCase()&&(!group.selectedServiceCode||rate.serviceCode===group.selectedServiceCode||rate.service===group.selectedServiceCode)&&rate.cargo===(group.selectedCargo===true));return [group.warehouseId,index>=0?index:0];})));setMessage('Tarif Mengantar berhasil dimuat. Pilihan kurir dari penjual diprioritaskan.');
  }catch(e){setGroups([]);setError(e instanceof Error?e.message:'Terjadi kendala saat memuat kurir.');}finally{setLoadingEstimate(false);}
 }
 useEffect(()=>{if(canCreate)void loadEstimates();},[canCreate,orderId]);
 async function create(){
  if(!groups.length||groups.some(group=>!group.estimates[selected[group.warehouseId]])){setError('Pilih layanan kurir untuk setiap gudang terlebih dahulu.');return;}
  const shipments=groups.map(group=>{const rate=group.estimates[selected[group.warehouseId]];return {warehouseId:group.warehouseId,courier:rate.courier,serviceCode:rate.serviceCode,cargo:rate.cargo};});
  const summary=groups.map(group=>{const rate=group.estimates[selected[group.warehouseId]];return group.warehouse+': '+rate.courier+' '+rate.service+' ('+money(rate.price)+')';}).join('\n');
  if(!window.confirm('Buat pengiriman nyata melalui saldo akun Mengantar untuk semua gudang berikut?\n\n'+summary+'\n\nPastikan saldo mencukupi.'))return;
  setBusy(true);setError('');setMessage('');
  try{const response=await fetch('/api/admin/mengantar/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId,shipments})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Pengiriman belum berhasil dibuat.');setMessage(data.message||'Permintaan pengiriman berhasil.');router.refresh();}
  catch(e){setError(e instanceof Error?e.message:'Terjadi kendala.');await loadEstimates();}
  finally{setBusy(false);}
 }
 async function payUnpaid(){
  if(!window.confirm('Bayar ongkir pengiriman yang tertunda menggunakan saldo akun Mengantar sekarang? Pastikan saldo mencukupi.'))return;
  setBusy(true);setError('');setMessage('');
  try{const response=await fetch('/api/admin/mengantar/pay-unpaid',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Pembayaran ongkir belum berhasil.');setMessage(data.message||'Pembayaran ongkir berhasil diproses.');router.refresh();}
  catch(e){setError(e instanceof Error?e.message:'Terjadi kendala saat membayar ongkir.');}
  finally{setBusy(false);}
 }
 async function track(){
  setBusy(true);setError('');setMessage('');
  try{const response=await fetch('/api/admin/mengantar/track?orderId='+encodeURIComponent(orderId),{cache:'no-store'});const data=await response.json();if(!response.ok)throw new Error(data.error||'Riwayat belum tersedia.');setHistory(Array.isArray(data.history)?data.history:[]);setMessage('Riwayat pengiriman berhasil diperbarui.');}
  catch(e){setError(e instanceof Error?e.message:'Terjadi kendala.');}finally{setBusy(false);}
 }
 return <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50 p-4">
  <h3 className="font-extrabold">Pengiriman Mengantar.id</h3>
  {canCreate&&<div className="mt-2 space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-slate-600">Satu pesanan dapat dibuat menjadi beberapa pengiriman sesuai gudang asal produk.</p><button type="button" onClick={()=>void loadEstimates()} disabled={loadingEstimate||busy} className="rounded-lg border border-orange-300 bg-white px-3 py-2 text-xs font-bold text-orange-800 disabled:opacity-50">{loadingEstimate?'Memuat tarif...':'Perbarui pilihan kurir'}</button></div>
   {groups.map(group=><section key={group.warehouseId} className="rounded-xl border border-orange-200 bg-white p-3"><div className="flex flex-wrap items-center justify-between gap-2"><b className="text-sm">{group.warehouse}</b><span className="text-xs text-slate-500">{group.quantity} barang · {group.weightKg} kg{group.quotedShippingCost!==null&&group.quotedShippingCost!==undefined?' · Ongkir disepakati '+money(group.quotedShippingCost):''}</span></div><label className="mt-2 block text-xs font-bold">Kurir dan layanan untuk gudang ini<select value={selected[group.warehouseId]??0} onChange={e=>setSelected(v=>({...v,[group.warehouseId]:Number(e.target.value)}))} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" disabled={!!group.selectedCourier}>{group.estimates.map((item,index)=><option key={item.courier+'-'+item.serviceCode+'-'+index} value={index}>{item.courier}{item.cargo?' Cargo':''} · {item.service||'Layanan reguler'} · {money(item.price)}{item.estimatedDate?' · '+item.estimatedDate:''}</option>)}</select></label></section>)}
   {groups.length>0&&<button onClick={create} disabled={busy||loadingEstimate} className="w-full rounded-lg bg-orange-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?'Memproses pengiriman...':'Buat semua pengiriman & resi'}</button>}
   <p className="text-xs text-slate-600">Pilihan kurir diambil dari cakupan rute aktual. Layanan NON-COD dapat dipilih; pastikan saldo akun Mengantar mencukupi.</p>
  </div>}
  {canPayUnpaid&&<button onClick={()=>void payUnpaid()} disabled={busy} className="mt-2 w-full rounded-lg bg-amber-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?'Memproses pembayaran...':'Bayar ongkir tertunda dari saldo Mengantar'}</button>}
  {hasTracking&&<button onClick={track} disabled={busy} className="mt-2 rounded-lg border border-orange-300 bg-white px-4 py-2 text-sm font-bold text-orange-800 disabled:opacity-50">{busy?'Memuat...':'Perbarui riwayat pengiriman'}</button>}
  {error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}{message&&<p role="status" className="mt-2 whitespace-pre-line text-sm text-emerald-700">{message}</p>}
  {history.length>0&&<ol className="mt-3 space-y-2 border-l-2 border-orange-300 pl-4">{history.map((item,index)=><li key={index} className="text-sm"><p className="font-bold">{item.description||'Status diperbarui'}</p><p className="text-xs text-slate-500">{item.date}</p></li>)}</ol>}
  {hasTracking&&history.length===0&&message&&<p className="mt-2 text-xs text-slate-600">Belum ada riwayat yang dikirim penyedia.</p>}
 </div>;
}
