import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '../../lib/supabase/server';
import AdminSellerActions from './actions';

export const dynamic='force-dynamic';
type SellerRecord={id:string;store_name:string;store_slug:string|null;email:string|null;phone:string|null;seller_status:string;membership_status:string;membership_expires_at:string|null;trial_ends_at:string|null;created_at:string;seller_registration_details:Array<{full_name:string;personal_address:string;business_name:string;business_type:string;business_address:string;bank_name:string;bank_account_number:string;bank_account_name:string}>};
type Order={id:string;total:number;subtotal:number;discount:number;shipping_fee_platform:number;status:string;payment_status:string;created_at:string};
type FinanceKind={kind:string;total_received:number;total_due:number;outstanding_amount:number;entry_count:number};
const money=(value:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(value||0);
const paid=(order:Order)=>order.payment_status==='verified'||['processing','shipped','completed'].includes(order.status);
const dayLabel=(date:Date)=>date.toLocaleDateString('id-ID',{weekday:'short'});

export default async function AdminPage(){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/masuk');
 const {data:isAdmin,error:adminError}=await db.rpc('current_user_is_admin');
 if(adminError||!isAdmin)redirect('/seller');
 const now=new Date();
 const monthStart=new Date(now.getFullYear(),now.getMonth(),1);
 const [{data:sellers,error:sellerError,count:sellerCount},{data:orders,error:orderError},{data:payments,error:paymentError},{data:finance,error:financeError}]=await Promise.all([
  db.from('profiles').select('id,store_name,store_slug,email,phone,seller_status,membership_status,membership_expires_at,trial_ends_at,created_at,seller_registration_details(full_name,personal_address,business_name,business_type,business_address,bank_name,bank_account_number,bank_account_name)',{count:'exact'}).not('seller_status','is',null).order('created_at',{ascending:false}).limit(300),
  db.from('orders').select('id,total,subtotal,discount,shipping_fee_platform,status,payment_status,created_at').gte('created_at',monthStart.toISOString()).order('created_at',{ascending:false}).limit(5000),
  db.from('membership_payments').select('amount').eq('status','verified').gte('submitted_at',monthStart.toISOString()).limit(5000),
  db.from('admin_finance_kind_summary').select('kind,total_received,total_due,outstanding_amount,entry_count')
 ]);
 const sellerRows=(sellers||[]) as SellerRecord[];
 const orderRows=(orders||[]) as Order[];
 const paidOrders=orderRows.filter(paid);
 const sales=paidOrders.reduce((n,o)=>n+Math.max(0,Number(o.subtotal||0)-Number(o.discount||0)),0);
 const shippingFees=paidOrders.reduce((n,o)=>n+Math.max(0,Number(o.shipping_fee_platform||0)),0);
 const membershipIncome=(payments||[]).reduce((n,p)=>n+Number(p.amount||0),0);
 const active=sellerRows.filter(s=>s.seller_status==='active').length;
 const suspended=sellerRows.filter(s=>s.seller_status==='suspended').length;
 const trial=sellerRows.filter(s=>s.trial_ends_at&&new Date(s.trial_ends_at)>now&&s.membership_status!=='active').length;
 const expired=sellerRows.filter(s=>(s.membership_status==='expired')||(s.membership_status==='active'&&!!s.membership_expires_at&&new Date(s.membership_expires_at)<=now)||((s.membership_status!=='active')&&!!s.trial_ends_at&&new Date(s.trial_ends_at)<=now)).length;
 const totalMembers=sellerCount??sellerRows.length;
 const kinds=(finance||[]) as FinanceKind[];
 const outstanding=kinds.filter(x=>x.kind!=='affiliate_payable').reduce((n,x)=>n+Number(x.outstanding_amount||0),0);
 const last7=Array.from({length:7},(_,i)=>{const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()-(6-i));const key=date.toISOString().slice(0,10);const amount=paidOrders.filter(o=>o.created_at.slice(0,10)===key).reduce((n,o)=>n+Math.max(0,Number(o.subtotal||0)-Number(o.discount||0)),0);return {key,label:dayLabel(date),amount};});
 const maxDaily=Math.max(1,...last7.map(x=>x.amount));
 const errors=[sellerError&&'Daftar member',orderError&&'Ringkasan pesanan',paymentError&&'Pembayaran membership',financeError&&'Rekonsiliasi keuangan'].filter(Boolean);
 return <main className="min-h-screen bg-[#f5f6f8]"><div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
  <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-extrabold tracking-[.18em] text-[#c85b20]">PUSAT KENDALI TROLIONLINE</p><h1 className="mt-2 text-2xl font-black text-[#101d38] sm:text-3xl">Dashboard Super Admin</h1><p className="mt-1 text-sm text-slate-500">Pantau member, penjualan, dan operasional platform.</p></div><span className="rounded-xl bg-[#101d38] px-4 py-3 text-sm font-bold text-white">Administrator</span></div>
  {errors.length>0&&<p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Sebagian data belum dapat dimuat: {errors.join(', ')}. Angka yang tersedia tetap ditampilkan, bagian yang gagal tidak dihitung sebagai nol.</p>}
  <div className="mt-6 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-black text-[#101d38]">Ringkasan bulan ini</h2><p className="text-xs text-slate-500">{now.toLocaleDateString('id-ID',{month:'long',year:'numeric'})}</p></div><Link href="/admin/keuangan" className="text-sm font-bold text-[#c85b20]">Buka laporan keuangan →</Link></div>
  <section className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-slate-500">Total member</p><p className="mt-2 text-2xl font-black text-[#101d38]">{totalMembers}</p><p className="mt-1 text-xs text-slate-400">Seluruh akun seller terdaftar</p></article>
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-slate-500">Member aktif</p><p className="mt-2 text-2xl font-black text-[#101d38]">{active}</p><p className="mt-1 text-xs text-slate-400">Status akun Seller aktif</p></article>
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-slate-500">Omzet toko</p><p className="mt-2 text-xl font-black text-[#101d38] sm:text-2xl">{money(sales)}</p><p className="mt-1 text-xs text-slate-400">Pesanan terbayar bulan ini</p></article>
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-slate-500">Pendapatan membership</p><p className="mt-2 text-xl font-black text-[#101d38] sm:text-2xl">{money(membershipIncome)}</p><p className="mt-1 text-xs text-slate-400">Pembayaran membership terverifikasi</p></article>
  </section>
  <section className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">Biaya pengiriman platform</p><p className="mt-1 text-lg font-black text-[#101d38]">{money(shippingFees)}</p></article>
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">Masa uji coba aktif</p><p className="mt-1 text-lg font-black text-[#101d38]">{trial}</p></article>
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">Keanggotaan kedaluwarsa</p><p className="mt-1 text-lg font-black text-[#101d38]">{expired}</p></article>
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">Akun dinonaktifkan</p><p className="mt-1 text-lg font-black text-[#101d38]">{suspended}</p></article>
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">Sisa kewajiban setoran seller</p><p className="mt-1 text-lg font-black text-[#101d38]">{financeError?'Tidak tersedia':money(outstanding)}</p></article>
  </section>
  <section className="mt-5 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-black text-[#101d38]">Grafik omzet toko</h2><p className="text-xs text-slate-500">7 hari terakhir · pembayaran terverifikasi</p></div><span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-[#c85b20]">Mingguan</span></div><div className="mt-6 flex h-40 items-end gap-2 sm:gap-4">{last7.map(x=><div key={x.key} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><div className="flex h-32 w-full items-end rounded-t-lg bg-slate-100"><div title={money(x.amount)} className="w-full rounded-t-lg bg-[#f47732]" style={{height:Math.max(4,(x.amount/maxDaily)*100)+'%'}}/></div><span className="text-[10px] font-semibold text-slate-500">{x.label}</span></div>)}</div></article>
   <article className="rounded-2xl border border-[#e7e9ee] bg-white p-5 shadow-sm"><h2 className="font-black text-[#101d38]">Kondisi keanggotaan</h2><p className="mt-1 text-xs text-slate-500">Berdasarkan tanggal uji coba dan masa keanggotaan</p><div className="mt-4 space-y-4"><div><div className="flex justify-between text-sm"><span>Aktif</span><b>{active}</b></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{width:(sellerRows.length?active/sellerRows.length*100:0)+'%'}}/></div></div><div><div className="flex justify-between text-sm"><span>Dinonaktifkan</span><b>{suspended}</b></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-orange-400" style={{width:(sellerRows.length?suspended/sellerRows.length*100:0)+'%'}}/></div></div><div className="flex justify-between text-sm"><span>Uji coba aktif</span><b>{trial}</b></div><div className="flex justify-between text-sm"><span>Kedaluwarsa</span><b>{expired}</b></div><p className="text-xs leading-5 text-slate-500">Data masa aktif dihitung dari tanggal yang tersimpan pada akun masing-masing member.</p></div></article>
  </section>
  <section className="mt-5"><h2 className="mb-3 font-black text-[#101d38]">Menu pengelolaan</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[['Kelola Member','/admin/keanggotaan','Data, status, dan masa aktif member'],['Keuangan dan Laporan','/admin/keuangan','Penerimaan, kewajiban, dan rekonsiliasi'],['Pengiriman','/admin/pengiriman','Pantau pesanan dan status pengiriman'],['Setoran Seller','/admin/setoran','Periksa setoran dan bukti transfer'],['Pengaturan Platform','/admin/pengaturan','Rekening, harga paket, dan layanan'],['Kelola Domain Toko','/admin/domain-toko','Tinjau dan aktifkan domain khusus milik seller'],['Pemeriksaan Layanan','/admin/diagnostik','Periksa konfigurasi layanan'],['Kelola Ulasan','/admin/ulasan','Atur ulasan yang tampil di landing page']].map(([label,href,desc])=><Link key={href} href={href} className="rounded-xl border border-[#e7e9ee] bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#f47732]"><p className="font-extrabold text-[#101d38]">{label}<span className="float-right text-[#f47732]">→</span></p><p className="mt-1 text-xs text-slate-500">{desc}</p></Link>)}</div></section>
  <section className="mt-7"><div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="font-black text-[#101d38]">Pengelolaan member</h2><p className="text-xs text-slate-500">Data pendaftaran dan status akun seller</p></div><Link href="/admin/keanggotaan" className="text-sm font-bold text-[#c85b20]">Kelola lengkap →</Link></div>{sellerError?<p className="mt-3 rounded-xl bg-red-50 p-4 text-sm text-red-700">Daftar member belum dapat dimuat. Periksa koneksi dan hak akses Admin.</p>:<AdminSellerActions sellers={sellerRows}/>}</section>
 </div></main>;
}
