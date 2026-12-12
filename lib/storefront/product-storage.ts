/**
 * Return only a product image object path owned by this seller in the products bucket.
 * Never remove external images, another seller's objects, or nested/untrusted paths.
 */
export function getOwnedProductStoragePath(imageUrl: string, ownerId: string): string | null {
  if (!imageUrl || !ownerId) return null;
  try {
    const pathname = new URL(imageUrl).pathname;
    const marker = '/storage/v1/object/public/products/';
    const index = pathname.indexOf(marker);
    if (index < 0) return null;
    const path = decodeURIComponent(pathname.slice(index + marker.length));
    const parts = path.split('/');
    if (parts.length !== 2 || parts[0] !== ownerId) return null;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[a-zA-Z0-9._-]+$/i.test(parts[1])) return null;
    if (parts[1].includes('..')) return null;
    return path;
  } catch {
    return null;
  }
}
