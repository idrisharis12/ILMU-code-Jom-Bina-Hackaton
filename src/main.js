import './style.css';
import {
  loadTickets, saveTickets, loadRoster, saveRoster,
  createTicket, setTicketStatus, setTicketOwner,
  STATUSES, STATUS_LABELS, FAULT_TYPES, FAULT_LABELS,
  SEVERITIES, SEVERITY_LABELS, SPOTS,
} from './lib/store.js';
import { litresPerDay, litresWasted, waterScoreboard, isOverdue, needsEscalation, SEVERITY_BASE, TYPE_MULTIPLIER } from './lib/water.js';
import { seedTickets } from './lib/seed.js';
import { billRM, leakCostRM, TARIFF_NAME, MIN_CHARGE, BLOCKS } from './lib/tariff.js';
import { compareBills, meterTest, toiletDyeTest, ticketFromMeterTest, CONTRACTOR_PLAYBOOK, RESPONSIBILITY, MY_BENCHMARKS } from './lib/detective.js';
import { fetchWaterConsumption } from './lib/liveData.js';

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
function fmtRM(n) {
  return 'RM' + (n >= 100 ? Math.round(n) : n.toFixed(2));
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
let detectiveOpen = false;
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
      <button class="btn small ghost" id="btn-detective">🔍 Bill high?</button>
      <button class="btn small ghost" id="btn-settings">⚙️ Roster</button>
      <button class="btn small ghost" id="btn-demo">🌱 Demo</button>
    </div>`;
  $('#btn-settings', top).onclick = openSettings;
  $('#btn-detective', top).onclick = () => { detectiveOpen = true; render(); };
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
    </div>
    <div class="rates-link">🧮 <a href="#" id="rates-link">How we estimate — rates &amp; tariff</a></div>`;
  root.appendChild(s);
  $('#rates-link', s).onclick = (e) => { e.preventDefault(); ratesOpen = true; render(); };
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
  const cost = leakCostRM(litresPerDay(t));
  const wasteLine =
    t.status === 'fixed'
      ? `<span>✅ saved ~${fmtLitres(waste)} ≈ ${fmtRM(leakCostRM(waste / 30) * 30)}</span>`
      : `<span>💧 ~${fmtLitres(waste)} wasted${live}</span> · ~${fmtLitres(litresPerDay(t))}/day ≈ ${fmtRM(cost)}/mo`;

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
      ${t.status === 'fixed'
        ? `✅ ~${fmtLitres(litresWasted(t, now))} saved`
        : `💧 ~${fmtLitres(litresWasted(t, now))} wasted so far · ~${fmtLitres(litresPerDay(t))}/day ≈ ${fmtRM(leakCostRM(litresPerDay(t)))}/mo`}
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
  slot.onclick = openCameraLive;

  async function openCameraLive() {
    if (!navigator.mediaDevices?.getUserMedia) {
      fileInput.click(); // graceful fallback: file picker (mobile cameras anyway)
      return;
    }
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 } },
        audio: false,
      });
    } catch {
      fileInput.click(); // permission denied / no camera → file picker
      return;
    }
    const view = el('div', 'camera-view');
    view.innerHTML = `
      <video autoplay playsinline muted></video>
      <div class="camera-bar">
        <button class="btn ghost" id="cam-cancel">✕ Cancel</button>
        <button class="btn primary" id="cam-shot">📸 Snap</button>
        <label class="btn ghost" style="margin:0">🖼️ Files<input type="file" accept="image/*" id="cam-file" hidden></label>
      </div>`;
    document.body.appendChild(view);
    const video = view.querySelector('video');
    video.srcObject = cameraStream;
    const close = () => {
      cameraStream?.getTracks().forEach((t) => t.stop());
      cameraStream = null;
      view.remove();
    };
    view.querySelector('#cam-cancel').onclick = close;
    view.querySelector('#cam-shot').onclick = async () => {
      const c = document.createElement('canvas');
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0);
      const dataUrl = c.toDataURL('image/jpeg', 0.7);
      close();
      // compress to storage-safe size
      const blob = await (await fetch(dataUrl)).blob();
      pendingPhoto = await compressImage(blob);
      slot.innerHTML = `<img src="${pendingPhoto}" alt="preview">`;
      validate();
    };
    const camFile = view.querySelector('#cam-file');
    camFile.onchange = async () => {
      const f = camFile.files[0];
      if (!f) return;
      close();
      pendingPhoto = await compressImage(f);
      slot.innerHTML = `<img src="${pendingPhoto}" alt="preview">`;
      validate();
    };
  }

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

