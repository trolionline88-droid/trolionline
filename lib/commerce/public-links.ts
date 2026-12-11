/** Accept only absolute HTTP(S) destinations for public storefront links. */
export function normalizePublicHttpUrl(value: string): string | null {
  const input = value.trim();
  if (!input) return null;
  if (input.length > 2048) return null;
  try {
    const parsed = new URL(input);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
