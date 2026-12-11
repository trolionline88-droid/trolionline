function hasUnsafeLinkCharacters(value: string): boolean {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return character === '\\\\' || code < 32 || code === 127;
  });
}

/** Allows only HTTPS destinations or safe same-origin absolute paths for storefront banners. */
export function isSafeStoreBannerTarget(value: string): boolean {
  const target = value.trim();
  if (!target || target.length > 1000 || hasUnsafeLinkCharacters(target)) return false;
  if (target.startsWith('/') && !target.startsWith('//')) return !target.startsWith('/\\');
  try {
    const url = new URL(target);
    return url.protocol === 'https:' && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/** Validates external links loaded from persisted storefront profile data. */
export function isSafeExternalHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && Boolean(url.hostname) && !hasUnsafeLinkCharacters(value);
  } catch {
    return false;
  }
}
