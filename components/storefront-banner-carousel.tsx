'use client';
import {useEffect,useState} from 'react';
type Banner={id:string;title:string;description:string|null;image_url:string;target_url:string|null};
export default function StorefrontBannerCarousel({banners,fallbackImage,storeName}:{banners:Banner[];fallbackImage:string|null;storeName:string}){
 const slides=banners.length?banners:[];
 const [active,setActive]=useState(0);
 useEffect(()=>{if(slides.length<2)return;const timer=window.setInterval(()=>setActive(index=>(index+1)%slides.length),5000);return()=>window.clearInterval(timer);},[slides.length]);
 if(!slides.length)return <section className="overflow-hidden rounded-3xl border bg-white shadow-sm">{fallbackImage?<img src={fallbackImage} alt={'Banner '+storeName} className="aspect-[16/9] max-h-[460px] w-full object-cover"/>:<div className="aspect-[16/9] max-h-[460px] w-full bg-gradient-to-r from-blue-700 via-slate-700 to-orange-400"/>}</section>;
 const current=slides[active]||slides[0];
 const content=<><img src={current.image_url} alt={current.title||'Banner '+storeName} className="aspect-[16/9] max-h-[460px] w-full object-cover"/>{(current.title||current.description)&&<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-5 pb-8 pt-16 text-white sm:px-8">{current.title&&<h2 className="text-lg font-black sm:text-2xl">{current.title}</h2>}{current.description&&<p className="mt-1 line-clamp-2 text-xs text-white/90 sm:text-sm">{current.description}</p>}</div>}</>;
 return <section aria-label="Banner toko" className="relative overflow-hidden rounded-3xl border bg-white shadow-sm">
 {current.target_url?<a href={current.target_url} target="_blank" rel="noreferrer" className="relative block">{content}</a>:<div className="relative">{content}</div>}
 {slides.length>1&&<><button type="button" aria-label="Banner sebelumnya" onClick={()=>setActive(index=>(index-1+slides.length)%slides.length)} className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-xl font-bold text-white backdrop-blur hover:bg-black/65">‹</button><button type="button" aria-label="Banner berikutnya" onClick={()=>setActive(index=>(index+1)%slides.length)} className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-xl font-bold text-white backdrop-blur hover:bg-black/65">›</button><div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">{slides.map((banner,index)=><button key={banner.id} type="button" aria-label={'Tampilkan banner '+(index+1)} aria-current={index===active?'true':undefined} onClick={()=>setActive(index)} className={'h-2.5 rounded-full transition-all '+(index===active?'w-7 bg-white':'w-2.5 bg-white/60')}/>)}</div></>}
 </section>;
}
