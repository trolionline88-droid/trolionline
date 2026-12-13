const POSTAL_DATA_URL = 'https://raw.githubusercontent.com/mrayhanfadil/kodepos-id/main/kodepos_parsed.csv';

let postalIndexPromise: Promise<Map<string, string>> | null = null;

function firstCsvColumns(line: string): string[] {
  const fields: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      fields.push(field);
      field = '';
    } else {
      field += char;
    }
  }
  fields.push(field);
  return fields;
}

export function parsePostalCodeCsv(csv: string): Map<string, string> {
  const index = new Map<string, string>();
  const lines = csv.split(/\r?\n/);
  const headers = firstCsvColumns(lines[0] || '').map(value => value.trim().toLowerCase());
  const postalCodeIndex = headers.indexOf('kode_pos');
  const regionCodeIndex = headers.indexOf('kode_wilayah');
  if (postalCodeIndex < 0 || regionCodeIndex < 0) return index;
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const columns = firstCsvColumns(lines[i]);
    const postalCode = columns[postalCodeIndex];
    const regionCode = columns[regionCodeIndex];
    if (!/^\d{5}$/.test(postalCode || '') || !regionCode) continue;
    index.set(regionCode.replace(/\D/g, ''), postalCode);
  }
  return index;
}

async function loadPostalIndex(): Promise<Map<string, string>> {
  if (!postalIndexPromise) {
    postalIndexPromise = fetch(POSTAL_DATA_URL, {
      headers: { Accept: 'text/csv' },
      // Cache the static reference dataset at the Next.js data-cache layer.
      next: { revalidate: 86400 },
    }).then(async response => {
      if (!response.ok) throw new Error(`Postal-code dataset returned HTTP ${response.status}`);
      return parsePostalCodeCsv(await response.text());
    }).catch(error => {
      postalIndexPromise = null;
      throw error;
    });
  }
  return postalIndexPromise;
}

export async function getPostalCodeForRegion(regionCode: string): Promise<string | null> {
  try {
    const index = await loadPostalIndex();
    return index.get(regionCode.replace(/\D/g, '')) || null;
  } catch (error) {
    console.warn('Postal-code reference dataset lookup failed', error instanceof Error ? error.message : error);
    return null;
  }
}
