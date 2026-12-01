// Format tampilan (Bahasa Indonesia). Angka uang diproses sebagai STRING, bukan float.
import { ENUM_LABELS } from '/shared/entities.js';

const group = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export function formatRupiah(value) {
  if (value === null || value === undefined || value === '') return '-';
  const s = String(value);
  const neg = s.startsWith('-');
  const [int, frac = ''] = s.replace('-', '').split('.');
  const fracShown = /[1-9]/.test(frac) ? ',' + frac.replace(/0+$/, '').padEnd(2, '0') : '';
  return `${neg ? '-' : ''}Rp ${group(int)}${fracShown}`;
}

export function formatNumber(value) {
  if (value === null || value === undefined || value === '') return '-';
  const [int, frac = ''] = String(value).split('.');
  const trimmed = frac.replace(/0+$/, '');
  return group(int) + (trimmed ? ',' + trimmed : '');
}

export const enumLabel = (enumName, value) => (ENUM_LABELS[enumName] && ENUM_LABELS[enumName][value]) ?? value ?? '-';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export function formatDate(iso) {
  if (!iso) return '-';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
