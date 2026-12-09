'use client';
import { FormEvent,useState } from 'react';
import MengantarAddressPicker, { type AddressRegion } from '../../../../components/mengantar-address-picker';
import { useRouter } from 'next/navigation';
type Tier={min_qty:number;price:number};
type Product={id:string;productType:'fisik'|'digital';variantId:string|null;variantName:string|null;name:string;price:number;stock:number;image:string|null;quantity:number;wholesaleTiers?:Tier[]};
type PaymentMethod={id:string;method_type:'bank'|'qris'|'ewallet';label:string;provider_name:string|null;account_number:string|null;account_holder:string|null;image_url:string|null};
type Props={slug:string;products:Product[];paymentMethods:PaymentMethod[];setupWarnings?:string[]};
const money=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);
const displayUnitPrice=(product:Product)=>product.wholesaleTiers?.filter(t=>product.quantity>=t.min_qty).sort((a,b)=>b.min_qty-a.min_qty)[0]?.price??product.price;
export default function CheckoutForm({slug,products,paymentMethods,setupWarnings=[]}:Props){
 const router=useRouter();const [name,setName]=useState('');const [phone,setPhone]=useState('');const [address,setAddress]=useState('');const [region,setRegion]=useState<AddressRegion|null>(null);const [promoCode,setPromoCode]=useState('');const [insurance,setInsurance]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [paymentMethodId,setPaymentMethodId]=useState(paymentMethods[0]?.id||'');
 const hasPhysical=products.some(p=>p.productType!=='digital');
 const subtotal=products.reduce((sum,p)=>sum+displayUnitPrice(p)*p.quantity,0);
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');
  try{const res=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({storeSlug:slug,items:products.map(p=>({productId:p.id,variantId:p.variantId,quantity:p.quantity})),buyerName:name,buyerPhone:phone,buyerAddress:hasPhysical?address:'',buyerRegion:hasPhysical?region:null,insurance:hasPhysical&&insurance,promoCode,paymentMethodId})});const data=await res.json();if(!res.ok){setError(data.error||'Pesanan belum berhasil dibuat.');return;}
   try{const key='trolionline-cart-v1';const raw=localStorage.getItem(key);const lines=raw?JSON.parse(raw):[];localStorage.setItem(key,JSON.stringify(Array.isArray(lines)?lines.filter((x:any)=>!products.some(p=>p.id===x.productId&&(p.variantId||null)===(x.variantId||null))):[]));}catch{}
   router.push('/pesanan/'+encodeURIComponent(data.code)+'?token='+encodeURIComponent(data.trackingToken));
  }catch{setError('Koneksi terganggu. Coba kembali.');}finally{setBusy(false);}
 }
 return (
  <form onSubmit={submit} className="mt-6 space-y-5 rounded-3xl border bg-white p-6 shadow-sm">
   {(setupWarnings.length>0||paymentMethods.length===0)&&<section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><b>Pesanan belum dapat dikirim</b><ul className="mt-2 list-disc space-y-1 pl-5">{setupWarnings.map((warning,i)=><li key={i}>{warning}</li>)}{paymentMethods.length===0&&<li>Penjual belum mengaktifkan metode pembayaran. Penjual perlu menambahkan rekening bank, QRIS, atau e-wallet terlebih dahulu.</li>}</ul></section>}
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
     </>
    )}
    {!hasPhysical && (
     <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
      Produk digital tidak memerlukan alamat atau ongkos kirim. Tautan akses akan tersedia pada halaman pesanan setelah pembayaran diverifikasi penjual.
     </div>
    )}
   </section>

   <section className="space-y-3">
    <h2 className="font-extrabold">Pilih metode pembayaran</h2>
    {paymentMethods.length > 0 ? (
     paymentMethods.map(method => (
      <label key={method.id} className={'flex cursor-pointer items-start gap-3 rounded-xl border p-4 ' + (paymentMethodId === method.id ? 'border-blue-600 bg-blue-50' : 'bg-white')}>
       <input required type="radio" name="paymentMethod" value={method.id} checked={paymentMethodId === method.id} onChange={() => setPaymentMethodId(method.id)} className="mt-1" />
       <span className="min-w-0 flex-1">
        <b>{method.label}</b>
        <span className="block text-xs text-slate-500">{method.method_type === 'bank' ? 'Transfer bank' : method.method_type === 'qris' ? 'QRIS' : 'E-wallet'}{method.provider_name ? ' · ' + method.provider_name : ''}</span>
        {method.account_number && <span className="mt-1 block text-sm font-bold">{method.account_number}</span>}
        {method.account_holder && <span className="block text-xs text-slate-500">a.n. {method.account_holder}</span>}
        {method.image_url && <img src={method.image_url} alt="QRIS" className="mt-2 max-h-40 rounded-lg border bg-white object-contain" />}
       </span>
      </label>
     ))
    ) : (
     <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Toko belum menyediakan metode pembayaran. Hubungi penjual atau coba kembali setelah metode pembayaran tersedia.</p>
    )}
   </section>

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
    <div className="flex justify-between text-base"><b>Subtotal sementara sebelum diskon/kupon</b><b>{money(subtotal)}</b></div>
    {hasPhysical ? (
     <p className="text-xs text-slate-500">Ongkos kirim dan fee pengiriman dikonfirmasi penjual setelah pesanan dibuat. Jangan transfer sebelum menerima total akhir.</p>
    ) : (
     <p className="text-xs text-emerald-700">Tidak ada ongkos kirim. Setelah penjual memeriksa pembayaran, tautan produk digital akan dibuka melalui halaman pesanan privat.</p>
    )}
   </div>

   {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
   <button disabled={busy || !paymentMethods.length || !paymentMethodId || setupWarnings.length>0} className="w-full rounded-xl bg-blue-600 px-5 py-3 font-extrabold text-white disabled:opacity-60">{busy ? 'Menyimpan pesanan...' : 'Buat pesanan'}</button>
   <p className="text-xs text-slate-500">Tidak perlu membuat akun untuk memesan. Simpan tautan privat pesanan yang muncul setelah checkout. Produk dari toko berbeda harus checkout secara terpisah.</p>
  </form>
 );
}
