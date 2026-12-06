// Commercial plumber dispatch (WhatsApp Work Order), CSV ledger export, and printable ESG Audit Report.

import { litresPerDay, litresWasted } from './water.js';
import { leakCostRM, getTariff } from './tariff.js';
import { faultLabel, severityLabel, spotLabel, statusLabel } from './i18n.js';

export function formatWhatsAppWorkOrder(ticket, site, lang = 'en') {
  const tariffId = site?.tariffId ?? 'air_selangor_dom';
  const baseM3 = site?.baseM3 ?? 20;
  const lpd = litresPerDay(ticket);
  const rmMo = leakCostRM(lpd, baseM3, tariffId).toFixed(2);
  const tariff = getTariff(tariffId);

  const lines = lang === 'bm'
    ? [
        `*ARAHAN KERJA AQUASENSE* [${ticket.id}]`,
        `Lokasi Tapak: ${site?.name ?? 'AQUASENSE Site'}`,
        `Kerosakan: ${faultLabel(ticket.faultType, 'bm')} · ${severityLabel(ticket.severity, 'bm')}`,
        `Ruang: ${spotLabel(ticket.spot, 'bm')}`,
        `Status: ${statusLabel(ticket.status, 'bm')} | Penjaga: ${ticket.owner}`,
        `Anggaran Kebocoran: ~${lpd} L/hari (~RM${rmMo}/bln · ${tariff.shortName})`,
        ticket.note ? `Nota: ${ticket.note}` : null,
        `Dihantar melalui AQUASENSE Pro`,
      ]
    : [
        `*AQUASENSE WORK ORDER* [${ticket.id}]`,
        `Site: ${site?.name ?? 'AQUASENSE Site'}`,
        `Fault: ${faultLabel(ticket.faultType, 'en')} · ${severityLabel(ticket.severity, 'en')}`,
        `Zone: ${spotLabel(ticket.spot, 'en')}`,
        `Status: ${statusLabel(ticket.status, 'en')} | Owner: ${ticket.owner}`,
        `Est. Loss: ~${lpd} L/day (~RM${rmMo}/mo · ${tariff.shortName})`,
        ticket.note ? `Note: ${ticket.note}` : null,
        `Dispatched via AQUASENSE Commercial`,
      ];

  const text = lines.filter(Boolean).join('\n');
  return {
    text,
    url: 'https://wa.me/?text=' + encodeURIComponent(text),
  };
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function ticketsToCSV(tickets, site, now = Date.now()) {
  const tariffId = site?.tariffId ?? 'air_selangor_dom';
  const baseM3 = site?.baseM3 ?? 20;
  const header = [
    'ticket_id', 'site', 'status', 'fault_type', 'severity', 'spot', 'owner',
    'est_litres_per_day', 'litres_accounted', 'est_monthly_rm', 'created_at', 'fixed_at', 'note',
  ];
  const rows = tickets.map((t) => {
    const lpd = litresPerDay(t);
    const vol = litresWasted(t, now);
    const rm = leakCostRM(lpd, baseM3, tariffId).toFixed(2);
    return [
      t.id,
      site?.name ?? 'Site',
      t.status,
      t.faultType,
      t.severity,
      t.spot,
      t.owner,
      lpd,
      vol,
      rm,
      new Date(t.createdAt).toISOString(),
      t.fixedAt ? new Date(t.fixedAt).toISOString() : '',
      t.note || '',
    ].map(csvCell).join(',');
  });
  return [header.join(','), ...rows].join('\n') + '\n';
}

export function openPrintableAuditReport(site, analytics, now = Date.now()) {
  const tariff = getTariff(site.tariffId);
  const rowsHtml = (site.tickets || [])
    .map((t) => {
      const lpd = litresPerDay(t);
      const rm = leakCostRM(lpd, site.baseM3, site.tariffId).toFixed(2);
      return `<tr>
        <td><code>${t.id}</code></td>
        <td>${t.faultType} · ${t.severity}</td>
        <td>${t.spot}</td>
        <td>${t.owner}</td>
        <td>${t.status.toUpperCase()}</td>
        <td style="text-align:right">${lpd} L/d</td>
        <td style="text-align:right">RM ${rm}</td>
      </tr>`;
    })
    .join('');

  const html = `<!doctype html>
  <html><head><meta charset="utf-8"><title>AQUASENSE ESG Water Audit — ${site.name}</title>
  <style>
    body{font-family:system-ui,sans-serif;color:#0f172a;padding:32px;max-width:900px;margin:0 auto}
    h1{margin:0 0 4px;font-size:22px} .sub{color:#475569;font-size:13px;margin-bottom:20px}
    .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:22px}
    .kpi{border:1px solid #cbd5e1;border-radius:8px;padding:12px}
    .kpi b{display:block;font-size:20px;margin-top:4px}
    table{width:100%;border-collapse:collapse;font-size:12.5px}
    th,td{border-bottom:1px solid #e2e8f0;padding:8px 6px;text-align:left}
    th{background:#f8fafc;text-transform:uppercase;font-size:11px;color:#475569}
    .foot{margin-top:28px;font-size:11.5px;color:#64748b;display:flex;justify-content:space-between}
  </style></head><body>
    <h1>AQUASENSE · Water Conservation &amp; Facilities Audit Report</h1>
    <div class="sub">Site: <b>${site.name}</b> (${site.category}) · Tariff: ${tariff.name} · Generated ${new Date(now).toLocaleString()}</div>
    <div class="kpis">
      <div class="kpi">Litres Saved<b>${analytics.savedLitres.toLocaleString()} L</b></div>
      <div class="kpi">Active Exposure<b>RM ${analytics.monthlyLeakExposureRM.toFixed(2)}/mo</b></div>
      <div class="kpi">SLA Compliance<b>${analytics.slaCompliancePct}%</b></div>
      <div class="kpi">CO₂e Avoided<b>${analytics.co2SavedKg} kg</b></div>
    </div>
    <table>
      <thead><tr><th>ID</th><th>Fault</th><th>Zone</th><th>Owner</th><th>Status</th><th style="text-align:right">Est. Rate</th><th style="text-align:right">Est. Cost/mo</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="foot">
      <span>Prepared by AQUASENSE Commercial Edition (SPAN-tariff estimates)</span>
      <span>Facilities Sign-off: _______________________</span>
    </div>
    <script>window.onload = () => window.print();</script>
  </body></html>`;

  const w = window.open('', '_blank', 'width=960,height=720');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
    return true;
  }
  return false;
}
