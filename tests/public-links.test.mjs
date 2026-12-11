import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePublicHttpUrl } from '../lib/commerce/public-links.ts';

test('public storefront links allow only absolute HTTP(S) URLs without credentials',()=>{
 assert.equal(normalizePublicHttpUrl('https://example.com/promo'),'https://example.com/promo');
 assert.equal(normalizePublicHttpUrl('http://example.com'),'http://example.com/');
 assert.equal(normalizePublicHttpUrl('javascript:alert(1)'),null);
 assert.equal(normalizePublicHttpUrl('data:text/html,hello'),null);
 assert.equal(normalizePublicHttpUrl('https://user:pass@example.com'),null);
 assert.equal(normalizePublicHttpUrl('not a url'),null);
 assert.equal(normalizePublicHttpUrl('https://example.com/'+'a'.repeat(2050)),null);
 assert.equal(normalizePublicHttpUrl('   '),null);
});
