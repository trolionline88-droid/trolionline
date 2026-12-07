import { NextResponse } from 'next/server';
import { createClient } from '../../../../../lib/supabase/server';
import { createAdminClient } from '../../../../../lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await createClient();
    const { data: { user } } = await session.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    const { data: isAdmin, error: adminError } = await session.rpc('current_user_is_admin');
    if (adminError || !isAdmin) return NextResponse.json({ error: 'Akses hanya untuk Super Admin.' }, { status: 403 });

    const orderId = new URL(request.url).searchParams.get('orderId') || '';
    if (!/^[0-9a-f-]{36}$/i.test(orderId)) return NextResponse.json({ error: 'Pesanan tidak valid.' }, { status: 400 });
    const apiKey = process.env.MENGANTAR_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'API Key Mengantar belum dikonfigurasi.' }, { status: 503 });

    const admin = createAdminClient();
    const { data: order, error: orderError } = await admin.from('orders')
      .select('id,store_id,items,buyer_address_region_id,status,payment_status')
      .eq('id', orderId).maybeSingle();
    if (orderError || !order) return NextResponse.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    if (order.status !== 'processing' || order.payment_status !== 'verified') {
      return NextResponse.json({ error: 'Estimasi tersedia setelah pembayaran diverifikasi dan pesanan siap diproses.' }, { status: 409 });
    }
    if (!order.buyer_address_region_id) return NextResponse.json({ error: 'Wilayah tujuan pembeli belum lengkap.' }, { status: 409 });

    const items = Array.isArray(order.items) ? order.items as Array<{ product_id?: string; quantity?: number }> : [];
    if (!items.length || items.some(item => !item.product_id || !Number.isInteger(item.quantity) || Number(item.quantity) < 1)) {
      return NextResponse.json({ error: 'Detail produk pesanan belum valid.' }, { status: 409 });
    }
    const productIds = [...new Set(items.map(item => String(item.product_id)))];
    const { data: products, error: productError } = await admin.from('products')
      .select('id,owner_id,weight_gram,warehouse_id').eq('owner_id', order.store_id).in('id', productIds);
    if (productError || !products || products.length !== productIds.length) {
      return NextResponse.json({ error: 'Data produk atau berat barang belum lengkap.' }, { status: 409 });
    }
    const productMap = new Map(products.map(product => [product.id, product]));
    const warehouseIds = [...new Set(products.map(product => product.warehouse_id).filter((id): id is string => typeof id === 'string'))];
    if (warehouseIds.length !== 1 || products.some(product => !product.warehouse_id)) {
      return NextResponse.json({ error: 'Pesanan dari beberapa gudang belum dapat dihitung sebagai satu pengiriman. Fitur pengiriman multi-gudang sedang disiapkan.' }, { status: 409 });
    }
    const { data: warehouse, error: warehouseError } = await admin.from('warehouses')
      .select('id,name,address_region_id,mengantar_address_id,is_active')
      .eq('id', warehouseIds[0]).maybeSingle();
    if (warehouseError || !warehouse || !warehouse.is_active || !warehouse.address_region_id || !warehouse.mengantar_address_id) {
      return NextResponse.json({ error: 'Gudang belum aktif atau alamat pickup belum disinkronkan ke Mengantar.' }, { status: 409 });
    }

    let totalWeightGrams = 0;
    for (const item of items) {
      const product = productMap.get(String(item.product_id));
      const grams = Number(product?.weight_gram || 0);
      if (!Number.isSafeInteger(grams) || grams <= 0) return NextResponse.json({ error: 'Berat setiap produk harus diisi dalam gram.' }, { status: 409 });
      totalWeightGrams += grams * Number(item.quantity);
    }
    const weight = Math.max(0.1, Math.ceil(totalWeightGrams / 100) / 10);
    const endpoint = new URL(`https://api-public.mengantar.com/api/public/${encodeURIComponent(apiKey)}/order/estimate`);
    endpoint.searchParams.set('origin_id', warehouse.address_region_id);
    endpoint.searchParams.set('destination_id', order.buyer_address_region_id);
    endpoint.searchParams.set('courier', 'all');
    endpoint.searchParams.set('weight', String(weight));
    const response = await fetch(endpoint, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const payload = await response.json() as { success?: boolean; message?: string; data?: unknown };
    if (!response.ok || !payload.success || !payload.data) {
      return NextResponse.json({ error: payload.message || 'Tarif belum tersedia untuk rute ini.' }, { status: 502 });
    }
    const rows: Array<{ key: string; value: Record<string, unknown> }> = Array.isArray(payload.data)
      ? payload.data.filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object').map((value, index) => ({ key: String(index), value }))
      : Object.entries(payload.data as Record<string, unknown>)
          .filter((entry): entry is [string, Record<string, unknown>] => Boolean(entry[1]) && typeof entry[1] === 'object')
          .map(([key, value]) => ({ key, value }));
    const estimates = rows.map(({ key, value }) => ({
      courier: String(value.courier || value.courier_code || value.code || value.COURIER_CODE || key),
      service: String(value.service || value.service_name || value.SERVICE_NAME || value.SERVICE_CODE || ''),
      serviceCode: String(value.SERVICE_CODE || value.service_code || ''),
      price: Number(value.estimatedSpecialPrice ?? value.estimatedPrice ?? value.price ?? 0),
      estimatedDate: String(value.estimatedDate || value.estimate_delivery || ''),
      unsupported: value.unsupported === true,
      unsupportedCod: value.unsupported_cod === true,
    })).filter(item => !item.unsupported && Number.isFinite(item.price) && item.price > 0);
    if (!estimates.length) return NextResponse.json({ error: 'Tidak ada kurir NON-COD yang melayani rute gudang ke alamat pembeli.' }, { status: 404 });
    return NextResponse.json({ warehouse: warehouse.name, weight, data: estimates }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Mengantar estimate lookup error', error);
    return NextResponse.json({ error: 'Estimasi kurir Mengantar sedang tidak dapat dihubungi.' }, { status: 502 });
  }
}
