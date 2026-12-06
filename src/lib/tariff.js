// Malaysian SPAN-approved water tariff schedules (Domestic & Commercial).
// Default schedule: Air Selangor domestic (Selangor · KL · Putrajaya), eff. 1 Sep 2025.
// 1 m³ = 1,000 litres.

export const TARIFF_PROFILES = {
  air_selangor_dom: {
    id: 'air_selangor_dom',
    name: 'Air Selangor Domestic (Selangor · KL · Putrajaya)',
    shortName: 'Air Selangor · Domestic',
    sector: 'domestic',
    minCharge: 6.5,
    blocks: [
      { limit: 20, rate: 0.65 },
      { limit: 35, rate: 1.62 },
      { limit: Infinity, rate: 3.51 },
    ],
  },
  air_selangor_com: {
    id: 'air_selangor_com',
    name: 'Air Selangor Commercial / Non-Domestic (Hostel · Shop · Office)',
    shortName: 'Air Selangor · Commercial',
    sector: 'commercial',
    minCharge: 39.5,
    blocks: [
      { limit: 35, rate: 2.95 },
      { limit: Infinity, rate: 3.23 },
    ],
  },
  ranhill_saj_dom: {
    id: 'ranhill_saj_dom',
    name: 'Ranhill SAJ Domestic (Johor)',
    shortName: 'Ranhill SAJ · Johor',
    sector: 'domestic',
    minCharge: 10.5,
    blocks: [
      { limit: 20, rate: 1.05 },
      { limit: 35, rate: 2.35 },
      { limit: Infinity, rate: 3.15 },
    ],
  },
  pba_penang_dom: {
    id: 'pba_penang_dom',
    name: 'PBA Domestic (Pulau Pinang)',
    shortName: 'PBA · Penang',
    sector: 'domestic',
    minCharge: 6.2,
    blocks: [
      { limit: 20, rate: 0.62 },
      { limit: 35, rate: 1.17 },
      { limit: Infinity, rate: 2.07 },
    ],
  },
  paip_pahang_dom: {
    id: 'paip_pahang_dom',
    name: 'PAIP Domestic (Pahang)',
    shortName: 'PAIP · Pahang',
    sector: 'domestic',
    minCharge: 7.8,
    blocks: [
      { limit: 20, rate: 0.78 },
      { limit: 35, rate: 1.59 },
      { limit: Infinity, rate: 2.13 },
    ],
  },
};

export function getTariff(tariffId = 'air_selangor_dom') {
  return TARIFF_PROFILES[tariffId] ?? TARIFF_PROFILES.air_selangor_dom;
}

// Backward-compatible default exports for Air Selangor domestic
export const TARIFF_NAME = 'Air Selangor domestic (Selangor · KL · Putrajaya)';
export const MIN_CHARGE = TARIFF_PROFILES.air_selangor_dom.minCharge;
export const BLOCKS = TARIFF_PROFILES.air_selangor_dom.blocks;

/** Full monthly bill in RM for a usage in m³, block-wise. */
export function billRM(m3, tariffId = 'air_selangor_dom') {
  if (m3 <= 0) return 0;
  const profile = getTariff(tariffId);
  let rm = 0;
  let prev = 0;
  for (const b of profile.blocks) {
    const inBand = Math.min(m3, b.limit) - prev;
    if (inBand > 0) rm += inBand * b.rate;
    prev = b.limit;
    if (m3 <= b.limit) break;
  }
  return Math.max(rm, profile.minCharge);
}

/** Rate (RM/m³) that the NEXT litre would be billed at, given existing monthly usage. */
export function marginalRate(usageM3, tariffId = 'air_selangor_dom') {
  const profile = getTariff(tariffId);
  for (const b of profile.blocks) {
    if (usageM3 < b.limit) return b.rate;
  }
  return profile.blocks[profile.blocks.length - 1].rate;
}

/**
 * Monthly ringgit cost of an ongoing leak, given the site's typical usage.
 */
export function leakCostRM(litresPerDay, baseUsageM3 = 20, tariffId = 'air_selangor_dom') {
  const m3PerMonth = (litresPerDay * 30) / 1000;
  return m3PerMonth * marginalRate(baseUsageM3, tariffId);
}

/** Bill-tier breakdown rows for display. */
export function billBreakdown(m3, tariffId = 'air_selangor_dom') {
  const profile = getTariff(tariffId);
  const rows = [];
  let prev = 0;
  for (const b of profile.blocks) {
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
