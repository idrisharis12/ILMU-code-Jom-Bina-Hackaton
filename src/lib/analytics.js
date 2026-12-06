// Executive SLA, Financial ROI, and ESG Water-Carbon Analytics for AQUASENSE Commercial.

import { litresPerDay, litresWasted, waterScoreboard, isOverdue, needsEscalation } from './water.js';
import { leakCostRM, marginalRate } from './tariff.js';

// Standard water treatment & pumping embodied carbon factor (kg CO2e per m³ / 1,000 L).
export const CO2_KG_PER_M3 = 0.34;
export const SLA_HOURS = 48;

export function computeSiteAnalytics(tickets, tariffId = 'air_selangor_dom', baseM3 = 20, now = Date.now()) {
  const { saved: savedLitres, wasting: wastingLitres } = waterScoreboard(tickets, now);
  const open = tickets.filter((t) => t.status !== 'fixed');
  const fixed = tickets.filter((t) => t.status === 'fixed');
  const overdueCount = open.filter((t) => isOverdue(t, now)).length;
  const escalatedCount = open.filter((t) => needsEscalation(t, now)).length;

  const activeDailyLitres = open.reduce((sum, t) => sum + litresPerDay(t), 0);
  const monthlyLeakExposureRM = Math.round(leakCostRM(activeDailyLitres, baseM3, tariffId) * 100) / 100;
  const annualExposureRM = Math.round(monthlyLeakExposureRM * 12 * 100) / 100;

  const rate = marginalRate(baseM3, tariffId);
  const savedRM = (savedLitres / 1000) * rate;
  const co2SavedKg = Math.round(((savedLitres / 1000) * CO2_KG_PER_M3) * 100) / 100;
  const householdDaysSaved = Math.round((savedLitres / 201) * 10) / 10;

  // Mean Time to Repair (hours) across fixed tickets
  let mttrHours = 0;
  if (fixed.length) {
    const totalHrs = fixed.reduce((acc, t) => {
      const end = t.fixedAt ?? now;
      return acc + Math.max(0.5, (end - t.createdAt) / 3_600_000);
    }, 0);
    mttrHours = Math.round((totalHrs / fixed.length) * 10) / 10;
  }

  // SLA compliance: % of tickets not overdue and not blocked > 3 days
  const total = tickets.length;
  const slaBreaches = open.filter((t) => isOverdue(t, now) || needsEscalation(t, now)).length;
  const slaCompliancePct = total ? Math.round(((total - slaBreaches) / total) * 100) : 100;

  // Breakdowns by spot and fault type (using daily waste rate for open + saved volume for fixed)
  const spotMap = new Map();
  const faultMap = new Map();
  for (const t of tickets) {
    const vol = Math.max(1, litresWasted(t, now));
    spotMap.set(t.spot, (spotMap.get(t.spot) ?? 0) + vol);
    faultMap.set(t.faultType, (faultMap.get(t.faultType) ?? 0) + vol);
  }
  const bySpot = [...spotMap.entries()]
    .map(([label, litres]) => ({ label, litres }))
    .sort((a, b) => b.litres - a.litres);
  const byFault = [...faultMap.entries()]
    .map(([label, litres]) => ({ label, litres }))
    .sort((a, b) => b.litres - a.litres);

  return {
    totalTickets: total,
    openCount: open.length,
    fixedCount: fixed.length,
    overdueCount,
    escalatedCount,
    savedLitres,
    wastingLitres,
    activeDailyLitres,
    monthlyLeakExposureRM: Math.round(monthlyLeakExposureRM * 100) / 100,
    annualExposureRM: Math.round(annualExposureRM * 100) / 100,
    savedRM: Math.round(savedRM * 100) / 100,
    co2SavedKg,
    householdDaysSaved,
    mttrHours,
    slaCompliancePct,
    bySpot,
    byFault,
  };
}

export function computePortfolioSummary(sites, now = Date.now()) {
  const perSite = sites.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category,
    tariffId: s.tariffId,
    stats: computeSiteAnalytics(s.tickets ?? [], s.tariffId, s.baseM3, now),
  }));
  const totalSavedLitres = perSite.reduce((a, x) => a + x.stats.savedLitres, 0);
  const totalWastingLitres = perSite.reduce((a, x) => a + x.stats.wastingLitres, 0);
  const totalMonthlyExposureRM = Math.round(perSite.reduce((a, x) => a + x.stats.monthlyLeakExposureRM, 0) * 100) / 100;
  const totalSavedRM = Math.round(perSite.reduce((a, x) => a + x.stats.savedRM, 0) * 100) / 100;
  const totalCo2SavedKg = Math.round(perSite.reduce((a, x) => a + x.stats.co2SavedKg, 0) * 100) / 100;

  return {
    siteCount: sites.length,
    perSite,
    totalSavedLitres,
    totalWastingLitres,
    totalMonthlyExposureRM,
    totalSavedRM,
    totalCo2SavedKg,
  };
}
