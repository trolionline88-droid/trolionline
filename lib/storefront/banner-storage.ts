/**
 * Return only a banner object path owned by this seller in the products bucket.
 * External URLs and paths outside the seller's banner folder are never removed.
 */
export function getOwnedBannerStoragePath(imageUrl: string, ownerId: string): string | null {
  if (!imageUrl || !ownerId) return null;
  try {
    const pathname = new URL(imageUrl).pathname;
    const marker = '/storage/v1/object/public/products/';
    const index = pathname.indexOf(marker);
    if (index < 0) return null;
    const path = decodeURIComponent(pathname.slice(index + marker.length));
    const parts = path.split('/');
    if (parts.length !== 3 || parts[0] !== ownerId || parts[1] !== 'banners') return null;
    if (!/^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(parts[2])) return null;
    return path;
  } catch {
    return null;
  }
}
