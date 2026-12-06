export const MAX_PAYMENT_PROOF_SIZE = 5 * 1024 * 1024;

export type DetectedPaymentProof = { ext: 'jpg' | 'png' | 'webp' | 'pdf'; mime: string };

export function detectPaymentProofFile(bytes: Uint8Array): DetectedPaymentProof | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (bytes.length >= 8 && bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10') return { ext: 'png', mime: 'image/png' };
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  if (bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-') return { ext: 'pdf', mime: 'application/pdf' };
  return null;
}

export function canSubmitOrderPaymentProof(order: { status: string | null; payment_status: string | null }): boolean {
  return (order.status === 'awaiting_payment' && order.payment_status === 'awaiting_transfer') ||
    (order.status === 'payment_rejected' && order.payment_status === 'rejected');
}
