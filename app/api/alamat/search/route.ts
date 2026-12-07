import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

type MengantarAddress = {
  _id: string;
  PROVINCE_NAME?: string;
  CITY_NAME?: string;
  CITY_NAME_SI?: string;
  DISTRICT_NAME?: string;
  SUBDISTRICT_NAME?: string;
  ZIP_CODE?: string;
  DESTINATION_CODE?: string;
  DESTINATION_CODE_SI?: string;
  ORIGIN_CODE?: string;
  ORIGIN_CODE_SI?: string;
  closedSi?: boolean;
  unsupportedSi?: boolean;
};

export async function GET(request: Request) {
  const keyword = new URL(request.url).searchParams.get('keyword')?.trim() || '';
  if (keyword.length < 3 || keyword.length > 80) {
    return NextResponse.json({ error: 'Masukkan minimal 3 huruf untuk mencari wilayah.' }, { status: 400 });
  }

  const apiKey = process.env.MENGANTAR_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'Pencarian alamat belum diaktifkan oleh Super Admin.' }, { status: 503 });
  }

  try {
    const endpoint = new URL(`https://api-public.mengantar.com/api/public/${encodeURIComponent(apiKey)}/address/search`);
    endpoint.searchParams.set('keyword', keyword);
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      return NextResponse.json({ error: 'Layanan pencarian wilayah sedang tidak tersedia.' }, { status: 502 });
    }
    const payload = await response.json() as { success?: boolean; data?: MengantarAddress[] };
    if (!payload.success || !Array.isArray(payload.data)) {
      return NextResponse.json({ error: 'Data wilayah belum dapat dibaca dari Mengantar.' }, { status: 502 });
    }
    const seenRegionIds = new Set<string>();
    // Mengantar's documented address search has no page parameter. Do not
    // truncate the returned destinations: province/city searches can contain
    // more than 100 villages and truncation silently hides valid regions.
    const data = payload.data
      .filter((item) => item && typeof item._id === 'string' && item._id.trim().length > 0)
      .filter((item) => {
        const id = item._id.trim();
        if (seenRegionIds.has(id)) return false;
        seenRegionIds.add(id);
        return true;
      })
      .map((item) => ({
      id: item._id.trim(),
      province: item.PROVINCE_NAME || '',
      city: item.CITY_NAME_SI || item.CITY_NAME || '',
      cityRaw: item.CITY_NAME || '',
      district: item.DISTRICT_NAME || '',
      village: item.SUBDISTRICT_NAME || '',
      postalCode: item.ZIP_CODE || '',
      destinationCode: item.DESTINATION_CODE_SI || item.DESTINATION_CODE || '',
      originCode: item.ORIGIN_CODE_SI || item.ORIGIN_CODE || '',
      closedSi: item.closedSi === true,
      unsupportedSi: item.unsupportedSi === true,
      label: [item.PROVINCE_NAME, item.CITY_NAME_SI || item.CITY_NAME, item.DISTRICT_NAME, item.SUBDISTRICT_NAME, item.ZIP_CODE].filter(Boolean).join(', '),
    }));
    return NextResponse.json({ data }, { headers: { 'Cache-Control': 'private, max-age=60' } });
  } catch {
    return NextResponse.json({ error: 'Koneksi pencarian wilayah terputus. Coba kembali.' }, { status: 502 });
  }
}
