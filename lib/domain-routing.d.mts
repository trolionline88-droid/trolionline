export function getStoreSlugFromHostname(hostname: string, baseDomain?: string): string | null;
export function isWwwHostname(hostname: string, baseDomain?: string): boolean;
export function storeRewritePath(pathname: string, slug: string): string;
export function normalizeStoreSlug(name: string): string;
export function isReservedStoreSlug(slug: string): boolean;
