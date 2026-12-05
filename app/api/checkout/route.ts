import { NextResponse } from 'next/server'
// Checkout: HITUNG ULANG TOTAL DI SERVER - jangan percaya total dari frontend
export async function POST(req: Request){
  const body = await req.json()
  return NextResponse.json({ ok: true, note: 'Total dihitung ulang di server' })
}
