'use client';

import {useEffect,useState} from 'react';
import {createClient} from '../lib/supabase/browser';

type PendingWarehouse={id:string;name:string};

export default function SellerPickupAutoSync(){
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);

 async function syncPending(){
  setBusy(true);setMessage('');setError('');
  try{
   const db=createClient();
   const {data:{user},error:userError}=await db.auth.getUser();
   if(userError||!user)return;
   const {data:rows,error:lookupError}=await db.from('warehouses')
    .select('id,name')
    .eq('owner_id',user.id)
    .eq('is_active',true)
    .or('mengantar_address_id.is.null,mengantar_address_id.eq.')
    .order('created_at',{ascending:true})
    .limit(5);
   if(lookupError)throw new Error('Daftar gudang belum dapat diperiksa. Buka menu Gudang Saya untuk mencoba kembali.');
   const pending=(rows||[]) as PendingWarehouse[];
   if(!pending.length)return;
   const failed:string[]=[];
   let synced=0;
   for(const warehouse of pending){
    try{
     const response=await fetch('/api/admin/mengantar/address',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({warehouseId:warehouse.id}),
      cache:'no-store',
     });
     const result=await response.json();
     if(!response.ok||result.ok!==true||result.pickupAddressRegistered!==true||typeof result.pickupAddressId!=='string'||!result.pickupAddressId){failed.push(warehouse.name+': '+(result.error||'ID pickup tidak dikembalikan atau belum tersimpan'));
     }else synced++;
    }catch{
     failed.push(warehouse.name+': koneksi ke layanan pickup gagal');
    }
   }
   if(synced)setMessage(synced+' alamat gudang berhasil didaftarkan. ID pickup Mengantar sudah diterima dan disimpan di TROLIONLINE.');
   if(failed.length)setError('Sinkronisasi pickup belum berhasil untuk '+failed.join('; ')+'. Periksa data gudang lalu tekan coba lagi.');
  }catch(e){
   setError(e instanceof Error?e.message:'Sinkronisasi pickup belum berhasil.');
  }finally{
   setBusy(false);
  }
 }

 useEffect(()=>{void syncPending();},[]);

 if(!message&&!error&&!busy)return null;
 return <section className="mt-4 rounded-xl border border-slate-200 bg-white p-3 text-sm" aria-live="polite">
  {busy&&<p className="text-slate-600">Memeriksa dan menyiapkan alamat pickup gudang untuk pengiriman...</p>}
  {message&&<p className="font-semibold text-emerald-700">{message}</p>}
  {error&&<div className="mt-1 text-red-700"><p>{error}</p><button type="button" onClick={()=>void syncPending()} disabled={busy} className="mt-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold disabled:opacity-50">Coba sinkronkan lagi</button></div>}
 </section>;
}
