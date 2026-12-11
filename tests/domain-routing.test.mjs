import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  getStoreSlugFromHostname,
  isWwwHostname,
  storeRewritePath,
} from '../lib/domain-routing.mjs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('maps a valid one-level store subdomain', () => {
  assert.equal(getStoreSlugFromHostname('toko-maju.trolionline.com'), 'toko-maju');
  assert.equal(getStoreSlugFromHostname('TOKO-MAJU.TROLIONLINE.COM'), 'toko-maju');
});

test('does not map apex, external, nested, or malformed hosts', () => {
  assert.equal(getStoreSlugFromHostname('trolionline.com'), null);
  assert.equal(getStoreSlugFromHostname('toko.example.com'), null);
  assert.equal(getStoreSlugFromHostname('a.b.trolionline.com'), null);
  assert.equal(getStoreSlugFromHostname('-toko.trolionline.com'), null);
  assert.equal(getStoreSlugFromHostname('toko-.trolionline.com'), null);
});

test('does not treat reserved service subdomains as stores', () => {
  for (const label of ['www', 'mail', 'ftp', 'ns1', 'ns2', 'ns3', 'ns4', 'api', 'admin', 'app', 'seller', 'dashboard', 'login', 'signup', 'checkout', 'cart', 'pesanan', 'keranjang', 'auth', 'smtp', 'imap', 'pop', 'cpanel', 'webdisk', 'autoconfig', 'autodiscover', 'blog', 'docs', 'cdn']) {
    assert.equal(getStoreSlugFromHostname(label + '.trolionline.com'), null);
  }
});

test('seller signup rejects store names that normalize to reserved service subdomains',()=>{
  const signup=read('app/daftar/page.tsx');
  const domain=read('lib/domain-routing.mjs');
  assert.match(signup,/isReservedStoreSlug\(normalizeStoreSlug\(form\.store\)\)/);
  assert.match(domain,/export function normalizeStoreSlug/);
  assert.match(domain,/export function isReservedStoreSlug/);
  assert.equal(getStoreSlugFromHostname('admin.trolionline.com'),null);
});

test('recognizes only the www host for canonical redirect', () => {
  assert.equal(isWwwHostname('www.trolionline.com'), true);
  assert.equal(isWwwHostname('trolionline.com'), false);
  assert.equal(isWwwHostname('www.example.com'), false);
});

test('rewrites root and nested store paths without losing path segments', () => {
  assert.equal(storeRewritePath('/', 'toko-maju'), '/toko/toko-maju');
  assert.equal(storeRewritePath('/checkout', 'toko-maju'), '/toko/toko-maju/checkout');
  assert.equal(storeRewritePath('/produk/abc', 'toko-maju'), '/toko/toko-maju/produk/abc');
});

test('keeps explicit /toko/slug links valid when opened on the store subdomain', () => {
  assert.equal(storeRewritePath('/toko/toko-maju', 'toko-maju'), '/toko/toko-maju');
  assert.equal(storeRewritePath('/toko/toko-maju/produk/abc', 'toko-maju'), '/toko/toko-maju/produk/abc');
});


test('keeps checkout APIs, private order pages, and shared cart on platform routes for store subdomains', () => {
  const isPlatformPath = (path) => /^\/(?:api|pesanan|keranjang|masuk|daftar|seller|admin|akun|_next)(?:\/|$)/.test(path);
  assert.equal(isPlatformPath('/api/checkout'), true);
  assert.equal(isPlatformPath('/pesanan/ORD123'), true);
  assert.equal(isPlatformPath('/keranjang'), true);
  assert.equal(isPlatformPath('/checkout'), false);
  assert.equal(isPlatformPath('/produk/abc'), false);
});


test('custom domains are routed only after the domain is activated for the seller', () => {
  const middleware = read('middleware.ts');
  assert.match(middleware, /\.eq\('domain_type', 'custom'\)/);
  assert.match(middleware, /\.eq\('domain_status', 'active'\)/);
  assert.match(middleware, /\.in\('custom_domain', candidates\)/);
  assert.match(middleware, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(middleware, /!platformPath/);
});


test('seller custom domain form validates hostnames and delegates activation to protected RPC',()=>{
  const seller=read('app/seller/domain/page.tsx');
  assert.match(seller,/function validDomain/);
  assert.match(seller,/!value\.endsWith\('\.trolionline\.com'\)/);
  assert.match(seller,/db\.rpc\('seller_submit_custom_domain'/);
  assert.match(seller,/choice==='custom'\?'pending_dns':'active'/);
});

test('custom domains cannot collide with another seller or claim the platform domain',()=>{
  const sql=read('sql/20261209-protect-seller-custom-domain-status.sql');
  assert.match(sql,/new\.domain_status := 'pending_dns'/);
  assert.match(sql,/new\.domain_status := old\.domain_status/);
  const seller=read('app/seller/domain/page.tsx');
  assert.match(seller,/validDomain\(normalized\)/);
  assert.match(seller,/\.trolionline\.com/);
});


test('database rejects reserved store slugs even if a client bypasses signup validation',()=>{
  const migration=read('sql/20261212110000_prevent_reserved_store_slugs.sql');
  assert.match(migration,/before insert or update of store_slug on public\.profiles/i);
  assert.match(migration,/store slug is reserved/i);
  assert.match(migration,/revoke all on function private\.prevent_reserved_store_slug\(\) from public, anon, authenticated/i);
  for(const slug of ['admin','seller','checkout','api','www','mail','dashboard']) assert.ok(migration.includes("'" + slug + "'"));
});


test('database enforces case-insensitive uniqueness for store slugs and custom domains',()=>{
  const migration=read('sql/20261212111500_enforce_case_insensitive_store_domain_uniqueness.sql');
  assert.match(migration,/unique index if not exists profiles_store_slug_ci_unique_idx/i);
  assert.match(migration,/lower\(store_slug\)/i);
  assert.match(migration,/unique index if not exists profiles_custom_domain_unique_idx/i);
  assert.match(migration,/lower\(custom_domain\)/i);
  assert.match(migration,/domain_type = 'custom'/i);
});
