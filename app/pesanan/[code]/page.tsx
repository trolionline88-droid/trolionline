import { createHash } from 'node:crypto';
import { notFound } from 'next/navigation';
import { createAdminClient } from '../../../lib/supabase/admin';
import PaymentMethodPicker from './PaymentMethodPicker';
import PaymentProofForm from './PaymentProofForm';
import { canSubmitOrderPaymentProof } from '../../../lib/commerce/payment-proof';

export const dynamic = 'force-dynamic';
type Item = { product_id?: string; product_type?: string; name?: string; variant_name?: string | null; quantity?: number; unit_price?: number; line_total?: number; line_discount?: number; price_type?: string };
const money = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n || 0);
const labels: Record<string, string> = {
  awaiting_shipping_quote: 'Menunggu konfirmasi ongkir', awaiting_payment: 'Menunggu pembayaran',
  processing: 'Diproses penjual', shipped: 'Dalam pengiriman', completed: 'Selesai',
  cancelled: 'Dibatalkan', pending: 'Menunggu pemeriksaan', verified: 'Pembayaran terverifikasi',
  cod_pending: 'COD — dibayar saat pesanan diterima', rejected: 'Pembayaran perlu diperbaiki', payment_rejected: 'Pembayaran perlu diperbaiki', proof_submitted: 'Bukti transfer sedang diperiksa'
};

