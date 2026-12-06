import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TARIFF_PROFILES, getTariff, billRM, marginalRate, leakCostRM, billBreakdown } from '../src/lib/tariff.js';
import { PRESET_SITES, buildDefaultPortfolio, createSite } from '../src/lib/sites.js';
import { computeSiteAnalytics, computePortfolioSummary } from '../src/lib/analytics.js';
import { formatWhatsAppWorkOrder, ticketsToCSV } from '../src/lib/workOrder.js';

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);
const round2 = (n) => Math.round(n * 100) / 100;

test('TARIFF_PROFILES includes domestic and commercial Malaysian SPAN schedules', () => {
  assert.ok(TARIFF_PROFILES.air_selangor_dom);
  assert.ok(TARIFF_PROFILES.air_selangor_com);
  assert.ok(TARIFF_PROFILES.ranhill_saj_dom);
  assert.ok(TARIFF_PROFILES.pba_penang_dom);
  assert.ok(TARIFF_PROFILES.paip_pahang_dom);

  // Backward compatibility with default Air Selangor domestic
  assert.equal(round2(billRM(35)), 37.3);

  // Commercial Air Selangor: 35 * 2.95 + 5 * 3.23 = 103.25 + 16.15 = 119.40
  assert.equal(round2(billRM(40, 'air_selangor_com')), 119.4);
  assert.equal(round2(billRM(5, 'air_selangor_com')), 39.5);
  assert.equal(marginalRate(40, 'air_selangor_com'), 3.23);

  // Commercial leak cost is substantially higher than domestic
  const comCost = leakCostRM(200, 35, 'air_selangor_com');
  const domCost = leakCostRM(200, 20, 'air_selangor_dom');
  assert.ok(comCost > domCost * 1.8);

  // Breakdown sums cleanly for Penang domestic
  const rows = billBreakdown(40, 'pba_penang_dom');
  const sum = rows.reduce((a, r) => a + r.rm, 0);
  assert.equal(round2(sum), round2(billRM(40, 'pba_penang_dom')));
  assert.equal(getTariff('unknown_id').id, 'air_selangor_dom');
});

test('PRESET_SITES and buildDefaultPortfolio create 3 realistic commercial & home workspaces', () => {
  assert.equal(PRESET_SITES.length, 3);
  const portfolio = buildDefaultPortfolio(NOW);
  assert.equal(portfolio.length, 3);

  const ids = portfolio.map((s) => s.id);
  assert.deepEqual(ids, ['umi-home', 'kolej-b', 'selera-pj']);

  const hostel = portfolio.find((s) => s.id === 'kolej-b');
  assert.equal(hostel.tariffId, 'air_selangor_com');
  assert.ok(hostel.tickets.length >= 5);
  assert.ok(hostel.tickets.some((t) => t.status === 'blocked'), 'hostel includes blocked escalation ticket');
  assert.ok(hostel.tickets.some((t) => t.status === 'fixed'), 'hostel includes fixed banked tickets');

  const custom = createSite({
    name: 'Surau Al-Hidayah',
    category: 'Community',
    tariffId: 'ranhill_saj_dom',
    baseM3: 60,
    roster: ['Imam Zaki', 'Bilal Haziq'],
  });
  assert.ok(custom.id.startsWith('site-'));
  assert.equal(custom.tariffId, 'ranhill_saj_dom');
  assert.deepEqual(custom.roster, ['Imam Zaki', 'Bilal Haziq']);
});

test('computeSiteAnalytics calculates financial exposure, CO2e, MTTR, and SLA compliance', () => {
  const portfolio = buildDefaultPortfolio(NOW);
  const hostel = portfolio.find((s) => s.id === 'kolej-b');
  const stats = computeSiteAnalytics(hostel.tickets, hostel.tariffId, hostel.baseM3, NOW);

  assert.ok(stats.savedLitres > 2000, `expected hostel saved > 2000L, got ${stats.savedLitres}`);
  assert.ok(stats.wastingLitres > 0);
  assert.ok(stats.activeDailyLitres > 0);
  assert.ok(stats.monthlyLeakExposureRM > 20);
  assert.equal(round2(stats.annualExposureRM), round2(stats.monthlyLeakExposureRM * 12));
  assert.ok(stats.co2SavedKg > 0);
  assert.ok(stats.mttrHours > 0);
  assert.ok(stats.slaCompliancePct >= 0 && stats.slaCompliancePct <= 100);
  assert.ok(stats.bySpot.length >= 2);
  assert.ok(stats.byFault.length >= 2);

  const summary = computePortfolioSummary(portfolio, NOW);
  assert.equal(summary.siteCount, 3);
  assert.ok(summary.totalSavedLitres > stats.savedLitres);
  assert.ok(summary.totalMonthlyExposureRM > stats.monthlyLeakExposureRM);
});

test('formatWhatsAppWorkOrder and ticketsToCSV produce structured commercial outputs', () => {
  const portfolio = buildDefaultPortfolio(NOW);
  const umi = portfolio[0];
  const ticket = umi.tickets[0];

  const wo = formatWhatsAppWorkOrder(ticket, umi, 'bm');
  assert.ok(wo.text.includes('AQUASENSE'));
  assert.ok(wo.text.includes(umi.name));
  assert.ok(wo.text.includes(ticket.id));
  assert.ok(wo.url.startsWith('https://wa.me/?text='));

  const csv = ticketsToCSV(umi.tickets, umi, NOW);
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, umi.tickets.length + 1);
  assert.ok(lines[0].includes('ticket_id,site,status,fault_type'));
});
