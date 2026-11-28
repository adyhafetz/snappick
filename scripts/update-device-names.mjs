// Rebuilds apps/web/src/lib/device-names.json (phone model code -> the name people know) from Google Play's list of
// supported devices, so the feedback form can show "Redmi Note 10" for the code the app sends. Run it now and then:
//   node scripts/update-device-names.mjs                 downloads the list
//   node scripts/update-device-names.mjs <file.csv>      uses a copy you already have
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SOURCE = 'https://storage.googleapis.com/play_public/supported_devices.csv';

/** Splits one CSV line; Google quotes values that hold commas or are empty. */
export function csvFields(line) {
  const out = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c !== '"') value += c;
      else if (line[i + 1] === '"') value += line[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      out.push(value);
      value = '';
    } else value += c;
  }
  out.push(value);
  return out;
}

/** "Brand Marketing name", without repeating the brand; null when the list has no friendly name. */
export function friendlyName(brand, marketing, model) {
  const name = marketing.replace(/\s+/g, ' ').trim();
  if (!name || name.toLowerCase() === model.toLowerCase()) return null;
  const b = brand.replace(/\s+/g, ' ').trim();
  return !b || name.toLowerCase().startsWith(b.toLowerCase()) ? name : `${b} ${name}`;
}

/** Model code (lower case) -> name. A code sold under two names shows both; under more, it is left as the code. */
export function buildNames(csv) {
  const found = new Map();
  for (const line of csv.split(/\r?\n/).slice(1)) {
    if (!line) continue;
    const [brand = '', marketing = '', , model = ''] = csvFields(line);
    const code = model.trim().toLowerCase();
    const name = code && friendlyName(brand, marketing, model.trim());
    if (!name) continue;
    const names = found.get(code) ?? [];
    if (!names.some((n) => n.toLowerCase() === name.toLowerCase())) names.push(name);
    found.set(code, names);
  }
  return Object.fromEntries([...found].filter(([, n]) => n.length <= 2).sort(([a], [b]) => (a < b ? -1 : 1)).map(([c, n]) => [c, n.join(' / ')]));
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const file = process.argv[2];
  let bytes;
  if (file) bytes = fs.readFileSync(file);
  else {
    const res = await fetch(SOURCE);
    if (!res.ok) throw new Error(`Google answered ${res.status}`);
    bytes = Buffer.from(await res.arrayBuffer());
  }
  // The file is UTF-16 with a byte-order mark.
  const text = new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(bytes);
  const names = buildNames(text);
  const count = Object.keys(names).length;
  if (count < 10000) throw new Error(`Only ${count} names: the list looks wrong, nothing written.`);
  fs.writeFileSync(path.join(root, 'apps/web/src/lib/device-names.json'), `${JSON.stringify(names)}\n`);
  console.log(`${count} phone names written.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
