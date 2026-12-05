import { NextResponse } from 'next/server';

/**
 * Fail closed until the official Mengantar.id webhook contract is configured.
 * Do not acknowledge or trust unsigned callbacks: a false 200 could cause
 * the courier provider to treat an unprocessed shipment event as delivered.
 */
export async function POST() {
  const configured = Boolean(
    process.env.MENGANTAR_WEBHOOK_SECRET &&
    process.env.MENGANTAR_MERCHANT_ID &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  if (!configured) {
    return NextResponse.json(
      { ok: false, error: 'Integrasi pengiriman belum diaktifkan.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // The provider's documented signature format and event schema must be
  // implemented and verified before any callback can mutate order records.
  return NextResponse.json(
    { ok: false, error: 'Format webhook belum dikonfigurasi.' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } }
  );
}
