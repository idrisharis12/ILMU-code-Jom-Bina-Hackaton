import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateDoorstepBreach,
  calculateBarrierSpec,
  findHighGroundVector,
  evaluateCouncilTriage,
  estimateForecastSurge,
  SANDBAG_STRUCTURAL_LIMIT_M,
} from '../src/lib/floodEngine.js';
import { PRESETS, SRI_MUDA_2021_BENCHMARK } from '../src/data/presets.js';

test('evaluateDoorstepBreach accurately flags porch, doorway, DB socket cutoff, and 0.90m evacuation ceiling', () => {
  const cal = { porchCm: 15, doorCm: 30, socketCm: 45 };

  const safe = evaluateDoorstepBreach(0.0, cal);
  assert.equal(safe.severity, 'safe');
  assert.equal(safe.flags.doorBreached, false);

  const porch = evaluateDoorstepBreach(0.2, cal);
  assert.equal(porch.severity, 'warning');
  assert.equal(porch.flags.porchFlooded, true);
  assert.equal(porch.flags.doorBreached, false);

  const doorAndDb = evaluateDoorstepBreach(0.45, cal);
  assert.equal(doorAndDb.severity, 'danger');
  assert.equal(doorAndDb.flags.doorBreached, true);
  assert.equal(doorAndDb.flags.electricalCutoff, true);
  assert.equal(doorAndDb.depthInsideHouseM, 0.15);

  const sriMudaPeak = evaluateDoorstepBreach(1.85, cal);
  assert.equal(sriMudaPeak.severity, 'evacuate');
  assert.equal(sriMudaPeak.flags.evacuationMandatory, true);
  assert.equal(sriMudaPeak.flags.carFloatRisk, true);
});

test('calculateBarrierSpec computes pyramid sandbag BOM and respects 0.90m structural ceiling', () => {
  const standby = calculateBarrierSpec(0.2, { doorCm: 30, gateWidthM: 3.2 }, 'sandbag');
  assert.equal(standby.needed, false);
  assert.equal(standby.sandbagCount, 0);

  const deploy = calculateBarrierSpec(0.75, { doorCm: 30, gateWidthM: 3.2 }, 'sandbag');
  assert.equal(deploy.needed, true);
  assert.equal(deploy.exceedsSafeLimit, false);
  assert.ok(deploy.recommendedHeightM >= 0.6 && deploy.recommendedHeightM <= SANDBAG_STRUCTURAL_LIMIT_M);
  assert.ok(deploy.sandbagCount >= 90, `Expected pyramid BOM >= 90 bags, got ${deploy.sandbagCount}`);
  assert.ok(deploy.estimatedCostRM > 0);

  const overtop = calculateBarrierSpec(1.2, { doorCm: 30, gateWidthM: 3.2 }, 'sandbag');
  assert.equal(overtop.exceedsSafeLimit, true);
  assert.equal(overtop.recommendedHeightM, SANDBAG_STRUCTURAL_LIMIT_M);
  assert.equal(overtop.statusCode, 'evacuate');
});

test('findHighGroundVector locates highest elevation point and compass bearing on Sri Muda DEM', () => {
  const sriMuda = PRESETS.find((p) => p.id === 'sri-muda');
  const vec = findHighGroundVector(sriMuda.fallbackDem);
  assert.equal(vec.pinElevationM, 10.0);
  assert.equal(vec.bestElevationM, 13.2);
  assert.equal(vec.elevationGainM, 3.2);
  assert.equal(vec.compassDir, 'NE');
  assert.ok(vec.distanceM > 200);
});

test('evaluateCouncilTriage increases breached lots when drain blockage surcharge rises', () => {
  const kajang = PRESETS.find((p) => p.id === 'kajang');
  const cleanDrain = evaluateCouncilTriage(kajang.fallbackDem, 0.35, 0, 30);
  const cloggedDrain = evaluateCouncilTriage(kajang.fallbackDem, 0.35, 80, 30);
  assert.ok(cloggedDrain.breachedCount >= cleanDrain.breachedCount);
  assert.ok(cloggedDrain.prioritySandbagPallets >= cleanDrain.prioritySandbagPallets);
});

test('estimateForecastSurge responds to heavy monsoon rain and Sri Muda benchmark stages are ordered', () => {
  const sriMuda = PRESETS.find((p) => p.id === 'sri-muda');
  const light = estimateForecastSurge({ rain24hMm: 10, rain72hMm: 25, riverDischargeMaxM3s: 40, demGrid: sriMuda.fallbackDem });
  const monsoon = estimateForecastSurge({ rain24hMm: 210, rain72hMm: 340, riverDischargeMaxM3s: 260, demGrid: sriMuda.fallbackDem });
  assert.ok(monsoon.predictedDepthM > light.predictedDepthM);
  assert.equal(monsoon.riskLabel, 'Critical');

  for (let i = 1; i < SRI_MUDA_2021_BENCHMARK.length; i++) {
    assert.ok(SRI_MUDA_2021_BENCHMARK[i].recordedDepthM > SRI_MUDA_2021_BENCHMARK[i - 1].recordedDepthM);
  }
});
