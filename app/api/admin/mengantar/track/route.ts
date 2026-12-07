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
    const { data: order, error } = await admin.from('orders').select('id,resi,mengantar_order_id,courier').eq('id', orderId).maybeSingle();
    if (error || !order) return NextResponse.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    if (!order.resi) return NextResponse.json({ error: 'Nomor resi belum tersedia. Jika pengiriman belum dibayar, selesaikan pembayaran di Mengantar terlebih dahulu.' }, { status: 409 });
    const endpoint = new URL(`https://api-public.mengantar.com/api/public/${encodeURIComponent(apiKey)}/order`);
    endpoint.searchParams.set('tracking_id', order.resi);
    const response = await fetch(endpoint, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const payload = await response.json() as { success?: boolean; message?: string; data?: Array<Record<string, unknown>> };
    const record = Array.isArray(payload.data) ? payload.data[0] : undefined;
    if (!response.ok || !payload.success || !record) return NextResponse.json({ error: payload.message || 'Riwayat pengiriman belum tersedia dari Mengantar.' }, { status: 502 });
    const history = Array.isArray(record.history) ? record.history.map((entry: any) => ({
      date: typeof entry?.date === 'string' ? entry.date : '',
      description: typeof entry?.desc === 'string' ? entry.desc : '',
    })).filter(x => x.date || x.description) : [];
    return NextResponse.json({
      trackingNumber: order.resi,
      courier: order.courier,
      providerStatus: typeof record.status === 'string' ? record.status : '',
      history,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Mengantar tracking lookup error', error);
    return NextResponse.json({ error: 'Layanan pelacakan Mengantar sedang bermasalah.' }, { status: 502 });
  }
}
