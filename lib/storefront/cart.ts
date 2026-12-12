export type CartLine = {
  productId: string;
  variantId?: string | null;
  variantName?: string | null;
  name: string;
  price: number;
  image: string | null;
  storeSlug: string;
  storeName: string;
  quantity: number;
};

const safeText = (value: unknown, max = 300): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;

export function normalizeCartLines(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  const normalized: CartLine[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, unknown>;
    if (!safeText(row.productId, 100) || !safeText(row.name, 200) ||
        !safeText(row.storeSlug, 100) || !safeText(row.storeName, 200) ||
        typeof row.price !== 'number' || !Number.isFinite(row.price) || row.price < 0 ||
        !Number.isInteger(row.quantity) || (row.quantity as number) < 1) continue;
    const image = typeof row.image === 'string' && /^https?:\/\//i.test(row.image) ? row.image : null;
    const variantId = safeText(row.variantId, 100) ? row.variantId.trim() : null;
    const variantName = safeText(row.variantName, 200) ? row.variantName.trim() : null;
    const line: CartLine = {
      productId: row.productId.trim(), variantId, variantName,
      name: row.name.trim(), price: row.price, image,
      storeSlug: row.storeSlug.trim().toLowerCase(), storeName: row.storeName.trim(),
      quantity: Math.min(100, row.quantity as number),
    };
    const existing = normalized.find(item => item.productId === line.productId &&
      item.variantId === line.variantId && item.storeSlug === line.storeSlug);
    if (existing) existing.quantity = Math.min(100, existing.quantity + line.quantity);
    else normalized.push(line);
  }
  return normalized;
}

export function parseCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  try { return normalizeCartLines(JSON.parse(raw)); } catch { return []; }
}
