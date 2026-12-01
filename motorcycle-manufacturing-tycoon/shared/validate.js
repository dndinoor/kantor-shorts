// Validator bersama (ESM murni) - dipakai backend (server/services) DAN frontend (client/js/ui/form.js).
// Satu sumber aturan => validasi frontend dan backend tidak bisa saling berbeda.
//
// Tipe field: string | text | int | decimal | enum | date | fk
// Desimal selalu diproses sebagai STRING (tidak pernah float) dan dinormalisasi ke skala tetap.

const DECIMAL_RE = /^-?\d+(\.\d+)?$/;

export function isValidDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Ubah string desimal ke BigInt berskala `scale`. Mengembalikan null bila tidak valid / melebihi skala. */
export function parseDecimal(value, scale) {
  let s = typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : String(value ?? '').trim();
  if (/e/i.test(s)) {
    // angka JS bisa berbentuk 1e-7; ubah lewat toFixed agar tetap aman
    const n = Number(s);
    if (!Number.isFinite(n)) return null;
    s = n.toFixed(20); // jangan dibulatkan ke skala: kehilangan presisi harus ditolak di bawah
  }
  if (!DECIMAL_RE.test(s)) return null;
  const neg = s.startsWith('-');
  const [int, frac = ''] = s.replace('-', '').split('.');
  if (frac.length > scale && /[1-9]/.test(frac.slice(scale))) return null; // tidak boleh kehilangan presisi
  const scaled = BigInt(int + frac.slice(0, scale).padEnd(scale, '0'));
  return neg ? -scaled : scaled;
}

export function formatDecimal(big, scale) {
  const neg = big < 0n;
  let s = (neg ? -big : big).toString().padStart(scale + 1, '0');
  const int = s.slice(0, s.length - scale);
  const frac = s.slice(s.length - scale);
  return `${neg ? '-' : ''}${int}${scale ? '.' + frac : ''}`;
}

function validateField(f, raw) {
  const empty = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
  if (empty) {
    if (f.required) return { error: `${f.label} wajib diisi` };
    if (f.default !== undefined && f.default !== null) return { value: f.default };
    return { value: null };
  }
  switch (f.type) {
    case 'string':
    case 'text': {
      if (typeof raw !== 'string') return { error: `${f.label} harus berupa teks` };
      let v = raw.trim();
      if (f.uppercase) v = v.toUpperCase();
      if (f.max && v.length > f.max) return { error: `${f.label} maksimal ${f.max} karakter` };
      if (f.pattern && !f.pattern.test(v)) return { error: f.patternMessage || `${f.label} formatnya tidak valid` };
      return { value: v };
    }
    case 'int': {
      const n = typeof raw === 'number' ? raw : (/^-?\d+$/.test(String(raw).trim()) ? Number(raw) : NaN);
      if (!Number.isSafeInteger(n)) return { error: `${f.label} harus bilangan bulat` };
      if (f.min !== undefined && n < f.min) return { error: `${f.label} minimal ${f.min}` };
      if (f.max !== undefined && n > f.max) return { error: `${f.label} maksimal ${f.max}` };
      return { value: n };
    }
    case 'decimal': {
      const scale = f.scale ?? 2;
      const big = parseDecimal(raw, scale);
      if (big === null) return { error: `${f.label} harus angka desimal (maks ${scale} digit di belakang koma)` };
      if (f.min !== undefined) {
        const min = parseDecimal(String(f.min), scale);
        if (big < min) return { error: `${f.label} minimal ${f.min}` };
      }
      if (f.minExclusive !== undefined) {
        const min = parseDecimal(String(f.minExclusive), scale);
        if (big <= min) return { error: `${f.label} harus lebih dari ${f.minExclusive}` };
      }
      if (f.max !== undefined) {
        const max = parseDecimal(String(f.max), scale);
        if (big > max) return { error: `${f.label} maksimal ${f.max}` };
      }
      if (formatDecimal(big < 0n ? -big : big, scale).split('.')[0].length > (f.digits ?? 14)) {
        return { error: `${f.label} terlalu besar` };
      }
      return { value: formatDecimal(big, scale) };
    }
    case 'enum': {
      const v = String(raw);
      if (!f.values.includes(v)) return { error: `${f.label} harus salah satu dari: ${f.values.join(', ')}` };
      return { value: v };
    }
    case 'date': {
      if (!isValidDate(raw)) return { error: `${f.label} harus tanggal valid (YYYY-MM-DD)` };
      return { value: raw };
    }
    case 'fk': {
      const n = typeof raw === 'number' ? raw : (/^\d+$/.test(String(raw).trim()) ? Number(raw) : NaN);
      if (!Number.isSafeInteger(n) || n <= 0) return { error: `${f.label} tidak valid` };
      return { value: n };
    }
    default:
      return { error: `Tipe field tidak dikenal: ${f.type}` };
  }
}

/**
 * Validasi satu objek input terhadap definisi entitas.
 * @returns {{values: object, errors: Record<string,string>}}
 */
export function validateEntity(def, input) {
  const values = {};
  const errors = {};
  const body = input && typeof input === 'object' ? input : {};
  for (const f of def.fields) {
    const r = validateField(f, body[f.name]);
    if (r.error) errors[f.name] = r.error;
    else values[f.name] = r.value;
  }
  if (def.crossCheck && Object.keys(errors).length === 0) {
    Object.assign(errors, def.crossCheck(values) || {});
  }
  return { values, errors };
}
