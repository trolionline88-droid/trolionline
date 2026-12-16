import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  getStoreSlugFromHostname,
  storeRewritePath,
} from '../lib/domain-routing.mjs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('domain routing accepts only valid store hosts and preserves nested paths', () => {
  assert.equal(getStoreSlugFromHostname('toko-baru.trolionline.com'), 'toko-baru');
  assert.equal(getStoreSlugFromHostname('www.trolionline.com'), null);
  assert.equal(getStoreSlugFromHostname('admin.trolionline.com'), null);
  assert.equal(getStoreSlugFromHostname('a.b.trolionline.com'), null);
  assert.equal(storeRewritePath('/produk/sku-1', 'toko-baru'), '/toko/toko-baru/produk/sku-1');
});

test('dashboard drawer has keyboard, route-change, overlay and hidden-state protections', () => {
  const shell = read('components/dashboard-shell.tsx');
  assert.match(shell, /setOpen\(false\);\s*\}, \[pathname\]\)/);
  assert.match(shell, /event\.key === 'Escape'/);
  assert.match(shell, /aria-hidden=\{!open && !isDesktop\}/);
  assert.match(shell, /inert=\{!open && !isDesktop\}/);
  assert.match(shell, /aria-label="Tutup menu"/);
  assert.match(shell, /document\.body\.style\.overflow/);
});

test('address lookup validates keyword, deduplicates region IDs and preserves all provider results', () => {
  const route = read('app/api/alamat/search/route.ts');
  assert.match(route, /keyword\.length < 3 \|\| keyword\.length > 80/);
  assert.match(route, /seenRegionIds\.has\(id\)/);
  assert.doesNotMatch(route, /\.slice\(0, 100\)/);
  for (const field of ['province:', 'city:', 'district:', 'village:', 'postalCode:', 'destinationCode:', 'originCode:']) {
    assert.ok(route.includes(field), 'missing normalized address field: ' + field);
  }
  assert.match(route, /AbortSignal\.timeout\(10000\)/);
  assert.match(route, /Cache-Control/);
});

test('address resolve accepts the four-level Kemendagri village code format', () => {
  const route = read('app/api/alamat/resolve/route.ts');
  assert.match(route, /!\/\^\\d\{2\}\\.\\d\{2\}\\.\\d\{2\}\\.\\d\{4\}\$\/\.test\(code\)/);
  assert.ok(/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test('11.01.01.2001'));
  assert.ok(!/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test('11.01.01'));
});

