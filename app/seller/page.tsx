import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '../../lib/supabase/server';
import SellerPickupAutoSync from '../../components/seller-pickup-auto-sync';

export const dynamic='force-dynamic';
type Product={id:string;name:string;price:number;stock:number|null;is_active:boolean};
type Order={id:string;code:string;total:number;subtotal:number;discount:number;status:string;payment_status:string;created_at:string;items:Array<{quantity?:number;product_id?:string}>|null};
const money=(value:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(value||0);
const paid=(order:Order)=>order.payment_status==='verified'||['processing','shipped','completed'].includes(order.status);
const dayLabel=(date:Date)=>date.toLocaleDateString('id-ID',{weekday:'short'});

export default async function SellerDashboard(){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/masuk');
 const {data:profile}=await db.from('profiles').select('store_name,store_slug,domain_type,custom_domain,domain_status,seller_status,membership_status,membership_expires_at,trial_ends_at').eq('id',user.id).maybeSingle();
 if(!profile)redirect('/akun');
 const monthStart=new Date();monthStart.setDate(1);monthStart.setHours(0,0,0,0);
 const [{data:productRows,error:productError},{data:orderRows,error:orderError},{count:productCount,error:productCountError},{count:activeProductCount,error:activeProductCountError}]=await Promise.all([
  db.from('products').select('id,name,price,stock,is_active').eq('owner_id',user.id).order('created_at',{ascending:false}).limit(8),
  db.from('orders').select('id,code,total,subtotal,discount,status,payment_status,created_at,items').eq('store_id',user.id).gte('created_at',monthStart.toISOString()).order('created_at',{ascending:false}).limit(1000),
  db.from('products').select('id',{count:'exact',head:true}).eq('owner_id',user.id),
  db.from('products').select('id',{count:'exact',head:true}).eq('owner_id',user.id).eq('is_active',true)
 ]);
 const products=(productRows||[]) as Product[];
 const orders=(orderRows||[]) as Order[];
 const paidOrders=orders.filter(paid);
 const turnover=paidOrders.reduce((sum,o)=>sum+Math.max(0,Number(o.subtotal||0)-Number(o.discount||0)),0);
 const sold=paidOrders.reduce((sum,o)=>sum+(o.items||[]).reduce((n,item)=>n+Math.max(0,Number(item.quantity||0)),0),0);
 const last7=Array.from({length:7},(_,i)=>{const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()-(6-i));const key=date.toISOString().slice(0,10);const amount=paidOrders.filter(o=>o.created_at.slice(0,10)===key).reduce((n,o)=>n+Math.max(0,Number(o.subtotal||0)-Number(o.discount||0)),0);return {key,label:dayLabel(date),amount};});
 const maxDaily=Math.max(1,...last7.map(x=>x.amount));
 const productSummaryError=productCountError||activeProductCountError;
 const totalProducts=productCount??0;
 const totalActiveProducts=activeProductCount??0;
 const membershipValid=profile.membership_status==='active'&&profile.membership_expires_at&&new Date(profile.membership_expires_at)>new Date();
 const trialValid=profile.trial_ends_at&&new Date(profile.trial_ends_at)>new Date();
 const storeHost=profile.domain_type==='custom'&&profile.domain_status==='active'&&profile.custom_domain?profile.custom_domain:profile.store_slug+'.trolionline.com';
 const statusText=profile.seller_status==='active'?'Toko aktif':profile.seller_status==='suspended'?'Akun dinonaktifkan sementara':'Perlu pemeriksaan akun';
 return <main className="min-h-screen min-w-0 overflow-x-hidden bg-[#f5f6f8]">
  <div className="mx-auto w-full max-w-7xl min-w-0 px-3 py-5 sm:px-6 sm:py-6 lg:px-8">
   <div className="flex flex-wrap items-center justify-between gap-4">
    <div><p className="text-xs font-extrabold tracking-[.18em] text-[#c85b20]">RUANG USAHA SELLER</p><h1 className="mt-2 text-2xl font-black text-[#101d38] sm:text-3xl">Dashboard Toko</h1><p className="mt-1 text-sm text-slate-500">Selamat datang di {profile.store_name||'toko kamu'}.</p></div>
    {profile.store_slug&&<Link href={'https://'+storeHost} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-xl bg-[#f47732] px-3 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-[#dc6729] sm:px-4 sm:text-sm">Lihat Toko Saya ↗</Link>}
   </div>
   <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7e9ee] bg-white p-4 shadow-sm">
    <div><p className="font-extrabold text-[#101d38]">{statusText}</p><p className="mt-1 text-sm text-slate-500">{membershipValid?'Keanggotaan aktif sampai '+new Date(profile.membership_expires_at as string).toLocaleDateString('id-ID'):trialValid?'Uji coba gratis aktif sampai '+new Date(profile.trial_ends_at as string).toLocaleDateString('id-ID'):'Masa aktif perlu diperpanjang.'}</p></div>
    {!membershipValid&&!trialValid&&<Link href="/seller/keanggotaan" className="rounded-lg bg-orange-50 px-4 py-2 text-sm font-bold text-orange-800">Perpanjang Rp49.000</Link>}
   </section>
   <SellerPickupAutoSync />
   {(productError||productSummaryError)&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Ringkasan produk belum dapat dimuat lengkap. Coba muat ulang halaman.</p>}
   {orderError&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Ringkasan pesanan belum dapat dimuat. Coba muat ulang halaman.</p>}
   <div className="mt-5 flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-lg font-black text-[#101d38]">Ringkasan penjualan</h2><p className="text-xs text-slate-500">Periode bulan berjalan · berdasarkan pesanan yang pembayarannya terverifikasi</p></div><Link href="/seller/pesanan" className="text-sm font-bold text-[#c85b20]">Semua pesanan →</Link></div>
   <section className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-slate-500">Omzet produk</p><p className="mt-2 text-xl font-black text-[#101d38] sm:text-2xl">{orderError?'—':money(turnover)}</p><p className="mt-1 text-xs text-slate-400">Setelah diskon, belum termasuk ongkir</p></article>
    <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-slate-500">Pesanan terbayar</p><p className="mt-2 text-2xl font-black text-[#101d38]">{orderError?'—':paidOrders.length}</p><p className="mt-1 text-xs text-slate-400">Pembayaran sudah diverifikasi</p></article>
    <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-slate-500">Produk terjual</p><p className="mt-2 text-2xl font-black text-[#101d38]">{orderError?'—':sold}</p><p className="mt-1 text-xs text-slate-400">Jumlah barang dari pesanan terbayar</p></article>
    <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-slate-500">Produk aktif</p><p className="mt-2 text-2xl font-black text-[#101d38]">{productSummaryError?'—':totalActiveProducts}</p><p className="mt-1 text-xs text-slate-400">Dari {productSummaryError?'—':totalProducts} produk seluruhnya</p></article>
   </section>
   <section className="mt-5 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
    <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm">
     <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-black text-[#101d38]">Grafik omzet harian</h2><p className="text-xs text-slate-500">7 hari terakhir</p></div><span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-[#c85b20]">Mingguan</span></div>
     <div className="mt-6 flex h-40 items-end gap-2 sm:gap-4">{last7.map(x=><div key={x.key} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><div className="flex h-32 w-full items-end rounded-t-lg bg-slate-100"><div title={orderError?'Data belum tersedia':money(x.amount)} className="w-full rounded-t-lg bg-[#f47732]" style={{height:Math.max(4,(x.amount/maxDaily)*100)+'%'}}/></div><span className="text-[10px] font-semibold text-slate-500">{x.label}</span></div>)}</div>
    </article>
    <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm">
     <h2 className="font-black text-[#101d38]">Laporan laba rugi</h2><p className="mt-1 text-xs text-slate-500">Informasi perhitungan usaha</p>
     <div className="mt-4 rounded-xl bg-amber-50 p-4"><p className="text-sm font-extrabold text-amber-900">Laba bersih belum dapat dihitung</p><p className="mt-2 text-sm leading-6 text-amber-800">Data harga modal produk dan biaya operasional belum tersedia secara konsisten. Kami tidak menampilkan angka laba perkiraan agar laporan keuangan tetap akurat.</p></div>
     <div className="mt-4 flex items-center justify-between border-b py-3 text-sm"><span className="text-slate-500">Omzet produk terverifikasi</span><b className="text-[#101d38]">{orderError?'—':money(turnover)}</b></div>
     <div className="flex items-center justify-between py-3 text-sm"><span className="text-slate-500">Pesanan menunggu pembayaran</span><b className="text-[#101d38]">{orderError?'—':orders.filter(o=>o.payment_status!=='verified'&&!['cancelled','payment_rejected'].includes(o.status)).length}</b></div>
    </article>
   </section>
   <section className="mt-5 grid gap-4 lg:grid-cols-2">
    <article className="min-w-0 overflow-hidden rounded-2xl border border-[#e7e9ee] bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><h2 className="font-black text-[#101d38]">Produk terbaru</h2><Link href="/seller/produk" className="text-sm font-bold text-[#c85b20]">Kelola →</Link></div>{products.length?<div className="mt-3 max-h-72 divide-y overflow-y-auto overscroll-contain">{products.slice(0,5).map(p=><div key={p.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="line-clamp-2 break-words text-sm font-bold text-[#101d38]">{p.name}</p><p className="text-xs text-slate-500">Stok {p.stock??0} · {p.is_active?'Ditampilkan':'Disembunyikan'}</p></div><b className="shrink-0 text-sm">{money(p.price)}</b></div>)}</div>:<p className="py-8 text-center text-sm text-slate-500">Belum ada produk. Tambahkan produk pertamamu.</p>}</article>
    <article className="min-w-0 overflow-hidden rounded-2xl border border-[#e7e9ee] bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><h2 className="font-black text-[#101d38]">Pesanan terbaru</h2><Link href="/seller/pesanan" className="text-sm font-bold text-[#c85b20]">Lihat semua →</Link></div>{orders.length?<div className="mt-3 max-h-72 divide-y overflow-y-auto overscroll-contain">{orders.slice(0,5).map(o=><div key={o.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="break-all text-sm font-bold text-[#101d38]">{o.code}</p><p className="text-xs text-slate-500">{new Date(o.created_at).toLocaleDateString('id-ID')} · {o.payment_status==='verified'?'Terbayar':o.status}</p></div><b className="shrink-0 text-sm">{money(o.total)}</b></div>)}</div>:<p className="py-8 text-center text-sm text-slate-500">Belum ada pesanan masuk.</p>}</article>
   </section>
   <section className="mt-5"><h2 className="mb-3 font-black text-[#101d38]">Akses cepat</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[['Produk Saya','/seller/produk','Kelola katalog toko'],['Pesanan','/seller/pesanan','Periksa pesanan masuk'],['Info Akun','/seller/keanggotaan','Masa aktif dan pembayaran'],['Gudang','/seller/gudang','Atur lokasi stok'],['Promo dan Diskon','/seller/promo','Atur promo toko'],['Pengaturan Toko','/seller/pengaturan','Domain dan media sosial'],['Setoran','/seller/setoran','Lihat kewajiban dan setoran'],['Harga Grosir','/seller/reseller','Atur harga reseller']].map(([label,href,desc])=><Link key={href} href={href} className="rounded-xl border border-[#e7e9ee] bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#f47732]"><p className="font-extrabold text-[#101d38]">{label}<span className="float-right text-[#f47732]">→</span></p><p className="mt-1 text-xs text-slate-500">{desc}</p></Link>)}</div></section>
  </div>
 </main>;
}
