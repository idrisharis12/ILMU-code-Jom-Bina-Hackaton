// Air Selangor domestic water tariff (SPAN-approved, effective 1 Sep 2025).
// Source: Air Selangor tariff notice / SPAN gazette, 30 Jul 2025.
// Blocks: 0-20 m³ RM0.65, 20-35 m³ RM1.62, >35 m³ RM3.51, minimum RM6.50.
// 1 m³ = 1,000 litres.

export const TARIFF_NAME = 'Air Selangor domestic (Selangor · KL · Putrajaya)';
export const MIN_CHARGE = 6.5;

export const BLOCKS = [
  { limit: 20, rate: 0.65 },
  { limit: 35, rate: 1.62 },
  { limit: Infinity, rate: 3.51 },
];

/** Full monthly bill in RM for a usage in m³, block-wise (each rate applies only to water inside its band). */
export function billRM(m3) {
  if (m3 <= 0) return 0;
  let rm = 0;
  let prev = 0;
  for (const b of BLOCKS) {
    const inBand = Math.min(m3, b.limit) - prev;
    if (inBand > 0) rm += inBand * b.rate;
    prev = b.limit;
    if (m3 <= b.limit) break;
  }
  return Math.max(rm, MIN_CHARGE);
}

/** Rate (RM/m³) that the NEXT litre would be billed at, given existing monthly usage. */
export function marginalRate(usageM3) {
  for (const b of BLOCKS) {
    if (usageM3 < b.limit) return b.rate;
  }
  return BLOCKS[BLOCKS.length - 1].rate;
}

/**
 * Monthly ringgit cost of an ongoing leak, given the household's typical usage.
 * The leak's water lands on top of normal use, so it bills at the marginal rate.
 * @param {number} litresPerDay leak rate
 * @param {number} baseUsageM3 household's typical monthly usage (default 20 = top of tier 1)
 * @returns {number} RM per 30-day month
 */
export function leakCostRM(litresPerDay, baseUsageM3 = 20) {
  const m3PerMonth = (litresPerDay * 30) / 1000;
  return m3PerMonth * marginalRate(baseUsageM3);
}

/** Bill-tier breakdown rows for display. */
export function billBreakdown(m3) {
  const rows = [];
  let prev = 0;
  for (const b of BLOCKS) {
    const inBand = Math.max(0, Math.min(m3, b.limit) - prev);
    if (inBand <= 0) break;
    rows.push({
      from: prev,
      to: b.limit,
      rate: b.rate,
      m3: Math.round(inBand * 100) / 100,
      rm: Math.round(inBand * b.rate * 100) / 100,
    });
    prev = b.limit;
    if (m3 <= b.limit) break;
  }
  return rows;
}
