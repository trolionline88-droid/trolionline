export function findAddressPostalCodeMismatch(address: string | null | undefined, postalCode: string | null | undefined): string | null {
  const selected = (postalCode || '').trim();
  if (!/^\d{5}$/.test(selected)) return null;

  // The address field is free-form and may contain house numbers, phone
  // extensions, or other five-digit references. Only compare a postal code
  // when the user explicitly labels it as "Kode Pos" / "Postal Code".
  const labelled = (address || '').match(/(?:kode\s*pos|postal\s*code)\s*[:#-]?\s*(\d{5})/i);
  if (!labelled) return null;

  return labelled[1] !== selected ? labelled[1] : null;
}
