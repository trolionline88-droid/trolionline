import { createHash, randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../../../lib/supabase/admin';
import { canSubmitOrderPaymentProof, detectPaymentProofFile, MAX_PAYMENT_PROOF_SIZE } from '../../../../../lib/commerce/payment-proof';

export const runtime = 'nodejs';

/**
 * Enforce the multipart size limit while reading the stream, including requests
 * without Content-Length. Checking File.size after formData() is too late to
 * protect the function from an oversized chunked upload.
 */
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
  const boundedRequest = new Request(request.url, {
    method: 'POST',
    headers: request.headers,
    body,
  });
  return boundedRequest.formData();
}

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  try {
    // Reject oversized multipart requests before parsing the body into memory.
    const contentLength = request.headers.get('content-length');
    if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > MAX_PAYMENT_PROOF_SIZE + 128 * 1024)) {
      return NextResponse.json({ error: 'Ukuran permintaan bukti transfer terlalu besar.' }, { status: 413 });
    }
    const form = await parseBoundedFormData(request);
    if (!form) return NextResponse.json({ error: 'Ukuran permintaan bukti transfer terlalu besar atau isi permintaan tidak dapat dibaca.' }, { status: 413 });
    const token = String(form.get('token') || '');
    const file = form.get('proof');
    const note = String(form.get('note') || '').trim().slice(0, 500);
    if (!/^[A-Z0-9-]{6,50}$/.test(code) || token.length < 40 || token.length > 100 || !(file instanceof File)) {
      return NextResponse.json({ error: 'Lengkapi tautan pesanan dan pilih bukti transfer.' }, { status: 400 });
    }
    if (file.size < 1 || file.size > MAX_PAYMENT_PROOF_SIZE) {
      return NextResponse.json({ error: 'Ukuran bukti transfer maksimal 5 MB.' }, { status: 413 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectPaymentProofFile(bytes);
    if (!detected) return NextResponse.json({ error: 'Format file harus JPG, PNG, WEBP, atau PDF.' }, { status: 415 });

    const admin = createAdminClient();
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const { data: access } = await admin.from('order_access_tokens').select('order_id')
      .eq('token_hash', tokenHash).is('revoked_at', null).gt('expires_at', new Date().toISOString()).maybeSingle();
    if (!access) return NextResponse.json({ error: 'Tautan pesanan tidak valid atau sudah kedaluwarsa.' }, { status: 404 });

    const { data: order } = await admin.from('orders').select('id,code,status,payment_status,buyer_id')
      .eq('id', access.order_id).eq('code', code).maybeSingle();
    if (!order) return NextResponse.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    if (!canSubmitOrderPaymentProof(order)) {
      return NextResponse.json({ error: 'Pesanan belum dapat menerima bukti transfer.' }, { status: 409 });
    }
    const { data: pending } = await admin.from('order_payment_submissions').select('id')
      .eq('order_id', order.id).eq('status', 'pending').maybeSingle();
    if (pending) return NextResponse.json({ error: 'Bukti transfer pesanan ini sedang diperiksa penjual.' }, { status: 409 });

    const path = order.id + '/' + randomUUID() + '.' + detected.ext;
    const { error: uploadError } = await admin.storage.from('proofs').upload(path, bytes, {
      contentType: detected.mime, upsert: false, cacheControl: '0'
    });
    if (uploadError) {
      console.error('guest payment proof upload failed', uploadError.message);
      return NextResponse.json({ error: 'Bukti transfer belum berhasil diunggah. Coba kembali.' }, { status: 500 });
    }
    const { error: submitError } = await admin.rpc('guest_submit_order_payment_proof', {
      p_order_id: order.id, p_proof_url: path, p_note: note || null
    });
    if (submitError) {
      await admin.storage.from('proofs').remove([path]);
      if (submitError.code === '23505') return NextResponse.json({ error: 'Bukti transfer sedang diperiksa. Jangan kirim ulang.' }, { status: 409 });
      if (submitError.code === '55000' && submitError.message.includes('stock reservation expired')) return NextResponse.json({ error: 'Masa pembayaran pesanan sudah berakhir. Hubungi toko untuk membuat pesanan baru.' }, { status: 409 });
      console.error('guest payment proof submission failed', submitError.message);
      return NextResponse.json({ error: 'Bukti transfer belum berhasil dikirim. Silakan coba kembali.' }, { status: 409 });
    }
    return NextResponse.json({ ok: true, message: 'Bukti transfer berhasil dikirim dan sedang diperiksa penjual.' });
  } catch (error) {
    console.error('guest payment proof endpoint failed', error);
    return NextResponse.json({ error: 'Terjadi kendala saat mengirim bukti transfer.' }, { status: 500 });
  }
}
