import './style.css';
import {
  createTicket, setTicketStatus, setTicketOwner,
  exportSessionPayload, parseSessionPayload,
  STATUSES, FAULT_TYPES, SEVERITIES, SPOTS,
} from './lib/store.js';
import { litresPerDay, litresWasted, isOverdue, needsEscalation } from './lib/water.js';
import { TARIFF_PROFILES, getTariff, billRM, leakCostRM, billBreakdown } from './lib/tariff.js';
import { compareBills, meterTest, toiletDyeTest, ticketFromMeterTest, CONTRACTOR_PLAYBOOK, RESPONSIBILITY, MY_BENCHMARKS } from './lib/detective.js';
import { fetchWaterConsumption } from './lib/liveData.js';
import { loadPortfolio, savePortfolio, getActiveSiteId, setActiveSiteId, createSite, buildPresetTickets } from './lib/sites.js';
import { computeSiteAnalytics, computePortfolioSummary } from './lib/analytics.js';
import { formatWhatsAppWorkOrder, ticketsToCSV, openPrintableAuditReport } from './lib/workOrder.js';
import { loadLang, saveLang, statusLabel, faultLabel, severityLabel, spotLabel } from './lib/i18n.js';
import { ICONS } from './lib/icons.js';

// Register offline-first PWA service worker when supported
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// ---------- helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtL = (n) => (n >= 1_000_000 ? (n / 1_000_000).toFixed(1) + 'M L' : n >= 1_000 ? (n / 1_000).toFixed(1) + 'k L' : Math.round(n) + ' L');
const fmtRM = (n) => 'RM' + (n >= 1000 ? Math.round(n).toLocaleString() : Number(n).toFixed(2));
const fmtAgo = (ts, now = Date.now()) => {
  const m = Math.max(1, Math.round((now - ts) / 60000));
  if (m < 60) return m + 'm ago';
  const h = Math.round(m / 60);
  if (h < 48) return h + 'h ago';
  return Math.round(h / 24) + 'd ago';
};
function toast(msg) {
  const t = el('div', 'toast', esc(msg));
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
function compressImage(fileOrBlob, maxW = 720, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(fileOrBlob);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = reject;
    img.src = url;
  });
}

// ---------- UI labels (EN / BM) ----------
const UI = {
  en: {
    ops: 'Operations', detective: 'Leak Detective', analytics: 'Analytics & ESG', plans: 'Commercial Plans',
    report: 'Report Leak', search: 'Search spot, owner, or note…',
    all: 'All', open: 'Open', overdue: 'Overdue 48h+', blocked: 'Blocked', fixed: 'Fixed',
    savedKpi: 'Litres Banked', activeWasteKpi: 'Active Leak Rate', exposureKpi: 'Monthly Exposure', slaKpi: 'SLA Health',
    dispatchWa: 'Dispatch WhatsApp Work Order', copyWo: 'Copy Work Order',
    exportCsv: 'Export CSV Ledger', printAudit: 'Print ESG Audit PDF', rosterSettings: 'Site & Roster',
    addSite: '+ Add New Facility…',
  },
  bm: {
    ops: 'Operasi', detective: 'Detektif Bocor', analytics: 'Analitik & ESG', plans: 'Pelan Komersial',
    report: 'Lapor Bocor', search: 'Cari lokasi, penjaga, atau nota…',
    all: 'Semua', open: 'Aktif', overdue: 'Lewat 48j+', blocked: 'Tertangguh', fixed: 'Selesai',
    savedKpi: 'Liter Diselamatkan', activeWasteKpi: 'Kadar Bocor Aktif', exposureKpi: 'Pendedahan Bulanan', slaKpi: 'Kesihatan SLA',
    dispatchWa: 'Hantar Arahan Kerja WhatsApp', copyWo: 'Salin Arahan Kerja',
    exportCsv: 'Eksport Lejar CSV', printAudit: 'Cetak Audit ESG PDF', rosterSettings: 'Tapak & Ahli',
    addSite: '+ Tambah Tapak Baharu…',
  },
};
const L = (k) => UI[lang]?.[k] ?? UI.en[k] ?? k;

// ---------- State ----------
let portfolio = loadPortfolio();
let activeSiteId = getActiveSiteId();
if (!portfolio.some((s) => s.id === activeSiteId)) activeSiteId = portfolio[0].id;
let lang = loadLang();
let activeTab = 'board'; // 'board' | 'detective' | 'analytics' | 'plans'
let filterStatus = 'all';
let searchQuery = '';
let selectedId = null;
let mobileDetailOpen = false;
let formOpen = false;
let settingsOpen = false;
let newSiteOpen = false;
let pendingPhoto = null;
let cameraStream = null;
let detectiveState = { last: '', prev: '', start: '', end: '', mins: '60', dye: null, meterResult: null };
let liveWaterCache = null;

function activeSite() {
  return portfolio.find((s) => s.id === activeSiteId) ?? portfolio[0];
}
function persistAll() {
  if (!savePortfolio(portfolio)) toast('Browser storage full — reduce photo size');
}

