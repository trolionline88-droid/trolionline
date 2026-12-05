import { createHash, randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../../../lib/supabase/admin';

export const runtime = 'nodejs';
const MAX_FILE_SIZE = 5 * 1024 * 1024;

function detectFile(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (bytes.length >= 8 && bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10') return { ext: 'png', mime: 'image/png' };
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  if (bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-') return { ext: 'pdf', mime: 'application/pdf' };
  return null;
}

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  try {
    const form = await request.formData();
    const token = String(form.get('token') || '');
    const file = form.get('proof');
    const note = String(form.get('note') || '').trim().slice(0, 500);
    if (!/^[A-Z0-9-]{6,50}$/.test(code) || token.length < 40 || token.length > 100 || !(file instanceof File)) {
      return NextResponse.json({ error: 'Lengkapi tautan pesanan dan pilih bukti transfer.' }, { status: 400 });
    }
    if (file.size < 1 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'Ukuran bukti transfer maksimal 5 MB.' }, { status: 413 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectFile(bytes);
    if (!detected) return NextResponse.json({ error: 'Format file harus JPG, PNG, WEBP, atau PDF.' }, { status: 415 });

    const admin = createAdminClient();
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const { data: access } = await admin.from('order_access_tokens').select('order_id')
      .eq('token_hash', tokenHash).is('revoked_at', null).gt('expires_at', new Date().toISOString()).maybeSingle();
    if (!access) return NextResponse.json({ error: 'Tautan pesanan tidak valid atau sudah kedaluwarsa.' }, { status: 404 });

    const { data: order } = await admin.from('orders').select('id,code,status,payment_status,buyer_id')
      .eq('id', access.order_id).eq('code', code).maybeSingle();
    if (!order) return NextResponse.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    if (order.status !== 'awaiting_payment' || order.payment_status !== 'awaiting_transfer') {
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
    const { error: insertError } = await admin.from('order_payment_submissions').insert({
      order_id: order.id, buyer_id: order.buyer_id, proof_url: path, note: note || null, status: 'pending'
    });
    if (insertError) {
      await admin.storage.from('proofs').remove([path]);
      if (insertError.code === '23505') return NextResponse.json({ error: 'Bukti transfer sedang diperiksa. Jangan kirim ulang.' }, { status: 409 });
      console.error('guest payment proof record failed', insertError.message);
      return NextResponse.json({ error: 'Bukti tersimpan sementara, tetapi pengiriman belum berhasil. Silakan coba kembali.' }, { status: 500 });
    }
    await admin.from('audit_logs').insert({
      actor_id: null, action: 'guest_order_payment_proof_submitted', entity_type: 'order',
      entity_id: order.id, details: { submission_status: 'pending', file_type: detected.mime }
    });
    return NextResponse.json({ ok: true, message: 'Bukti transfer berhasil dikirim dan sedang diperiksa penjual.' });
  } catch (error) {
    console.error('guest payment proof endpoint failed', error);
    return NextResponse.json({ error: 'Terjadi kendala saat mengirim bukti transfer.' }, { status: 500 });
  }
}
