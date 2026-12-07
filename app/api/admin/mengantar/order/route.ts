import { NextResponse } from 'next/server';
import { createClient } from '../../../../../lib/supabase/server';
import { createAdminClient } from '../../../../../lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const validCourierCode = (value: string) => /^[a-zA-Z][a-zA-Z0-9_-]{1,40}$/.test(value);

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: { user } } = await session.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    const { data: isAdmin, error: adminError } = await session.rpc('current_user_is_admin');
    if (adminError || !isAdmin) return NextResponse.json({ error: 'Akses hanya untuk Super Admin.' }, { status: 403 });

    const body = await request.json();
    const orderId = typeof body.orderId === 'string' ? body.orderId : '';
    const courier = typeof body.courier === 'string' ? body.courier : '';
    const requestedServiceCode = typeof body.serviceCode === 'string' ? body.serviceCode : '';
    const pickupType = body.pickupType === 'scheduledPickup' ? 'scheduledPickup' : 'dropOff';
    const timeId = typeof body.timeId === 'string' ? body.timeId : '';
    const volume = ['volumeTruck', 'volumeMobil', 'volumeMotor'].includes(body.volume) ? body.volume : 'volumeMotor';
    if (!/^[0-9a-f-]{36}$/i.test(orderId) || !validCourierCode(courier)) {
      return NextResponse.json({ error: 'Pesanan atau kurir tidak valid.' }, { status: 400 });
    }
    if (pickupType === 'scheduledPickup' && !timeId) {
      return NextResponse.json({ error: 'Pilih jadwal pickup yang tersedia terlebih dahulu.' }, { status: 400 });
    }

    const apiKey = process.env.MENGANTAR_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'API Key Mengantar belum dikonfigurasi.' }, { status: 503 });
    const admin = createAdminClient();
    const { data: order, error: orderError } = await admin.from('orders')
      .select('id,store_id,code,buyer_name,buyer_phone,buyer_address,buyer_province,buyer_city,buyer_district,buyer_village,buyer_postal_code,buyer_address_region_id,items,subtotal,discount,status,payment_status,mengantar_request_state')
      .eq('id', orderId).maybeSingle();
    if (orderError || !order) return NextResponse.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    if (order.status !== 'processing' || order.payment_status !== 'verified') {
      return NextResponse.json({ error: 'Pengiriman hanya dapat dibuat setelah pembayaran diverifikasi dan pesanan siap diproses.' }, { status: 409 });
    }
    if (!['not_requested', 'failed'].includes(order.mengantar_request_state)) {
      return NextResponse.json({ error: 'Pengiriman untuk pesanan ini sudah pernah diminta atau sedang diproses.' }, { status: 409 });
    }

    const items = Array.isArray(order.items) ? order.items as Array<{product_id?: string;name?: string;quantity?: number;line_total?: number}> : [];
    if (!items.length || items.some(x => !x.product_id || !Number.isInteger(x.quantity) || Number(x.quantity) < 1)) {
      return NextResponse.json({ error: 'Detail produk pesanan belum memiliki referensi produk dan jumlah yang valid. Pesanan lama perlu diperiksa manual.' }, { status: 409 });
    }
    const productIds = [...new Set(items.map(x => String(x.product_id)))];
    const { data: products, error: productError } = await admin.from('products')
      .select('id,owner_id,name,weight_gram,warehouse_id').eq('owner_id', order.store_id).in('id', productIds);
    if (productError || !products || products.length !== productIds.length) {
      return NextResponse.json({ error: 'Data produk atau berat barang belum lengkap.' }, { status: 409 });
    }
    const productMap = new Map(products.map(p => [p.id, p]));
    const warehouseIds = [...new Set(products.map(p => p.warehouse_id).filter((x): x is string => typeof x === 'string'))];
    if (warehouseIds.length !== 1 || products.some(p => !p.warehouse_id)) {
      return NextResponse.json({ error: 'Semua produk dalam satu pesanan harus berasal dari satu gudang yang sama. Pisahkan pesanan jika berasal dari gudang berbeda.' }, { status: 409 });
    }
    const { data: warehouse, error: warehouseError } = await admin.from('warehouses')
      .select('id,name,address,address_region_id,phone,pic_name,mengantar_address_id,is_active')
      .eq('id', warehouseIds[0]).maybeSingle();
    if (warehouseError || !warehouse || !warehouse.is_active || !warehouse.mengantar_address_id) {
      return NextResponse.json({ error: 'Alamat gudang belum didaftarkan ke akun Mengantar. Daftarkan alamat pickup terlebih dahulu.' }, { status: 409 });
    }

    let totalWeightGrams = 0;
    let totalQuantity = 0;
    for (const item of items) {
      const product = productMap.get(String(item.product_id));
      const grams = Number(product?.weight_gram || 0);
      const qty = Number(item.quantity);
      if (!Number.isSafeInteger(grams) || grams <= 0) {
        return NextResponse.json({ error: `Berat produk "${product?.name || item.name || 'produk'}" belum diisi dalam gram.` }, { status: 409 });
      }
      totalWeightGrams += grams * qty;
      totalQuantity += qty;
    }
    const weightKg = Math.max(0.1, Math.ceil(totalWeightGrams / 100) / 10);
    // Revalidate the selected courier against Mengantar's live route coverage before creating a real shipment.
    const estimateUrl = new URL(`https://api-public.mengantar.com/api/public/${encodeURIComponent(apiKey)}/order/estimate`);
    estimateUrl.searchParams.set('origin_id', String((warehouse as Record<string, unknown>).address_region_id || ''));
    estimateUrl.searchParams.set('destination_id', String(order.buyer_address_region_id || ''));
    estimateUrl.searchParams.set('courier', 'all');
    estimateUrl.searchParams.set('weight', String(Math.max(0.1, Math.ceil(items.reduce((sum, item) => sum + Number(productMap.get(String(item.product_id))?.weight_gram || 0) * Number(item.quantity), 0) / 100) / 10)));
    const estimateResponse = await fetch(estimateUrl, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const estimatePayload = await estimateResponse.json() as {
      success?: boolean;
      data?: unknown;
    };
    const estimateData = estimatePayload.data;
    const rateRows: Array<{ key: string; value: Record<string, unknown> }> = Array.isArray(estimateData)
      ? estimateData.filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
          .map((entry, index) => ({ key: String(index), value: entry }))
      : estimateData && typeof estimateData === 'object'
        ? Object.entries(estimateData as Record<string, unknown>)
            .filter((entry): entry is [string, Record<string, unknown>] => Boolean(entry[1]) && typeof entry[1] === 'object')
            .map(([key, value]) => ({ key, value }))
        : [];
    const selectedRate = rateRows.find(({ key, value }) => {
      const returnedCourier = String(value.courier || value.courier_code || value.code || value.COURIER_CODE || key);
      const returnedService = String(value.SERVICE_CODE || value.service_code || '');
      return returnedCourier.toLowerCase() === courier.toLowerCase() &&
        (!requestedServiceCode || returnedService.toLowerCase() === requestedServiceCode.toLowerCase());
    })?.value;
    const livePrice = Number(selectedRate?.estimatedSpecialPrice ?? selectedRate?.estimatedPrice ?? selectedRate?.price ?? 0);
    if (!estimateResponse.ok || !estimatePayload.success || !selectedRate ||
        selectedRate.unsupported === true || !Number.isFinite(livePrice) || livePrice <= 0) {
      return NextResponse.json({ error: 'Kurir atau layanan tersebut tidak tersedia untuk rute gudang ke alamat pembeli. Perbarui estimasi dan pilih layanan lain.' }, { status: 409 });
    }

    const phone = String(order.buyer_phone || '').replace(/[^0-9]/g, '');
    if (phone.length < 10 || phone.length > 15 || !order.buyer_name || !order.buyer_address || !order.buyer_address_region_id) {
      return NextResponse.json({ error: 'Nama, nomor telepon, alamat lengkap, dan wilayah tujuan pembeli wajib valid.' }, { status: 409 });
    }
    const addressParts = [order.buyer_address, order.buyer_village, order.buyer_district, order.buyer_city, order.buyer_province, order.buyer_postal_code].filter(Boolean);
    const goodsValue = Math.max(0, Number(order.subtotal || 0) - Number(order.discount || 0));
    if (!Number.isSafeInteger(goodsValue) || goodsValue <= 0) {
      return NextResponse.json({ error: 'Nilai barang pada pesanan tidak valid.' }, { status: 409 });
    }

    const { data: claim, error: claimError } = await admin.from('orders')
      .update({ mengantar_request_state: 'submitting' })
      .eq('id', order.id).in('mengantar_request_state', ['not_requested', 'failed'])
      .select('id').maybeSingle();
    if (claimError || !claim) return NextResponse.json({ error: 'Pesanan sedang diproses oleh permintaan pengiriman lain.' }, { status: 409 });

    const endpoint = new URL(`https://api-public.mengantar.com/api/public/${encodeURIComponent(apiKey)}/order`);
    const providerOrder = {
      courier,
      pickup: pickupType === 'scheduledPickup'
        ? { type: pickupType, address_id: warehouse.mengantar_address_id, time_id: timeId, volume }
        : { type: pickupType, address_id: warehouse.mengantar_address_id },
      orders: [{
        goodsValue,
        customerAddress: addressParts.join(', '),
        customerName: order.buyer_name,
        customerAddressDataId: order.buyer_address_region_id,
        customerPhone: phone,
        parcelContent: items.map(x => x.name || 'Produk').join(', ').slice(0, 250),
        weight: weightKg,
        quantity: totalQuantity,
      }],
    };
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(providerOrder),
      cache: 'no-store',
      signal: AbortSignal.timeout(25000),
    });
    const result = await response.json() as {success?:boolean;message?:string;data?:Array<Record<string,unknown>>;batch_id?:string};
    const first = Array.isArray(result.data) ? result.data[0] : undefined;
    if (!response.ok || !result.success || !first) {
      await admin.from('orders').update({ mengantar_request_state: 'failed' }).eq('id', order.id).eq('mengantar_request_state', 'submitting');
      return NextResponse.json({ error: result.message || 'Mengantar belum berhasil membuat pengiriman.' }, { status: 502 });
    }

    const providerOrderId = typeof first._id === 'string' ? first._id : null;
    const batchId = typeof result.batch_id === 'string' ? result.batch_id : (typeof first.batch_id === 'string' ? first.batch_id : null);
    const tracking = typeof first.cnote_no === 'string' ? first.cnote_no : null;
    const paid = first.isPaid === true && Boolean(tracking);
    const { error: saveError } = await admin.from('orders').update({
      mengantar_order_id: providerOrderId,
      mengantar_batch_id: batchId,
      mengantar_created_at: new Date().toISOString(),
      mengantar_request_state: paid ? 'created' : 'created_unpaid',
      courier,
      service: typeof first.SERVICE_CODE === 'string' ? first.SERVICE_CODE : courier,
      resi: tracking,
      status: paid ? 'shipped' : 'processing',
      note: paid ? 'Pengiriman berhasil dibuat melalui Mengantar.' : 'Pengiriman tercatat di Mengantar tetapi belum dibayar dari saldo akun. Periksa saldo dan selesaikan pembayaran di Mengantar.',
    }).eq('id', order.id);
    if (saveError) {
      console.error('Mengantar order created but local order update failed', { orderId: order.id, providerOrderId });
        return NextResponse.json({ error: 'Pengiriman sudah dibuat di Mengantar, tetapi pencatatan lokal gagal. Jangan buat ulang; hubungi Super Admin untuk rekonsiliasi.' }, { status: 500 });
    }
    return NextResponse.json({
      ok: true,
      status: paid ? 'shipped' : 'created_unpaid',
      trackingNumber: tracking,
      providerOrderId,
      batchId,
      message: paid ? 'Pengiriman berhasil dibuat dan nomor resi tersimpan.' : 'Pengiriman dibuat, tetapi saldo Mengantar belum membayar ongkir. Selesaikan pembayaran di Mengantar.',
    });
  } catch (error) {
    console.error('Mengantar shipment creation error', error);
    // A network timeout can happen after Mengantar has already accepted the request.
    // Keep the order in "submitting" so an operator must reconcile it before retrying;
    // automatically resetting it could create duplicate real-world shipments.
    return NextResponse.json({ error: 'Hasil permintaan belum dapat dipastikan. Pesanan dikunci sementara untuk mencegah resi ganda; periksa akun Mengantar sebelum mencoba lagi.' }, { status: 502 });
  }
}
