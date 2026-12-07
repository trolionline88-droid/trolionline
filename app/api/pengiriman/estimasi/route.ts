import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const originId = params.get('origin_id')?.trim() || '';
  const destinationId = params.get('destination_id')?.trim() || '';
  const weight = Number(params.get('weight') || 1);
  const codAmount = Number(params.get('cod_amount') || 0);
  if (!originId || !destinationId || !Number.isFinite(weight) || weight <= 0 || weight > 30000 || !Number.isFinite(codAmount) || codAmount < 0) {
    return NextResponse.json({ error: 'Data asal, tujuan, berat, atau nilai barang tidak valid.' }, { status: 400 });
  }
  const apiKey = process.env.MENGANTAR_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'Integrasi ongkir belum diaktifkan oleh Super Admin.' }, { status: 503 });
  try {
    const endpoint = new URL(`https://api-public.mengantar.com/api/public/${encodeURIComponent(apiKey)}/order/estimate`);
    endpoint.searchParams.set('origin_id', originId);
    endpoint.searchParams.set('destination_id', destinationId);
    endpoint.searchParams.set('courier', 'all');
    endpoint.searchParams.set('weight', String(weight));
    if (codAmount > 0) endpoint.searchParams.set('COD_AMOUNT', String(codAmount));
    const response = await fetch(endpoint, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const payload = await response.json();
    if (!response.ok || !payload?.success || !payload?.data) {
      return NextResponse.json({ error: payload?.message || 'Tarif pengiriman belum tersedia untuk rute ini.' }, { status: 502 });
    }
    const rawRows: Array<[string, Record<string, any>]> = Array.isArray(payload.data)
      ? payload.data.filter((item: unknown) => item && typeof item === 'object').map((item: Record<string, any>, index: number) => [
          String(item.courier || item.courier_code || item.code || item.COURIER_CODE || index),
          item,
        ])
      : Object.entries(payload.data as Record<string, any>)
          .filter(([, item]) => item && typeof item === 'object') as Array<[string, Record<string, any>]>;
    const estimates = rawRows.map(([key, item]) => ({
      courier: String(item.courier || item.courier_code || item.code || item.COURIER_CODE || key),
      service: String(item.service || item.service_name || item.SERVICE_NAME || item.SERVICE_CODE || ''),
      serviceCode: String(item.SERVICE_CODE || item.service_code || ''),
      price: Number(item.estimatedSpecialPrice ?? item.estimatedPrice ?? item.price ?? 0),
      basePrice: Number(item.price ?? 0),
      unsupported: item.unsupported === true,
      unsupportedCod: item.unsupported_cod === true,
      estimatedDate: String(item.estimatedDate || item.estimate_delivery || ''),
      currency: String(item.currency || 'IDR'),
    })).filter((item) => !item.unsupported && Number.isFinite(item.price) && item.price > 0);
    return NextResponse.json({ data: estimates }, { headers: { 'Cache-Control': 'private, max-age=30' } });
  } catch {
    return NextResponse.json({ error: 'Layanan tarif Mengantar sedang tidak dapat dihubungi.' }, { status: 502 });
  }
}
