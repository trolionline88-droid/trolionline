import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';

// Purchase must never be accepted from this public browser endpoint. It requires a verified order transition.
const allowed = new Set(['PageView','ViewContent','AddToCart','InitiateCheckout']);
const clean = (value: unknown, max = 120) => typeof value === 'string' ? value.trim().slice(0,max) || null : null;
const uuid = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const slug = clean(body?.slug,80);
    const eventName = clean(body?.eventName,32);
    const eventId = body?.eventId;
    if (!slug || !/^[a-z0-9-]{2,80}$/.test(slug) || !eventName || !allowed.has(eventName) || !uuid(eventId)) {
      return NextResponse.json({ error: 'Event tidak valid.' }, { status: 400 });
    }
    const admin = createAdminClient();
    const { data: page } = await admin.from('store_landing_pages')
      .select('id,owner_id,content').eq('slug',slug).eq('status','published').maybeSingle();
    if (!page) return NextResponse.json({ ok: true });
    const abTest = page.content && typeof page.content === 'object' ? (page.content as {abTest?:{enabled?:boolean}}).abTest : undefined;
    const variantKey = abTest?.enabled === true && body?.variantKey === 'b' ? 'b' : 'a';
    const { error } = await admin.from('store_landing_page_events').upsert({
      page_id: page.id,
      owner_id: page.owner_id,
      event_name: eventName,
      event_id: eventId,
      variant_key: variantKey,
      referrer: clean(body.referrer,300),
      utm_source: clean(body.utm?.source),
      utm_medium: clean(body.utm?.medium),
      utm_campaign: clean(body.utm?.campaign),
      utm_content: clean(body.utm?.content),
      utm_term: clean(body.utm?.term),
    }, { onConflict: 'page_id,event_id', ignoreDuplicates: true });
    if (error) {
      console.error('landing page analytics insert failed', error.message);
      return NextResponse.json({ error: 'Analitik belum dapat disimpan.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Permintaan analitik tidak valid.' }, { status: 400 });
  }
}

export async function GET(request: Request) {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sesi login diperlukan.' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const pageId = searchParams.get('pageId') || '';
  if (!uuid(pageId)) return NextResponse.json({ error: 'Landing page tidak valid.' }, { status: 400 });
  const admin = createAdminClient();
  const { data: page } = await admin.from('store_landing_pages').select('id')
    .eq('id',pageId).eq('owner_id',user.id).maybeSingle();
  if (!page) return NextResponse.json({ error: 'Landing page tidak ditemukan.' }, { status: 404 });
  const since = new Date(Date.now()-30*24*60*60*1000).toISOString();
  const { data, error } = await admin.from('store_landing_page_events')
    .select('event_name,created_at,utm_source,utm_campaign,variant_key')
    .eq('owner_id',user.id).eq('page_id',pageId).gte('created_at',since).limit(10000);
  if (error) {
    console.error('landing page analytics read failed', error.message);
    return NextResponse.json({ error: 'Analitik belum dapat dimuat.' }, { status: 500 });
  }
  const counts: Record<string,number> = {};
  const sources: Record<string,number> = {};
  const variants: Record<string,Record<string,number>> = {a:{},b:{}};
  for (const row of data || []) {
    counts[row.event_name] = (counts[row.event_name] || 0) + 1;
    const variant = row.variant_key === 'b' ? 'b' : 'a';
    variants[variant][row.event_name] = (variants[variant][row.event_name] || 0) + 1;
    if (row.utm_source) sources[row.utm_source] = (sources[row.utm_source] || 0) + 1;
  }
  return NextResponse.json({ periodDays:30, total:(data||[]).length, counts, sources, variants });
}
