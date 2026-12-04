import { test } from 'node:test';
import assert from 'node:assert/strict';
import { litresPerDay, litresWasted, waterScoreboard, isOverdue, needsEscalation } from '../src/lib/water.js';
import { createTicket, setTicketStatus, setTicketOwner, makeId } from '../src/lib/store.js';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 7, 12, 0, 0); // fixed clock for determinism

// --- litresPerDay ---
test('drip tap ≈ 30 L/day', () => {
  assert.equal(litresPerDay({ severity: 'drip', faultType: 'tap' }), 30);
});

test('running toilet doubles to 400 L/day', () => {
  assert.equal(litresPerDay({ severity: 'running', faultType: 'toilet' }), 400);
});

test('unknown severity falls back to trickle base', () => {
  assert.equal(litresPerDay({ severity: 'bizarre', faultType: 'tap' }), 100);
});

test('rate overrides work', () => {
  assert.equal(
    litresPerDay({ severity: 'drip', faultType: 'tap' }, { severityBase: { drip: 10 }, typeMultiplier: { tap: 2 } }),
    20,
  );
});

// --- litresWasted ---
test('open ticket accrues from createdAt to now', () => {
  const t = { severity: 'drip', faultType: 'tap', status: 'new', createdAt: NOW - 2 * DAY };
  assert.equal(litresWasted(t, NOW), 60);
});

test('fixed ticket stops at fixedAt', () => {
  const t = { severity: 'drip', faultType: 'tap', status: 'fixed', createdAt: NOW - 5 * DAY, fixedAt: NOW - 2 * DAY };
  assert.equal(litresWasted(t, NOW), 90);
});

test('future createdAt clamps to zero', () => {
  const t = { severity: 'gushing', faultType: 'pipe', status: 'new', createdAt: NOW + DAY };
  assert.equal(litresWasted(t, NOW), 0);
});

// --- waterScoreboard ---
test('scoreboard splits saved vs wasting', () => {
  const tickets = [
    { severity: 'drip', faultType: 'tap', status: 'fixed', createdAt: NOW - 4 * DAY, fixedAt: NOW - 2 * DAY },
    { severity: 'running', faultType: 'toilet', status: 'new', createdAt: NOW - DAY },
  ];
  const { saved, wasting } = waterScoreboard(tickets, NOW);
  assert.equal(saved, 60);
  assert.equal(wasting, 400);
});

// --- overdue / escalation ---
test('acknowledged 49h ago is overdue', () => {
  assert.equal(isOverdue({ status: 'acknowledged', createdAt: NOW - 50 * HOUR, lastStatusChange: NOW - 49 * HOUR }, NOW), true);
});

test('acknowledged 40h ago is not overdue', () => {
  assert.equal(isOverdue({ status: 'acknowledged', createdAt: NOW - 50 * HOUR, lastStatusChange: NOW - 40 * HOUR }, NOW), false);
});

test('new and fixed tickets are never overdue', () => {
  assert.equal(isOverdue({ status: 'new', createdAt: NOW - 5 * DAY, lastStatusChange: NOW - 5 * DAY }, NOW), false);
  assert.equal(isOverdue({ status: 'fixed', createdAt: NOW - 5 * DAY, lastStatusChange: NOW - 5 * DAY }, NOW), false);
});

test('blocked 4 days escalates, 2 days does not', () => {
  assert.equal(needsEscalation({ status: 'blocked', createdAt: NOW - 5 * DAY, lastStatusChange: NOW - 4 * DAY }, NOW), true);
  assert.equal(needsEscalation({ status: 'blocked', createdAt: NOW - 5 * DAY, lastStatusChange: NOW - 2 * DAY }, NOW), false);
});

// --- store ---
test('createTicket shape', () => {
  const t = createTicket({ photo: 'data:image/png;base64,x', faultType: 'tap', severity: 'drip', spot: 'Kitchen', note: 'n', owner: 'Ali' });
  assert.equal(t.status, 'new');
  assert.equal(t.faultType, 'tap');
  assert.ok(t.id.startsWith('L'));
  assert.ok(Array.isArray(t.history));
});

test('setTicketStatus stamps history and fixedAt', () => {
  const t = createTicket({ faultType: 'tap', severity: 'drip' });
  const [fixed] = setTicketStatus([t], t.id, 'fixed', NOW);
  assert.equal(fixed.status, 'fixed');
  assert.equal(fixed.fixedAt, NOW);
  assert.equal(fixed.history.length, 2);
  assert.equal(fixed.lastStatusChange, NOW);
});

test('setTicketStatus is a no-op for same status', () => {
  const t = createTicket({ faultType: 'tap', severity: 'drip' });
  const [same] = setTicketStatus([t], t.id, 'new', NOW);
  assert.equal(same.history.length, 1);
});

test('setTicketOwner only touches target', () => {
  const a = createTicket({ faultType: 'tap', severity: 'drip', owner: 'A' });
  const b = createTicket({ faultType: 'pipe', severity: 'trickle', owner: 'B' });
  const [a2, b2] = setTicketOwner([a, b], a.id, 'C');
  assert.equal(a2.owner, 'C');
  assert.equal(b2.owner, 'B');
});

test('ids do not collide', () => {
  const ids = new Set(Array.from({ length: 500 }, makeId));
  assert.equal(ids.size, 500);
});
