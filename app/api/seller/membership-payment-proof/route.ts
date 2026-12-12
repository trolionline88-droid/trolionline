import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '../../../../../lib/supabase/server';
import { createAdminClient } from '../../../../../lib/supabase/admin';
import { detectPaymentProofFile, MAX_PAYMENT_PROOF_SIZE } from '../../../../../lib/commerce/payment-proof';

export const runtime = 'nodejs';

async function parseBoundedFormData(request: Request): Promise<FormData | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const maxBytes = MAX_PAYMENT_PROOF_SIZE + 128 * 1024;
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Request(request.url, { method: 'POST', headers: request.headers, body }).formData();
}

export async function POST(request: Request) {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Silakan masuk kembali.' }, { status: 401 });

  const contentLength = request.headers.get('content-length');
  if (contentLength !== null && (!/^\\d+$/.test(contentLength) || Number(contentLength) > MAX_PAYMENT_PROOF_SIZE + 128 * 1024)) {
    return NextResponse.json({ error: 'Ukuran permintaan bukti transfer terlalu besar.' }, { status: 413 });
  }
  const form = await parseBoundedFormData(request);
  if (!form) return NextResponse.json({ error: 'Ukuran permintaan bukti transfer terlalu besar atau isi permintaan tidak dapat dibaca.' }, { status: 413 });
  const file = form.get('proof');
  if (!(file instanceof File) || file.size < 1 || file.size > MAX_PAYMENT_PROOF_SIZE) {
    return NextResponse.json({ error: 'Pilih bukti transfer maksimal 5 MB.' }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectPaymentProofFile(bytes);
  if (!detected) return NextResponse.json({ error: 'Format file harus JPG, PNG, WEBP, atau PDF yang valid.' }, { status: 415 });

  const { data: settings, error: settingsError } = await session.from('public_platform_settings')
    .select('membership_price_regular,membership_price_promo,membership_promo_enabled')
    .eq('id', 1).maybeSingle();
  const amount = settings
    ? Number(settings.membership_promo_enabled ? settings.membership_price_promo : settings.membership_price_regular)
    : 0;
  if (settingsError || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: 'Harga keanggotaan belum dapat diverifikasi. Hubungi Super Admin.' }, { status: 503 });
  }

  const admin = createAdminClient();
  const path = user.id + '/' + randomUUID() + '.' + detected.ext;
  const { error: uploadError } = await admin.storage.from('proofs').upload(path, bytes, {
    contentType: detected.mime, upsert: false, cacheControl: '0'
  });
  if (uploadError) {
    console.error('membership payment proof upload failed', uploadError.message);
    return NextResponse.json({ error: 'Bukti transfer belum berhasil diunggah. Coba kembali.' }, { status: 500 });
  }

  const { data: inserted, error: insertError } = await session.from('membership_payments').insert({
    seller_id: user.id,
    amount,
    period_days: 30,
    proof_url: path,
    status: 'pending'
  }).select('id').single();

  if (insertError) {
    await admin.storage.from('proofs').remove([path]);
    if (insertError.code === '23505') {
      return NextResponse.json({ error: 'Pembayaran sebelumnya masih menunggu pemeriksaan.' }, { status: 409 });
    }
    console.error('membership payment submission failed', insertError.message);
    return NextResponse.json({ error: 'Pengajuan pembayaran belum berhasil. Periksa status pembayaran lalu coba kembali.' }, { status: 409 });
  }

  return NextResponse.json({ ok: true, id: inserted.id, message: 'Bukti pembayaran terkirim dan menunggu pemeriksaan Super Admin.' });
}
