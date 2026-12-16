import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import {
  getStoreSlugFromHostname,
  isWwwHostname,
  storeRewritePath,
} from './lib/domain-routing.mjs';

const PLATFORM_DOMAIN = 'trolionline.com';

export async function middleware(request: NextRequest) {
  const hostname = request.nextUrl.hostname.toLowerCase();
  const path = request.nextUrl.pathname;
  const isPrivateOrderRoute = path === '/pesanan' || path.startsWith('/pesanan/') || path.startsWith('/api/pesanan/');
  const securePrivateOrderResponse = (target: NextResponse) => {
    if (isPrivateOrderRoute) {
      target.headers.set('Cache-Control', 'private, no-store, max-age=0');
      target.headers.set('Pragma', 'no-cache');
      target.headers.set('Referrer-Policy', 'no-referrer');
      target.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    }
    return target;
  };

  if (isWwwHostname(hostname, PLATFORM_DOMAIN)) {
    const canonicalUrl = request.nextUrl.clone();
    canonicalUrl.hostname = PLATFORM_DOMAIN;
    return securePrivateOrderResponse(NextResponse.redirect(canonicalUrl, 308));
  }

  let storeSlug = getStoreSlugFromHostname(hostname, PLATFORM_DOMAIN);
  // Custom domains are resolved only when the seller's domain has been activated.
  // Use the server-only service key; it is never sent to the browser.
  const isPlatformHost = hostname === PLATFORM_DOMAIN || hostname.endsWith('.' + PLATFORM_DOMAIN) || hostname.endsWith('.vercel.app');
  if (!storeSlug && !isPlatformHost) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceKey) {
      try {
        const admin = createSupabaseClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
        const candidates = Array.from(new Set([hostname, hostname.replace(/^www\./, '')]));
        const { data: customStore } = await admin.from('profiles')
          .select('store_slug')
          .eq('domain_type', 'custom')
          .eq('domain_status', 'active')
          .in('custom_domain', candidates)
          .maybeSingle();
        storeSlug = customStore?.store_slug || null;
      } catch (error) {
        console.error('Custom store domain lookup failed', error);
      }
    }
  }
  // These paths belong to the platform, not the public storefront. In particular,
  // checkout APIs and private order pages must remain reachable from store domains.
  const platformPath = /^\/(?:api|auth|pesanan|keranjang|masuk|daftar|seller|admin|akun|_next)(?:\/|$)/.test(request.nextUrl.pathname);
  if (storeSlug && !platformPath) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = storeRewritePath(rewriteUrl.pathname, storeSlug);
    return NextResponse.rewrite(rewriteUrl);
  }

  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return securePrivateOrderResponse(response);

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
  if ((path.startsWith('/seller') || path.startsWith('/admin') || path.startsWith('/akun')) && !user) {
    const destination = request.nextUrl.clone();
    destination.pathname = '/masuk';
    destination.searchParams.set('next', path);
    return NextResponse.redirect(destination);
  }
  return securePrivateOrderResponse(response);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
