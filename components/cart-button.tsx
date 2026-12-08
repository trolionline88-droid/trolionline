'use client';
import {useState} from 'react';
type CartLine={productId:string;variantId?:string|null;variantName?:string|null;name:string;price:number;image:string|null;storeSlug:string;storeName:string;quantity:number};
const KEY='trolionline-cart-v1';
export default function CartButton({item}:{item:Omit<CartLine,'quantity'>}){
 const [added,setAdded]=useState(false);
 function add(){
  try{
   const raw=localStorage.getItem(KEY);const lines:CartLine[]=raw?JSON.parse(raw):[];
   const existing=lines.find(line=>line.productId===item.productId&&(line.variantId||null)===(item.variantId||null));
   if(existing)existing.quantity=Math.min(100,existing.quantity+1);else lines.push({...item,quantity:1});
   localStorage.setItem(KEY,JSON.stringify(lines));setAdded(true);window.setTimeout(()=>setAdded(false),1800);
  }catch{setAdded(false);}
 }
 const checkout='/toko/'+item.storeSlug+'/checkout?product='+encodeURIComponent(item.productId)+(item.variantId?'&variant='+encodeURIComponent(item.variantId):'');
 return <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"><button type="button" onClick={add} className="rounded-xl border-2 border-blue-600 px-2 py-3 text-xs font-extrabold text-blue-700 sm:px-3 sm:text-sm">{added?'✓ Ditambahkan':'Tambah ke keranjang'}</button><a href={checkout} className="rounded-xl bg-orange-500 px-2 py-3 text-center text-xs font-extrabold text-white sm:px-3 sm:text-sm">Pesan sekarang</a></div>;
}
