import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { canSubmitOrderPaymentProof } from '../../../../lib/commerce/payment-proof';

const privateJson = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' },
  });

export async function GET(request: Request) {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return privateJson({ available: false }, 401);

  const id = new URL(request.url).searchParams.get('order');
  if (!id) return privateJson({ available: false }, 400);

  const admin = createAdminClient();
  const { data: order } = await admin
    .from('orders')
    .select('id,store_id,buyer_id,status,payment_status')
    .eq('id', id)
    .maybeSingle();

  if (!order || order.buyer_id !== user.id || !canSubmitOrderPaymentProof(order)) {
    return privateJson({ available: false }, 404);
  }

  const { data: store } = await admin
    .from('profiles')
    .select('bank_name,bank_account_number,bank_account_name,qris_url')
    .eq('id', order.store_id)
    .maybeSingle();

  if (!store || (!store.bank_name && !store.qris_url)) {
    return privateJson({ available: false });
  }

  return privateJson({ available: true, payment: store });
}
