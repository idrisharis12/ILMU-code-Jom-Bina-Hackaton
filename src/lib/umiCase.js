// Rumah Umi (Selangor) household leak logbook & Leak Detective dataset.
// Grounded in Umi's original complaint:
// "bil air tinggi tetapi x dapat detect kat mane kebocoran paip di rumah berlaku"

import { createTicket } from './store.js';

const DAY = 86_400_000;
const HOUR = 3_600_000;

export const UMI_ROSTER = ['Umi', 'Idris', 'Abah', 'Encik Razak (Plumber SPAN)'];

export const UMI_DETECTIVE_CASE = {
  lastM3: 38,
  prevM3: 24,
  startReading: 45821,
  endReading: 45824,
  minutes: 60,
  colouredBowl: true,
};

function svgThumb(title, subtitle, accent, icon) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#07263f"/>
        <stop offset="100%" stop-color="#0d3b5e"/>
      </linearGradient>
    </defs>
    <rect width="240" height="180" rx="14" fill="url(#g)"/>
    <rect x="10" y="10" width="220" height="160" rx="10" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="120" y="74" text-anchor="middle" font-size="44" font-family="system-ui,sans-serif">${icon}</text>
    <text x="120" y="114" text-anchor="middle" fill="#e8f4fd" font-size="16" font-weight="700" font-family="system-ui,sans-serif">${title}</text>
    <text x="120" y="138" text-anchor="middle" fill="${accent}" font-size="13" font-weight="600" font-family="system-ui,sans-serif">${subtitle}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

/**
 * Returns Rumah Umi's 5 realistic household tickets staggered relative to `now`.
 */
export function umiTickets(now = Date.now()) {
  const t = (daysAgo, hoursAgo = 0) => now - daysAgo * DAY - hoursAgo * HOUR;

  const tickets = [
    createTicket({
      photo: svgThumb('METER TEST', '45,821 → 45,824 L / 60m', '#38bdf8', '📟'),
      faultType: 'pipe',
      severity: 'trickle',
      spot: 'Yard',
      note: 'Kesan ujian meter 60 min (45,821 → 45,824 L = ~72 L/hari). Siku PVC belakang meter air lembap bawah simen laman.',
      owner: 'Encik Razak (Plumber SPAN)',
    }),
    createTicket({
      photo: svgThumb('TANGKI TANDAS', 'Flapper haus · Siap ✅', '#34d399', '🚽'),
      faultType: 'toilet',
      severity: 'running',
      spot: 'Toilet',
      note: 'Ujian pewarna biru dalam tangki — air mangkuk jadi biru lepas 15 minit. Getah flapper haus, dah tukar flapper baru RM18.',
      owner: 'Idris',
    }),
    createTicket({
      photo: svgThumb('PAIP SINKI', 'Menitis waktu malam', '#fbbf24', '🚰'),
      faultType: 'tap',
      severity: 'drip',
      spot: 'Kitchen',
      note: 'Paip sinki dapur menitis perlahan waktu malam kalau tak pulas ketat. Washer dalam kepala paip dah keras.',
      owner: 'Abah',
    }),
    createTicket({
      photo: svgThumb('HOS BIDET', 'Meleleh tekanan pagi', '#38bdf8', '🔧'),
      faultType: 'pipe',
      severity: 'drip',
      spot: 'Shower Room',
      note: 'Sambungan hos bidet bilik air atas meleleh sikit bila tekanan air tinggi waktu pagi.',
      owner: 'Idris',
    }),
    createTicket({
      photo: svgThumb('PAIP LAMAN', 'PTFE tape · Siap ✅', '#34d399', '🚰'),
      faultType: 'tap',
      severity: 'trickle',
      spot: 'Yard',
      note: 'Kepala paip getah tempat basuh kereta luar longgar, dah lilit PTFE tape baru & ketatkan.',
      owner: 'Abah',
    }),
  ];

  const created = [
    t(1, 18), // 0: meter-test yard pipe
    t(4, 6),  // 1: toilet cistern (fixed after ~3.17 days -> ~1,267 L saved)
    t(3, 4),  // 2: kitchen sink drip (acked >48h ago -> overdue)
    t(0, 7),  // 3: shower bidet hose (new)
    t(6, 0),  // 4: yard car-wash tap (fixed after 3 days -> 300 L saved)
  ];

  const reporters = ['Umi', 'Umi', 'Umi', 'Umi', 'Abah'];

  tickets.forEach((tk, i) => {
    tk.createdAt = created[i];
    tk.lastStatusChange = created[i];
    tk.history = [{ at: created[i], status: 'new', by: reporters[i] }];
  });

  const transitions = [
    // 0: yard PVC elbow pipe — in progress with SPAN plumber
    [
      ['acknowledged', t(1, 10), 'Idris'],
      ['in-progress', t(0, 14), 'Encik Razak (Plumber SPAN)'],
    ],
    // 1: downstairs toilet cistern — fixed & banked (~1,267 L saved)
    [
      ['acknowledged', t(4, 0), 'Idris'],
      ['in-progress', t(1, 8), 'Idris'],
      ['fixed', t(1, 2), 'Idris'],
    ],
    // 2: kitchen sink tap — acknowledged 54h ago (triggers 48h overdue badge)
    [
      ['acknowledged', t(2, 6), 'Abah'],
    ],
    // 3: upstairs bidet hose — brand new
    [],
    // 4: yard tap — fixed 3 days ago (banked 300 L saved)
    [
      ['acknowledged', t(5, 12), 'Abah'],
      ['fixed', t(3, 0), 'Abah'],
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
