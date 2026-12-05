import { test, expect, devices } from '@playwright/test';

const viewports = [
  { name: 'Android phone', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'tablet', width: 768, height: 1024, isMobile: false, hasTouch: true },
  { name: 'laptop', width: 1440, height: 900, isMobile: false, hasTouch: false },
];

for (const viewport of viewports) {
  test(`beranda responsif pada ${viewport.name}`, async ({ page, browserName }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Punya toko online sendiri');
    await expect(page.getByRole('link', { name: /Daftar Mitra/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Masuk/i }).first()).toBeVisible();

    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(
      dimensions.document,
      `${browserName} ${viewport.name}: horizontal overflow ${JSON.stringify(dimensions)}`,
    ).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport);

    await page.getByRole('link', { name: 'Marketplace' }).first().focus().catch(() => undefined);
  });
}

test('halaman tidak ditemukan tetap memiliki navigasi yang dapat digunakan', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/halaman-uji-tidak-tersedia-404');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('halaman ini tidak tersedia');
  await expect(page.getByRole('link', { name: 'Kembali ke Beranda' })).toBeVisible();
});
