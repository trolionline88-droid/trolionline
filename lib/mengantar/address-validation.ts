export function findAddressPostalCodeMismatch(address: string | null | undefined, postalCode: string | null | undefined): string | null {
  const selected = (postalCode || '').trim();
  if (!/^\d{5}$/.test(selected)) return null;
  const embedded = (address || '').match(/\b\d{5}\b/g) || [];
  return embedded.find((candidate) => candidate !== selected) || null;
}
