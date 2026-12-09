import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const shell = readFileSync(new URL('../components/dashboard-shell.tsx', import.meta.url), 'utf8');
const tailwind = readFileSync(new URL('../tailwind.config.js', import.meta.url), 'utf8');

test('semua tautan menu Admin dan Seller memiliki halaman tujuan', () => {
  const hrefs = [...shell.matchAll(/href:\s*'((?:\/admin|\/seller)[^']*)'/g)].map((match) => match[1]);
  assert.ok(hrefs.length >= 20, 'daftar tautan menu harus lengkap');
  for (const href of hrefs) {
    const route = `../app${href}/page.tsx`;
    assert.ok(existsSync(new URL(route, import.meta.url)), `halaman menu tidak ditemukan: ${href}`);
  }
});

test('Tailwind memindai komponen bersama dashboard', () => {
  assert.match(tailwind, /\.\/components\/\*\*\/\*\.{js,ts,jsx,tsx,mdx}/);
});

test('kontrol navigasi memiliki aksi dan aksesibilitas dasar', () => {
  assert.match(shell, /onClick=\{\(\) => setOpen\(true\)\}/);
  assert.match(shell, /onClick=\{\(\) => setOpen\(false\)\}/);
  assert.match(shell, /aria-expanded=\{expanded\}/);
  assert.match(shell, /aria-controls=\{groupId\}/);
  assert.match(shell, /event\.key === 'Escape'/);
});


test('seller memiliki menu dan halaman pengaturan domain pribadi', () => {
  const page = readFileSync(new URL('../app/seller/domain/page.tsx', import.meta.url), 'utf8');
  assert.match(shell, /label: 'Domain Toko', href: '\/seller\/domain'/);
  assert.match(page, /Gunakan domain milik sendiri/);
  assert.match(page, /Masukkan record DNS persis sesuai petunjuk/);
  assert.match(page, /domain_status/);
  assert.match(page, /profiles/);
});
