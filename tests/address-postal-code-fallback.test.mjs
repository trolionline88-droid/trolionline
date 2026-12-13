import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parsePostalCodeCsv } from '../lib/postal-codes.ts';

test('postal-code CSV is indexed by Kemendagri region code', () => {
  const csv = [
    'no,kode_pos,kode_wilayah,prov_code,kab_code,kec_code,desa_code,full_code,is_kelurahan,is_desa,desa,kecamatan,dt2,kabupaten,provinsi,source_page',
    '1,90111,73.71.01.1001,73,71,01,1001,7371011001,1,0,Losari,Ujung Pandang,Kota Makassar,Makassar,Sulawesi Selatan,1',
    '2,90221,73.71.02.2001,73,71,02,2001,7371022001,0,1,"Desa, Contoh",Kecamatan A,Kota Makassar,Makassar,Sulawesi Selatan,1',
  ].join('\n');
  const index = parsePostalCodeCsv(csv);
  assert.equal(index.get('7371011001'), '90111');
  assert.equal(index.get('7371022001'), '90221');
});

test('postal-code resolver does not depend on Mengantar ZIP_CODE', async () => {
  const route = await readFile(new URL('../app/api/alamat/resolve/route.ts', import.meta.url), 'utf8');
  const picker = await readFile(new URL('../components/mengantar-address-picker.tsx', import.meta.url), 'utf8');
  assert.match(route, /getPostalCodeForRegion\(leaf\.code\)/);
  assert.match(route, /postalCode:item\.ZIP_CODE\|\|localPostalCode\|\|''/);
  assert.match(picker, /payload\.postalCode/);
  assert.match(picker, /setPostals\(referencePostal\?\:\[referencePostal\]:\[\]\)/);
});
