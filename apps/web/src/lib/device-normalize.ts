/**
 * Tidies the device a participant typed in the feedback form, so "ip11", "honor 200" and "Samsung A25" end up as
 * "iPhone 11", "Honor 200" and "Samsung Galaxy A25". It only fixes spelling, spacing and capitals; it never invents a
 * model. A name with a "(CODE)" suffix, as the app adds it for Android phones, is kept as it is. Pure and offline.
 */

const BRANDS: Record<string, string> = {
  honor: 'Honor', oppo: 'Oppo', vivo: 'Vivo', realme: 'Realme', xiaomi: 'Xiaomi', redmi: 'Redmi', poco: 'Poco',
  samsung: 'Samsung', huawei: 'Huawei', infinix: 'Infinix', tecno: 'Tecno', itel: 'itel', oneplus: 'OnePlus', nokia: 'Nokia',
  motorola: 'Motorola', sony: 'Sony', asus: 'Asus', acer: 'Acer', lenovo: 'Lenovo', dell: 'Dell', hp: 'HP', msi: 'MSI',
  microsoft: 'Microsoft', surface: 'Surface', google: 'Google', pixel: 'Pixel', macbook: 'MacBook', imac: 'iMac', ipad: 'iPad',
  chromebook: 'Chromebook', thinkpad: 'ThinkPad', ideapad: 'IdeaPad', zenbook: 'ZenBook', vivobook: 'VivoBook', rog: 'ROG',
  matebook: 'MateBook', laptop: 'Laptop', phone: 'Phone', tablet: 'Tablet', desktop: 'Desktop', pc: 'PC', windows: 'Windows',
  android: 'Android', mac: 'Mac', air: 'Air', pro: 'Pro', max: 'Max', plus: 'Plus', mini: 'Mini', ultra: 'Ultra', note: 'Note',
  lite: 'Lite', fold: 'Fold', flip: 'Flip', galaxy: 'Galaxy',
};

const IPHONE = /^(?:ip|i\s?phone)\s*-?\s*(\d{1,2}|x[rs]?|se)(?:\s*(pro\s*max|pro|plus|mini|max|e))?$/i;

function word(w: string): string {
  const lower = w.toLowerCase();
  if (BRANDS[lower]) return BRANDS[lower];
  if (/^\d+g$/.test(lower)) return lower.toUpperCase(); // 5g -> 5G
  if (/^[a-z]+\d[a-z0-9]*$/.test(lower) || /^\d+[a-z]+$/.test(lower)) return lower.toUpperCase(); // a25, k70, s24 -> A25, K70, S24
  if (/^[a-z]+$/.test(w) && w === lower) return lower[0].toUpperCase() + lower.slice(1); // plain lowercase word
  return w; // already mixed case or something unusual: leave it
}

function apple(name: string): string | null {
  const m = IPHONE.exec(name);
  if (!m) return null;
  const model = m[1].toLowerCase();
  const base = /^\d/.test(model) ? model : model.toUpperCase();
  const variant = (m[2] ?? '').toLowerCase().replace(/\s+/g, ' ');
  const named = variant.split(' ').map((v) => (v ? v[0].toUpperCase() + v.slice(1) : '')).join(' ');
  return `iPhone ${base}${named ? ` ${named}` : ''}`;
}

export function normalizeDevice(input: string, max = 60): string {
  const cleaned = input.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const suffix = /\s*(\([^()]*\))$/.exec(cleaned);
  // A name that carries its model code came from the app's device list: it is already right.
  if (suffix) return cleaned.slice(0, max);
  const body = cleaned;
  let name = apple(body);
  if (!name) {
    name = body.split(' ').map(word).join(' ');
    // Samsung phones and tablets: "Samsung A25" -> "Samsung Galaxy A25".
    name = name.replace(/^Samsung (?=(?:[ASMFZ]\d+|Note|Tab|Z (?:Flip|Fold))\b)/, 'Samsung Galaxy ');
    // Google Pixel without the brand.
    name = name.replace(/^Pixel\b/, 'Google Pixel');
  }
  return name.length <= max ? name : name.slice(0, max).trim();
}
