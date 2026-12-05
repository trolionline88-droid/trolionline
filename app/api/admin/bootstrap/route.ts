import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const session = await createClient();
    const { data: { user } } = await session.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });

    const ownerEmail = process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    if (!ownerEmail) return NextResponse.json({ error: 'Aktivasi pemilik belum dikonfigurasi.' }, { status: 503 });
    if (!user.email_confirmed_at || !user.email || user.email.toLowerCase() !== ownerEmail) {
      return NextResponse.json({ error: 'Akun ini bukan email pemilik yang telah diverifikasi.' }, { status: 403 });
    }

    const admin = createAdminClient();
    const { error } = await admin.rpc('bootstrap_first_super_admin', { p_user_id: user.id });
    if (error) {
      if (error.code === '23505') return NextResponse.json({ error: 'Super Admin pertama sudah pernah diaktifkan.' }, { status: 409 });
      console.error('first super admin bootstrap failed', error.message);
      return NextResponse.json({ error: 'Aktivasi belum berhasil. Periksa konfigurasi server.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, message: 'Akun pemilik berhasil diaktifkan sebagai Super Admin.' });
  } catch (error) {
    console.error('first super admin bootstrap error', error);
    return NextResponse.json({ error: 'Layanan aktivasi belum siap.' }, { status: 500 });
  }
}
