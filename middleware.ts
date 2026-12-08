import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  getStoreSlugFromHostname,
  isWwwHostname,
  storeRewritePath,
} from './lib/domain-routing.mjs';

const PLATFORM_DOMAIN = 'trolionline.com';

export async function middleware(request: NextRequest) {
  const hostname = request.nextUrl.hostname.toLowerCase();

  if (isWwwHostname(hostname, PLATFORM_DOMAIN)) {
    const canonicalUrl = request.nextUrl.clone();
    canonicalUrl.hostname = PLATFORM_DOMAIN;
    return NextResponse.redirect(canonicalUrl, 308);
  }

  const storeSlug = getStoreSlugFromHostname(hostname, PLATFORM_DOMAIN);
  // These paths belong to the platform, not the public storefront. In particular,
  // checkout APIs and private order pages must remain reachable from store subdomains.
  const platformPath = /^\/(?:api|pesanan|keranjang|masuk|daftar|seller|admin|akun|_next)(?:\/|$)/.test(request.nextUrl.pathname);
  if (storeSlug && !platformPath) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = storeRewritePath(rewriteUrl.pathname, storeSlug);
    return NextResponse.rewrite(rewriteUrl);
  }

  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  if ((path.startsWith('/seller') || path.startsWith('/admin') || path.startsWith('/akun')) && !user) {
    const destination = request.nextUrl.clone();
    destination.pathname = '/masuk';
    destination.searchParams.set('next', path);
    return NextResponse.redirect(destination);
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
