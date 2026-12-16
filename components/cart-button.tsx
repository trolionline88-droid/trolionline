'use client';
import Link from 'next/link';
import {useState} from 'react';
import {parseCart,normalizeCartLines,type CartLine} from '../lib/storefront/cart';
const KEY='trolionline-cart-v1';
export default function CartButton({item,detailUrl}:{item:Omit<CartLine,'quantity'>;detailUrl:string}){
 const [added,setAdded]=useState(false);
 function add(){
  try{
   const lines=parseCart(localStorage.getItem(KEY));
   const existing=lines.find(line=>line.productId===item.productId&&(line.variantId||null)===(item.variantId||null)&&line.storeSlug===item.storeSlug);
   if(existing)existing.quantity=Math.min(100,existing.quantity+1);else lines.push({...item,quantity:1});
   localStorage.setItem(KEY,JSON.stringify(normalizeCartLines(lines)));setAdded(true);window.setTimeout(()=>setAdded(false),1800);
  }catch{setAdded(false);}
 }
 const checkout='/toko/'+item.storeSlug+'/checkout?product='+encodeURIComponent(item.productId)+(item.variantId?'&variant='+encodeURIComponent(item.variantId):'');
 return <div className="grid grid-cols-3 gap-1.5">
  <button type="button" onClick={add} aria-label="Tambah ke keranjang" title={added?'Ditambahkan':'Tambah ke keranjang'} className="flex min-w-0 items-center justify-center gap-1 rounded-lg border border-blue-600 px-1 py-2.5 text-[11px] font-extrabold text-blue-700 hover:bg-blue-50">
   <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/><path d="M14 8v6m-3-3h6"/></svg><span className="truncate">{added?'OK':'+'}</span>
  </button>
  <a href={checkout} className="flex min-w-0 items-center justify-center rounded-lg bg-orange-500 px-1 py-2.5 text-[11px] font-extrabold text-white hover:bg-orange-600">Beli</a>
  <Link href={detailUrl} aria-label="Lihat detail" title="Lihat detail" className="flex min-w-0 items-center justify-center rounded-lg border px-1 py-2.5 text-slate-600 hover:bg-slate-50">
   <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
  </Link>
 </div>;
}
