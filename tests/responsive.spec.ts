import { test, expect } from '@playwright/test';

const viewports = [
  { name: 'Android phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'laptop', width: 1440, height: 900 },
];

for (const viewport of viewports) {
  test(`beranda responsif pada ${viewport.name}`, async ({ page, browserName }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 20_000 });

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Bangun brand sendiri');
    await expect(page.getByRole('link', { name: /Lihat Cara Bergabung/i }).first()).toBeVisible();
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
  });
}

test('halaman tidak ditemukan tetap memiliki navigasi yang dapat digunakan', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/halaman-uji-tidak-tersedia-404', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('halaman ini tidak tersedia');
  await expect(page.getByRole('link', { name: 'Kembali ke Beranda' })).toBeVisible();
});


test('pemilih alamat bertingkat dapat memilih provinsi sampai kode pos tanpa pencarian teks bebas', async ({ page }) => {
  await page.route('**/api/alamat/regions?**', async (route) => {
    const url = new URL(route.request().url());
    const level = Number(url.searchParams.get('level'));
    const parent = url.searchParams.get('parentCode');
    const regions: Record<string, { code: string; name: string; region_type: string }[]> = {
      '1:': [{ code: '73', name: 'SULAWESI SELATAN', region_type: 'province' }],
      '2:73': [{ code: '73.71', name: 'KOTA MAKASSAR', region_type: 'city' }],
      '3:73.71': [{ code: '73.71.10', name: 'TAMALATE', region_type: 'district' }],
      '4:73.71.10': [{ code: '73.71.10.1011', name: 'BONTO DURI', region_type: 'village' }],
    };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: regions[level + ':' + (parent || '')] || [] }),
    });
  });
  await page.route('**/api/alamat/resolve?**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        providerMatched: true,
        data: [{
          id: '5fc64d74f8f44b34aa4cfecb',
          province: 'SULAWESI SELATAN',
          city: 'KOTA MAKASSAR',
          cityRaw: 'KOTA MAKASSAR',
          district: 'TAMALATE',
          village: 'BONTO DURI',
          postalCode: '90221',
          destinationCode: 'MKS-TML-BD',
          originCode: 'MKS',
          label: 'SULAWESI SELATAN, KOTA MAKASSAR, TAMALATE, BONTO DURI, 90221',
        }],
      }),
    });
  });

  await page.goto('/daftar', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Provinsi').selectOption('73');
  await page.getByLabel('Kota/Kabupaten').selectOption('73.71');
  await page.getByLabel('Kecamatan').selectOption('73.71.10');
  await page.getByLabel('Kelurahan/Desa').selectOption('73.71.10.1011');
  await expect(page.getByLabel('Kode Pos')).toHaveValue('90221');
  await expect(page.getByText(/Wilayah penerima berhasil dipilih/)).toBeVisible();
});
