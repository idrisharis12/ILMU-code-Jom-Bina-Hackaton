// Demo seed data — a "lived-in" board for judges. Timestamps are computed
// relative to load time so the board always looks fresh.
import { createTicket } from './store.js';

const DAY = 86_400_000;
const HOUR = 3_600_000;

/**
 * Returns seeded tickets + statuses applied, for demo mode.
 */
export function seedTickets(now = Date.now()) {
  const t = (daysAgo, hoursAgo = 0) => now - daysAgo * DAY - hoursAgo * HOUR;

  const tickets = [
    createTicket({
      photo: null,
      faultType: 'tap',
      severity: 'drip',
      spot: 'Kitchen',
      note: 'Sink tap, drips every second. Annoying at night.',
      owner: 'Pak Long',
    }),
    createTicket({
      faultType: 'toilet',
      severity: 'running',
      spot: 'Toilet',
      note: 'Cistern keeps refilling every 10 minutes.',
      owner: 'Abang Lan',
    }),
    createTicket({
      faultType: 'pipe',
      severity: 'trickle',
      spot: 'Yard',
      note: 'Joint behind the water meter, small stream when main is open.',
      owner: 'Abang Lan',
    }),
    createTicket({
      faultType: 'tap',
      severity: 'trickle',
      spot: 'Shower Room',
      note: 'Shower mixer won\'t shut fully.',
      owner: 'Pak Long',
    }),
    createTicket({
      faultType: 'pipe',
      severity: 'drip',
      spot: 'Corridor',
      note: 'Washer worn out, fixed with spare from drawer.',
      owner: 'Pak Long',
    }),
  ];

  // Stagger creation times.
  const created = [t(6), t(4, 3), t(2), t(1, 2), t(8)];
  tickets.forEach((tk, i) => (tk.createdAt = created[i]));

  // Status progression per ticket.
  const transitions = [
    // 0: kitchen drip — acknowledged long ago, now overdue
    [
      ['acknowledged', t(5), 'Pak Long'],
    ],
    // 1: cistern — in progress
    [
      ['acknowledged', t(3), 'Abang Lan'],
      ['in-progress', t(1, 5), 'Abang Lan'],
    ],
    // 2: pipe — blocked waiting for plumber part
    [
      ['acknowledged', t(1, 20), 'Abang Lan'],
      ['blocked', t(1), 'Abang Lan'],
    ],
    // 3: shower — brand new
    [],
    // 4: corridor — fixed yesterday, banked
    [
      ['acknowledged', t(7), 'Pak Long'],
      ['in-progress', t(3), 'Pak Long'],
      ['fixed', t(1, 4), 'Pak Long'],
    ],
  ];

  tickets.forEach((tk, i) => {
    for (const [status, at, by] of transitions[i]) {
      tk.status = status;
      tk.lastStatusChange = at;
      if (status === 'fixed') tk.fixedAt = at;
      tk.history.push({ at, status, by });
    }
  });

  return tickets;
}
