'use client';
import {useEffect,useState} from 'react';
const money=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);
export default function AdminMengantarBalance(){
 const [balance,setBalance]=useState<number|null>(null);const [loading,setLoading]=useState(false);const [error,setError]=useState('');
 async function load(){setLoading(true);setError('');try{const response=await fetch('/api/admin/mengantar/balance',{cache:'no-store'});const data=await response.json();if(!response.ok)throw new Error(data.error||'Saldo belum dapat dibaca.');setBalance(Number(data.balance));}catch(e){setBalance(null);setError(e instanceof Error?e.message:'Saldo Mengantar belum dapat diperiksa.');}finally{setLoading(false);}}
 useEffect(()=>{void load();},[]);
 return <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-slate-50 p-3">
  <div><p className="text-xs text-slate-500">Saldo akun Mengantar untuk ongkir</p><b className="text-xl text-slate-900">{balance===null?'Belum diketahui':money(balance)}</b>{error&&<p role="alert" className="mt-1 text-xs text-amber-700">{error}</p>}</div>
  <button type="button" onClick={()=>void load()} disabled={loading} className="rounded-lg border bg-white px-3 py-2 text-xs font-bold disabled:opacity-50">{loading?'Memeriksa...':'Periksa saldo'}</button>
 </div>;
}
