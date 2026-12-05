import { NextResponse } from 'next/server'
// Webhook Pusat Mengantar.id - 1 webhook untuk semua toko
// Baca kode order TRL-NAMATOKO-2026-0001 -> cari store_id -> update status order
export async function POST(req: Request){
  const body = await req.json()
  // TODO: verifikasi MENGANTAR_WEBHOOK_SECRET, lalu update Supabase via service_role
  // JANGAN pakai anon key di sini, pakai service_role di server saja
  return NextResponse.json({ ok: true, received: body?.code ?? null })
}
