import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UMI_ROSTER, UMI_DETECTIVE_CASE, umiTickets } from '../src/lib/umiCase.js';
import { exportSessionPayload, parseSessionPayload } from '../src/lib/store.js';
import { t, statusLabel, faultLabel, severityLabel, spotLabel } from '../src/lib/i18n.js';
import { waterScoreboard, isOverdue } from '../src/lib/water.js';

const NOW = Date.UTC(2026, 11, 6, 14, 30, 0); // 6 Dec 2026 22:30 MYT

test('UMI_ROSTER and UMI_DETECTIVE_CASE match Rumah Umi household', () => {
  assert.ok(UMI_ROSTER.includes('Umi'));
  assert.ok(UMI_ROSTER.includes('Idris'));
  assert.ok(UMI_ROSTER.includes('Abah'));
  assert.equal(UMI_DETECTIVE_CASE.lastM3, 38);
  assert.equal(UMI_DETECTIVE_CASE.prevM3, 24);
  assert.equal(UMI_DETECTIVE_CASE.startReading, 45821);
  assert.equal(UMI_DETECTIVE_CASE.endReading, 45824);
  assert.equal(UMI_DETECTIVE_CASE.minutes, 60);
  assert.equal(UMI_DETECTIVE_CASE.colouredBowl, true);
});

test('umiTickets returns 5 realistic household tickets with statuses, thumbnails, and scoreboard impact', () => {
  const tickets = umiTickets(NOW);
  assert.equal(tickets.length, 5);

  const statuses = new Set(tickets.map((tk) => tk.status));
  assert.ok(statuses.has('in-progress'));
  assert.ok(statuses.has('fixed'));
  assert.ok(statuses.has('acknowledged'));
  assert.ok(statuses.has('new'));

  assert.ok(tickets.some((tk) => isOverdue(tk, NOW)), 'at least one ticket triggers 48h overdue badge');

  for (const tk of tickets) {
    assert.ok(typeof tk.photo === 'string' && tk.photo.startsWith('data:image/svg+xml'), 'inline SVG thumbnail');
    assert.ok(Array.isArray(tk.history) && tk.history.length >= 1, 'history array populated');
  }

  const { saved, wasting } = waterScoreboard(tickets, NOW);
  assert.ok(saved > 1000, `expected saved > 1000 L, got ${saved}`);
  assert.ok(wasting > 0, `expected wasting > 0 L, got ${wasting}`);
});

test('exportSessionPayload and parseSessionPayload round-trip cleanly', () => {
  const tickets = umiTickets(NOW);
  const payload = exportSessionPayload(tickets, UMI_ROSTER, { site: 'Rumah Umi (Selangor)' });
  assert.equal(payload.app, 'aquasense');
  assert.equal(payload.version, 1);
  assert.equal(payload.site, 'Rumah Umi (Selangor)');

  const parsed = parseSessionPayload(JSON.stringify(payload));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.tickets.length, 5);
  assert.deepEqual(parsed.roster, UMI_ROSTER);
});

test('parseSessionPayload rejects malformed JSON and invalid payloads', () => {
  const badJson = parseSessionPayload('{not-json');
  assert.equal(badJson.ok, false);
  assert.ok(badJson.error);

  const missingTickets = parseSessionPayload(JSON.stringify({ app: 'aquasense', roster: ['Umi'] }));
  assert.equal(missingTickets.ok, false);
  assert.ok(missingTickets.error);

  const badTicket = parseSessionPayload(JSON.stringify({ tickets: [{ id: 'x' }] }));
  assert.equal(badTicket.ok, false);
});

test('i18n returns Bahasa Melayu and English strings cleanly', () => {
  assert.equal(t('litresSaved', 'en'), 'Litres saved');
  assert.equal(t('litresSaved', 'bm'), 'Liter diselamatkan');
  assert.equal(t('billHighBtn', 'bm'), '🔍 Bil naik?');
  assert.equal(statusLabel('fixed', 'bm'), 'Selesai ✅');
  assert.equal(faultLabel('toilet', 'bm'), 'Tangki Tandas');
  assert.equal(severityLabel('drip', 'bm'), 'Menitis');
  assert.equal(spotLabel('Kitchen', 'bm'), 'Dapur');
  assert.equal(spotLabel('Kitchen', 'en'), 'Kitchen');
});
