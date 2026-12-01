// Aritmetika desimal berbasis BigInt untuk uang & kuantitas (tanpa floating point).
// Konvensi skala: uang = 2 digit, kuantitas BOM = 4 digit, persen = 2 digit.
import { parseDecimal, formatDecimal } from '../../shared/validate.js';

export { parseDecimal, formatDecimal };

/** Pembagian bulat dengan pembulatan half-up (untuk nilai non-negatif maupun negatif). */
export function roundDiv(numerator, denominator) {
  const neg = (numerator < 0n) !== (denominator < 0n);
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  const q = (n * 2n + d) / (d * 2n);
  return neg ? -q : q;
}

/** qty(4dp) * (1 + scrapPct(2dp)/100) -> qty(4dp), dibulatkan half-up. */
export function applyScrap(qty4, scrap2) {
  return roundDiv(qty4 * (10000n + scrap2), 10000n);
}

/** qty(4dp) * unitCost(2dp) -> biaya(2dp), dibulatkan half-up. */
export function lineCost(qty4, unitCost2) {
  return roundDiv(qty4 * unitCost2, 10000n);
}
