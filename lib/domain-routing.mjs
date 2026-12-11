const RESERVED_SUBDOMAINS = new Set([
  'www', 'mail', 'ftp', 'ns1', 'ns2', 'ns3', 'ns4', 'api', 'admin', 'app',
  'seller', 'dashboard', 'login', 'signup', 'checkout', 'cart', 'pesanan',
  'keranjang', 'auth', 'support', 'help', 'static', 'assets', 'status',
  'webmail', 'smtp', 'imap', 'pop', 'cpanel', 'webdisk', 'autoconfig',
  'autodiscover', 'blog', 'docs', 'cdn',
]);

/** Keep generated store slugs away from platform and mail-service hostnames. */
export function normalizeStoreSlug(name) {
  const slug = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return slug || 'toko';
}

/** @param {string} slug */
export function isReservedStoreSlug(slug) {
  return RESERVED_SUBDOMAINS.has(String(slug || '').toLowerCase());
}

/** @param {string} hostname @param {string} [baseDomain] @returns {string | null} */
export function getStoreSlugFromHostname(hostname, baseDomain = 'trolionline.com') {
  const normalizedHost = hostname.toLowerCase().replace(/\.$/, '');
  const normalizedBase = baseDomain.toLowerCase().replace(/\.$/, '');
  const suffix = '.' + normalizedBase;
  if (!normalizedHost.endsWith(suffix)) return null;
  const slug = normalizedHost.slice(0, -suffix.length);
  if (!slug || slug.includes('.') || isReservedStoreSlug(slug)) return null;
  if (slug.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) return null;
  return slug;
}

/** @param {string} hostname @param {string} [baseDomain] */
export function isWwwHostname(hostname, baseDomain = 'trolionline.com') {
  return hostname.toLowerCase().replace(/\.$/, '') === 'www.' + baseDomain.toLowerCase();
}

/** @param {string} pathname @param {string} slug */
export function storeRewritePath(pathname, slug) {
  const normalizedPath = pathname.startsWith('/') ? pathname : '/' + pathname;
  const storePrefix = '/toko/' + slug;
  // Dashboard links may already contain /toko/{slug}; keep them idempotent on subdomains.
  if (normalizedPath === storePrefix || normalizedPath.startsWith(storePrefix + '/')) return normalizedPath;
  const suffix = normalizedPath === '/' ? '' : normalizedPath;
  return storePrefix + suffix;
}
