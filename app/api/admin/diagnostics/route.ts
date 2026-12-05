import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { data: isAdmin, error: adminError } = await session.rpc('current_user_is_admin');
  if (adminError || !isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const env = {
    supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    supabaseAnonKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    serviceRoleKeyServerOnly: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) && !('NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY' in process.env),
    siteUrl: Boolean(process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL),
    mengantarApiKey: Boolean(process.env.MENGANTAR_API_KEY),
    mengantarWebhookSecret: Boolean(process.env.MENGANTAR_WEBHOOK_SECRET)
  };
  let serviceRoleConnection = false;
  let publicSettingsReadable = false;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.from('public_platform_settings').select('id').eq('id', 1).maybeSingle();
    serviceRoleConnection = !error && Boolean(data);
  } catch {}
  try {
    const { data, error } = await session.from('public_platform_settings').select('id').eq('id', 1).maybeSingle();
    publicSettingsReadable = !error && Boolean(data);
  } catch {}
  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    environment: env,
    connectivity: { serviceRoleConnection, publicSettingsReadable },
    readyForProduction: env.supabaseUrl && env.supabaseAnonKey && env.serviceRoleKeyServerOnly && env.siteUrl && serviceRoleConnection && publicSettingsReadable
  }, { headers: { 'Cache-Control': 'no-store' } });
}
