import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../../lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const level = Number(params.get('level'));
  // Accept both camelCase (used by the UI) and snake_case (common API convention).
  const parentCode = (params.get('parentCode') || params.get('parent_code') || '').trim();

  if (
    !Number.isInteger(level) ||
    level < 1 ||
    level > 4 ||
    (level === 1 && parentCode !== '') ||
    (level > 1 && !/^\\d{2}(?:\\.\\d{2}){0,2}$/.test(parentCode))
  ) {
    return NextResponse.json({ error: 'Tingkat atau induk wilayah tidak valid.' }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    let query = admin
      .from('indonesia_regions')
      .select('code,name,region_type')
      .eq('level', level)
      .order('name', { ascending: true })
      .limit(1000);

    if (level > 1) query = query.eq('parent_code', parentCode);

    const { data, error } = await query;
    if (error) {
      console.error('indonesia regions lookup failed', error.message);
      return NextResponse.json({ error: 'Data wilayah belum dapat dimuat.' }, { status: 500 });
    }

    return NextResponse.json(
      { data: data || [] },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    console.error('indonesia regions route failed', error);
    return NextResponse.json({ error: 'Layanan data wilayah sedang bermasalah.' }, { status: 500 });
  }
}