test('Mengantar village destination lookup runs fallback keywords concurrently with bounded timeouts', () => {
  const route = read('app/api/alamat/resolve/route.ts');
  assert.match(route, /Promise\.all\(keywords\.map\(async keyword/);
  assert.match(route, /AbortSignal\.timeout\(7000\)/);
  assert.match(route, /providerResults\.flatMap\(result=>result\.rows\)/);
  assert.match(route, /!providerResults\.some\(result=>result\.ok\)/);
  assert.match(route, /status:502/);
  assert.match(route, /Layanan tujuan Mengantar sedang tidak merespons/);
  assert.doesNotMatch(route, /for\(const keyword of keywords\)/);
  assert.match(route, /same\(item\.DISTRICT_NAME\|\|''\,district\.name\)/);
  assert.match(route, /same\(item\.SUBDISTRICT_NAME\|\|''\,leaf\.name\)/);
});

test('region picker loads all official province options and exposes retry when the list is unavailable', () => {
  const picker = read('components/mengantar-address-picker.tsx');
  const route = read('app/api/alamat/regions/route.ts');
  assert.match(picker, /loadRegions\(1\)/);
  assert.match(picker, /AbortSignal\.timeout\(10000\)/);
  assert.match(picker, /attempt<2/);
  assert.match(picker, /response\.status>=500&&attempt===0/);
  assert.match(picker, /payload\.data\.length===0/);
  assert.match(picker, /Coba muat ulang pilihan wilayah/);
  assert.match(picker, /disabled=\{provinceLoading\|\|loading\}/);
  assert.match(route, /\.eq\('level',level\)/);
  assert.match(route, /\.eq\('parent_code',parentCode\)/);
  assert.match(route, /createAdminClient\(\)/);
  assert.match(route, /params\.get\('parent_code'\)/);
  assert.match(picker, /onChange\(null\)/);
  assert.match(picker, /Kode pos terisi dari data referensi wilayah/);
  assert.match(picker, /payload\.postalCode/);
  assert.ok(picker.includes('&&/^' + '\\' + 'd{5}$/.test(payload.postalCode)'), 'postal code validation must accept five numeric digits');
  assert.match(picker, /id:'',province,city,cityRaw:city,district,village:selected.name/);
  assert.match(picker, /setResolvedRows\(\[fallback\]\);setPostals\(referencePostal\?\[referencePostal\]:\[\]\);setPostal\(referencePostal\)/);
});

test('Mengantar webhook remains fail-closed until official signature contract is implemented', () => {
  const route = read('app/api/webhook/mengantar/route.ts');
  assert.match(route, /MENGANTAR_WEBHOOK_SECRET/);
  assert.match(route, /MENGANTAR_MERCHANT_ID/);
  assert.match(route, /status: 503/);
  assert.match(route, /Format webhook belum dikonfigurasi/);
  assert.doesNotMatch(route, /createAdminClient|\.from\(['"]orders['"]\)|\.from\(['"]order_shipments['"]\)/);
});

test('Admin tracking is Admin-only, returns newest history first and disables caching', () => {
  const route = read('app/api/admin/mengantar/track/route.ts');
  assert.match(route, /auth\.getUser\(\)/);
  assert.match(route, /current_user_is_admin/);
  assert.match(route, /history\.sort\(\(a,b\)=>b\.date\.localeCompare\(a\.date\)\)/);
  assert.match(route, /Cache-Control':'private, no-store/);
});

test('Seller tracking is scoped to the authenticated seller store', () => {
  const route = read('app/api/seller/mengantar/track/route.ts');
  assert.match(route, /auth\.getUser\(\)/);
  assert.match(route, /\.eq\('store_id',user\.id\)/);
  assert.match(route, /Cache-Control':'private, no-store/);
});

test('Admin Mengantar estimates use region-search IDs while shipment booking uses registered pickup IDs', () => {
  const estimate = read('app/api/admin/mengantar/estimate/route.ts');
  const booking = read('app/api/admin/mengantar/order/route.ts');
  assert.match(estimate, /endpoint\.searchParams\.set\('origin_id',warehouse\.address_region_id\)/);
  assert.match(booking, /estimateUrl\.searchParams\.set\('origin_id',warehouse\.address_region_id\)/);
  assert.match(booking, /pickup:[\s\S]*?address_id:group\.warehouse\.mengantar_address_id/);
});

test('multi-warehouse rate estimates require Admin, verified payment and active synced warehouses', () => {
  const route = read('app/api/admin/mengantar/estimate/route.ts');
  assert.match(route, /current_user_is_admin/);
  assert.match(route, /order\.payment_status==='verified'\|\|\(order\.is_cod===true&&order\.payment_status==='cod_pending'\)/);
  assert.match(route, /warehouse\.is_active/);
  assert.match(route, /warehouse\.mengantar_address_id/);
  assert.match(route, /weightGrams/);
  assert.match(route, /SUPPORTED|ALLOWED_COURIERS|allowed/);
});

test('private order payment details are never cached by browsers or shared proxies', () => {
  const route = read('app/api/account/order-payment-info/route.ts');
  assert.match(route, /'Cache-Control': 'private, no-store'/);
  assert.match(route, /Vary: 'Cookie'/);
  assert.match(route, /order\.buyer_id !== user\.id/);
  assert.match(route, /canSubmitOrderPaymentProof\(order\)/);
  assert.match(route, /bank_account_number/);
});

test('Mengantar resolves seller-owned and admin supplier warehouses only through each product origin', () => {
  const estimate = read('app/api/admin/mengantar/estimate/route.ts');
  const create = read('app/api/admin/mengantar/order/route.ts');
  const origin = read('lib/commerce/fulfillment-origin.ts');
  for (const route of [estimate,create]) {
    assert.match(route, /resolveFulfillmentOrigins/);
    assert.match(route, /warehouses\.length!==warehouseIds\.length/);
    assert.match(route, /Gudang asal pada rincian pesanan tidak cocok/);
  }
  assert.match(origin, /warehouse\?\.owner_id\s*===\s*storeId/);
  assert.match(origin, /warehouse\?\.owner_id\s*===\s*null\s*&&\s*warehouse\?\.kind\s*===\s*'supplier'/);
  assert.match(origin, /from\('dropship_products'\)/);
});

test('Mengantar NON-COD estimate keeps couriers even when COD is unsupported', () => {
  const estimate = read('app/api/admin/mengantar/estimate/route.ts');
  assert.match(estimate, /unsupportedCod:v\.unsupported_cod===true/);
  assert.match(estimate, /!x\.unsupported/);
  assert.doesNotMatch(estimate, /!x\.unsupportedCod/);
});


test('guest payment proof rejects oversized multipart bodies before parsing form data', () => {
  const route = read('app/api/pesanan/[code]/bukti/route.ts');
  const guard = route.indexOf("const contentLength = request.headers.get('content-length')");
  const parse = route.indexOf('await parseBoundedFormData(request)');
  assert.ok(guard >= 0, 'request size guard must be present');
  assert.ok(parse > guard, 'request size guard must run before multipart parsing');
  assert.match(route, /MAX_PAYMENT_PROOF_SIZE \+ 128 \* 1024/);
  assert.match(route, /request\.body\?\.getReader\(\)/);
  assert.match(route, /if \(total > maxBytes\)/);
  assert.match(route, /return boundedRequest\.formData\(\)/);
  assert.ok(route.includes(String.raw`(!/^\d+$/.test(contentLength)`), 'content length must contain decimal digits only');
  assert.match(route, /status: 413/);
});


test('multi-warehouse tracking queries run concurrently and preserve partial results on courier errors', () => {
  const admin = read('app/api/admin/mengantar/track/route.ts');
  const seller = read('app/api/seller/mengantar/track/route.ts');
  for (const route of [admin, seller]) {
    assert.match(route, /Promise\.all\(records\.map\(async shipment/);
    assert.match(route, /catch\(error\)[\s\S]*?layanan pelacakan sementara tidak dapat dihubungi/i);
    assert.match(route, /histories\.flat\(\)/);
  }
});

test('seller can calculate and save live Mengantar quotes before buyer payment', () => {
  const route = read('app/api/seller/mengantar/estimate/route.ts');
  const component = read('components/seller-mengantar-quote.tsx');
  const page = read('app/seller/pesanan/page.tsx');
  assert.match(route, /auth\.getUser\(\)/);
  assert.match(route, /\.eq\('store_id',userId\)/);
  assert.match(route, /order\.status!=='awaiting_shipping_quote'/);
  assert.match(route, /order\.payment_status!=='awaiting_transfer'/);
  assert.match(route, /\/order\/estimate/);
  assert.match(route, /\.upsert\(rows/);
  assert.match(route, /totalShipping/);
  assert.match(component, /Hitung ongkir otomatis/);
  assert.match(component, /seller_confirm_order_shipping/);
  assert.match(page, /SellerMengantarQuote/);
  assert.doesNotMatch(page, /Biaya ongkir \(Rp\)/);
});

test('Mengantar shipment booking preserves the buyer-approved courier and shipping amount', () => {
  const route = read('app/api/admin/mengantar/order/route.ts');
  const estimate = read('app/api/admin/mengantar/estimate/route.ts');
  assert.match(estimate, /selectedCourier:savedQuote\?\.courier/);
  assert.match(route, /savedQuotes/);
  assert.match(route, /Number\(saved\.shipping_cost\)!==group\.rate\.price/);
  assert.match(route, /quotedTotal!==Number\(order\.shipping_cost\|\|0\)/);
  assert.match(route, /Tarif atau pilihan kurir .*berbeda dari ongkir yang disetujui pembeli/);
});

test('Mengantar booking checks the real account balance before creating shipments', () => {
  const balance = read('app/api/admin/mengantar/balance/route.ts');
  const create = read('app/api/admin/mengantar/order/route.ts');
  const page = read('app/admin/pengiriman/page.tsx');
  assert.match(balance, /current_user_is_admin/);
  assert.match(balance, /\/invoices/);
  assert.match(balance, /typeof payload\.balance!=='number'/);
  assert.match(create, /amountToBook/);
  assert.match(create, /balancePayload\.balance<amountToBook/);
  assert.match(create, /Saldo Mengantar tidak mencukupi/);
  assert.match(page, /AdminMengantarBalance/);
});

test('seller quote and admin booking keep unsupported courier flags and saved quote fields consistent', () => {
  const seller = read('app/api/seller/mengantar/estimate/route.ts');
  const create = read('app/api/admin/mengantar/order/route.ts');
  assert.match(seller, /unsupported:v\.unsupported===true/);
  assert.match(seller, /!x\.unsupported/);
  assert.match(create, /request_state,resi,courier,service,shipping_cost/);
  assert.match(create, /saved\.service/);
});


test('seller product categories are selected from the seller category list', () => {
  const products = read('app/seller/produk/page.tsx');
  const categories = read('app/seller/kategori/page.tsx');
  assert.match(products, /from\('seller_categories'\)/);
  assert.match(products, /<select value=\{category\}/);
  assert.match(products, /\/seller\/kategori/);
  assert.match(categories, /seller_rename_category/);
});

test('seller product marketplace links are optional, individually enabled, and shown only when active', () => {
  const editor = read('app/seller/produk/page.tsx');
  const detail = read('app/toko/[slug]/produk/[id]/product-detail-client.tsx');
  assert.match(editor, /marketplace_links: cleanedMarketplaceLinks/);
  assert.match(editor, /checked=\{link.active\}/);
  assert.match(detail, /product\.marketplaceLinks\.filter\(x=>x.active/);
});

test('checkout creates transfer orders before buyer selects a seller-owned active payment method', () => {
  const checkout = read('app/api/checkout/route.ts');
  const form = read('app/toko/[slug]/checkout/CheckoutForm.tsx');
  const order = read('app/pesanan/[code]/page.tsx');
  const picker = read('app/pesanan/[code]/PaymentMethodPicker.tsx');
  const methodRoute = read('app/api/pesanan/[code]/metode-pembayaran/route.ts');
  assert.doesNotMatch(checkout, /from\('seller_payment_methods'\)/);
  assert.doesNotMatch(form, /paymentMethodId|paymentMethods/);
  assert.match(checkout, /const paymentMethod=null/);
  assert.match(checkout, /payment_method_snapshot:isCod\?\{method_type:'cod'/);
  assert.match(order, /PaymentMethodPicker/);
  assert.match(methodRoute, /from\('seller_payment_methods'\)/);
  assert.match(methodRoute, /\.eq\('seller_id',order\.store_id\)/);
  assert.match(methodRoute, /\.eq\('is_active',true\)/);
});

test('seller payment method management supports bank, QRIS, and e-wallet', () => {
  const page = read('app/seller/pembayaran/page.tsx');
  assert.match(page, /value="bank"/);
  assert.match(page, /value="qris"/);
  assert.match(page, /value="ewallet"/);
  assert.match(page, /seller_payment_methods/);
});

test('storefront mobile navigation exposes home, catalog, promo, and flash sale', () => {
  const page = read('app/toko/[slug]/page.tsx');
  assert.match(page, /aria-label="Menu toko"/);
  for (const label of ['Beranda','Katalog','Promo','Flash Sale']) assert.ok(page.includes(label));
});


test('Super Admin can review seller custom domains before activating them', () => {
  const page = read('app/admin/domain-toko/page.tsx');
  const nav = read('components/dashboard-shell.tsx');
  assert.match(page, /current_user_is_admin/);
  assert.match(page, /admin_review_seller_domain/);
  assert.match(page, /DNS\/HTTPS sudah terverifikasi/);
  assert.match(nav, /Domain Toko/);
});


test('seller cannot activate a custom domain without Super Admin verification', () => {
  const migration = read('sql/20261209-protect-seller-custom-domain-status.sql');
  assert.match(migration, /private\.is_platform_admin\(\)/);
  assert.match(migration, /new\.domain_status := 'pending_dns'/);
  assert.match(migration, /new\.domain_status := old\.domain_status/);
});


test('active seller signup policy supersedes the historical manual-approval workflow', () => {
  const page = read('app/daftar/page.tsx');
  const migration = read('supabase/migrations/20261211102505_activate_new_seller_and_start_30_day_trial.sql');
  assert.match(page, /Akun langsung aktif setelah pendaftaran/);
  assert.match(migration, /seller_status := 'active'/);
  assert.match(migration, /membership_status := 'active'/);
  assert.match(migration, /membership_expires_at := now\(\) \+ interval '30 days'/);
  assert.match(migration, /trial_ends_at := new\.membership_expires_at/);
  assert.doesNotMatch(migration, /seller_status := 'submitted'/);
});

test('seller domain requests and admin approvals use protected database RPCs', () => {
  const seller = read('app/seller/domain/page.tsx');
  const admin = read('app/admin/domain-toko/page.tsx');
  const migration = read('supabase/migrations/20261209130156_move_domain_workflow_definers_to_private.sql');
  assert.match(seller, /seller_submit_custom_domain/);
  assert.match(admin, /admin_review_seller_domain/);
  assert.match(migration, /private\.admin_review_seller_domain/);
  assert.match(migration, /grant execute on function public.admin_review_seller_domain/);
});

test('seller can set multiple reseller quantity tiers and choose whether to display them', () => {
  const editor = read('app/seller/produk/page.tsx');
  const catalog = read('components/storefront-catalog.tsx');
  const detail = read('app/toko/[slug]/produk/[id]/product-detail-client.tsx');
  const checkout = read('app/toko/[slug]/checkout/page.tsx');
  const migration = read('sql/20261209-product-reseller-price-visibility.sql');
  assert.match(editor, /reseller_tiers: productType === 'fisik' \? parsedResellerTiers : null/);
  assert.match(editor, /show_reseller_price: productType === 'fisik' && parsedResellerTiers\.length > 0 && showResellerPrice/);
  assert.match(editor, /Tampilkan paket harga reseller di halaman toko online/);
  assert.match(editor, /isValidResellerTiers\(parsedResellerTiers,parsedPrice\)/);
  assert.match(editor, /\+ Tambah paket/);
  assert.match(catalog, /resellerTiers/);
  assert.match(detail, /resellerTiers/);
  assert.match(checkout, /parseWholesaleTiers/);
  assert.match(migration, /CASE WHEN pr\.show_reseller_price THEN pr\.reseller_price ELSE NULL/);
  assert.match(migration, /CASE WHEN pr\.show_reseller_price THEN pr\.reseller_min_qty ELSE NULL/);
});


test('seller registration starts immediately with a 30-day free trial and no admin approval wording', () => {
  const page = read('app/daftar/page.tsx');
  const migration = read('supabase/migrations/20261211102505_activate_new_seller_and_start_30_day_trial.sql');
  assert.match(page, /Akun langsung aktif setelah pendaftaran/);
  assert.doesNotMatch(page, /tunggu pemeriksaan Super Admin|masa gratis 30 hari dimulai setelah pendaftaran disetujui/i);
  assert.match(migration, /seller_status := 'active'/);
  assert.match(migration, /membership_status := 'active'/);
  assert.match(migration, /interval '30 days'/);
  assert.match(migration, /'trial','subdomain','active'/);
});


test('login accepts email or WhatsApp while resolving phone privately on the server', () => {
  const page = read('app/masuk/page.tsx');
  const route = read('app/api/auth/login/route.ts');
  assert.match(page, /Email atau nomor WhatsApp/);
  assert.match(page, /fetch\('\/api\/auth\/login'/);
  assert.match(route, /createAdminClient\(\)/);
  assert.match(route, /\.in\('phone',variants\)/);
  assert.match(route, /signInWithPassword\(\{email,password\}\)/);
  assert.doesNotMatch(route, /return NextResponse\.json\(\{[^}]*email:/);
  assert.match(route, /matches\.length!==1/);
});


test('seller dashboard automatically registers every active unsynced seller warehouse as a Mengantar pickup', () => {
  const dashboard = read('app/seller/layout.tsx');
  const component = read('components/seller-pickup-auto-sync.tsx');
  const endpoint = read('app/api/admin/mengantar/address/route.ts');
  assert.match(dashboard, /<SellerPickupAutoSync \/>/);
  assert.match(component, /\.eq\('owner_id',user\.id\)/);
  assert.match(component, /\.eq\('is_active',true\)/);
  assert.match(component, /\.or\('mengantar_address_id\.is\.null,mengantar_address_id\.eq\.'\)/);
  assert.match(component, /\/api\/admin\/mengantar\/address/);
  assert.match(endpoint, /warehouse\.owner_id !== user\.id/);
  assert.match(endpoint, /membership_expires_at/);
  assert.match(endpoint, /PICKUP_AUTOFILL/);
  assert.match(endpoint, /\.update\(\{ mengantar_address_id: pickupAddressId \}\)/);
});


test('physical checkout requires a verified Mengantar destination before it can charge shipping', () => {
  const checkout = read('app/api/checkout/route.ts');
  assert.match(checkout, /providerRegionValid=regionNamesValid&&typeof buyerRegion\?\.id==='string'&&\/\^\[a-f0-9\]\{24\}\$\/i\.test\(buyerRegion\.id\)/);
  assert.match(checkout, /buyerRegion\.id===''&&buyerRegion\.destinationCode===''&&buyerRegion\.originCode===''/);
  assert.match(checkout, /from\('indonesia_regions'\)\.select\('code,name,level'\)\.in\('code',codes\)/);
  assert.match(checkout, /chain\.every\(\(row,i\)=>row\?\.level===i\+1\)/);
  assert.match(checkout, /validBuyerRegion/);
  assert.match(checkout, /buyer_address_region_id:hasPhysical\?\(String\(buyerRegion!\.id\|\|''\)\|\|null\):null/);
  assert.match(checkout, /addressRegionId:buyerRegion!\.id\|\|null/);
  assert.match(checkout, /\^\\d\{5\}\$/);
  assert.match(checkout, /if\(!providerRegionValid\)return NextResponse\.json\(\{error:'Alamat tujuan belum memiliki ID tujuan Mengantar yang valid/);
  assert.match(checkout, /getStorefrontShippingQuotes\(store\.id/);
  assert.match(checkout, /from\('order_shipments'\)\.insert/);
});

test('the same hierarchical Mengantar address picker is used at signup, warehouse editing, and buyer checkout', () => {
  const signup = read('app/daftar/page.tsx');
  const warehouses = read('app/seller/gudang/page.tsx');
  const checkout = read('app/toko/[slug]/checkout/CheckoutForm.tsx');
  assert.match(signup, /MengantarAddressPicker/);
  assert.ok(signup.includes('onChange={setPersonalRegion}'));
  assert.match(warehouses, /MengantarAddressPicker/);
  assert.ok(warehouses.includes('onChange={setRegion}'));
  assert.match(checkout, /MengantarAddressPicker/);
  assert.ok(checkout.includes('onChange={setRegion}'));
  assert.match(warehouses, /address_region_id/);
  assert.match(checkout, /buyerRegion/);
});


test('A01 registration collects and submits seller email plus WhatsApp contact',()=>{
  const page=read('app/daftar/page.tsx');
  assert.match(page,/field\('email','Alamat email aktif'/);
  assert.match(page,/field\('phone','Nomor WhatsApp untuk kontak'/);
  assert.match(page,/email:form\.email\.trim\(\)\.toLowerCase\(\)/);
  assert.match(page,/phone,/);
});

test('A05 registration stores one personal address and does not require a separate store address or paid WhatsApp OTP',()=>{
  const page=read('app/daftar/page.tsx');
  assert.match(page,/personalAddress/);
  assert.match(page,/personal_address:form\.personalAddress\.trim\(\)/);
  assert.doesNotMatch(page,/business_address|store_address|whatsapp.*otp|otp.*whatsapp/i);
  assert.match(page,/tidak perlu kode verifikasi WhatsApp/i);
});

test('A06 registration has show-hide password controls and password confirmation',()=>{
  const page=read('app/daftar/page.tsx');
  assert.match(page,/confirmPassword/);
  assert.match(page,/form\.password!==form\.confirmPassword/);
  assert.match(page,/showPassword/);
  assert.match(page,/showConfirm/);
  assert.match(page,/Sembunyikan kata sandi/);
});

test('A02 login accepts either email or WhatsApp and resolves WhatsApp privately',()=>{
  const page=read('app/masuk/page.tsx');
  const route=read('app/api/auth/login/route.ts');
  assert.match(page,/Email atau nomor WhatsApp/);
  assert.match(route,/phoneVariants\(identifier\)/);
  assert.match(route,/\.in\('phone',variants\)/);
  assert.match(route,/signInWithPassword\(\{email,password\}\)/);
  assert.doesNotMatch(route,/return NextResponse\.json\(\{[^}]*email:/);
});

test('A07 dashboard sign-out returns the seller or admin to the public landing page',()=>{
  const shell=read('components/dashboard-shell.tsx');
  const route=read('app/auth/signout/route.ts');
  assert.match(shell,/action="\/auth\/signout" method="post"/);
  assert.match(route,/auth\.signOut\(\)/);
  assert.match(route,/new URL\('\/',request\.url\)/);
});

test('A08 new seller trial is activated for exactly 30 days at account creation',()=>{
  const migration=read('supabase/migrations/20261211102505_activate_new_seller_and_start_30_day_trial.sql');
  assert.match(migration,/membership_expires_at := now\(\) \+ interval '30 days'/);
  assert.match(migration,/trial_ends_at := new\.membership_expires_at/);
  assert.match(migration,/subscription_status := 'trial'/);
});

test('A11-A12 expired membership is rejected by public store and physical checkout',()=>{
  const store=read('app/toko/[slug]/page.tsx');
  const checkout=read('app/api/checkout/route.ts');
  const checkoutPage=read('app/toko/[slug]/checkout/page.tsx');
  for(const source of [store,checkout,checkoutPage]){
    assert.match(source,/membership_status/);
    assert.match(source,/membership_expires_at/);
    assert.match(source,/new Date\([^)]*membership[^)]*\)\s*<=\s*new Date\(\)/);
  }
});

test('A11 verified membership payment extends from the later of current expiry or now',()=>{
  const migration=read('supabase/migrations/20261211102505_activate_new_seller_and_start_30_day_trial.sql');
  const adminPage=read('app/admin/keanggotaan/review.tsx');
  assert.match(adminPage,/admin_review_membership_payment/);
  assert.match(migration,/membership_expires_at/);
  assert.match(migration,/interval '30 days'/);
});

test('A13 seller can see membership expiry and payment review status while Admin sees pending proofs',()=>{
  const seller=read('app/seller/keanggotaan/page.tsx');
  const admin=read('app/admin/keanggotaan/page.tsx');
  assert.match(seller,/membership_payments/);
  assert.match(seller,/submitted_at/);
  assert.match(seller,/payment\.status/);
  assert.match(seller,/membership_expires_at/);
  assert.match(admin,/\.eq\('status','pending'\)/);
  assert.match(admin,/MembershipReview/);
});

test('D14 warehouse management enforces the five-warehouse cap in seller UI',()=>{
  const page=read('app/seller/gudang/page.tsx');
  assert.match(page,/rows\.length>=5/);
  assert.match(page,/activeCount>=5/);
  assert.match(page,/Maksimal lima gudang/);
});

test('D warehouse edits are restricted to the current seller and preserve Mengantar destination fields',()=>{
  const page=read('app/seller/gudang/page.tsx');
  assert.match(page,/\.update\(payload\)\.eq\('id',editing\)\.eq\('owner_id',userId\)/);
  assert.match(page,/address_region_id:region\?\.id/);
  assert.match(page,/destination_code:region\?\.destinationCode/);
  assert.match(page,/origin_code:region\?\.originCode/);
});

test('D warehouse deactivation protects the last active warehouse and active products',()=>{
  const page=read('app/seller/gudang/page.tsx');
  assert.match(page,/activeCount<=1/);
  assert.match(page,/\.eq\('warehouse_id',id\)\.eq\('is_active',true\)/);
  assert.match(page,/Pindahkan produk tersebut ke gudang lain/);
  assert.match(page,/\.update\(\{is_active:next\}\)/);
});

test('E01 guest checkout does not require a buyer account or login',()=>{
  const route=read('app/api/checkout/route.ts');
  assert.match(route,/Pembeli boleh checkout sebagai tamu/);
  assert.match(route,/buyer_id:user\?\.id\?\?null/);
  assert.doesNotMatch(route,/if\(!user\).*401|if\s*\(!user\)\s*return.*401/);
});

test('seller order list is compact, expands details, confirms received payments and offers WhatsApp notice',()=>{
  const page=read('app/seller/pesanan/page.tsx');
  assert.match(page,/space-y-2/);
  assert.match(page,/Detail pesanan/);
  assert.match(page,/Konfirmasi pembayaran masuk/);
  assert.match(page,/seller_review_order_payment/);
  assert.match(page,/Info konsumen via WhatsApp/);
  assert.ok(page.includes('https://wa.me/'));
});

test('E12 transfer payment method is selected after order creation and must belong to the store seller',()=>{
  const route=read('app/api/checkout/route.ts');
  const picker=read('app/pesanan/[code]/PaymentMethodPicker.tsx');
  const methodRoute=read('app/api/pesanan/[code]/metode-pembayaran/route.ts');
  assert.doesNotMatch(route,/from\('seller_payment_methods'\)/);
  assert.match(route,/const paymentMethod=null/);
  assert.match(route,/payment_method_snapshot:isCod\?\{method_type:'cod'/);
  assert.match(methodRoute,/from\('seller_payment_methods'\)/);
  assert.match(methodRoute,/\.eq\('seller_id',order\.store_id\)/);
  assert.match(methodRoute,/\.eq\('is_active',true\)/);
});

test('H05-H06 buyer proof upload is validated and Admin membership review records approve or reject',()=>{
  const proof=read('app/api/pesanan/[code]/bukti/route.ts');
  const review=read('app/admin/keanggotaan/review.tsx');
  assert.match(proof,/MAX_PAYMENT_PROOF_SIZE/);
  assert.match(proof,/detectPaymentProofFile/);
  assert.match(proof,/guest_submit_order_payment_proof/);
  assert.match(proof,/status', 'pending'/);
  assert.match(review,/p_approve:approve/);
  assert.match(review,/Verifikasi pembayaran/);
  assert.match(review,/Tolak pembayaran/);
});


test('seller cannot confirm a manipulated shipping total without complete matching per-warehouse Mengantar quotes',()=>{
  const migration=read('supabase/migrations/20261211210000_validate_saved_warehouse_shipping_quotes.sql');
  assert.match(migration,/count\(distinct coalesce\(nullif\(item->>'warehouse_id',''\)::uuid,p\.warehouse_id\)\)/i);
  assert.match(migration,/from public\.order_shipments s[\s\S]*?join public\.warehouses w[\s\S]*?w\.owner_id=v_order\.store_id and w\.is_active=true/i);
  assert.match(migration,/s\.request_state='not_requested'[\s\S]*?s\.shipping_cost>0[\s\S]*?nullif\(trim\(s\.courier\),''\) is not null/i);
  assert.match(migration,/v_quoted_warehouses<>v_expected_warehouses or v_quoted_total<>p_shipping_cost/i);
  assert.match(migration,/shipping quotes are incomplete or total does not match saved warehouse quotes/i);
});


test('seller shipping confirmation validates exact saved per-warehouse quote total and ownership',()=>{
  const migration=read('supabase/migrations/20261211210000_validate_saved_warehouse_shipping_quotes.sql');
  assert.match(migration,/v_quoted_warehouses<>v_expected_warehouses or v_quoted_total<>p_shipping_cost/i);
  assert.match(migration,/join public\.warehouses w on w\.id=s\.warehouse_id and w\.owner_id=v_order\.store_id and w\.is_active=true/i);
  assert.match(migration,/s\.request_state='not_requested'/);
  assert.match(migration,/nullif\(trim\(s\.courier\),'\s*'\) is not null/);
});

test('Mengantar cargo selection uses provider cargo prices and passes cargo flag to booking',()=>{
  const seller=read('app/api/seller/mengantar/estimate/route.ts');
  const admin=read('app/api/admin/mengantar/estimate/route.ts');
  const booking=read('app/api/admin/mengantar/order/route.ts');
  const sellerUI=read('components/seller-mengantar-quote.tsx');
  const adminUI=read('components/admin-mengantar-actions.tsx');
  for(const source of [seller,admin,booking]){
    assert.match(source,/cargoEstimatedSpecialPrice/);
    assert.match(source,/minimumWeightCargo/);
    assert.match(source,/v\.cargo===true/);
  }
  assert.match(seller,/cargo:rate\.cargo/);
  assert.match(booking,/\.\.\.\(group\.rate\.cargo\?\{cargo:true\}:\{\}\)/);
  assert.match(sellerUI,/r\.cargo\?' Cargo':''/);
  assert.match(adminUI,/item\.cargo\?' Cargo':''/);
});

test('Mengantar pickup retry reuses an existing provider pickup before creating a new one',()=>{
  const route=read('app/api/admin/mengantar/address/route.ts');
  assert.match(route,/method: 'GET'/);
  assert.match(route,/PICKUP_AUTOFILL === warehouse\.address_region_id/);
  assert.match(route,/PICKUP_ADDRESS \|\| ''/);
  assert.match(route,/PICKUP_PIC_PHONE \|\| ''/);
  assert.match(route,/pickupAddressId = sameAddress\._id/);
  assert.match(route,/method: 'POST'/);
  assert.match(route,/agar tidak membuat alamat ganda/);
});

test('Mengantar pickup reconciliation normalizes Indonesian phone formats before matching existing pickups',()=>{
  const route=read('app/api/admin/mengantar/address/route.ts');
  assert.match(route,/const normalizePhone = \(value: string\)/);
  assert.match(route,/digits\.startsWith\('62'\)/);
  assert.match(route,/normalizePhone\(item\.PICKUP_PIC_PHONE \|\| ''\) === normalizePhone\(normalizedPhone\)/);
  assert.match(route,/method: 'GET'/);
  assert.match(route,/PICKUP_AUTOFILL === warehouse\.address_region_id/);
});


test('address picker surfaces the resolver outage reason and keeps checkout blocked on lookup failure',()=>{
  const picker=read('components/mengantar-address-picker.tsx');
  assert.match(picker,/const reason=e instanceof Error&&e\.message\?e\.message/);
  assert.match(picker,/setError\(reason\+/);
  assert.match(picker,/Provider outages must not erase the administrative address selection/);
  assert.match(picker,/setResolvedRows\(\[fallback\]\);setPostals\(\[\]\);setPostal\(''\);onChange\(fallback\)/);
});


test('expired or inactive memberships are blocked across every public store entry point and checkout API',()=>{
 const routes=[
  'app/toko/[slug]/page.tsx',
  'app/toko/[slug]/produk/[id]/page.tsx',
  'app/toko/[slug]/promo/page.tsx',
  'app/toko/[slug]/flash-sale/page.tsx',
  'app/toko/[slug]/checkout/page.tsx'
 ];
 for(const path of routes){
  const source=read(path);
  assert.match(source,/membership_status/,path+' membership status');
  assert.match(source,/membership_expires_at/,path+' expiry');
  assert.match(source,/seller_status/,path+' seller activation');
  assert.match(source,/new Date\([^)]*membership_expires_at\)[\s\S]*notFound\(\)/,path+' hides expired store');
 }
 const checkout=read('app/api/checkout/route.ts');
 assert.match(checkout,/store\.seller_status!=='active'/);
 assert.match(checkout,/store\.membership_status!=='active'/);
 assert.match(checkout,/new Date\(store\.membership_expires_at\)<=new Date\(\)/);
 assert.match(checkout,/status:404/);
});


test('seller membership page shows a bounded history of previous payment submissions and review outcomes',()=>{
 const page=read('app/seller/keanggotaan/page.tsx');
 assert.match(page,/membership_payments'\)\.select\('id,amount,period_days,status,submitted_at,reviewed_at,review_note'\)/);
 assert.match(page,/\.limit\(50\)/);
 assert.match(page,/setHistory\(rows\)/);
 assert.match(page,/Riwayat pembayaran keanggotaan/);
 assert.match(page,/row\.status==='verified'/);
 assert.match(page,/row\.status==='pending'/);
 assert.match(page,/row\.review_note/);
});


test('manual fallback postal code requires exactly five digits before a form can submit',()=>{
 const picker=read('components/mengantar-address-picker.tsx');
 assert.match(picker,/pattern="\[0-9\]\{5\}"/);
 assert.match(picker,/Kode pos harus terdiri dari 5 angka/);
 assert.match(picker,/maxLength=\{5\}/);
});


test('seller signup stores a missing courier mapping as null rather than an empty provider ID',()=>{
 const signup=read('app/daftar/page.tsx');
 assert.match(signup,/personal_address_region_id:personalRegion\?\.id\|\|null/);
 assert.doesNotMatch(signup,/personal_address_region_id:personalRegion\?\.id\|\|''/);
});


test('invalid marketplace links are rejected before any product image upload',()=>{
 const page=read('app/seller/produk/page.tsx');
 const validation=page.indexOf('const cleanedMarketplaceLinks');
 const upload=page.indexOf('db.storage.from(\'products\').upload(path, photo');
 assert.ok(validation>=0&&upload>=0&&validation<upload,'validate external links before creating storage objects');
});


test('warehouse phone validation counts digits only and rejects non-numeric characters',()=>{
 const page=read('app/seller/gudang/page.tsx');
 assert.match(page,/draft\.phone\.replace\(\/\\D\/g,''\)\.length<8/);
});

test('seller can reopen an administrative-only warehouse address without a courier region ID',()=>{
 const page=read('app/seller/gudang/page.tsx');
 assert.match(page,/setRegion\(\{id:item\.address_region_id\|\|'',province:item\.province\|\|'',city:item\.city\|\|'',cityRaw:item\.city\|\|'',district:item\.district\|\|'',village:item\.village\|\|'',postalCode:item\.postal_code\|\|'',destinationCode:item\.destination_code\|\|'',originCode:item\.origin_code\|\|''/);
 assert.doesNotMatch(page,/setRegion\(item\.address_region_id\?/);
});


test('Mengantar pickup sync exposes bounded provider diagnostics without leaking credentials',()=>{
 const route=read('app/api/admin/mengantar/address/route.ts');
 assert.match(route,/function safeProviderMessage/);
 assert.match(route,/replaceAll\(apiKey, '\[disembunyikan\]'\)/);
 assert.match(route,/listResponse\.status/);
 assert.match(route,/response\.status/);
 assert.match(route,/\.json\(\)\.catch\(\(\) => null\)/);
});


test('shipping confirmation counts quotes only for the exact warehouses represented by physical order items',()=>{
 const migration=read('supabase/migrations/20261212110000_validate_exact_warehouse_shipping_quote_set.sql');
 assert.match(migration,/s\.warehouse_id in \([\s\S]*?select distinct coalesce\(nullif\(item->>'warehouse_id',''\)::uuid,p\.warehouse_id\)/i);
 assert.match(migration,/s\.request_state='not_requested'/);
 assert.match(migration,/v_quoted_warehouses<>v_expected_warehouses or v_quoted_total<>p_shipping_cost/i);
 assert.match(migration,/join public\.warehouses w on w\.id=s\.warehouse_id and w\.owner_id=v_order\.store_id and w\.is_active=true/i);
});


test('Mengantar pickup sync rejects incomplete and contradictory warehouse postal data before contacting provider',()=>{
 const route=read('app/api/admin/mengantar/address/route.ts');
 assert.ok(route.includes('request.json().catch(() => null)'));
 assert.ok(route.includes("const postalCode = String(warehouse.postal_code || '').trim()"));
 assert.ok(route.includes('!/^\\d{5}$/.test(postalCode)'));
 assert.ok(route.includes("addressPostalCodes.find((value) => value !== postalCode)"));
 assert.ok(route.includes('berbeda dengan kode pos wilayah yang dipilih'));
 assert.ok(route.indexOf('mismatchedPostalCode') < route.indexOf('const endpoint = new URL'));
});


test('admin supplier and seller warehouse forms warn and block conflicting address postal codes',()=>{
 const helper=read('lib/mengantar/address-validation.ts');
 const admin=read('components/admin-dropship-suppliers.tsx');
 const seller=read('app/seller/gudang/page.tsx');
 assert.match(helper,/function findAddressPostalCodeMismatch/);
 for(const source of [admin,seller]){
  assert.match(source,/findAddressPostalCodeMismatch/);
  assert.match(source,/role="alert"/);
  assert.match(source,/Perbaiki alamat/);
 }
});


test('address picker prevents parent selection races and avoids reinitializing province loading after a user selection',()=>{
 const picker=read('components/mengantar-address-picker.tsx');
 assert.match(picker,/disabled=\{provinceLoading\|\|loading\}/);
 assert.match(picker,/setLoading\(true\);\s*const selectedProvince/);
 assert.match(picker,/finally\{if\(!cancelled\)\{setLoading\(false\);setProvinceLoading\(false\);\}\}/);
 assert.match(picker,/const provincesLoaded=useRef\(false\)/);
 assert.match(picker,/if\(!value&&provincesLoaded\.current\)return/);
});

test('admin can explicitly sync an active dropship supplier pickup and sees provider failures',()=>{
 const admin=read('components/admin-dropship-suppliers.tsx');
 const endpoint=read('app/api/admin/mengantar/address/route.ts');
 assert.match(admin,/async function syncPickup\(s:Supplier\)/);
 assert.match(admin,/if\(!s\.is_active\)/);
 assert.match(admin,/fetch\('\/api\/admin\/mengantar\/address'/);
 assert.match(admin,/setSyncingSupplier\(s\.id\)/);
 assert.match(admin,/payload\?\.error/);
 assert.match(admin,/Sinkronkan pickup Mengantar/);
 assert.match(endpoint,/current_user_is_admin/);
 assert.match(endpoint,/warehouse\.owner_id !== user\.id/);
});


test('seller reseller tier quantity limit matches the shared validator',()=>{
 const page=read('app/seller/reseller/page.tsx');
 const helper=read('lib/commerce/reseller-tiers.ts');
 assert.match(page,/q > 10000/);
 assert.match(page,/max="10000"/);
 assert.match(helper,/tier\.min_qty > 10000/);
});

test('Mengantar pickup address creation, reuse, and edits follow the documented POST contract',()=>{
 const route=read('app/api/admin/mengantar/address/route.ts');
 assert.ok(route.includes("method: 'POST'"));
 assert.ok(route.includes("body: JSON.stringify({ ...payload, _id: pickupAddressId })"));
 assert.ok(route.includes("method: 'GET'"));
 assert.ok(route.includes("const sameAddress = saved.data.find"));
 assert.ok(route.includes("pickupAddressId = sameAddress._id"));
 assert.doesNotMatch(route,/method: 'PUT'|updateEndpoint/);
});

test('Mengantar drop-off is limited to the courier drop-off locations explicitly documented by the provider',()=>{
 const route=read('app/api/admin/mengantar/order/route.ts');
 const ui=read('components/admin-mengantar-actions.tsx');
 assert.match(route,/DROP_OFF_COURIERS=new Set\(\['jne','sicepat'\]\)/);
 assert.match(ui,/DROP_OFF_COURIERS=new Set\(\['jne','sicepat'\]\)/);
 assert.match(ui,/JNE \(cabang\/perwakilan\) dan SiCepat \(gerai\/SiCepat Point\)/);
});

test('a uniquely resolved Mengantar postal code is visibly auto-filled and read-only',()=>{
 const picker=read('components/mengantar-address-picker.tsx');
 assert.match(picker,/postals\.length===1\s*\?\s*<input[^>]*readOnly value=\{postals\[0\]\}/);
 assert.match(picker,/Kode pos terisi otomatis dari data tujuan pengiriman/);
 assert.match(picker,/postals\.length>1\s*\?\s*<select/);
});

test('seller warehouse form no longer exposes or submits an order cutoff time',()=>{
 const page=read('app/seller/gudang/page.tsx');
 assert.doesNotMatch(page,/cutoff_time|Jam cutoff|Jam operasional/);
});

test('dropship storefront checkout resolves the admin supplier warehouse as the shipping origin',()=>{
 const origin=read('lib/commerce/fulfillment-origin.ts');
 const importer=read('components/dropship-workspace.tsx');
 const checkoutPage=read('app/toko/[slug]/checkout/page.tsx');
 const checkoutApi=read('app/api/checkout/route.ts');
 const quote=read('lib/mengantar/checkout-estimate.ts');
 const adminBooking=read('app/api/admin/mengantar/order/route.ts');
 assert.match(importer,/source_dropship_product_id:p\.id/);
 assert.match(origin,/source_dropship_product_id/);
 assert.match(origin,/from\('dropship_products'\)/);
 assert.match(origin,/warehouse\?\.owner_id\s*===\s*null\s*&&\s*warehouse\?\.kind\s*===\s*'supplier'/);
 assert.match(checkoutPage,/resolveFulfillmentOrigins/);
 assert.match(checkoutPage,/warehouseIdByProduct\.get\(p\.id\)/);
 assert.match(checkoutApi,/resolveFulfillmentOrigins/);
 assert.match(checkoutApi,/warehouseIdByProduct\.get\(item\.product_id\)/);
 assert.match(quote,/resolveFulfillmentOrigins/);
 assert.match(adminBooking,/resolveFulfillmentOrigins/);
 assert.match(adminBooking,/Gudang asal pada rincian pesanan tidak cocok/);
});