// ---------- leak detective ----------
function renderDetective(root) {
  const sheet = el('div', 'sheet detective-sheet');
  const inner = el('div', 'sheet-inner');
  inner.innerHTML = `
    <div class="detective-head">
      <h2>🔍 Leak Detective</h2>
      <p class="dsub">Bill naik tapi tak nampak mana bocor? Find a hidden leak in 3 steps — no tools, no plumber yet.</p>
    </div>

    <div class="dstep" id="dstep1">
      <div class="dstep-title">STEP 1 · Compare your last two bills</div>
      <div class="field"><span class="flabel">Last month's usage (m³ — on your Air Selangor bill)</span>
        <input type="number" id="dc-last" inputmode="decimal" min="0" step="0.5" placeholder="e.g. 38">
      </div>
      <div class="field"><span class="flabel">Month before (m³)</span>
        <input type="number" id="dc-prev" inputmode="decimal" min="0" step="0.5" placeholder="e.g. 24">
      </div>
      <div id="dc-bill-verdict" class="dverdict" hidden></div>
    </div>

    <div class="dstep" id="dstep2">
      <div class="dstep-title">STEP 2 · Meter test <span class="dwhy">— Air Selangor's official DIY method</span></div>
      <ol class="dhow">
        <li>Close <b>every</b> tap, the washing machine, and don't flush.</li>
        <li>Keep the <b>main valve OPEN</b> (this is what makes it a leak test).</li>
        <li>Read your meter (use the small red sub-dial / decimal digits).</li>
        <li>Press <b>Start</b>, wait at least 30–60 min, read again.</li>
      </ol>
      <div class="field"><span class="flabel">Meter reading — start (litres)</span>
        <input type="number" id="dc-start" inputmode="numeric" step="1" placeholder="e.g. 45821">
      </div>
      <div class="field"><span class="flabel">Meter reading — end (litres)</span>
        <input type="number" id="dc-end" inputmode="numeric" step="1" placeholder="after waiting…">
      </div>
      <div class="field"><span class="flabel">Minutes waited</span>
        <input type="number" id="dc-mins" inputmode="numeric" min="0" step="1" value="60">
      </div>
      <button class="btn primary" id="dc-run" style="width:100%">⚖️ Run the test</button>
      <div id="dc-meter-verdict" class="dverdict" hidden></div>
    </div>

    <div class="dstep" id="dstep3">
      <div class="dstep-title">STEP 3 (optional) · Toilet dye test</div>
      <p class="dhow-p">Drop food colouring into the cistern. Don't flush. Check the bowl after 15–20 min.</p>
      <div class="chips" id="dc-dye">
        <button class="chip" data-dye="yes">Colour appeared in bowl</button>
        <button class="chip" data-dye="no">Water stayed clear</button>
      </div>
      <div id="dc-dye-verdict" class="dverdict" hidden></div>
    </div>

    <div id="dc-createrow" hidden>
      <button class="btn primary" id="dc-create" style="width:100%">📋 Log this leak as a tracked ticket</button>
    </div>

    <div class="dstep">
      <div class="dstep-title">🧰 What a contractor does physically</div>
      <p class="dhow-p">If the leak hides in a wall or under the floor, this is how plumbers pinpoint it without smashing everything:</p>
      ${CONTRACTOR_PLAYBOOK.map((s) => `
        <div class="playbook">
          <div class="pb-icon">${s.icon}</div>
          <div><b>${s.step}. ${s.title}</b><div class="pb-body">${s.body}</div></div>
        </div>`).join('')}
    </div>

    <div class="dstep">
      <div class="dstep-title">📞 Who fixes it?</div>
      ${RESPONSIBILITY.map((r) => `
        <div class="playbook">
          <div class="pb-icon">${r.icon}</div>
          <div><b>${r.who}</b><div class="pb-body">${r.when}<br><span class="pb-contact">${r.contact}</span></div></div>
        </div>`).join('')}
    </div>

    <div class="dstep">
      <div class="dstep-title">🇲🇾 How Malaysia uses water <span class="dwhy" id="dc-live-src">— live from data.gov.my</span></div>
      <div id="dc-live">
        <div class="pb-body">Loading official SPAN/DOSM figures…</div>
      </div>
    </div>

    <button class="btn ghost" id="dc-close" style="width:100%;margin-top:8px">Close</button>`;

  sheet.appendChild(inner);
  sheet.onclick = (e) => { if (e.target === sheet) { detectiveOpen = false; render(); } };
  $('#dc-close', inner).onclick = () => { detectiveOpen = false; render(); };

  // Step 1 — live verdict on input.
  const lastInp = $('#dc-last', inner);
  const prevInp = $('#dc-prev', inner);
  const billVerdict = $('#dc-bill-verdict', inner);
  const billCheck = () => {
    const last = parseFloat(lastInp.value);
    const prev = parseFloat(prevInp.value);
    if (!(last >= 0 && prev >= 0 && lastInp.value && prevInp.value)) {
      billVerdict.hidden = true;
      return;
    }
    const r = compareBills({ lastM3: last, prevM3: prev });
    const bill = billRM(last);
    billVerdict.hidden = false;
    billVerdict.className = 'dverdict ' + r.verdict;
    billVerdict.innerHTML = `<b>${r.verdict === 'suspicious' ? '🚨' : r.verdict === 'watch' ? '👀' : '✅'} ${r.verdict.toUpperCase()}</b> — ${r.advice}<br>This month's bill estimate: <b>${fmtRM(bill)}</b> (${TARIFF_NAME}).`;
    detectiveResult.bill = { lastM3: last, prevM3: prev, ...r };
  };
  lastInp.oninput = billCheck;
  prevInp.oninput = billCheck;

  // Step 2 — meter test.
  $('#dc-run', inner).onclick = () => {
    const start = parseFloat($('#dc-start', inner).value);
    const end = parseFloat($('#dc-end', inner).value);
    const mins = parseFloat($('#dc-mins', inner).value);
    if (!(start >= 0 && end >= 0 && mins > 0)) {
      toast('Fill start/end readings and minutes');
      return;
    }
    const r = meterTest({ startReading: start, endReading: end, minutes: mins });
    const v = $('#dc-meter-verdict', inner);
    v.hidden = false;
    detectiveResult.meter = r;
    if (r.leakLPerDay === 0) {
      v.className = 'dverdict good';
      v.innerHTML = `<b>✅ CLEAN</b> — the meter didn't move. No leak between the meter and your house. If the bill is still high, the water is being used (or lost before the meter — report to Air Selangor).`;
      $('#dc-createrow', inner).hidden = true;
    } else {
      const cost = leakCostRM(r.leakLPerDay);
      v.className = 'dverdict suspicious';
      v.innerHTML = `<b>🚨 LEAK FOUND</b> — <b>${r.leakLPerDay.toLocaleString()} L/day</b> is escaping with everything closed (≈ ${fmtRM(cost)}/mo on your bill). It's on <b>your side of the meter</b> — a plumber can fix it. 🧰 See "what a contractor does" below, or log it now.`;
      $('#dc-createrow', inner).hidden = false;
    }
  };

  // Step 3 — dye test.
  $('#dc-dye', inner).addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    for (const c of $('#dc-dye', inner).querySelectorAll('.chip')) c.classList.remove('on');
    chip.classList.add('on');
    const r = toiletDyeTest(chip.dataset.dye === 'yes');
    const v = $('#dc-dye-verdict', inner);
    v.hidden = false;
    v.className = 'dverdict ' + (r.leak ? 'suspicious' : 'good');
    v.innerHTML = r.advice;
    detectiveResult.dye = r;
  });

  // Create ticket from meter result.
  $('#dc-create', inner).onclick = () => {
    if (!detectiveResult.meter || detectiveResult.meter.leakLPerDay === 0) return;
    const t = createTicket({
      ...ticketFromMeterTest(detectiveResult.meter),
      owner: roster[0],
    });
    tickets = [t, ...tickets];
    persist();
    detectiveOpen = false;
    detectiveResult = {};
    render();
    toast(`Leak logged — ~${fmtLitres(litresPerDay(t))}/day ≈ ${fmtRM(leakCostRM(litresPerDay(t)))}/mo`);
  };

  // Live data panel.
  fetchWaterConsumption().then((data) => {
    const box = $('#dc-live', inner);
    if (!box) return; // sheet closed
    if (!data) {
      box.innerHTML = `<div class="pb-body">Couldn't reach data.gov.my right now — offline figures: Malaysia ≈ 7,534 ML/day domestic (SPAN/DOSM 2024).</div>`;
      return;
    }
    const my = data.byState['Malaysia'] ?? MY_BENCHMARKS.malaysiaMLD;
    const sel = data.byState['Selangor'] ?? MY_BENCHMARKS.selangorMLD;
    box.innerHTML = `
      <div class="live-row"><span>🇲🇾 Malaysia domestic</span><b>${my.toLocaleString()} ML/day</b></div>
      <div class="live-row"><span>🌊 Selangor domestic</span><b>${sel.toLocaleString()} ML/day</b></div>
      <div class="pb-body" style="margin-top:6px">${MY_BENCHMARKS.note} A single running cistern (${fmtLitres(200)}/day) wastes one person's daily supply in a day.</div>
      <div class="pb-src">Source: ${MY_BENCHMARKS.source} · fetched ${new Date(data.fetchedAt).toLocaleDateString()}${data.year ? ' · data year ' + data.year : ''}</div>`;
    const src = $('#dc-live-src', inner);
    if (src && data.year) src.textContent = `— live from data.gov.my (${data.year})`;
  });

  root.appendChild(sheet);
}

