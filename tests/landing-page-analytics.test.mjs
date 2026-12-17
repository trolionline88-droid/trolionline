import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = p => readFile(new URL('../'+p,import.meta.url),'utf8');
test('landing page analytics accepts only published-page funnel events and deduplicates event ids',async()=>{
 const s=await read('app/api/landing-pages/events/route.ts');
 for(const token of ["eq('status','published')","allowed.has(eventName)","onConflict: 'page_id,event_id'",'ignoreDuplicates: true','eq(\'owner_id\',user.id)','periodDays:30']) assert.ok(s.includes(token),token);
});
test('landing page analytics data is private to service role and row level security is enabled',async()=>{
 const s=await read('supabase/migrations/20261221000000_create_landing_page_analytics_events.sql');
 for(const token of ['enable row level security','revoke all on table public.store_landing_page_events from anon, authenticated','grant all on table public.store_landing_page_events to service_role','utm_source','utm_campaign']) assert.ok(s.includes(token),token);
});
test('public landing pages emit deduplicated server analytics with UTM attribution',async()=>{
 const s=await read('components/public-landing-page.tsx');
 for(const token of ['/api/landing-pages/events','utm_source','PageView','ViewContent','AddToCart','InitiateCheckout']) assert.ok(s.includes(token),token);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = p => readFile(new URL('../'+p,import.meta.url),'utf8');
test('landing page UTM attribution follows the buyer through checkout into the order record',async()=>{
 const lp=await read('components/public-landing-page.tsx');
 const form=await read('app/toko/[slug]/checkout/CheckoutForm.tsx');
 const api=await read('app/api/checkout/route.ts');
 const migration=await read('supabase/migrations/20261221001000_add_landing_page_order_attribution.sql');
 for(const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']){assert.ok(lp.includes(key),key);assert.ok(form.includes(key),key);assert.ok(api.includes("utmValue('"+key.slice(4)+"')"),key);assert.ok(migration.includes(key),key)}
 assert.ok(api.includes("eq('owner_id',store.id)"));assert.ok(api.includes("eq('status','published')"));assert.ok(api.includes('landing_page_id:landingPageId'));
});
