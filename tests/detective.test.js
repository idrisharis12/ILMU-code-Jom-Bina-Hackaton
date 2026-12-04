import { test } from 'node:test';
import assert from 'node:assert/strict';
import { billRM, marginalRate, leakCostRM, billBreakdown } from '../src/lib/tariff.js';
import { compareBills, meterTest, toiletDyeTest, ticketFromMeterTest } from '../src/lib/detective.js';
import { litresPerDay } from '../src/lib/water.js';

const round2 = (x) => Math.round(x * 100) / 100;

// --- tariff ---
test('bill: tier-1 usage bills at RM0.65/m³', () => {
  assert.equal(round2(billRM(10)), 6.5); // 10 × 0.65 = 6.50 (also minimum)
});

test('bill: 20 m³ is exactly RM13.00', () => {
  assert.equal(round2(billRM(20)), 13.0);
});

test('bill: 35 m³ spans two bands correctly', () => {
  // 20×0.65 + 15×1.62 = 13 + 24.3 = 37.3
  assert.equal(round2(billRM(35)), 37.3);
});

test('bill: 50 m³ spans three bands correctly', () => {
  // 20×0.65 + 15×1.62 + 15×3.51 = 13 + 24.3 + 52.65 = 89.95
  assert.equal(round2(billRM(50)), 89.95);
});

test('minimum charge applies to tiny bills', () => {
  assert.equal(round2(billRM(2)), 6.5);
});

test('marginal rate picks the next-litre tier', () => {
  assert.equal(marginalRate(10), 0.65);
  assert.equal(marginalRate(20), 1.62); // 20 m³ already used → next litre is tier 2
  assert.equal(marginalRate(35), 3.51);
  assert.equal(marginalRate(60), 3.51);
});

test('leak cost: 100 L/day leak at tier-1 boundary costs tier-2 rate', () => {
  // 100 L/day × 30d = 3 m³/month at RM1.62 = RM4.86
  assert.equal(round2(leakCostRM(100, 20)), 4.86);
});

test('leak cost: running cistern on low usage bills at tier-1', () => {
  // 200 L/day → 6 m³/month × 0.65 = RM3.90
  assert.equal(round2(leakCostRM(200, 10)), 3.9);
});

test('breakdown rows sum to the bill', () => {
  const rows = billBreakdown(50);
  const sum = rows.reduce((a, r) => a + r.rm, 0);
  assert.equal(round2(sum), round2(billRM(50)));
  assert.equal(rows.length, 3);
});

// --- bill comparison ---
test('bill comparison flags a suspicious jump', () => {
  const r = compareBills({ lastM3: 38, prevM3: 24 });
  assert.equal(r.verdict, 'suspicious');
  assert.ok(r.advice.includes('14'));
});

test('bill comparison: flat bills are normal', () => {
  assert.equal(compareBills({ lastM3: 22, prevM3: 23 }).verdict, 'normal');
  assert.equal(compareBills({ lastM3: 25, prevM3: 24.5 }).verdict, 'watch');
});

// --- meter test ---
test('meter test: no movement is clean', () => {
  const r = meterTest({ startReading: 1234, endReading: 1234, minutes: 60 });
  assert.equal(r.leakLPerDay, 0);
  assert.equal(r.verdict, 'clean');
  assert.equal(r.leakAfterMeter, false);
});

test('meter test: 1 L over 10 min = 144 L/day trickle', () => {
  const r = meterTest({ startReading: 1000, endReading: 1001, minutes: 10 });
  assert.equal(r.leakLPerDay, 144);
  assert.equal(r.verdict, 'trickle');
});

test('meter test: 5 L over 6 min ≈ 1200 L/day running', () => {
  const r = meterTest({ startReading: 500, endReading: 505, minutes: 6 });
  assert.equal(r.leakLPerDay, 1200);
  assert.equal(r.verdict, 'running');
});

test('meter test: reversed readings clamp to zero', () => {
  const r = meterTest({ startReading: 1010, endReading: 1000, minutes: 60 });
  assert.equal(r.leakLPerDay, 0);
});

// --- dye test ---
test('toilet dye test detects cistern leak', () => {
  const r = toiletDyeTest(true);
  assert.equal(r.leak, true);
  assert.ok(r.advice.includes('flapper'));
  assert.equal(toiletDyeTest(false).leak, false);
});

// --- ticket mapping ---
test('meter-test verdict maps to a ticket', () => {
  const result = meterTest({ startReading: 1000, endReading: 1001, minutes: 10 });
  const t = ticketFromMeterTest(result, 'Kitchen');
  assert.equal(t.faultType, 'pipe');
  assert.equal(t.severity, 'trickle');
  assert.equal(t.spot, 'Kitchen');
  assert.ok(t.note.includes('144'));
});

test('meter-test litres/day agrees with water.js leak rates', () => {
  // A trickle pipe leak found by meter test should cost the same as a manual
  // trickle pipe ticket on the board: 100 × 1.5 = 150 L/day.
  const result = meterTest({ startReading: 0, endReading: 150, minutes: 1440 }); // 150 L/day exactly
  const t = ticketFromMeterTest(result);
  assert.equal(litresPerDay(t), result.leakLPerDay);
});