let detectiveResult = {};

// ---------- rate explainer ----------
function renderRates(root) {
  const sheet = el('div', 'sheet');
  const inner = el('div', 'sheet-inner');
  const rows = [];
  for (const [sev, base] of Object.entries(SEVERITY_BASE)) {
    for (const [ty, mult] of Object.entries(TYPE_MULTIPLIER)) {
      if (ty === 'other') continue;
      rows.push({ sev, ty, l: Math.round(base * mult) });
    }
  }
  rows.sort((a, b) => b.l - a.l);
  inner.innerHTML = `
    <h2>🧮 How we estimate</h2>
    <p class="dsub">Waste figures are <b>estimates</b>, not measurements. They come from public utility "find a leak" tables (EPA / Sydney Water class) and are deliberately round.</p>
    <div class="rate-table">
      <div class="rate-row rate-head"><span>Severity × Fault</span><span>Litres/day</span><span>≈ RM/mo</span></div>
      ${rows.map((r) => `<div class="rate-row"><span>${r.sev} × ${r.ty}</span><span>${r.l} L</span><span>${fmtRM(leakCostRM(r.l))}</span></div>`).join('')}
    </div>
    <div class="dstep" style="margin-top:14px">
      <div class="dstep-title">💰 Tariff used for RM figures</div>
      <div class="pb-body">${TARIFF_NAME} — SPAN-approved, eff. 1 Sep 2025:</div>
      <div class="rate-table">
        ${BLOCKS.map((b, i) => `<div class="rate-row"><span>${i === 0 ? 'First 20 m³' : b.limit === 35 ? 'Next 15 m³' : 'Above 35 m³'}${i === 1 ? ' (21–35)' : ''}</span><span>RM${b.rate.toFixed(2)}/m³</span></div>`).join('')}
      </div>
      <div class="pb-body" style="margin-top:6px">Leak water bills at your <b>marginal rate</b> (the tier your next litre falls into, assuming ~20 m³ normal use). Minimum bill ${fmtRM(MIN_CHARGE)}. 1 m³ = 1,000 L.</div>
    </div>
    <button class="btn primary" id="rates-close" style="width:100%;margin-top:10px">Got it</button>`;
  $('#rates-close', inner).onclick = () => { ratesOpen = false; render(); };
  sheet.appendChild(inner);
  sheet.onclick = (e) => { if (e.target === sheet) { ratesOpen = false; render(); } };
  root.appendChild(sheet);
}
let ratesOpen = false;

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
  if (detectiveOpen) renderDetective(app);
  if (ratesOpen) renderRates(app);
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
