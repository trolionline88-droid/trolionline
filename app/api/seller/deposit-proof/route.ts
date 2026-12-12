import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { detectPaymentProofFile, MAX_PAYMENT_PROOF_SIZE } from '../../../../lib/commerce/payment-proof';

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
    return NextResponse.json({ error: 'Ukuran permintaan bukti setoran terlalu besar.' }, { status: 413 });
  }
  const form = await parseBoundedFormData(request);
  if (!form) return NextResponse.json({ error: 'Ukuran permintaan bukti setoran terlalu besar atau isi permintaan tidak dapat dibaca.' }, { status: 413 });

  const { data: profile } = await session.from('profiles').select('id,store_name').eq('id', user.id).maybeSingle();
  if (!profile?.store_name) return NextResponse.json({ error: 'Akun seller tidak ditemukan.' }, { status: 403 });

  const amount = Number(form.get('amount'));
  const purpose = String(form.get('purpose') || '');
  const file = form.get('proof');
  const allowedPurposes = new Set(['shipping', 'insurance', 'platform_fee', 'other']);
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1_000_000_000_000 || !allowedPurposes.has(purpose)) {
    return NextResponse.json({ error: 'Nominal atau keperluan setoran tidak valid.' }, { status: 400 });
  }
  if (!(file instanceof File) || file.size < 1 || file.size > MAX_PAYMENT_PROOF_SIZE) {
    return NextResponse.json({ error: 'Pilih bukti setoran JPG, PNG, WEBP, atau PDF maksimal 5 MB.' }, { status: 413 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectPaymentProofFile(bytes);
  if (!detected) return NextResponse.json({ error: 'Format file harus JPG, PNG, WEBP, atau PDF yang valid.' }, { status: 415 });

  const admin = createAdminClient();
  const path = user.id + '/' + randomUUID() + '.' + detected.ext;
  const { error: uploadError } = await admin.storage.from('proofs').upload(path, bytes, {
    contentType: detected.mime, upsert: false, cacheControl: '0'
  });
  if (uploadError) {
    console.error('seller deposit proof upload failed', uploadError.message);
    return NextResponse.json({ error: 'Bukti setoran belum berhasil diunggah. Coba kembali.' }, { status: 500 });
  }

  const { data: inserted, error: insertError } = await admin.from('seller_deposits').insert({
    seller_id: user.id,
    amount,
    purpose,
    proof_url: path,
    status: 'pending'
  }).select('id,amount,purpose,status,submitted_at').single();

  if (insertError) {
    await admin.storage.from('proofs').remove([path]);
    console.error('seller deposit submission failed', insertError.message);
    return NextResponse.json({ error: 'Setoran belum berhasil dikirim. Periksa status setoran lalu coba kembali.' }, { status: 409 });
  }

  return NextResponse.json({ ok: true, deposit: inserted, message: 'Setoran terkirim dan menunggu pemeriksaan Super Admin.' });
}