export default async function GuestOrderTrackingPage({ params, searchParams }: {
  params: Promise<{ code: string }>; searchParams: Promise<{ token?: string }>
}) {
  const [{ code }, { token }] = await Promise.all([params, searchParams]);
  if (!token || token.length < 40 || token.length > 100) notFound();
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const admin = createAdminClient();
  const { data: access } = await admin.from('order_access_tokens').select('order_id')
    .eq('token_hash', tokenHash).is('revoked_at', null).gt('expires_at', new Date().toISOString()).maybeSingle();
  if (!access) notFound();
  const { data: order } = await admin.from('orders')
    .select('id,code,store_id,items,subtotal,shipping_cost,shipping_fee_platform,cod_fee,is_cod,discount,total,status,payment_status,created_at,insurance_fee,shipping_address,promo_code,courier,service,resi,payment_method_snapshot')
    .eq('id', access.order_id).eq('code', code).maybeSingle();
  if (!order) notFound();
  const { data: store } = await admin.from('profiles')
    .select('store_name,bank_name,bank_account_number,bank_account_name,qris_url').eq('id', order.store_id).maybeSingle();
  const items = Array.isArray(order.items) ? order.items as Item[] : [];
  const {data:paymentMethods}=await admin.from('seller_payment_methods').select('id,method_type,label,provider_name,account_number,account_holder,image_url').eq('seller_id',order.store_id).eq('is_active',true).order('sort_order').order('created_at');
  const {data:shipmentRows}=await admin.from('order_shipments').select('warehouse_id,courier,service,shipping_cost,weight_gram,quantity,cargo').eq('order_id',order.id).order('created_at');
  const shipmentWarehouseIds=[...new Set((shipmentRows||[]).map(row=>row.warehouse_id))];
  const shipmentWarehouseResult=shipmentWarehouseIds.length?await admin.from('warehouses').select('id,name').in('id',shipmentWarehouseIds):null;const shipmentWarehouses=shipmentWarehouseResult?.data||[];
  const warehouseNameById=new Map((shipmentWarehouses||[]).map(row=>[row.id,row.name]));

  const canPay = canSubmitOrderPaymentProof(order);
  const paymentSnapshot=order.payment_method_snapshot as {id?:string;method_type?:string;label?:string;provider_name?:string|null;account_number?:string|null;account_holder?:string|null;image_url?:string|null}|null;
  const hasSelectedPayment=!!paymentSnapshot?.id;
  const digitalOnly=items.length>0&&items.every(item=>item.product_type==='digital');
  const hasTracking = Boolean(order.courier || order.service || order.resi);
  let digitalProducts: Array<{name:string;link:string}> = [];
  if(order.payment_status==='verified'){
    const productIds=[...new Set(items.map(item=>item.product_id).filter((id):id is string=>typeof id==='string'))];
    if(productIds.length){
      const {data:delivered}=await admin.from('products').select('id,name,type,digital_link').eq('owner_id',order.store_id).in('id',productIds);
      const deliveredById=new Map((delivered||[]).filter(p=>p.type==='digital'&&typeof p.digital_link==='string'&&/^https?:\/\//i.test(p.digital_link)).map(p=>[p.id,p]));
      digitalProducts=items.filter(item=>item.product_id&&deliveredById.has(item.product_id)).map(item=>{const product=deliveredById.get(item.product_id!)!;return {name:product.name||item.name||'Produk digital',link:product.digital_link!};});
    }
  }

  return <main className="min-h-screen bg-slate-50 px-4 py-10"><section className="mx-auto max-w-2xl space-y-5">
    <header className="rounded-3xl border bg-white p-6">
      <p className="text-xs font-extrabold tracking-widest text-blue-700">PELACAKAN PESANAN PRIVAT</p>
      <h1 className="mt-2 text-2xl font-black">Pesanan {order.code}</h1>
      <p className="mt-2 text-sm text-slate-500">{store?.store_name || 'Toko'} · {new Date(order.created_at).toLocaleString('id-ID')}</p>
      <div className="mt-4 rounded-xl bg-blue-50 p-4"><p className="text-sm text-blue-800">Status pesanan</p>
        <p className="mt-1 font-extrabold text-blue-950">{labels[order.status] || order.status}</p>
        <p className="mt-1 text-sm text-blue-800">Pembayaran: {labels[order.payment_status] || order.payment_status}</p>
      </div>
    </header>
    {hasTracking && <section className="rounded-3xl border bg-white p-6">
      <h2 className="font-extrabold">Informasi pengiriman</h2>
      <p className="mt-2 text-sm text-slate-600">Pesananmu telah disiapkan untuk dikirim atau sedang dalam perjalanan.</p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {order.courier && <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Kurir</dt><dd className="mt-1 font-bold">{order.courier}</dd></div>}
        {order.service && <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Layanan</dt><dd className="mt-1 font-bold">{order.service}</dd></div>}
        {order.resi && <div className="rounded-xl bg-blue-50 p-3 sm:col-span-2"><dt className="text-xs text-blue-700">Nomor resi</dt><dd className="mt-1 break-all font-extrabold tracking-wide text-blue-950">{order.resi}</dd></div>}
      </dl>
    </section>}
    {(shipmentRows||[]).length>0&&<section className="rounded-3xl border bg-white p-6"><h2 className="font-extrabold">Pilihan kurir dan ongkir</h2><div className="mt-3 space-y-3">{(shipmentRows||[]).map((shipment,index)=><div key={shipment.warehouse_id} className="rounded-xl bg-slate-50 p-3 text-sm"><div className="flex justify-between gap-3"><b>{warehouseNameById.get(shipment.warehouse_id)||'Gudang pengiriman '+(index+1)}</b><b>{money(shipment.shipping_cost)}</b></div><p className="mt-1 text-slate-600">{shipment.courier} · {shipment.service||'Reguler'}{shipment.cargo?' · Cargo':''}</p><p className="text-xs text-slate-500">{shipment.quantity} barang · {shipment.weight_gram} gram</p></div>)}</div></section>}
    <section className="rounded-3xl border bg-white p-6"><h2 className="font-extrabold">Rincian pesanan</h2>
      <div className="mt-4 space-y-3">{items.map((item, i) => <div key={i} className="flex justify-between gap-4 border-b pb-3 text-sm">
        <div><p className="font-bold">{item.name || 'Produk'}</p>{item.variant_name&&<p className="text-xs text-slate-500">Pilihan: {item.variant_name}</p>}<p className="text-slate-500">{item.quantity || 0} × {money(item.unit_price || 0)}{item.price_type==='harga_grosir'?' · Harga grosir':''}</p>{Number(item.line_discount)>0&&<p className="text-xs text-emerald-700">Potongan produk {money(Number(item.line_discount))}</p>}</div>
        <b className="whitespace-nowrap">{money(item.line_total || 0)}</b>
      </div>)}</div>
      <div className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between"><span>Subtotal</span><b>{money(order.subtotal || 0)}</b></div>
        <div className="flex justify-between"><span>Potongan harga</span><b>-{money(order.discount || 0)}</b></div>{order.promo_code&&<div className="flex justify-between text-xs text-slate-500"><span>Kode kupon</span><b>{order.promo_code}</b></div>}
        {!digitalOnly&&<><div className="flex justify-between"><span>Ongkos kirim</span><b>{money(order.shipping_cost || 0)}</b></div>
        {!order.is_cod&&Number(order.shipping_fee_platform||0)>0&&<div className="flex justify-between"><span>Biaya layanan pengiriman</span><b>{money(order.shipping_fee_platform)}</b></div>}{order.is_cod&&<div className="flex justify-between"><span>Biaya COD</span><b>{money(order.cod_fee||0)}</b></div>}
        {!order.is_cod&&<div className="flex justify-between"><span>Asuransi</span><b>{money(order.insurance_fee || 0)}</b></div>}</>}
        <div className="flex justify-between border-t pt-3 text-base"><b>Total saat ini</b><b>{money(order.total || 0)}</b></div>
      </div>
    </section>
    {order.payment_status==='verified'&&digitalProducts.length>0&&<section className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6">
      <h2 className="font-extrabold text-emerald-950">Produk digital siap diakses</h2>
      <p className="mt-2 text-sm text-emerald-800">Pembayaran sudah diverifikasi. Gunakan tautan berikut untuk membuka produk digital yang kamu beli.</p>
      <div className="mt-4 space-y-3">{digitalProducts.map((product,i)=><div key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-white p-4">
        <span className="font-bold text-slate-900">{product.name}</span>
        <a href={product.link} target="_blank" rel="noreferrer" referrerPolicy="no-referrer" className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Buka produk</a>
      </div>)}</div>
    </section>}
    {order.is_cod&&<section className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6"><h2 className="font-extrabold text-emerald-950">Pesanan dengan COD</h2><p className="mt-2 text-sm text-emerald-800">Pesanan ini menggunakan Bayar di Tempat. Tidak perlu transfer ke rekening toko sekarang. Siapkan pembayaran saat kurir mengantarkan pesanan. Biaya COD: {money(order.cod_fee||0)}.</p></section>}
    {canPay && !order.is_cod && <section className="rounded-3xl border bg-white p-6"><h2 className="font-extrabold">Pembayaran</h2>
      {hasSelectedPayment?<><p className="mt-2 text-sm text-slate-600">Transfer sesuai total pesanan ke metode yang sudah dipilih saat checkout. Setelah itu unggah bukti pembayaran di bawah.</p>
      <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm"><p className="font-bold">{paymentSnapshot?.label}</p><p className="mt-1 text-xs text-slate-500">{paymentSnapshot?.method_type==='bank'?'Transfer bank':paymentSnapshot?.method_type==='qris'?'QRIS':'E-wallet'}{paymentSnapshot?.provider_name?' · '+paymentSnapshot.provider_name:''}</p>{paymentSnapshot?.account_number&&<p className="mt-2 font-extrabold">{paymentSnapshot.account_number}</p>}{paymentSnapshot?.account_holder&&<p className="text-slate-500">a.n. {paymentSnapshot.account_holder}</p>}{paymentSnapshot?.image_url&&<img src={paymentSnapshot.image_url} alt="QRIS atau instruksi pembayaran toko" className="mt-3 max-h-64 rounded-lg border bg-white object-contain"/>}</div>
      <PaymentProofForm code={code} token={token}/>
      </>:<><p className="mt-2 text-sm text-slate-600">Pesanan lama ini belum memiliki metode pembayaran. Pilih metode untuk melihat rekening/QRIS dan mengunggah bukti transfer.</p><PaymentMethodPicker code={code} token={token} methods={paymentMethods||[]} initialSnapshot={order.payment_method_snapshot}/></>}
    </section>}
    <p className="px-2 text-center text-xs text-slate-500">Tautan ini bersifat rahasia. Jangan bagikan kepada orang lain. Tautan berlaku selama 30 hari.</p>
  </section></main>;
}
