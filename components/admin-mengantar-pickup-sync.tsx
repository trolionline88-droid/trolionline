'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';

export default function AdminMengantarPickupSync({warehouseId,registered}:{warehouseId:string;registered:boolean}){
 const router=useRouter();const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [error,setError]=useState('');
 async function sync(){if(!window.confirm('Daftarkan atau perbarui alamat gudang ini di akun Mengantar TROLIONLINE?'))return;setBusy(true);setError('');setMessage('');try{const response=await fetch('/api/admin/mengantar/address',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({warehouseId})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Alamat belum berhasil disinkronkan.');setMessage('Alamat pickup berhasil disinkronkan ke Mengantar.');router.refresh();}catch(e){setError(e instanceof Error?e.message:'Terjadi kendala.');}finally{setBusy(false);}}
 return <div className="mt-2"><button onClick={sync} disabled={busy} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 disabled:opacity-50">{busy?'Menyinkronkan...':registered?'Perbarui alamat Mengantar':'Daftarkan alamat ke Mengantar'}</button>{message&&<p role="status" className="mt-1 text-xs text-emerald-700">{message}</p>}{error&&<p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}</div>;
}
