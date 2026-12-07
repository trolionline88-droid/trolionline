'use client';

import {useState} from 'react';

type Shipment={resi:string|null;request_state:string;warehouses:{name:string}|{name:string}[]|null};
type Entry={date:string;description:string;warehouse:string};

export default function SellerOrderTracking({orderId,shipments}:{orderId:string;shipments:Shipment[]}){
 const [history,setHistory]=useState<Entry[]|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function load(){
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/seller/mengantar/track?orderId='+encodeURIComponent(orderId),{cache:'no-store'});
   const payload=await response.json();
   if(!response.ok)throw new Error(payload.error||'Riwayat pengiriman belum dapat dimuat.');
   setHistory(Array.isArray(payload.history)?payload.history:[]);
  }catch(e){setError(e instanceof Error?e.message:'Riwayat pengiriman belum dapat dimuat.');}
  finally{setBusy(false);}
 }
 if(!shipments.some(x=>!!x.resi))return null;
 return <div className="mt-3">
  <button type="button" onClick={()=>void load()} disabled={busy} className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-bold text-blue-700 disabled:opacity-50">{busy?'Memuat riwayat...':'Lihat riwayat pengiriman'}</button>
  {error&&<p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
  {history&&<div className="mt-2 rounded-xl border bg-slate-50 p-3">
   <h3 className="text-sm font-extrabold">Riwayat pelacakan per gudang</h3>
   {history.length?history.map((entry,index)=><div key={index} className="border-b py-2 text-xs last:border-0">
    <p className="font-bold">{entry.warehouse} · {entry.date||'Waktu belum tersedia'}</p>
    <p className="mt-1 text-slate-600">{entry.description}</p>
   </div>):<p className="mt-2 text-xs text-slate-500">Belum ada pembaruan dari kurir.</p>}
  </div>}
 </div>;
}
