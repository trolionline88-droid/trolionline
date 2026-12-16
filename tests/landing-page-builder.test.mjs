import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('seller editor is owner-scoped and generates product-based pages',async()=>{const s=await read('components/seller-landing-page-builder.tsx');for(const token of ['initialBlocks',".eq('owner_id',user.id)",'store_landing_pages'])assert.ok(s.includes(token),token)});
test('public landing page sends product, quantity and optional variant to existing checkout',async()=>{const s=await read('components/public-landing-page.tsx');for(const token of ["product.id+':'+quantity","chosen?':'+chosen.id",'/checkout?items='])assert.ok(s.includes(token),token)});
test('public page resolves published content and existing storefront products',async()=>{const s=await read('app/lp/[slug]/page.tsx');for(const token of [".eq('status','published')",'storefront_products'])assert.ok(s.includes(token),token)});
test('editor includes undo/redo, autosave, duplicate blocks/pages, SEO and responsive preview',async()=>{const s=await read('components/seller-landing-page-builder.tsx');for(const token of ['function undo','function redo','Perubahan tersimpan otomatis','duplicateBlock','duplicatePage','setPreview','seo_description',"save('archived')"])assert.ok(s.includes(token),token)});
test('schema migration includes publish status, global URL uniqueness and SEO metadata',async()=>{const s=await read('supabase/migrations/20261220000000_landing_page_publish_status.sql');for(const token of ["'draft','published','archived'",'published_at','store_landing_pages_slug_global_uidx','seo_title','seo_description','og_image'])assert.ok(s.includes(token),token)});
