'use client';
import { FormEvent,useEffect,useState } from 'react';
import MengantarAddressPicker, { type AddressRegion } from '../../../../components/mengantar-address-picker';
import { useRouter } from 'next/navigation';
type Tier={min_qty:number;price:number};
type Product={id:string;warehouseId:string|null;productType:'fisik'|'digital';allowCod:boolean;variantId:string|null;variantName:string|null;name:string;price:number;stock:number;image:string|null;quantity:number;wholesaleTiers?:Tier[]};
type ShippingRate={courier:string;service:string;serviceCode:string;price:number;estimatedDate:string;cargo:boolean;minimumWeightCargo:number;unsupportedCod:boolean;codFee:number};
type ShippingGroup={warehouseId:string;warehouse:string;weightKg:number;weightGrams:number;quantity:number;estimates:ShippingRate[]};
type OriginLocation={id:string;name:string;address:string;province:string;city:string;district:string;village:string;postalCode:string;picName:string;phone:string};
type PaymentMethod={id:string;method_type:'bank'|'qris'|'ewallet';label:string;provider_name:string|null;account_number:string|null;account_holder:string|null;image_url:string|null};
type Props={slug:string;products:Product[];setupWarnings?:string[];origins?:OriginLocation[];paymentMethods:PaymentMethod[]};
const money=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);
const displayUnitPrice=(product:Product)=>product.wholesaleTiers?.filter(t=>product.quantity>=t.min_qty).sort((a,b)=>b.min_qty-a.min_qty)[0]?.price??product.price;
export default function CheckoutForm({slug,products,setupWarnings=[],origins=[],paymentMethods}:Props){
 const router=useRouter();const [name,setName]=useState('');const [phone,setPhone]=useState('');const [address,setAddress]=useState('');const [region,setRegion]=useState<AddressRegion|null>(null);const [promoCode,setPromoCode]=useState('');const [insurance,setInsurance]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [isCod,setIsCod]=useState(false);const [paymentMethodId,setPaymentMethodId]=useState(paymentMethods[0]?.id||'');const [shippingGroups,setShippingGroups]=useState<ShippingGroup[]>([]);const [selectedRates,setSelectedRates]=useState<Record<string,number>>({});const [quoteLoading,setQuoteLoading]=useState(false);const [quoteError,setQuoteError]=useState('');
 const hasPhysical=products.some(p=>p.productType!=='digital');
 const physicalProducts=products.filter(p=>p.productType!=='digital');
  const canOfferCod=physicalProducts.length>0&&physicalProducts.every(p=>p.allowCod);
 const subtotal=products.reduce((sum,p)=>sum+displayUnitPrice(p)*p.quantity,0);
 const shippingTotal=shippingGroups.reduce((sum,g)=>sum+(g.estimates[selectedRates[g.warehouseId]??0]?.price||0),0);
 const shippingPlatformFee=Math.min(Math.round(shippingTotal*0.04),3000);
 const shippingSelections=shippingGroups.map(g=>{const rate=g.estimates[selectedRates[g.warehouseId]??0];return rate?{warehouseId:g.warehouseId,courier:rate.courier,service:rate.service,serviceCode:rate.serviceCode,cargo:rate.cargo,codFee:isCod?rate.codFee:0}:null;});
 const codAvailable=canOfferCod&&shippingGroups.length>0&&shippingGroups.every(g=>g.estimates.some(rate=>!rate.unsupportedCod));
 const selectCod=()=>{if(!codAvailable)return;setSelectedRates(current=>{const next={...current};for(const group of shippingGroups){const rate=group.estimates[current[group.warehouseId]??0];if(!rate||rate.unsupportedCod){const index=group.estimates.findIndex(item=>!item.unsupportedCod);if(index>=0)next[group.warehouseId]=index;}}return next;});setIsCod(true);};
 const codFeeTotal=isCod?shippingGroups.reduce((sum,g)=>sum+(g.estimates[selectedRates[g.warehouseId]??0]?.codFee||0),0):0;
 const estimatedInsurance=hasPhysical&&insurance?Math.round(subtotal*0.005):0;
 const estimatedTotal=isCod?subtotal+shippingTotal+codFeeTotal:subtotal+shippingTotal+shippingPlatformFee+estimatedInsurance;
 const selectedPaymentMethod=paymentMethods.find(method=>method.id===paymentMethodId)||null;
 useEffect(()=>{
  if(!hasPhysical){setShippingGroups([]);setSelectedRates({});setQuoteError('');setQuoteLoading(false);return;}
  if(!region){setShippingGroups([]);setSelectedRates({});setQuoteError('');setQuoteLoading(false);return;}
  if(!/^[a-f0-9]{24}$/i.test(region.id||'')){setShippingGroups([]);setSelectedRates({});setQuoteError('Alamat wilayah ini belum memiliki ID tujuan Mengantar. Ongkir otomatis belum tersedia untuk kelurahan/kode pos tersebut.');setQuoteLoading(false);return;}
  const controller=new AbortController();
  setQuoteLoading(true);setQuoteError('');setShippingGroups([]);setSelectedRates({});
  fetch('/api/checkout/shipping-estimate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({storeSlug:slug,items:products.map(p=>({productId:p.id,quantity:p.quantity})),destinationId:region.id,codAmount:products.reduce((sum,p)=>sum+displayUnitPrice(p)*p.quantity,0)}),cache:'no-store',signal:controller.signal})
   .then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(payload.error||'Tarif pengiriman belum dapat dihitung.');return payload;})
   .then(payload=>{const rows=Array.isArray(payload.data)?payload.data as ShippingGroup[]:[];if(!rows.length)throw new Error('Data gudang atau layanan kurir untuk produk ini belum tersedia.');setShippingGroups(rows);setSelectedRates(Object.fromEntries(rows.map(group=>[group.warehouseId,0])));})
   .catch(error=>{if(!controller.signal.aborted){setShippingGroups([]);setQuoteError(error instanceof Error?error.message:'Tarif Mengantar belum dapat dihitung.');}})
   .finally(()=>{if(!controller.signal.aborted)setQuoteLoading(false);});
  return()=>controller.abort();
 },[slug,region?.id,region?.postalCode,products,hasPhysical]);

 async function submit(e:FormEvent){e.preventDefault();setError('');if(!isCod&&(!selectedPaymentMethod||!paymentMethodId)){setError('Pilih metode pembayaran terlebih dahulu.');return;}if(isCod&&!codAvailable){setError('COD tidak tersedia untuk pilihan kurir atau produk ini. Pilih layanan lain atau pembayaran transfer.');return;}if(hasPhysical&&(quoteLoading||!shippingGroups.length||shippingSelections.some(x=>!x))){setError(quoteError||'Tunggu sampai ongkir berhasil dihitung dan pilih layanan kurir untuk setiap gudang.');return;}setBusy(true);
  try{const res=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({storeSlug:slug,items:products.map(p=>({productId:p.id,variantId:p.variantId,quantity:p.quantity})),buyerName:name,buyerPhone:phone,buyerAddress:hasPhysical?address:'',buyerRegion:hasPhysical?region:null,shippingSelections:hasPhysical?shippingSelections:[],insurance:hasPhysical&&insurance,promoCode,paymentMode:isCod?'cod':'transfer',paymentMethodId:isCod?null:paymentMethodId,landingPageSlug:new URLSearchParams(window.location.search).get('lp')||'',landingPageVariant:new URLSearchParams(window.location.search).get('lp_variant')==='b'?'b':'a',attribution:(()=>{const q=new URLSearchParams(window.location.search);return {source:q.get('utm_source'),medium:q.get('utm_medium'),campaign:q.get('utm_campaign'),content:q.get('utm_content'),term:q.get('utm_term')}})()})});const data=await res.json();if(!res.ok){setError(data.error||'Pesanan belum berhasil dibuat.');return;}
   try{const key='trolionline-cart-v1';const raw=localStorage.getItem(key);const lines=raw?JSON.parse(raw):[];localStorage.setItem(key,JSON.stringify(Array.isArray(lines)?lines.filter((x:any)=>!products.some(p=>p.id===x.productId&&(p.variantId||null)===(x.variantId||null))):[]));}catch{}
   router.push('/pesanan/'+encodeURIComponent(data.code)+'?token='+encodeURIComponent(data.trackingToken));
  }catch{setError('Koneksi terganggu. Coba kembali.');}finally{setBusy(false);}
 }
 return (
  <form onSubmit={submit} className="mt-6 space-y-5 rounded-3xl border bg-white p-6 shadow-sm">
   {(setupWarnings.length>0)&&<section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><b>Pesanan belum dapat dikirim</b><ul className="mt-2 list-disc space-y-1 pl-5">{setupWarnings.map((warning,i)=><li key={i}>{warning}</li>)}</ul></section>}
   <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
    <h2 className="font-extrabold">Ringkasan produk ({products.length})</h2>
    {products.map(product => (
     <div key={product.id} className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 last:border-0 last:pb-0">
      <div className="min-w-0">
       <p className="font-bold">{product.name}</p>
       <p className="text-xs font-semibold text-slate-500">{product.productType === 'digital' ? 'Produk digital' : 'Produk fisik'}</p>
       {product.variantName && <p className="text-xs text-slate-500">Pilihan: {product.variantName}</p>}
       <p className="mt-1 text-sm text-slate-600">{money(displayUnitPrice(product))} × {product.quantity}</p>
       {product.productType !== 'digital' && <p className="text-xs text-slate-500">Stok tersedia {product.stock}</p>}
       {product.wholesaleTiers?.length ? <p className="mt-1 text-xs font-semibold text-emerald-700">Harga grosir: {product.wholesaleTiers.map(t => 'Beli ' + t.min_qty + '+ ' + money(t.price)).join(' · ')}</p> : null}
      </div>
      <b className="whitespace-nowrap">{money(displayUnitPrice(product) * product.quantity)}</b>
     </div>
    ))}
   </section>

   <section className="space-y-3">
    <h2 className="font-extrabold">Data penerima</h2>
    <label className="block text-sm font-bold">Nama lengkap
     <input required maxLength={120} value={name} onChange={e => setName(e.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" />
    </label>
    <label className="block text-sm font-bold">Nomor WhatsApp
     <input required type="tel" maxLength={30} value={phone} onChange={e => setPhone(e.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" />
    </label>
    {hasPhysical && (
     <>
      <label className="block text-sm font-bold">Detail alamat (nama jalan, nomor rumah, RT/RW, patokan)
       <textarea required maxLength={500} rows={3} value={address} onChange={e => setAddress(e.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" />
      </label>
      <MengantarAddressPicker required value={region} onChange={setRegion} />
      {region&&<section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
       <div className="flex items-center justify-between gap-2"><h3 className="font-extrabold">Review alamat pengiriman</h3><span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">Periksa alamat</span></div>
       <div className="mt-3 space-y-3">
        <div className="rounded-xl bg-slate-50 p-3">
         <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Alamat asal / pengirim</p>
         {origins.filter(origin=>products.some(product=>product.productType!=='digital'&&product.warehouseId===origin.id)).length>0?origins.filter(origin=>products.some(product=>product.productType!=='digital'&&product.warehouseId===origin.id)).map(origin=><div key={origin.id} className="mt-2 border-b border-slate-200 pb-2 last:border-0 last:pb-0">
          <p className="font-bold">{origin.name}</p>
          <p className="mt-1 text-sm text-slate-700">{[origin.address,origin.village,origin.district,origin.city,origin.province,origin.postalCode].filter(Boolean).join(', ')||'Alamat gudang belum lengkap'}</p>
          {(origin.picName||origin.phone)&&<p className="mt-1 text-xs text-slate-500">{[origin.picName,origin.phone].filter(Boolean).join(' · ')}</p>}
         </div>):<p className="mt-2 text-sm text-amber-700">Data alamat gudang asal belum tersedia.</p>}
        </div>
        <div className="rounded-xl bg-blue-50 p-3">
         <p className="text-xs font-extrabold uppercase tracking-wide text-blue-700">Alamat tujuan / penerima</p>
         <p className="mt-2 font-bold">{name.trim()||'Nama penerima belum diisi'}</p>
         <p className="text-sm text-slate-700">{phone.trim()||'Nomor WhatsApp belum diisi'}</p>
         <p className="mt-2 text-sm text-slate-800">{address.trim()||'Detail alamat belum diisi'}</p>
         <p className="mt-1 text-sm text-slate-700">{[region.village,region.district,region.city,region.province,region.postalCode].filter(Boolean).join(', ')}</p>
        </div>
       </div>
       <p className="mt-3 text-xs text-slate-500">Pastikan alamat asal dan tujuan sudah benar sebelum membuat pesanan. Jika ada beberapa gudang, setiap alamat asal ditampilkan terpisah.</p>
      </section>}
      <section className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
       <div className="flex items-center justify-between gap-2"><h3 className="font-extrabold">Ongkos kirim otomatis</h3><span className="text-xs font-semibold text-slate-500">Mengantar</span></div>
       <p className="mt-1 text-xs text-slate-600">Tarif dihitung dari gudang asal setiap produk, alamat tujuan, dan total berat barang.</p>
       {!region&&!quoteLoading&&<p className="mt-3 rounded-lg bg-white p-3 text-sm text-slate-600">Lengkapi alamat wilayah sampai kelurahan dan kode pos untuk menghitung ongkir otomatis.</p>}
       {quoteLoading&&<p role="status" className="mt-3 rounded-lg bg-white p-3 text-sm text-blue-800">Sedang menghitung ongkir dari Mengantar...</p>}
       {quoteError&&!quoteLoading&&<p role="alert" className="mt-3 rounded-lg bg-white p-3 text-sm text-red-700">{quoteError}</p>}
       {shippingGroups.map(group=><div key={group.warehouseId} className="mt-3 rounded-xl border bg-white p-3">
        <div className="flex flex-wrap justify-between gap-2"><b className="text-sm">{group.warehouse}</b><span className="text-xs text-slate-500">{group.quantity} barang · {group.weightKg} kg</span></div>
        <label className="mt-2 block text-xs font-bold">Pilih kurir dan layanan
         <select value={selectedRates[group.warehouseId]??0} onChange={e=>setSelectedRates(old=>({...old,[group.warehouseId]:Number(e.target.value)}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-3 text-sm">
          {group.estimates.map((rate,index)=><option key={rate.courier+'-'+rate.serviceCode+'-'+index} value={index}>{rate.courier}{rate.cargo?' Cargo':''} · {rate.service||'Reguler'} · {money(rate.price)}{rate.estimatedDate?' · '+rate.estimatedDate:''}</option>)}
         </select>
        </label>
       </div>)}
       {shippingGroups.length>0&&!quoteLoading&&<div className="mt-3 space-y-1 rounded-xl bg-white p-3 text-sm">
        {shippingGroups.map(group=><div key={group.warehouseId} className="flex justify-between gap-3"><span className="text-slate-600">{group.warehouse}</span><b>{money(group.estimates[selectedRates[group.warehouseId]??0]?.price||0)}</b></div>)}
        <div className="flex justify-between border-t pt-2"><span className="font-bold">Total ongkir</span><b className="text-base">{money(shippingTotal)}</b></div>
        {hasPhysical&&<div className="flex justify-between"><span>Estimasi biaya COD</span><b>{!canOfferCod?'Tidak diaktifkan penjual':codAvailable?money(shippingGroups.reduce((sum,g)=>sum+(g.estimates[selectedRates[g.warehouseId]??0]?.codFee||0),0)):'Belum ada tarif kurir COD'}</b></div>}
       </div>}
      </section>
     </>
    )}
    {!hasPhysical && (
     <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
      Produk digital tidak memerlukan alamat atau ongkos kirim. Tautan akses akan tersedia pada halaman pesanan setelah pembayaran diverifikasi penjual.
     </div>
    )}
   </section>

   {!isCod&&<section className="space-y-3">
    <h2 className="font-extrabold">Metode pembayaran</h2>
    <p className="text-xs text-slate-600">Pilih metode sekarang. Setelah pesanan dibuat, detail rekening/QRIS akan langsung ditampilkan bersama formulir upload bukti pembayaran.</p>
    {paymentMethods.length>0?<div className="space-y-2">{paymentMethods.map(method=><label key={method.id} className={'flex cursor-pointer items-start gap-3 rounded-xl border p-4 '+(paymentMethodId===method.id?'border-blue-600 bg-blue-50':'bg-white')}><input type="radio" name="checkout-payment-method" checked={paymentMethodId===method.id} onChange={()=>setPaymentMethodId(method.id)} className="mt-1"/><span><b>{method.label}</b><span className="block text-xs text-slate-500">{method.method_type==='bank'?'Transfer bank':method.method_type==='qris'?'QRIS':'E-wallet'}{method.provider_name?' · '+method.provider_name:''}</span>{method.account_number&&<span className="mt-1 block text-sm font-bold tracking-wide">{method.account_number}</span>}{method.account_holder&&<span className="block text-xs text-slate-600">Atas nama: {method.account_holder}</span>}{method.image_url&&<img src={method.image_url} alt={'QR pembayaran '+method.label} className="mt-2 h-24 w-24 rounded-lg border object-contain"/>}</span></label>)}</div>:<p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Penjual belum mengaktifkan rekening, QRIS, atau e-wallet. Pesanan transfer belum dapat dibuat. Hubungi penjual.</p>}
   </section>}

   {hasPhysical&&<section className="space-y-3">
     <h2 className="font-extrabold">Opsi COD</h2>
     <label className={"flex cursor-pointer items-start gap-3 rounded-xl border p-4 "+(isCod?"border-emerald-600 bg-emerald-50":"bg-white")}>
      <input type="checkbox" checked={isCod} disabled={!codAvailable} onChange={e=>{if(e.target.checked)selectCod();else setIsCod(false);}} className="mt-1"/>
      <span><b>Gunakan COD — Bayar di Tempat</b><span className="block text-xs text-slate-600">Jika tidak diaktifkan, pembayaran dilakukan melalui metode transfer yang dipilih di atas.</span>{!canOfferCod&&<span className="mt-1 block text-xs text-amber-700">COD belum diaktifkan pada semua produk di keranjang oleh penjual.</span>}{canOfferCod&&!codAvailable&&<span className="mt-1 block text-xs text-amber-700">Belum ada layanan kurir COD yang tersedia untuk alamat ini.</span>}{canOfferCod&&codAvailable&&<span className="mt-1 block text-xs text-emerald-700">Tersedia. Sistem akan memilih layanan kurir yang mendukung COD.</span>}</span>
     </label>
    </section>}

   <label className="block text-sm font-bold">Kode kupon (opsional)
    <input maxLength={32} value={promoCode} onChange={e => setPromoCode(e.target.value.toUpperCase())} placeholder="Masukkan kode kupon" className="mt-2 w-full rounded-xl border px-4 py-3 uppercase font-normal" />
    <span className="mt-1 block text-xs font-normal text-slate-500">Harga grosir, diskon produk, kupon, dan biaya asuransi dihitung ulang oleh sistem saat pesanan dibuat.</span>
   </label>

   {hasPhysical && (
    <label className="flex items-start gap-3 rounded-xl border p-4 text-sm">
     <input type="checkbox" checked={insurance} onChange={e => setInsurance(e.target.checked)} className="mt-1" />
     <span><b>Tambahkan asuransi pesanan</b><span className="block text-slate-500">Biaya 0,5% dihitung server setelah potongan harga diterapkan.</span></span>
    </label>
   )}

   <div className="space-y-2 border-t pt-4 text-sm">
    <div className="flex justify-between text-base"><b>Subtotal produk</b><b>{money(subtotal)}</b></div>
    {hasPhysical ? (
     <div className="space-y-1 rounded-xl bg-slate-50 p-3">
      <div className="flex justify-between"><span>Ongkos kirim</span><b>{shippingGroups.length?money(shippingTotal):'Belum dihitung'}</b></div>
      {!isCod&&<div className="flex justify-between"><span>Biaya layanan pengiriman</span><b>{shippingGroups.length?money(shippingPlatformFee):'—'}</b></div>}{isCod&&<p className="pt-1 text-xs text-slate-500">Fee layanan platform dan asuransi (jika dipilih) ditangani penjual dan dibayarkan terpisah kepada admin.</p>}
      {isCod&&<div className="flex justify-between"><span>Biaya COD</span><b>{money(codFeeTotal)}</b></div>}
      <div className="flex justify-between"><span>Estimasi asuransi</span><b>{insurance?money(estimatedInsurance):money(0)}</b></div><div className="flex justify-between border-t pt-2 text-base"><b>Estimasi total pembayaran</b><b>{money(estimatedTotal)}</b></div><p className="pt-1 text-xs text-slate-500">{isCod?'Estimasi yang dibayarkan kepada kurir saat barang diterima.':'Estimasi total transfer ke rekening/metode yang dipilih.'} Diskon produk dan kupon akan mengurangi total; nilai akhir divalidasi ulang saat pesanan dibuat.</p>
     </div>
    ) : (
     <div className="space-y-2 rounded-xl bg-slate-50 p-3">
      <p className="text-xs text-emerald-700">Produk digital tidak dikenakan ongkos kirim.</p>
      <div className="flex justify-between"><span>Estimasi total pembayaran</span><b>{money(estimatedTotal)}</b></div>
      <p className="text-xs text-slate-500">Estimasi sebelum potongan promo/kupon. Nilai akhir divalidasi ulang saat pesanan dibuat.</p>
     </div>
    )}
   </div>

   {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
   <button disabled={busy || setupWarnings.length>0 || (hasPhysical&&(quoteLoading||!shippingGroups.length||shippingSelections.some(x=>!x))) || (isCod&&!codAvailable) || (!isCod&&(!paymentMethodId||paymentMethods.length===0))} className="w-full rounded-xl bg-blue-600 px-5 py-3 font-extrabold text-white disabled:opacity-60">{busy ? 'Menyimpan pesanan...' : hasPhysical&&quoteLoading ? 'Menghitung ongkir...' : isCod ? 'Buat pesanan COD' : 'Buat pesanan'}</button>
   <p className="text-xs text-slate-500">Tidak perlu membuat akun untuk memesan. Simpan tautan privat pesanan yang muncul setelah checkout. Produk dari toko berbeda harus checkout secara terpisah.</p>
  </form>
 );
}
