// Leak Detective — Umi's problem: "bill is high, but can't find where the pipe leaks."
// Guided flow: compare bill → meter test with timer → verdict (litres/day + RM/month) → auto ticket.
// Methods sourced from Air Selangor's official DIY leak-check guidance and
// contractor practice (acoustic listening, moisture meter, thermal imaging, timing test).

import { litresPerDay } from './water.js';

/** Household benchmark: typical MY domestic usage. */
export const MY_BENCHMARKS = {
  malaysiaMLD: 7534, // SPAN/DOSM 2024 domestic water consumption, million L/day
  selangorMLD: 2288,
  source: 'SPAN · NRES · DOSM via data.gov.my (2024)',
  note: 'Selangor supplies ~30% of Malaysia\'s domestic water. Average household use ≈ 201 L/person/day (SPAN).',
};

export const TYPICAL_L_PER_PERSON_DAY = 201; // SPAN-cited average, KL/Selangor

/**
 * Interpret the last two monthly bills.
 * @param {{lastM3: number, prevM3: number}} bills meter reading in m³ per month
 * @returns {{deltaM3: number, verdict: string, advice: string}}
 */
export function compareBills({ lastM3, prevM3 }) {
  const deltaM3 = lastM3 - prevM3;
  if (deltaM3 > 5) {
    return {
      deltaM3,
      verdict: 'suspicious',
      advice: 'Usage jumped ' + Math.round(deltaM3) + ' m³ (' + Math.round(deltaM3 * 1000) + ' L). A hidden leak is likely — run the meter test below.',
    };
  }
  if (deltaM3 > 0) {
    return {
      deltaM3,
      verdict: 'watch',
      advice: 'Slightly up (' + Math.round(deltaM3) + ' m³). Could be guests/season — or a small leak. Run the meter test to be sure.',
    };
  }
  return {
    deltaM3,
    verdict: 'normal',
    advice: 'Usage flat or down. No leak signature in the bill, but a slow hidden leak can still hide inside a flat bill — the meter test below settles it.',
  };
}

/**
 * Meter test verdict (Air Selangor DIY method):
 * close every tap & water-using appliance, keep the main valve OPEN, read the
 * meter, wait, read again. Any movement = leak between the meter and your house.
 * @param {{startReading: number, endReading: number, minutes: number, digitsAfterDecimal?: number}} test
 *   readings in litres (use the sub-dial for fractions)
 * @returns {{leakLPerDay: number, verdict: string, leakAfterMeter: boolean}}
 */
export function meterTest({ startReading, endReading, minutes }) {
  const litres = Math.max(0, endReading - startReading);
  const leakLPerDay = minutes > 0 ? Math.round((litres / minutes) * 60 * 24) : 0;
  const leakAfterMeter = litres > 0;
  let verdict = 'clean';
  if (leakLPerDay > 2000) verdict = 'gushing';
  else if (leakLPerDay > 500) verdict = 'running';
  else if (leakLPerDay > 50) verdict = 'trickle';
  else if (leakLPerDay > 0) verdict = 'drip';
  return { leakLPerDay, verdict, leakAfterMeter };
}

/** Toilet dye test verdict (food colouring in cistern; colour in bowl without flushing = cistern leak). */
export function toiletDyeTest(colouredBowl) {
  return colouredBowl
    ? { leak: true, advice: 'Colour appeared in the bowl → the cistern is leaking into the pan. Usually a worn flapper valve — a cheap part. Log a Toilet ticket and assign it.' }
    : { leak: false, advice: 'No colour after 15–20 minutes → cistern holds water. Toilet is fine.' };
}

/** Map a meter-test verdict to AQUASENSE ticket fields. */
export function ticketFromMeterTest(result, spot = 'Yard') {
  const severity = result.verdict; // matches SEVERITIES naming
  const faultType = 'pipe'; // after-meter leak is on the house side
  return {
    faultType,
    severity: ['drip', 'trickle', 'running', 'gushing'].includes(severity) ? severity : 'trickle',
    spot,
    note: 'Found via meter test: ~' + result.leakLPerDay + ' L/day unexplained flow with everything closed.',
  };
}

/**
 * Contractor playbook — what a plumber does physically to pinpoint a hidden leak
 * (the answer to "apa contractor perlu buat secara fizikal").
 */
export const CONTRACTOR_PLAYBOOK = [
  {
    step: 1,
    title: 'Acoustic / sonar listening',
    body: 'A ground microphone or listening rod amplifies the hiss or drip of pressurised water escaping a pipe. The plumber walks the pipe route (meter → kitchen → bathroom) and marks the loudest point.',
    icon: '👂',
  },
  {
    step: 2,
    title: 'Correlation & tracing',
    body: 'For long underground runs, two sensors clamp the pipe at both ends; a correlator times the leak noise to locate the break between them. A tracer wire or pipe locator finds where the pipe actually runs first.',
    icon: '📡',
  },
  {
    step: 3,
    title: 'Moisture & thermal scan',
    body: 'A moisture meter finds damp patches inside walls and floors before they show. A thermal camera shows cold spots where water is escaping and soaking the structure.',
    icon: '🌡️',
  },
  {
    step: 4,
    title: 'Meter timing confirmation',
    body: 'With the main shut, the plumber watches the meter: movement means the leak is BEFORE your shut-off valve (utility side — report to Air Selangor); no movement means it is INSIDE your property (your plumber fixes it).',
    icon: '⏱️',
  },
];

/** Who fixes it — Air Selangor vs plumber (after-meter responsibility line). */
export const RESPONSIBILITY = [
  {
    who: 'Air Selangor (PUSB)',
    when: 'Leak on the road, at the meter, or before it (main/communal pipes)',
    contact: 'Report via Air Selangor app / 1-800-88-5752 / WhatsApp',
    icon: '🏢',
  },
  {
    who: 'Your plumber',
    when: 'Leak after the meter: inside the house, walls, yard, roof tank, cisterns',
    contact: 'Get a SPAN-registered plumber (CIW)',
    icon: '🔧',
  },
];
