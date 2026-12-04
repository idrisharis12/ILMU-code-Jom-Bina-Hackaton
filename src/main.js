import './style.css';
import {
  loadTickets, saveTickets, loadRoster, saveRoster,
  createTicket, setTicketStatus, setTicketOwner,
  STATUSES, STATUS_LABELS, FAULT_TYPES, FAULT_LABELS,
  SEVERITIES, SEVERITY_LABELS, SPOTS,
} from './lib/store.js';
import { litresPerDay, litresWasted, waterScoreboard, isOverdue, needsEscalation } from './lib/water.js';
import { seedTickets } from './lib/seed.js';

// ---------- tiny helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};

const FAULT_ICONS = { tap: '🚰', pipe: '🔧', toilet: '🚽', meter: '📟', other: '❓' };

function fmtLitres(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M L';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k L';
  return n + ' L';
}
function fmtAgo(ts, now = Date.now()) {
  const m = Math.max(1, Math.round((now - ts) / 60000));
  if (m < 60) return m + 'm ago';
  const h = Math.round(m / 60);
  if (h < 48) return h + 'h ago';
  return Math.round(h / 24) + 'd ago';
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function toast(msg) {
  const t = el('div', 'toast', esc(msg));
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// Compress a captured photo to a small JPEG dataURL so localStorage survives.
function compressImage(fileOrBlob, maxW = 720, quality = 0.7) {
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

// ---------- app state ----------
let tickets = [];
let roster = loadRoster();
let detailId = null;      // open detail sheet
let formOpen = false;     // new-report sheet
let cameraStream = null;  // live getUserMedia stream
let pendingPhoto = null;  // dataURL before submit
let settingsOpen = false;
let showFixed = true;

function persist() {
  if (!saveTickets(tickets)) toast('Storage full — photos too large');
}

// ---------- header ----------
function renderHeader(root) {
  const top = el('div', 'top');
  top.innerHTML = `
    <div class="logo">💧</div>
    <div>
      <h1>AQUA<span>SENSE</span></h1>
      <p class="sub">Snap it · Own it · Save every litre</p>
    </div>
    <div class="top-actions">
      <button class="btn small ghost" id="btn-settings">⚙️ Roster</button>
      <button class="btn small ghost" id="btn-demo">🌱 Demo</button>
    </div>`;
  $('#btn-settings', top).onclick = openSettings;
  $('#btn-demo', top).onclick = () => {
    tickets = seedTickets();
    persist();
    render();
    toast('Demo board loaded');
  };
  root.appendChild(top);
}

// ---------- scoreboard ----------
function renderScoreboard(root, now) {
  const { saved, wasting } = waterScoreboard(tickets, now);
  const s = el('div', 'score');
  s.innerHTML = `
    <div class="card saved">
      <div class="label">Litres saved</div>
      <div class="value">${fmtLitres(saved)}</div>
      <div class="hint">banked by fixed leaks</div>
    </div>
    <div class="card wasting">
      <div class="label">Litres being wasted</div>
      <div class="value">${fmtLitres(wasting)}</div>
      <div class="hint">by open leaks, right now</div>
    </div>`;
  root.appendChild(s);
}

// ---------- board ----------
function renderBoard(root, now) {
  const open = tickets.filter((t) => t.status !== 'fixed');
  const fixed = tickets.filter((t) => t.status === 'fixed');
  const board = el('div', 'board');

  const section = (title, list, hideable) => {
    if (hideable && !showFixed) return;
    const ct = el('div', 'col-title', `${title} <span class="count">${list.length}</span>${title === 'Fixed' ? ` · <a href="#" id="toggle-fixed" style="color:var(--ink-dim)">${showFixed ? 'hide' : 'show'}</a>` : ''}`);
    board.appendChild(ct);
    if (title === 'Fixed' && showFixed) {
      const a = $('#toggle-fixed', ct);
      a.onclick = (e) => { e.preventDefault(); showFixed = false; render(); };
    } else if (title === 'Fixed' && !hideable) {
      // not reachable
    }
    for (const t of list) board.appendChild(ticketCard(t, now));
  };

  if (!tickets.length) {
    const empty = el('div', 'empty', `<div class="big">🫗</div>No leaks logged yet.<br>See water dripping somewhere? Hit <b>Report leak</b>.`);
    root.appendChild(empty);
    return;
  }

  const escalateRow = tickets.filter((t) => needsEscalation(t, now));
  if (escalateRow.length) {
    const ct = el('div', 'col-title', `🚨 Escalate — blocked &gt; 3 days <span class="count" style="color:var(--red)">${escalateRow.length}</span>`);
    board.appendChild(ct);
    for (const t of escalateRow) board.appendChild(ticketCard(t, now));
  }

  section('Open', open);
  if (showFixed && fixed.length) section('Fixed', fixed, false);
  if (!showFixed && fixed.length) {
    const ct = el('div', 'col-title', `Fixed <span class="count">${fixed.length}</span> · <a href="#" id="show-fixed-again">show</a>`);
    board.appendChild(ct);
    $('#show-fixed-again', ct).onclick = (e) => { e.preventDefault(); showFixed = true; render(); };
  }

  root.appendChild(board);
}

function ticketCard(t, now) {
  const card = el('div', 'ticket' + (t.status === 'fixed' ? ' saved' : ''));
  const overdue = isOverdue(t, now);
  const escalate = needsEscalation(t, now);

  const thumb = el('div', 'thumb');
  if (t.photo) thumb.innerHTML = `<img src="${t.photo}" alt="leak photo">`;
  else thumb.textContent = FAULT_ICONS[t.faultType] ?? '❓';

  const body = el('div', 'body');
  const badges = [
    `<span class="badge ${t.status}">${STATUS_LABELS[t.status]}</span>`,
    overdue ? `<span class="badge overdue">⏰ 48h+ no move</span>` : '',
    escalate ? `<span class="badge escalate">🚨 Escalate</span>` : '',
  ].filter(Boolean).join(' ');

  const waste = litresWasted(t, now);
  const live = t.status !== 'fixed' ? ' <span class="tick">•</span>' : '';
  const wasteLine =
    t.status === 'fixed'
      ? `<span>✅ saved ~${fmtLitres(waste)}</span>`
      : `<span>💧 ~${fmtLitres(waste)} wasted${live}</span> · ~${fmtLitres(litresPerDay(t))}/day`;

  body.innerHTML = `
    <div class="row1">
      <span class="fault">${FAULT_LABELS[t.faultType]} · ${SEVERITY_LABELS[t.severity]}</span>
      ${badges}
    </div>
    <div class="meta">📍 ${esc(t.spot)} · <span class="owner">${esc(t.owner)}</span> · ${fmtAgo(t.createdAt, now)}</div>
    <div class="waste">${wasteLine}</div>`;

  card.append(thumb, body);
  card.onclick = () => { detailId = t.id; render(); };
  return card;
}

// ---------- detail sheet ----------
function renderDetail(root) {
  const t = tickets.find((x) => x.id === detailId);
  if (!t) return;
  const now = Date.now();
  const sheet = el('div', 'sheet');
  const inner = el('div', 'sheet-inner');

  const photoHtml = t.photo
    ? `<img class="detail-photo" src="${t.photo}" alt="leak photo">`
    : `<div class="detail-photo-empty">${FAULT_ICONS[t.faultType] ?? '❓'}</div>`;

  inner.innerHTML = `
    ${photoHtml}
    <h2 style="margin-top:12px">${FAULT_LABELS[t.faultType]} · ${SEVERITY_LABELS[t.severity]} <span class="badge ${t.status}">${STATUS_LABELS[t.status]}</span></h2>
    <p class="meta" style="color:var(--ink-dim);font-size:13px;margin:0 0 6px">📍 ${esc(t.spot)} · 📅 reported ${fmtAgo(t.createdAt, now)}</p>
    ${t.note ? `<p style="font-size:13.5px;color:var(--ink)">${esc(t.note)}</p>` : ''}
    <div class="field"><span class="flabel">Owner</span>
      <select id="detail-owner">${roster.map((n) => `<option ${n === t.owner ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    </div>
    <div class="field"><span class="flabel">Status</span>
      <div class="status-row">${STATUSES.map((s) => `<button class="btn small ${s === t.status ? 'primary' : ''}" data-status="${s}">${STATUS_LABELS[s]}</button>`).join('')}</div>
    </div>
    <div class="waste" style="font-size:15px;font-weight:800;color:${t.status === 'fixed' ? 'var(--green)' : 'var(--aqua)'}">
      ${t.status === 'fixed' ? `✅ ~${fmtLitres(litresWasted(t, now))} saved` : `💧 ~${fmtLitres(litresWasted(t, now))} wasted so far · ~${fmtLitres(litresPerDay(t))}/day`}
    </div>
    <div class="hist">
      <div class="h-title">History</div>
      ${[...t.history].reverse().map((h) => `<div class="h-item"><span>${new Date(h.at).toLocaleString()}</span><span class="st">${STATUS_LABELS[h.status] ?? h.status}</span><span>· ${esc(h.by)}</span></div>`).join('')}
    </div>
    <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
      <button class="btn primary" id="detail-close" style="flex:1">Close</button>
      <button class="btn danger" id="detail-delete">Delete</button>
    </div>`;

  sheet.appendChild(inner);
  sheet.onclick = (e) => { if (e.target === sheet) { detailId = null; render(); } };
  $('#detail-close', inner).onclick = () => { detailId = null; render(); };
  $('#detail-delete', inner).onclick = () => {
    tickets = tickets.filter((x) => x.id !== t.id);
    detailId = null;
    persist();
    render();
    toast('Ticket deleted');
  };
  $('#detail-owner', inner).onchange = (e) => {
    tickets = setTicketOwner(tickets, t.id, e.target.value);
    persist();
    render();
  };
  for (const b of inner.querySelectorAll('[data-status]')) {
    b.onclick = () => {
      tickets = setTicketStatus(tickets, t.id, b.dataset.status);
      persist();
      render();
      if (b.dataset.status === 'fixed') toast(`Fixed! ~${fmtLitres(litresWasted(tickets.find((x) => x.id === t.id), now))} banked 💧`);
    };
  }
  root.appendChild(sheet);
}

// ---------- new report sheet ----------
function renderForm(root) {
  const sheet = el('div', 'sheet');
  const inner = el('div', 'sheet-inner');
  inner.innerHTML = `
    <h2>📸 Report a leak</h2>
    <div class="field" id="form-photo-slot">
      <div class="photo-slot" id="photo-slot">📷 Take / choose photo</div>
      <input type="file" accept="image/*" capture="environment" id="photo-input" hidden>
    </div>
    <div class="field"><span class="flabel">Fault type</span>
      <div class="chips" id="chips-fault">${FAULT_TYPES.map((f) => `<button class="chip" data-fault="${f}">${FAULT_ICONS[f]} ${FAULT_LABELS[f]}</button>`).join('')}</div>
    </div>
    <div class="field"><span class="flabel">Severity</span>
      <div class="chips" id="chips-sev">${SEVERITIES.map((s) => `<button class="chip" data-sev="${s}">${SEVERITY_LABELS[s]}</button>`).join('')}</div>
    </div>
    <div class="field"><span class="flabel">Spot</span>
      <div class="chips" id="chips-spot">${SPOTS.map((s) => `<button class="chip" data-spot="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    </div>
    <div class="field"><span class="flabel">Assign to</span>
      <select id="form-owner">${roster.map((n) => `<option>${esc(n)}</option>`).join('')}</select>
    </div>
    <div class="field"><span class="flabel">Note (optional)</span>
      <textarea id="form-note" placeholder="e.g. Tap won't close fully, drips all night"></textarea>
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn primary" id="form-submit" style="flex:1" disabled>Create ticket</button>
      <button class="btn ghost" id="form-cancel">Cancel</button>
    </div>`;

  const sel = { faultType: null, severity: null, spot: null };

  const slot = $('#photo-slot', inner);
  const fileInput = $('#photo-input', inner);
  slot.onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const f = fileInput.files[0];
    if (!f) return;
    pendingPhoto = await compressImage(f);
    slot.innerHTML = `<img src="${pendingPhoto}" alt="preview">`;
    validate();
  };

  const chipGroup = (containerId, key, attr) => {
    $(containerId, inner).addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      for (const c of $(containerId, inner).querySelectorAll('.chip')) c.classList.remove('on');
      chip.classList.add('on');
      sel[key] = chip.dataset[attr];
      validate();
    });
  };
  chipGroup('#chips-fault', 'faultType', 'fault');
  chipGroup('#chips-sev', 'severity', 'sev');
  chipGroup('#chips-spot', 'spot', 'spot');

  function validate() {
    $('#form-submit', inner).disabled = !(sel.faultType && sel.severity);
  }

  $('#form-cancel', inner).onclick = closeForm;
  $('#form-submit', inner).onclick = () => {
    const t = createTicket({
      photo: pendingPhoto,
      faultType: sel.faultType,
      severity: sel.severity,
      spot: sel.spot ?? 'Other',
      note: $('#form-note', inner).value.trim(),
      owner: $('#form-owner', inner).value,
    });
    tickets = [t, ...tickets];
    persist();
    closeForm();
    render();
    toast(`Ticket created — ~${fmtLitres(litresPerDay(t))}/day`);
  };

  sheet.appendChild(inner);
  sheet.onclick = (e) => { if (e.target === sheet) closeForm(); };
  root.appendChild(sheet);
}

function closeForm() {
  formOpen = false;
  pendingPhoto = null;
  render();
}

// ---------- settings / roster ----------
function renderSettings(root) {
  const sheet = el('div', 'sheet');
  const inner = el('div', 'sheet-inner');
  inner.innerHTML = `
    <h2>⚙️ Site &amp; roster</h2>
    <p class="meta" style="color:var(--ink-dim);font-size:13px;margin:0 0 12px">Who can be assigned leak fixes at this site.</p>
    <div id="roster-list"></div>
    <div class="roster-row" style="margin-top:10px">
      <input type="text" id="roster-new" placeholder="Add name…">
      <button class="btn small" id="roster-add">Add</button>
    </div>
    <div style="display:flex;gap:8px;margin-top:16px">
      <button class="btn primary" id="roster-done" style="flex:1">Done</button>
    </div>`;

  const list = $('#roster-list', inner);
  const redraw = () => {
    list.innerHTML = '';
    roster.forEach((name, i) => {
      const row = el('div', 'roster-row');
      row.style.marginBottom = '8px';
      const inp = el('input');
      inp.value = name;
      inp.oninput = () => (roster[i] = inp.value);
      const del = el('button', 'btn small danger', '✕');
      del.onclick = () => { roster.splice(i, 1); saveRoster(roster); redraw(); };
      row.append(inp, del);
      list.appendChild(row);
    });
  };
  redraw();

  $('#roster-add', inner).onclick = () => {
    const v = $('#roster-new', inner).value.trim();
    if (!v) return;
    roster.push(v);
    saveRoster(roster);
    $('#roster-new', inner).value = '';
    redraw();
  };
  $('#roster-done', inner).onclick = () => {
    saveRoster(roster);
    settingsOpen = false;
    render();
  };

  sheet.appendChild(inner);
  sheet.onclick = (e) => { if (e.target === sheet) { saveRoster(roster); settingsOpen = false; render(); } };
  root.appendChild(sheet);
}

function openSettings() {
  settingsOpen = true;
  render();
}

// ---------- fab ----------
function renderFab(root) {
  const fab = el('button', 'btn primary fab', '📷 Report leak');
  fab.onclick = () => { formOpen = true; render(); };
  root.appendChild(fab);
}

// ---------- render ----------
let tickTimer = null;

function render() {
  const app = $('#app');
  app.innerHTML = '';
  const now = Date.now();

  renderHeader(app);
  if (tickets.length) renderScoreboard(app, now);
  renderBoard(app, now);
  renderFab(app);
  if (formOpen) renderForm(app);
  if (settingsOpen) renderSettings(app);
  if (detailId) renderDetail(app);

  // live counters — re-render the board every 30s while no sheet is open
  if (tickTimer) clearInterval(tickTimer);
  if (tickets.some((t) => t.status !== 'fixed')) {
    tickTimer = setInterval(() => {
      if (!formOpen && !settingsOpen && !detailId) render();
    }, 30_000);
  }
}

// ---------- boot ----------
tickets = loadTickets();
render();
