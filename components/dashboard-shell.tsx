'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useState, type ReactNode} from 'react';

type Item={label:string;href?:string;hint?:string};
type Group={title:string;items:Item[]};

export default function DashboardShell({role,children,storeHref}:{role:'seller'|'admin';children:ReactNode;storeHref?:string|null}){
 const pathname=usePathname();
 const [open,setOpen]=useState(false);
 const sellerGroups:Group[]=[
  {title:'MENU UMUM',items:[{label:'Dashboard',href:'/seller'},{label:'Info Akun',href:'/seller/keanggotaan'}]},
  {title:'MENU TROLIONLINE',items:[{label:'Lihat Toko Saya',href:storeHref||undefined,hint:storeHref?'':'Lengkapi alamat toko terlebih dahulu'},{label:'Produk Saya',href:'/seller/produk'},{label:'Promo dan Diskon',href:'/seller/promo'},{label:'Pesanan',href:'/seller/pesanan'},{label:'Gudang',href:'/seller/gudang'},{label:'Banner & Info',hint:'Halaman sedang disiapkan'}]},
  {title:'MENU MULTIDROPSHIP',items:[{label:'Dashboard',hint:'Segera hadir'},{label:'Katalog Dropship',hint:'Segera hadir'},{label:'Produk Dropship Saya',hint:'Segera hadir'},{label:'Supplier/Gudang',hint:'Segera hadir'},{label:'Pesanan Saya',hint:'Segera hadir'}]},
  {title:'PENGATURAN',items:[{label:'Domain, Pixel & Media Sosial',href:'/seller/pengaturan'}]},
 ];
 const adminGroups:Group[]=[
  {title:'MENU TROLIONLINE',items:[{label:'Dashboard',href:'/admin'},{label:'Kelola Member',href:'/admin/keanggotaan'},{label:'Pengiriman',href:'/admin/pengiriman'}]},
  {title:'MENU MULTIDROPSHIP',items:[{label:'Dashboard',hint:'Segera hadir'},{label:'Produk',hint:'Segera hadir'},{label:'Supplier/Gudang',hint:'Segera hadir'},{label:'Pesanan Dropship',hint:'Segera hadir'}]},
  {title:'PENGATURAN',items:[{label:'Platform',href:'/admin/pengaturan'}]},
 ];
 const groups=role==='seller'?sellerGroups:adminGroups;
 const base=role==='seller'?'/seller':'/admin';
 const brand=<Link href={base} className="flex items-center gap-1 text-xl font-black tracking-tight text-white">troli<span className="text-[#f47732]">online.</span></Link>;
 const nav=<nav className="space-y-6">{groups.map(group=><section key={group.title}><p className="mb-2 px-3 text-[10px] font-extrabold tracking-[.16em] text-slate-400">{group.title}</p><div className="space-y-1">{group.items.map((item,i)=>{const active=!!item.href&&(pathname===item.href||(item.href!==base&&pathname.startsWith(item.href+'/')));return item.href?<Link key={group.title+item.label} href={item.href} onClick={()=>setOpen(false)} className={`flex min-h-10 items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold transition ${active?'bg-[#f47732] text-white shadow-sm':'text-slate-200 hover:bg-white/10 hover:text-white'}`}><span>{item.label}</span>{active&&<span className="text-xs">●</span>}</Link>:<div key={group.title+item.label} title={item.hint} className="flex min-h-10 items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-slate-500"><span>{item.label}</span><span className="ml-2 shrink-0 text-[9px] font-bold uppercase tracking-wide text-slate-500">{item.hint==='Segera hadir'?'Segera hadir':'Belum tersedia'}</span></div>})}</div></section>)}</nav>;
 return <div className="dashboard-shell min-h-screen bg-[#f5f6f8]">
  {open&&<button aria-label="Tutup menu" onClick={()=>setOpen(false)} className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"/>}
  <aside className={`fixed inset-y-0 left-0 z-50 flex w-[ min(84vw,280px)] flex-col border-r border-white/10 bg-[#101d38] px-4 py-5 shadow-2xl transition-transform duration-200 lg:translate-x-0 ${open?'translate-x-0':'-translate-x-full'}`}>
   <div className="mb-7 flex items-center justify-between px-2">{brand}<button onClick={()=>setOpen(false)} aria-label="Tutup menu" className="rounded-lg p-2 text-slate-300 hover:bg-white/10 lg:hidden">✕</button></div>
   <div className="min-h-0 flex-1 overflow-y-auto pr-1">{nav}</div>
   <div className="mt-5 border-t border-white/10 pt-4"><form action="/auth/signout" method="post"><button className="w-full rounded-xl border border-white/15 px-3 py-2.5 text-left text-sm font-bold text-white hover:bg-white/10">↪ Keluar</button></form><p className="mt-3 px-2 text-[10px] text-slate-500">TROLIONLINE · Ruang usaha digitalmu</p></div>
  </aside>
  <div className="min-w-0 lg:pl-[280px]">
   <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 shadow-sm backdrop-blur lg:hidden"><button onClick={()=>setOpen(true)} aria-label="Buka menu" className="grid h-10 w-10 place-items-center rounded-xl bg-[#101d38] text-lg text-white">☰</button><div className="text-base font-black text-[#101d38]">troli<span className="text-[#f47732]">online.</span></div><span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-slate-400">{role==='seller'?'Seller':'Admin'}</span></div>
   <div className="dashboard-content">{children}</div>
  </div>
 </div>;
}