// ---------- Topbar ----------
function renderTopbar(root) {
  const site = activeSite();
  const bar = el('header', 'topbar');
  bar.innerHTML = `
    <div class="topbar-inner">
      <div class="brand">
        <div class="brand-mark">${ICONS.droplet(18)}</div>
        <div>
          <div class="brand-name">AQUA<span>SENSE</span> <span class="pro-tag">PRO</span></div>
        </div>
      </div>

      <div class="site-select-wrap">
        ${ICONS.building(15)}
        <select id="site-switcher" aria-label="Switch site">
          ${portfolio.map((s) => `<option value="${esc(s.id)}" ${s.id === site.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
          <option value="__new__">${esc(L('addSite'))}</option>
        </select>
      </div>

      <nav class="nav-tabs" aria-label="Workspace views">
        <button class="nav-tab ${activeTab === 'board' ? 'active' : ''}" data-tab="board">${ICONS.board(14)} ${esc(L('ops'))}</button>
        <button class="nav-tab ${activeTab === 'detective' ? 'active' : ''}" data-tab="detective">${ICONS.radar(14)} ${esc(L('detective'))}</button>
        <button class="nav-tab ${activeTab === 'analytics' ? 'active' : ''}" data-tab="analytics">${ICONS.chart(14)} ${esc(L('analytics'))}</button>
        <button class="nav-tab ${activeTab === 'plans' ? 'active' : ''}" data-tab="plans">${ICONS.layers(14)} ${esc(L('plans'))}</button>
      </nav>

      <div class="top-right">
        <button class="btn sm ghost" id="btn-settings">${ICONS.users(14)} <span>${esc(L('rosterSettings'))}</span></button>
        <button class="btn sm ghost" id="btn-lang">${ICONS.globe(14)} ${lang === 'bm' ? 'EN' : 'BM'}</button>
        <button class="btn sm primary" id="btn-report">${ICONS.plus(14)} ${esc(L('report'))}</button>
      </div>
    </div>`;

  $('#site-switcher', bar).onchange = (e) => {
    if (e.target.value === '__new__') {
      newSiteOpen = true;
      render();
      return;
    }
    activeSiteId = e.target.value;
    setActiveSiteId(activeSiteId);
    selectedId = activeSite().tickets[0]?.id ?? null;
    mobileDetailOpen = false;
    render();
    toast(`Switched to ${activeSite().name}`);
  };
  for (const b of bar.querySelectorAll('[data-tab]')) {
    b.onclick = () => { activeTab = b.dataset.tab; render(); };
  }
  $('#btn-lang', bar).onclick = () => { lang = saveLang(lang === 'bm' ? 'en' : 'bm'); render(); };
  $('#btn-settings', bar).onclick = () => { settingsOpen = true; render(); };
  $('#btn-report', bar).onclick = () => { formOpen = true; render(); };
  root.appendChild(bar);
}

// ---------- Telemetry Strip ----------
function renderTelemetry(container, site, stats) {
  const tariff = getTariff(site.tariffId);
  const banner = el('div', 'site-banner');
  banner.innerHTML = `
    <div>
      <h1 class="site-title">${esc(site.name)}</h1>
      <div class="site-meta">
        <span class="pill-tag ${site.plan === 'Facility Pro' ? 'pro' : ''}">${esc(site.plan)} · ${esc(site.category)}</span>
        <span>Tariff: <b style="color:var(--ink)">${esc(tariff.shortName)}</b></span>
        <span>Base usage: <b class="mono" style="color:var(--ink)">${site.baseM3} m³/mo</b></span>
      </div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn sm" id="btn-quick-csv">${ICONS.download(14)} ${esc(L('exportCsv'))}</button>
      <button class="btn sm" id="btn-quick-pdf">${ICONS.printer(14)} ${esc(L('printAudit'))}</button>
    </div>`;

  $('#btn-quick-csv', banner).onclick = () => downloadCSV(site);
  $('#btn-quick-pdf', banner).onclick = () => openPrintableAuditReport(site, stats);
  container.appendChild(banner);

  const strip = el('div', 'kpi-strip');
  strip.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">${esc(L('savedKpi'))} ${ICONS.check(14)}</div>
      <div class="kpi-val green">${fmtL(stats.savedLitres)}</div>
      <div class="kpi-sub">${fmtRM(stats.savedRM)} banked · ${stats.co2SavedKg} kg CO₂e avoided</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">${esc(L('activeWasteKpi'))} ${ICONS.droplet(14)}</div>
      <div class="kpi-val aqua">${fmtL(stats.activeDailyLitres)}/d</div>
      <div class="kpi-sub">${fmtL(stats.wastingLitres)} accrued across ${stats.openCount} open tickets</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">${esc(L('exposureKpi'))} ${ICONS.alert(14)}</div>
      <div class="kpi-val amber">${fmtRM(stats.monthlyLeakExposureRM)}/mo</div>
      <div class="kpi-sub">${fmtRM(stats.annualExposureRM)}/yr annualized leak risk</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">${esc(L('slaKpi'))} ${ICONS.clock(14)}</div>
      <div class="kpi-val ${stats.slaCompliancePct >= 80 ? 'green' : 'amber'}">${stats.slaCompliancePct}%</div>
      <div class="kpi-sub">MTTR ${stats.mttrHours || '—'}h · ${stats.overdueCount} overdue · ${stats.escalatedCount} escalated</div>
    </div>`;
  container.appendChild(strip);
}

// ---------- View 1: Operations Board ----------
function renderOperations(container, site, now) {
  const tickets = site.tickets;
  if (!selectedId || !tickets.some((t) => t.id === selectedId)) {
    selectedId = tickets[0]?.id ?? null;
  }

  const filtered = tickets.filter((t) => {
    if (filterStatus === 'open' && t.status === 'fixed') return false;
    if (filterStatus === 'fixed' && t.status !== 'fixed') return false;
    if (filterStatus === 'overdue' && !isOverdue(t, now)) return false;
    if (filterStatus === 'blocked' && t.status !== 'blocked') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${t.id} ${t.spot} ${t.owner} ${t.note} ${t.faultType} ${t.severity}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const grid = el('div', 'ops-grid');
  const left = el('div');

  const toolbar = el('div', 'toolbar');
  toolbar.innerHTML = `
    <div class="search-box">
      ${ICONS.search(15)}
      <input type="search" id="ops-search" placeholder="${esc(L('search'))}" value="${esc(searchQuery)}">
    </div>
    <div class="filter-pills">
      ${[
        ['all', L('all')],
        ['open', L('open')],
        ['overdue', L('overdue')],
        ['blocked', L('blocked')],
        ['fixed', L('fixed')],
      ].map(([k, lbl]) => `<button class="fpill ${filterStatus === k ? 'on' : ''}" data-f="${k}">${esc(lbl)}</button>`).join('')}
    </div>`;

  $('#ops-search', toolbar).oninput = (e) => { searchQuery = e.target.value; render(); };
  for (const b of toolbar.querySelectorAll('[data-f]')) {
    b.onclick = () => { filterStatus = b.dataset.f; render(); };
  }
  left.appendChild(toolbar);

  const list = el('div', 'ticket-list');
  if (!filtered.length) {
    list.innerHTML = `<div class="panel-box" style="text-align:center;color:var(--ink-dim);padding:34px">No tickets match this filter.</div>`;
  } else {
    for (const t of filtered) {
      const card = el('div', 'ticket' + (t.status === 'fixed' ? ' saved' : '') + (t.id === selectedId ? ' selected' : ''));
      const overdue = isOverdue(t, now);
      const escalate = needsEscalation(t, now);
      const lpd = litresPerDay(t);
      const waste = litresWasted(t, now);
      const rmMo = leakCostRM(lpd, site.baseM3, site.tariffId);

      const badges = [
        `<span class="badge ${t.status}">${esc(statusLabel(t.status, lang))}</span>`,
        overdue ? `<span class="badge overdue">${ICONS.clock(11)} 48h+</span>` : '',
        escalate ? `<span class="badge escalate">${ICONS.alert(11)} Escalate</span>` : '',
      ].filter(Boolean).join('');

      card.innerHTML = `
        <div class="thumb">${t.photo ? `<img src="${t.photo}" alt="leak">` : ICONS.droplet(24)}</div>
        <div style="min-width:0">
          <div class="row1">
            <span class="fault">${esc(faultLabel(t.faultType, lang))} · ${esc(severityLabel(t.severity, lang))}</span>
            ${badges}
          </div>
          <div class="meta">${esc(spotLabel(t.spot, lang))} · <b>${esc(t.owner)}</b> · ${fmtAgo(t.createdAt, now)}</div>
          ${t.note ? `<div class="note-snip">${esc(t.note)}</div>` : ''}
          <div class="waste">
            ${t.status === 'fixed'
              ? `Banked ${fmtL(waste)} saved`
              : `${fmtL(waste)} accrued · ${fmtL(lpd)}/d · ${fmtRM(rmMo)}/mo`}
          </div>
        </div>`;

      card.onclick = () => {
        selectedId = t.id;
        if (window.innerWidth <= 960) mobileDetailOpen = true;
        render();
      };
      list.appendChild(card);
    }
  }
  left.appendChild(list);
  grid.appendChild(left);

  // Desktop sticky inspector rail
  const insp = el('aside', 'inspector');
  const selTicket = tickets.find((t) => t.id === selectedId);
  if (selTicket) {
    renderInspectorContent(insp, selTicket, site, now, false);
  } else {
    insp.innerHTML = `<p style="color:var(--ink-dim);font-size:13px">Select a ticket to inspect status history, reassign owner, or dispatch a WhatsApp plumber work order.</p>`;
  }
  grid.appendChild(insp);
  container.appendChild(grid);
}

function renderInspectorContent(root, t, site, now, isModal) {
  const lpd = litresPerDay(t);
  const rmMo = leakCostRM(lpd, site.baseM3, site.tariffId);
  const wo = formatWhatsAppWorkOrder(t, site, lang);

  root.innerHTML = `
    ${t.photo ? `<img class="inspector-photo" src="${t.photo}" alt="leak">` : ''}
    <h3>${esc(faultLabel(t.faultType, lang))} · ${esc(severityLabel(t.severity, lang))} <span class="badge ${t.status}">${esc(statusLabel(t.status, lang))}</span></h3>
    <div class="site-meta" style="margin-bottom:10px">
      <span class="mono">${esc(t.id)}</span>
      <span>${esc(spotLabel(t.spot, lang))}</span>
      <span>${fmtAgo(t.createdAt, now)}</span>
    </div>
    ${t.note ? `<p style="font-size:13px;line-height:1.5;margin:0 0 12px">${esc(t.note)}</p>` : ''}

    <div class="field">
      <span class="flabel">${lang === 'bm' ? 'Penjaga' : 'Assigned Owner'}</span>
      <select id="insp-owner">${site.roster.map((n) => `<option ${n === t.owner ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    </div>

    <div class="field">
      <span class="flabel">Status</span>
      <div class="status-row">
        ${STATUSES.map((s) => `<button class="btn sm ${s === t.status ? 'primary' : ''}" data-status="${s}">${esc(statusLabel(s, lang))}</button>`).join('')}
      </div>
    </div>

    <div class="kpi-card" style="margin-bottom:12px;padding:10px 12px">
      <div class="kpi-label">${t.status === 'fixed' ? 'Conservation Impact' : 'Live Financial Impact'}</div>
      <div class="mono" style="font-size:14px;font-weight:800;margin-top:4px;color:${t.status === 'fixed' ? '#34d399' : 'var(--aqua)'}">
        ${t.status === 'fixed'
          ? `${fmtL(litresWasted(t, now))} banked`
          : `${fmtL(litresWasted(t, now))} wasted · ${fmtL(lpd)}/d · ${fmtRM(rmMo)}/mo`}
      </div>
    </div>

    <div class="field">
      <span class="flabel">${lang === 'bm' ? 'Arahan Kerja Kontraktor (WhatsApp)' : 'Plumber Dispatch (WhatsApp Work Order)'}</span>
      <div class="wo-box">${esc(wo.text)}</div>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
        <a class="btn sm emerald" href="${wo.url}" target="_blank" rel="noopener" style="flex:1;text-decoration:none">${ICONS.send(13)} ${esc(L('dispatchWa'))}</a>
        <button class="btn sm" id="insp-copy-wo">${ICONS.copy(13)} ${esc(L('copyWo'))}</button>
      </div>
    </div>

    <div class="hist">
      <span class="flabel">${lang === 'bm' ? 'Jejak Audit' : 'Audit Trail'}</span>
      ${[...t.history].reverse().map((h) => `<div class="hist-row"><span>${esc(statusLabel(h.status, lang))} · ${esc(h.by)}</span><span class="mono">${new Date(h.at).toLocaleString()}</span></div>`).join('')}
    </div>

    <div style="display:flex;gap:8px;margin-top:14px">
      ${isModal ? `<button class="btn primary" id="insp-close" style="flex:1">Close</button>` : ''}
      <button class="btn sm danger" id="insp-delete">${ICONS.trash(13)} Delete</button>
    </div>`;

  $('#insp-owner', root).onchange = (e) => {
    site.tickets = setTicketOwner(site.tickets, t.id, e.target.value);
    persistAll();
    render();
  };
  for (const b of root.querySelectorAll('[data-status]')) {
    b.onclick = () => {
      site.tickets = setTicketStatus(site.tickets, t.id, b.dataset.status);
      persistAll();
      render();
      if (b.dataset.status === 'fixed') toast(`Banked ${fmtL(litresWasted(site.tickets.find((x) => x.id === t.id), now))} into Litres Saved`);
    };
  }
  $('#insp-copy-wo', root).onclick = () => {
    navigator.clipboard?.writeText(wo.text).catch(() => {});
    toast('Work order copied to clipboard');
  };
  $('#insp-delete', root).onclick = () => {
    site.tickets = site.tickets.filter((x) => x.id !== t.id);
    mobileDetailOpen = false;
    persistAll();
    render();
    toast('Ticket deleted');
  };
  if (isModal) {
    $('#insp-close', root).onclick = () => { mobileDetailOpen = false; render(); };
  }
}

// ---------- View 2: Multi-Tariff Leak Detective ----------
function renderDetectiveView(container, site) {
  const tariff = getTariff(site.tariffId);
  const wrap = el('div', 'two-col');

  const left = el('div', 'panel-box');
  left.innerHTML = `
    <h2>${ICONS.radar(18)} ${lang === 'bm' ? 'Detektif Kebocoran (Pelbagai Tarif SPAN)' : 'Leak Detective (Multi-State SPAN Tariff)'}</h2>
    <p class="panel-sub">${lang === 'bm' ? 'Bil air naik mendadak tanpa kesan bocor? Sahkan kebocoran tersembunyi dalam 3 langkah.' : 'High water bill with no visible indoor drip? Diagnose hidden leaks in 3 steps and price them in RM.'}</p>

    <div class="field">
      <span class="flabel">Active SPAN Tariff Schedule</span>
      <select id="dc-tariff">
        ${Object.values(TARIFF_PROFILES).map((p) => `<option value="${p.id}" ${p.id === site.tariffId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
      </select>
    </div>

    <div class="two-col" style="gap:10px">
      <div class="field"><span class="flabel">Last month (m³)</span><input type="number" id="dc-last" min="0" step="0.5" placeholder="e.g. 38" value="${esc(detectiveState.last)}"></div>
      <div class="field"><span class="flabel">Previous month (m³)</span><input type="number" id="dc-prev" min="0" step="0.5" placeholder="e.g. 24" value="${esc(detectiveState.prev)}"></div>
    </div>
    <div id="dc-bill-out"></div>

    <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
    <h3>Step 2 · 60-Minute DIY Meter Test (Air Selangor Official)</h3>
    <p class="panel-sub" style="margin-bottom:10px">Shut every tap, keep the main valve OPEN, record meter sub-dial litres before &amp; after waiting.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr 90px;gap:8px">
      <div class="field"><span class="flabel">Start (L)</span><input type="number" id="dc-start" placeholder="45821" value="${esc(detectiveState.start)}"></div>
      <div class="field"><span class="flabel">End (L)</span><input type="number" id="dc-end" placeholder="45824" value="${esc(detectiveState.end)}"></div>
      <div class="field"><span class="flabel">Min</span><input type="number" id="dc-mins" value="${esc(detectiveState.mins)}"></div>
    </div>
    <button class="btn primary" id="dc-run" style="width:100%">Run Meter Diagnosis</button>
    <div id="dc-meter-out"></div>
    <div id="dc-log-row" style="margin-top:10px" hidden>
      <button class="btn emerald" id="dc-log-btn" style="width:100%">${ICONS.plus(14)} Log Hidden Leak as Owned Ticket</button>
    </div>

    <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
    <h3>Step 3 · Toilet Cistern Dye Test</h3>
    <div class="chips" id="dc-dye" style="margin-top:6px">
      <button class="chip ${detectiveState.dye === 'yes' ? 'on' : ''}" data-dye="yes">Colour appeared in bowl</button>
      <button class="chip ${detectiveState.dye === 'no' ? 'on' : ''}" data-dye="no">Water stayed clear</button>
    </div>
    <div id="dc-dye-out"></div>`;

  const right = el('div', 'panel-box');
  right.innerHTML = `
    <h2>${ICONS.wrench(17)} Contractor Detection Playbook &amp; Open Data</h2>
    <p class="panel-sub">Standard non-invasive physical methods used by SPAN-registered plumbers (CIW) when a hidden pipe leak is confirmed.</p>
    ${CONTRACTOR_PLAYBOOK.map((s) => `
      <div style="margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--line)">
        <b style="font-size:13.5px">${s.step}. ${esc(s.title)}</b>
        <div style="font-size:12.5px;color:var(--ink-dim);margin-top:3px;line-height:1.45">${esc(s.body)}</div>
      </div>`).join('')}

    <h3 style="margin-top:14px">Responsibility Boundary</h3>
    ${RESPONSIBILITY.map((r) => `
      <div class="kpi-card" style="margin-bottom:8px;padding:10px 12px">
        <b style="font-size:13px">${esc(r.who)}</b>
        <div style="font-size:12px;color:var(--ink-dim);margin-top:2px">${esc(r.when)}</div>
        <div class="mono" style="font-size:11.5px;color:var(--aqua);margin-top:3px">${esc(r.contact)}</div>
      </div>`).join('')}

    <div class="kpi-card" style="margin-top:12px" id="dc-live-box">
      <div class="kpi-label">Malaysia Domestic Water Demand (data.gov.my)</div>
      <div class="kpi-sub">Loading live SPAN · NRES · DOSM dataset…</div>
    </div>`;

  wrap.append(left, right);
  container.appendChild(wrap);

  const renderBill = () => {
    const last = parseFloat($('#dc-last', left).value);
    const prev = parseFloat($('#dc-prev', left).value);
    const box = $('#dc-bill-out', left);
    if (!(last >= 0 && prev >= 0 && $('#dc-last', left).value && $('#dc-prev', left).value)) {
      box.innerHTML = '';
      return;
    }
    const r = compareBills({ lastM3: last, prevM3: prev });
    const bill = billRM(last, site.tariffId);
    const rows = billBreakdown(last, site.tariffId);
    box.innerHTML = `
      <div class="verdict ${r.verdict}">
        <b>${r.verdict.toUpperCase()}</b> — ${esc(r.advice)}<br>
        Estimated bill: <b class="mono">${fmtRM(bill)}</b> (${esc(tariff.shortName)})
        <div class="mono" style="font-size:11.5px;margin-top:6px;color:var(--ink-dim)">
          ${rows.map((b) => `${b.m3} m³ × RM${b.rate.toFixed(2)} = RM${b.rm.toFixed(2)}`).join(' · ')}
        </div>
      </div>`;
  };

  const renderMeter = () => {
    const r = detectiveState.meterResult;
    const out = $('#dc-meter-out', left);
    const logRow = $('#dc-log-row', left);
    if (!r) { out.innerHTML = ''; logRow.hidden = true; return; }
    if (r.leakLPerDay === 0) {
      out.innerHTML = `<div class="verdict good"><b>CLEAN</b> — Zero meter movement. No leak after the meter.</div>`;
      logRow.hidden = true;
    } else {
      const rm = leakCostRM(r.leakLPerDay, site.baseM3, site.tariffId);
      out.innerHTML = `<div class="verdict suspicious"><b>LEAK FOUND — ${r.leakLPerDay.toLocaleString()} L/day</b> (~<b class="mono">${fmtRM(rm)}/mo</b> at ${esc(tariff.shortName)}). Leak is on your side of the meter.</div>`;
      logRow.hidden = false;
    }
  };

  const renderDye = () => {
    const out = $('#dc-dye-out', left);
    if (!detectiveState.dye) { out.innerHTML = ''; return; }
    const r = toiletDyeTest(detectiveState.dye === 'yes');
    out.innerHTML = `<div class="verdict ${r.leak ? 'suspicious' : 'good'}">${esc(r.advice)}</div>`;
  };

  $('#dc-tariff', left).onchange = (e) => {
    site.tariffId = e.target.value;
    persistAll();
    render();
  };
  $('#dc-last', left).oninput = (e) => { detectiveState.last = e.target.value; renderBill(); };
  $('#dc-prev', left).oninput = (e) => { detectiveState.prev = e.target.value; renderBill(); };
  $('#dc-start', left).oninput = (e) => { detectiveState.start = e.target.value; };
  $('#dc-end', left).oninput = (e) => { detectiveState.end = e.target.value; };
  $('#dc-mins', left).oninput = (e) => { detectiveState.mins = e.target.value; };
  $('#dc-run', left).onclick = () => {
    const s = parseFloat(detectiveState.start);
    const eVal = parseFloat(detectiveState.end);
    const m = parseFloat(detectiveState.mins);
    if (!(s >= 0 && eVal >= 0 && m > 0)) { toast('Enter start/end readings and minutes'); return; }
    detectiveState.meterResult = meterTest({ startReading: s, endReading: eVal, minutes: m });
    renderMeter();
  };
  $('#dc-log-btn', left).onclick = () => {
    if (!detectiveState.meterResult?.leakLPerDay) return;
    const tk = createTicket({ ...ticketFromMeterTest(detectiveState.meterResult), owner: site.roster[0] });
    site.tickets = [tk, ...site.tickets];
    selectedId = tk.id;
    persistAll();
    activeTab = 'board';
    render();
    toast(`Leak logged to ${site.name} (${fmtL(litresPerDay(tk))}/day)`);
  };
  $('#dc-dye', left).addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dye]');
    if (!btn) return;
    detectiveState.dye = btn.dataset.dye;
    for (const c of left.querySelectorAll('#dc-dye .chip')) c.classList.toggle('on', c === btn);
    renderDye();
  });

  renderBill();
  renderMeter();
  renderDye();

  const paintLive = (data) => {
    const box = $('#dc-live-box', right);
    if (!box) return;
    const my = data?.byState?.['Malaysia'] ?? MY_BENCHMARKS.malaysiaMLD;
    const sel = data?.byState?.['Selangor'] ?? MY_BENCHMARKS.selangorMLD;
    box.innerHTML = `
      <div class="kpi-label">Malaysia Domestic Demand · live data.gov.my (${data?.year ?? '2024'})</div>
      <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:13.5px">
        <span>Malaysia</span><b class="mono" style="color:var(--aqua)">${my.toLocaleString()} ML/day</b>
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:4px;font-size:13.5px">
        <span>Selangor</span><b class="mono" style="color:var(--aqua)">${sel.toLocaleString()} ML/day</b>
      </div>
      <div class="kpi-sub" style="margin-top:6px">${esc(MY_BENCHMARKS.note)}</div>`;
  };
  if (liveWaterCache) paintLive(liveWaterCache);
  else fetchWaterConsumption().then((d) => { liveWaterCache = d; paintLive(d); });
}

// ---------- View 3: ESG, ROI & Portfolio Analytics ----------
function renderAnalyticsView(container, site, stats, now) {
  const summary = computePortfolioSummary(portfolio, now);

  const top = el('div', 'panel-box');
  top.style.marginBottom = '16px';
  top.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
      <div>
        <h2>${ICONS.chart(17)} Multi-Site Portfolio Water &amp; ESG Rollup (${summary.siteCount} Sites)</h2>
        <p class="panel-sub" style="margin:0">Cross-property financial exposure, banked conservation savings, and embodied water-treatment carbon avoided (0.34 kg CO₂e/m³).</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn sm" id="an-csv">${ICONS.download(14)} ${esc(L('exportCsv'))}</button>
        <button class="btn sm primary" id="an-pdf">${ICONS.printer(14)} ${esc(L('printAudit'))}</button>
      </div>
    </div>
    <table class="data-table">
      <thead><tr><th>Site</th><th>Category</th><th>Tariff</th><th>Open</th><th>Saved (L)</th><th>Exposure / mo</th><th>SLA</th></tr></thead>
      <tbody>
        ${summary.perSite.map((p) => `
          <tr>
            <td><b>${esc(p.name)}</b></td>
            <td>${esc(p.category)}</td>
            <td style="color:var(--ink-dim)">${esc(getTariff(p.tariffId).shortName)}</td>
            <td class="mono">${p.stats.openCount}</td>
            <td class="mono" style="color:#34d399">${fmtL(p.stats.savedLitres)}</td>
            <td class="mono" style="color:var(--amber)">${fmtRM(p.stats.monthlyLeakExposureRM)}</td>
            <td class="mono">${p.stats.slaCompliancePct}%</td>
          </tr>`).join('')}
      </tbody>
    </table>`;

  $('#an-csv', top).onclick = () => downloadCSV(site);
  $('#an-pdf', top).onclick = () => openPrintableAuditReport(site, stats, now);
  container.appendChild(top);

  const split = el('div', 'two-col');
  const maxSpot = Math.max(1, ...stats.bySpot.map((x) => x.litres));
  const maxFault = Math.max(1, ...stats.byFault.map((x) => x.litres));

  const spotBox = el('div', 'panel-box');
  spotBox.innerHTML = `
    <h3>Water Volume by Zone (${esc(site.name)})</h3>
    <p class="panel-sub">Highest-impact maintenance zones across open and resolved leaks.</p>
    ${stats.bySpot.map((r) => `
      <div class="bar-row">
        <div class="bar-head"><span>${esc(spotLabel(r.label, lang))}</span><b class="mono">${fmtL(r.litres)}</b></div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.max(6, Math.round((r.litres / maxSpot) * 100))}%"></div></div>
      </div>`).join('')}`;

  const faultBox = el('div', 'panel-box');
  faultBox.innerHTML = `
    <h3>Water Volume by Fault Category</h3>
    <p class="panel-sub">Pinpoints recurring hardware failures (flappers, washers, risers) for bulk procurement.</p>
    ${stats.byFault.map((r) => `
      <div class="bar-row">
        <div class="bar-head"><span>${esc(faultLabel(r.label, lang))}</span><b class="mono">${fmtL(r.litres)}</b></div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.max(6, Math.round((r.litres / maxFault) * 100))}%;background:#34d399"></div></div>
      </div>`).join('')}
    <div class="kpi-card" style="margin-top:14px">
      <div class="kpi-label">Household-Days Equivalent Conserved (SPAN 201 L/person/day)</div>
      <div class="kpi-val green" style="font-size:20px">${stats.householdDaysSaved} person-days · ${stats.co2SavedKg} kg CO₂e</div>
    </div>`;

  split.append(spotBox, faultBox);
  container.appendChild(split);
}

// ---------- View 4: Commercial Plans & Licensing ----------
function renderPlansView(container) {
  const box = el('div', 'panel-box');
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
      <div>
        <h2>${ICONS.layers(17)} AQUASENSE Commercial Licensing &amp; Rollout Plans</h2>
        <p class="panel-sub" style="margin:0">Built for Malaysian households, hostels, F&amp;B operators, JMB strata condos, and campus facilities.</p>
      </div>
      <span class="pill-tag pro">ILMUcode Evaluation Mode · All Pro Features Unlocked</span>
    </div>

    <div class="plans-grid">
      <div class="plan-card">
        <span class="pill-tag">B2C Household</span>
        <h3 style="margin:4px 0 0">Home</h3>
        <div class="plan-price">RM0 <span>/ forever</span></div>
        <ul class="plan-list">
          <li>1 residential site (e.g. Rumah Umi)</li>
          <li>Leak Detective (Air Selangor &amp; state domestic tariffs)</li>
          <li>10-second photo intake &amp; BM / EN toggle</li>
          <li>Offline PWA &amp; portable JSON backup</li>
        </ul>
        <button class="btn" id="plan-home">Active on Rumah Umi</button>
      </div>

      <div class="plan-card featured">
        <span class="pill-tag pro">Most Popular · SME &amp; Facilities</span>
        <h3 style="margin:4px 0 0">Facility Pro</h3>
        <div class="plan-price">RM49 <span>/ site / month</span></div>
        <ul class="plan-list">
          <li>Commercial SPAN non-domestic tariffs (RM2.95–3.23/m³)</li>
          <li>One-tap WhatsApp SPAN Plumber Work-Order Dispatch</li>
          <li>48h SLA &amp; 3-day escalation alerts + MTTR tracking</li>
          <li>Printable PDF ESG Water Audit &amp; CSV ledger export</li>
        </ul>
        <button class="btn primary" id="plan-pro">Explore Hostel Pro Demo</button>
      </div>

      <div class="plan-card">
        <span class="pill-tag">Multi-Building · Campus / JMB</span>
        <h3 style="margin:4px 0 0">Enterprise Portfolio</h3>
        <div class="plan-price">RM299 <span>/ org / month</span></div>
        <ul class="plan-list">
          <li>Unlimited buildings, blocks, &amp; retail outlets</li>
          <li>Cross-site Executive Water Loss &amp; CO₂e Rollup</li>
          <li>Custom SLA rules &amp; SPAN contractor roster SLA</li>
          <li>Dedicated onboarding &amp; ERP/CMMS webhook export</li>
        </ul>
        <button class="btn" id="plan-ent">Open Portfolio Analytics</button>
      </div>
    </div>`;

  $('#plan-home', box).onclick = () => { activeSiteId = 'umi-home'; setActiveSiteId(activeSiteId); activeTab = 'board'; render(); };
  $('#plan-pro', box).onclick = () => { activeSiteId = 'kolej-b'; setActiveSiteId(activeSiteId); activeTab = 'board'; render(); };
  $('#plan-ent', box).onclick = () => { activeTab = 'analytics'; render(); };
  container.appendChild(box);
}

// ---------- Report Leak Modal ----------
function renderReportModal(root, site) {
  const sheet = el('div', 'sheet');
  const inner = el('div', 'sheet-inner');
  inner.innerHTML = `
    <h2 style="margin:0 0 12px">${ICONS.camera(17)} ${esc(L('report'))} — ${esc(site.name)}</h2>
    <div class="field">
      <div class="photo-slot" id="photo-slot">${ICONS.camera(18)} Tap to capture photo or choose file</div>
      <input type="file" accept="image/*" capture="environment" id="photo-input" hidden>
    </div>
    <div class="field"><span class="flabel">Fault type</span>
      <div class="chips" id="chips-fault">${FAULT_TYPES.map((f) => `<button class="chip" data-fault="${f}">${esc(faultLabel(f, lang))}</button>`).join('')}</div>
    </div>
    <div class="field"><span class="flabel">Severity</span>
      <div class="chips" id="chips-sev">${SEVERITIES.map((s) => `<button class="chip" data-sev="${s}">${esc(severityLabel(s, lang))}</button>`).join('')}</div>
    </div>
    <div class="field"><span class="flabel">Zone</span>
      <div class="chips" id="chips-spot">${SPOTS.map((s) => `<button class="chip" data-spot="${esc(s)}">${esc(spotLabel(s, lang))}</button>`).join('')}</div>
    </div>
    <div class="field"><span class="flabel">Assign to</span>
      <select id="form-owner">${site.roster.map((n) => `<option>${esc(n)}</option>`).join('')}</select>
    </div>
    <div class="field"><span class="flabel">Note</span>
      <textarea id="form-note" placeholder="e.g. Cistern flapper leaking continuously"></textarea>
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn primary" id="form-submit" style="flex:1" disabled>Create Ticket</button>
      <button class="btn ghost" id="form-cancel">Cancel</button>
    </div>`;

  const sel = { faultType: null, severity: null, spot: null };
  const slot = $('#photo-slot', inner);
  const fileInput = $('#photo-input', inner);

  slot.onclick = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { fileInput.click(); return; }
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch { fileInput.click(); return; }
    const view = el('div', 'camera-view');
    view.innerHTML = `<video autoplay playsinline muted></video><div class="camera-bar"><button class="btn ghost" id="cam-cancel">Cancel</button><button class="btn primary" id="cam-shot">Capture</button></div>`;
    document.body.appendChild(view);
    const v = $('video', view);
    v.srcObject = cameraStream;
    const stop = () => { cameraStream?.getTracks().forEach((tr) => tr.stop()); cameraStream = null; view.remove(); };
    $('#cam-cancel', view).onclick = stop;
    $('#cam-shot', view).onclick = async () => {
      const c = document.createElement('canvas');
      c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      stop();
      const blob = await (await fetch(c.toDataURL('image/jpeg', 0.72))).blob();
      pendingPhoto = await compressImage(blob);
      slot.innerHTML = `<img src="${pendingPhoto}" alt="preview">`;
    };
  };
  fileInput.onchange = async () => {
    const f = fileInput.files[0];
    if (!f) return;
    pendingPhoto = await compressImage(f);
    slot.innerHTML = `<img src="${pendingPhoto}" alt="preview">`;
  };

  const bindChips = (id, key, attr) => {
    $(id, inner).onclick = (e) => {
      const c = e.target.closest('.chip');
      if (!c) return;
      for (const x of $(id, inner).querySelectorAll('.chip')) x.classList.remove('on');
      c.classList.add('on');
      sel[key] = c.dataset[attr];
      $('#form-submit', inner).disabled = !(sel.faultType && sel.severity);
    };
  };
  bindChips('#chips-fault', 'faultType', 'fault');
  bindChips('#chips-sev', 'severity', 'sev');
  bindChips('#chips-spot', 'spot', 'spot');

  $('#form-cancel', inner).onclick = () => { formOpen = false; pendingPhoto = null; render(); };
  $('#form-submit', inner).onclick = () => {
    const t = createTicket({
      photo: pendingPhoto,
      faultType: sel.faultType,
      severity: sel.severity,
      spot: sel.spot ?? 'Other',
      note: $('#form-note', inner).value.trim(),
      owner: $('#form-owner', inner).value,
    });
    site.tickets = [t, ...site.tickets];
    selectedId = t.id;
    persistAll();
    formOpen = false;
    pendingPhoto = null;
    activeTab = 'board';
    render();
    toast(`Ticket created — ${fmtL(litresPerDay(t))}/day`);
  };
  sheet.appendChild(inner);
  sheet.onclick = (e) => { if (e.target === sheet) { formOpen = false; pendingPhoto = null; render(); } };
  root.appendChild(sheet);
}

// ---------- Site & Roster Settings Modal ----------
function renderSettingsModal(root, site) {
  const sheet = el('div', 'sheet');
  const inner = el('div', 'sheet-inner');
  inner.innerHTML = `
    <h2 style="margin:0 0 12px">${ICONS.users(17)} ${esc(L('rosterSettings'))} — ${esc(site.name)}</h2>
    <div class="field">
      <span class="flabel">SPAN Tariff Schedule</span>
      <select id="set-tariff">${Object.values(TARIFF_PROFILES).map((p) => `<option value="${p.id}" ${p.id === site.tariffId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
    </div>
    <div class="field">
      <span class="flabel">Typical Monthly Usage (m³)</span>
      <input type="number" id="set-base" value="${site.baseM3}" min="1">
    </div>
    <div class="field">
      <span class="flabel">Assigned Roster</span>
      <div id="roster-list"></div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <input type="text" id="roster-new" placeholder="Add technician or family member…">
        <button class="btn sm" id="roster-add">Add</button>
      </div>
    </div>
    <div class="kpi-card" style="margin:14px 0">
      <div class="kpi-label">Portable Session Sync (JSON Backup)</div>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
        <button class="btn sm" id="btn-export-json" style="flex:1">${ICONS.download(13)} Export JSON</button>
        <label class="btn sm" style="flex:1;margin:0">${ICONS.upload(13)} Import JSON<input type="file" accept="application/json,.json" id="input-import-json" hidden></label>
        <button class="btn sm ghost" id="btn-reset-preset">Reset Sample</button>
      </div>
    </div>
    <button class="btn primary" id="set-done" style="width:100%">Save &amp; Close</button>`;

  const redraw = () => {
    const box = $('#roster-list', inner);
    box.innerHTML = '';
    site.roster.forEach((name, i) => {
      const row = el('div');
      row.style.cssText = 'display:flex;gap:8px;margin-bottom:6px';
      const inp = el('input');
      inp.type = 'text';
      inp.value = name;
      inp.oninput = () => (site.roster[i] = inp.value);
      const del = el('button', 'btn sm danger', '×');
      del.onclick = () => { site.roster.splice(i, 1); persistAll(); redraw(); };
      row.append(inp, del);
      box.appendChild(row);
    });
  };
  redraw();

  $('#set-tariff', inner).onchange = (e) => { site.tariffId = e.target.value; persistAll(); };
  $('#set-base', inner).oninput = (e) => { const v = parseFloat(e.target.value); if (v > 0) { site.baseM3 = v; persistAll(); } };
  $('#roster-add', inner).onclick = () => {
    const v = $('#roster-new', inner).value.trim();
    if (!v) return;
    site.roster.push(v);
    $('#roster-new', inner).value = '';
    persistAll();
    redraw();
  };
  $('#btn-export-json', inner).onclick = () => {
    const payload = exportSessionPayload(site.tickets, site.roster, { site: site.name, tariffId: site.tariffId });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${site.id}-session.json`; a.click();
    URL.revokeObjectURL(url);
    toast('Session JSON exported');
  };
  $('#input-import-json', inner).onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = parseSessionPayload(await file.text());
    if (!res.ok) { toast(res.error); return; }
    site.tickets = res.tickets;
    if (res.roster.length) site.roster = res.roster;
    persistAll();
    settingsOpen = false;
    render();
    toast(`Imported ${site.tickets.length} tickets`);
  };
  $('#btn-reset-preset', inner).onclick = () => {
    site.tickets = buildPresetTickets(site.id);
    persistAll();
    settingsOpen = false;
    render();
    toast('Site sample data restored');
  };
  $('#set-done', inner).onclick = () => { persistAll(); settingsOpen = false; render(); };
  sheet.appendChild(inner);
  sheet.onclick = (e) => { if (e.target === sheet) { persistAll(); settingsOpen = false; render(); } };
  root.appendChild(sheet);
}

// ---------- Add New Site Modal ----------
function renderNewSiteModal(root) {
  const sheet = el('div', 'sheet');
  const inner = el('div', 'sheet-inner');
  inner.innerHTML = `
    <h2 style="margin:0 0 12px">${ICONS.building(17)} Add New Property / Facility</h2>
    <div class="field"><span class="flabel">Facility Name</span><input type="text" id="ns-name" placeholder="e.g. Surau Al-Ikhlas · Kajang"></div>
    <div class="field"><span class="flabel">Category</span>
      <select id="ns-cat"><option>Residential</option><option>Campus Hostel</option><option>Commercial F&amp;B</option><option>Strata / JMB Condo</option><option>Community / Surau</option></select>
    </div>
    <div class="field"><span class="flabel">SPAN Tariff Schedule</span>
      <select id="ns-tariff">${Object.values(TARIFF_PROFILES).map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
    </div>
    <div class="field"><span class="flabel">Typical Monthly Usage (m³)</span><input type="number" id="ns-base" value="80" min="1"></div>
    <div style="display:flex;gap:8px">
      <button class="btn primary" id="ns-create" style="flex:1">Create Facility</button>
      <button class="btn ghost" id="ns-cancel">Cancel</button>
    </div>`;
  $('#ns-cancel', inner).onclick = () => { newSiteOpen = false; render(); };
  $('#ns-create', inner).onclick = () => {
    const name = $('#ns-name', inner).value.trim();
    if (!name) { toast('Enter a facility name'); return; }
    const s = createSite({
      name,
      category: $('#ns-cat', inner).value,
      tariffId: $('#ns-tariff', inner).value,
      baseM3: parseFloat($('#ns-base', inner).value) || 40,
    });
    portfolio.push(s);
    activeSiteId = s.id;
    setActiveSiteId(activeSiteId);
    persistAll();
    newSiteOpen = false;
    activeTab = 'board';
    render();
    toast(`Created ${s.name}`);
  };
  sheet.appendChild(inner);
  sheet.onclick = (e) => { if (e.target === sheet) { newSiteOpen = false; render(); } };
  root.appendChild(sheet);
}

function downloadCSV(site) {
  const csv = ticketsToCSV(site.tickets, site);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `${site.id}-audit-ledger.csv`; a.click();
  URL.revokeObjectURL(url);
  toast('CSV ledger exported');
}

// ---------- Mobile Bottom Nav ----------
function renderMobileNav(root) {
  const nav = el('nav', 'mobile-nav');
  nav.innerHTML = `
    <button class="${activeTab === 'board' ? 'active' : ''}" data-mt="board">${ICONS.board(17)}<span>${esc(L('ops'))}</span></button>
    <button class="${activeTab === 'detective' ? 'active' : ''}" data-mt="detective">${ICONS.radar(17)}<span>${esc(L('detective'))}</span></button>
    <button class="${activeTab === 'analytics' ? 'active' : ''}" data-mt="analytics">${ICONS.chart(17)}<span>${esc(L('analytics'))}</span></button>
    <button class="${activeTab === 'plans' ? 'active' : ''}" data-mt="plans">${ICONS.layers(17)}<span>${esc(L('plans'))}</span></button>`;
  for (const b of nav.querySelectorAll('[data-mt]')) {
    b.onclick = () => { activeTab = b.dataset.mt; render(); };
  }
  root.appendChild(nav);
}

// ---------- Main Render ----------
let tickTimer = null;
function render() {
  const app = $('#app');
  app.innerHTML = '';
  const now = Date.now();
  const site = activeSite();
  const stats = computeSiteAnalytics(site.tickets, site.tariffId, site.baseM3, now);

  renderTopbar(app);

  const container = el('main', 'container');
  renderTelemetry(container, site, stats);

  if (activeTab === 'board') renderOperations(container, site, now);
  else if (activeTab === 'detective') renderDetectiveView(container, site);
  else if (activeTab === 'analytics') renderAnalyticsView(container, site, stats, now);
  else if (activeTab === 'plans') renderPlansView(container);

  app.appendChild(container);
  renderMobileNav(app);

  if (mobileDetailOpen && selectedId) {
    const tk = site.tickets.find((x) => x.id === selectedId);
    if (tk) {
      const sheet = el('div', 'sheet');
      const inner = el('div', 'sheet-inner');
      renderInspectorContent(inner, tk, site, now, true);
      sheet.appendChild(inner);
      sheet.onclick = (e) => { if (e.target === sheet) { mobileDetailOpen = false; render(); } };
      app.appendChild(sheet);
    }
  }
  if (formOpen) renderReportModal(app, site);
  if (settingsOpen) renderSettingsModal(app, site);
  if (newSiteOpen) renderNewSiteModal(app);

  if (tickTimer) clearInterval(tickTimer);
  if (site.tickets.some((t) => t.status !== 'fixed')) {
    tickTimer = setInterval(() => {
      if (!formOpen && !settingsOpen && !newSiteOpen && !mobileDetailOpen && activeTab === 'board') render();
    }, 30_000);
  }
}

// ---------- Boot & URL Deep-Links ----------
const params = new URLSearchParams(window.location.search);
if (params.get('lang') === 'bm' || params.get('lang') === 'en') lang = saveLang(params.get('lang'));
if (params.get('case') === 'umi' || params.get('site') === 'umi-home') {
  activeSiteId = 'umi-home';
  setActiveSiteId(activeSiteId);
} else if (params.get('site') && portfolio.some((s) => s.id === params.get('site'))) {
  activeSiteId = params.get('site');
  setActiveSiteId(activeSiteId);
}
if (params.get('view') === 'detective' || params.get('tab') === 'detective') activeTab = 'detective';
else if (params.get('tab') === 'analytics') activeTab = 'analytics';
else if (params.get('tab') === 'plans') activeTab = 'plans';

if (params.get('last')) detectiveState.last = params.get('last');
if (params.get('prev')) detectiveState.prev = params.get('prev');
if (params.get('start')) detectiveState.start = params.get('start');
if (params.get('end')) detectiveState.end = params.get('end');
if (params.get('mins')) detectiveState.mins = params.get('mins');
if (params.get('start') && params.get('end')) {
  detectiveState.meterResult = meterTest({
    startReading: parseFloat(detectiveState.start),
    endReading: parseFloat(detectiveState.end),
    minutes: parseFloat(detectiveState.mins || '60'),
  });
}
if (params.get('dye') === 'yes' || params.get('dye') === 'no') detectiveState.dye = params.get('dye');

if (params.get('detail') === 'fixed') {
  const fx = activeSite().tickets.find((t) => t.status === 'fixed');
  if (fx) {
    selectedId = fx.id;
    mobileDetailOpen = true;
  }
}

render();
