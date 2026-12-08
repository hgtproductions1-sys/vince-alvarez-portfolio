#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { getTestLead, renderOutreachEmail } from './email-template.mjs';

const ROOT_DIR = process.cwd();
const LEADS_JSON = path.join(ROOT_DIR, 'outreach', 'leads-100.json');
const DEFAULT_OUT =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/bd2dedb9-0d0f-459f-85c0-96f4c287ecbe/outreach-campaign-preview.html';

export function buildPreviewArtifactHtml(outPath = DEFAULT_OUT) {
  if (!fs.existsSync(LEADS_JSON)) {
    throw new Error(`Missing ${LEADS_JSON}`);
  }
  const leads = JSON.parse(fs.readFileSync(LEADS_JSON, 'utf8'));
  const testLead = getTestLead('caalnr13@gmail.com');

  const records = [testLead, ...leads].map((lead) => {
    const rendered = renderOutreachEmail(lead);
    const bytes = Buffer.byteLength(rendered.html, 'utf8');
    return {
      id: lead.id,
      businessName: lead.businessName,
      category: lead.category,
      location: lead.location,
      email: lead.email,
      currentWebsite: lead.currentWebsite || null,
      sourceUrl: lead.sourceUrl,
      auditStatus: lead.auditStatus,
      customReason: lead.customReason,
      matchedConceptUrl: lead.matchedConceptUrl,
      matchedConceptLabel: lead.matchedConceptLabel,
      subject: rendered.subject,
      preheader: rendered.preheader,
      html: rendered.html,
      text: rendered.text,
      bytes,
    };
  });

  const maxKb = (Math.max(...records.map((r) => r.bytes)) / 1024).toFixed(2);
  const breakdown = leads.reduce((acc, l) => {
    acc[l.auditStatus] = (acc[l.auditStatus] || 0) + 1;
    return acc;
  }, {});

  const safeJson = JSON.stringify(records).replace(/<\/script/gi, '<\\/script');
  const safeBreakdown = JSON.stringify(breakdown).replace(/<\/script/gi, '<\\/script');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Vince Alvarez // Sci-Fi Outreach Preview &amp; ${leads.length} Verified Leads</title>
<style>
  :root {
    --bg: #04060b;
    --card: #0b101a;
    --panel: #151e2e;
    --border: #243247;
    --cyan: #38bdf8;
    --cyan-soft: #7dd3fc;
    --amber: #f59e0b;
    --green: #34d399;
    --text: #f4f7fb;
    --muted: #94a3b8;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: radial-gradient(circle at 18% 0%, #0d1a2e 0%, var(--bg) 52%);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    min-height: 100vh;
  }
  .mono { font-family: ui-monospace, 'SFMono-Regular', Menlo, Monaco, Consolas, monospace; }
  header {
    border-bottom: 1px solid var(--border);
    background: rgba(8, 13, 22, 0.92);
    backdrop-filter: blur(10px);
    position: sticky;
    top: 0;
    z-index: 30;
  }
  .container { max-width: 1280px; margin: 0 auto; padding: 18px 22px; }
  .top-row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px; }
  .brand { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--cyan); font-weight: 700; }
  h1 { margin: 4px 0 0; font-size: 20px; letter-spacing: -0.02em; }
  .stats-row { display: flex; flex-wrap: wrap; gap: 8px; }
  .pill {
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--panel);
    font-size: 11px;
    color: var(--cyan-soft);
  }
  .pill.green { border-color: rgba(52,211,153,0.4); color: var(--green); }
  .tabs { display: flex; gap: 8px; margin-top: 16px; }
  .tab-btn {
    border: 1px solid var(--border);
    background: var(--card);
    color: var(--muted);
    padding: 9px 16px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .tab-btn.active {
    background: var(--cyan);
    color: #04060b;
    border-color: var(--cyan);
  }
  .tab-panel { display: none; padding: 22px; max-width: 1280px; margin: 0 auto; }
  .tab-panel.active { display: block; }
  .preview-grid { display: grid; grid-template-columns: 360px 1fr; gap: 20px; align-items: start; }
  @media (max-width: 960px) { .preview-grid { grid-template-columns: 1fr; } }
  .sidebar {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 18px;
  }
  .meta-label {
    font-size: 10px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--muted);
    margin: 12px 0 4px;
  }
  .meta-label:first-child { margin-top: 0; }
  .meta-val { font-size: 13px; line-height: 1.5; color: var(--text); word-break: break-word; }
  .controls { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
  .ctrl-btn {
    padding: 7px 12px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--panel);
    color: var(--text);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .ctrl-btn.active { border-color: var(--cyan); background: #0e293d; color: var(--cyan-soft); }
  .frame-shell {
    background: #020408;
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 18px;
    display: flex;
    justify-content: center;
  }
  iframe.email-frame {
    border: 1px solid #1e293b;
    border-radius: 12px;
    background: #04060b;
    width: 100%;
    max-width: 680px;
    height: 920px;
    transition: max-width 0.2s ease;
  }
  iframe.email-frame.mobile { max-width: 375px; }
  pre.plain-box {
    display: none;
    width: 100%;
    max-width: 680px;
    margin: 0;
    padding: 20px;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    color: #cbd5e1;
    white-space: pre-wrap;
    font-size: 13px;
    line-height: 1.6;
  }
  .toolbar { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; align-items: center; }
  .search-input, .status-select {
    background: var(--card);
    border: 1px solid var(--border);
    color: var(--text);
    border-radius: 10px;
    padding: 10px 14px;
    font-size: 13px;
  }
  .search-input { flex: 1; min-width: 240px; }
  .table-wrap {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    overflow: auto;
  }
  table { width: 100%; border-collapse: collapse; min-width: 980px; }
  th, td { padding: 12px 14px; border-bottom: 1px solid #1c293b; text-align: left; vertical-align: top; font-size: 13px; }
  th { background: #080d16; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--cyan-soft); position: sticky; top: 0; }
  .badge {
    display: inline-block;
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    border: 1px solid;
  }
  .badge.amber { background: #2a1f0d; border-color: var(--amber); color: #fcd34d; }
  .badge.cyan { background: #0e293d; border-color: var(--cyan); color: #7dd3fc; }
  a { color: var(--cyan-soft); }
  .preview-lead-btn {
    background: var(--cyan);
    color: #04060b;
    border: 0;
    border-radius: 8px;
    padding: 7px 12px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
  }
  .lead-nav { display: flex; gap: 8px; margin-top: 12px; }
</style>
</head>
<body>
<header>
  <div class="container">
    <div class="top-row">
      <div>
        <div class="brand mono">&#9679; VINCE ALVAREZ // CUSTOM HTML OUTREACH CAMPAIGN</div>
        <h1>Interactive Preview &amp; ${leads.length} Verified Website-Need Leads</h1>
      </div>
      <div class="stats-row mono">
        <span class="pill green">${leads.length} MX-Verified Leads</span>
        <span class="pill">Max HTML: ${maxKb} KB (&lt; 35 KB)</span>
        <span class="pill">Showreel Video + GIF Fallback</span>
        <span class="pill">Calendly 30-Min CTA</span>
      </div>
    </div>
    <div class="tabs">
      <button class="tab-btn active" data-tab="preview" id="tabBtnPreview">Email Preview (caalnr13@gmail.com + Custom Leads)</button>
      <button class="tab-btn" data-tab="leads" id="tabBtnLeads">All ${leads.length} Audited Business Leads</button>
    </div>
  </div>
</header>

<section class="tab-panel active" id="panelPreview">
  <div class="preview-grid">
    <aside class="sidebar">
      <div class="meta-label mono">Active Email Template</div>
      <select id="leadSelect" class="status-select" style="width:100%;margin-bottom:8px;"></select>

      <div class="meta-label mono">From</div>
      <div class="meta-val mono">Vince Alvarez &lt;hello@vincealvarez.site&gt;</div>

      <div class="meta-label mono">Reply-To</div>
      <div class="meta-val mono">hgtproductions1@gmail.com</div>

      <div class="meta-label mono">To (MX-Verified)</div>
      <div class="meta-val mono" id="metaTo"></div>

      <div class="meta-label mono">Subject Line</div>
      <div class="meta-val" id="metaSubject" style="font-weight:600;color:#7dd3fc;"></div>

      <div class="meta-label mono">Audit Status &amp; Custom Reason</div>
      <div class="meta-val" id="metaReason" style="font-size:12px;color:#cbd5e1;"></div>

      <div class="meta-label mono">Email Client Rendering Mode</div>
      <div class="controls">
        <button class="ctrl-btn active" data-mode="gif">Gmail / GIF View</button>
        <button class="ctrl-btn" data-mode="video">Apple Mail MP4 Video</button>
        <button class="ctrl-btn" data-mode="text">Plain-Text MIME</button>
      </div>

      <div class="meta-label mono">Viewport Width</div>
      <div class="controls">
        <button class="ctrl-btn active" data-vp="desktop">Desktop 600px</button>
        <button class="ctrl-btn" data-vp="mobile">Mobile 375px</button>
      </div>

      <div class="lead-nav">
        <button class="ctrl-btn" id="prevLeadBtn">&larr; Prev</button>
        <button class="ctrl-btn" id="nextLeadBtn">Next &rarr;</button>
      </div>
    </aside>

    <div class="frame-shell">
      <iframe id="emailFrame" class="email-frame" title="Rendered HTML Email Preview"></iframe>
      <pre id="plainBox" class="plain-box mono"></pre>
    </div>
  </div>
</section>

<section class="tab-panel" id="panelLeads">
  <div class="toolbar">
    <input id="searchInput" class="search-input" type="search" placeholder="Filter by business name, email, category, location, or audit reason..." />
    <select id="statusFilter" class="status-select">
      <option value="all">All Audit Statuses (${leads.length})</option>
    </select>
    <span id="visibleCount" class="pill mono">Showing ${leads.length} leads</span>
  </div>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Business &amp; Website</th>
          <th>Category &amp; Location</th>
          <th>Email (MX OK)</th>
          <th>Audit Diagnosis &amp; Why They Need a New Site</th>
          <th>Source</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody id="leadsTbody"></tbody>
    </table>
  </div>
</section>

<script>
const RECORDS = ${safeJson};
const BREAKDOWN = ${safeBreakdown};
let activeIndex = 0;
let renderMode = 'gif';
let viewportMode = 'desktop';

const leadSelect = document.getElementById('leadSelect');
const metaTo = document.getElementById('metaTo');
const metaSubject = document.getElementById('metaSubject');
const metaReason = document.getElementById('metaReason');
const emailFrame = document.getElementById('emailFrame');
const plainBox = document.getElementById('plainBox');
const statusFilter = document.getElementById('statusFilter');
const searchInput = document.getElementById('searchInput');
const leadsTbody = document.getElementById('leadsTbody');
const visibleCount = document.getElementById('visibleCount');

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatStatusLabel(st) {
  return {
    insecure_http: 'HTTP Not Secure',
    non_mobile_legacy: 'Non-Mobile Legacy',
    outdated_design: 'Outdated Design',
    broken_website: 'Broken / Parked Site',
    no_website: 'No Standalone Website',
  }[st] || st;
}

RECORDS.forEach((rec, i) => {
  const opt = document.createElement('option');
  opt.value = String(i);
  opt.textContent = (i === 0 ? '[TEST] ' : rec.id.toUpperCase() + ' · ') + rec.businessName + ' (' + rec.email + ')';
  leadSelect.appendChild(opt);
});

Object.entries(BREAKDOWN).forEach(([k, v]) => {
  const opt = document.createElement('option');
  opt.value = k;
  opt.textContent = formatStatusLabel(k) + ' (' + v + ')';
  statusFilter.appendChild(opt);
});

function renderPreview() {
  const rec = RECORDS[activeIndex] || RECORDS[0];
  leadSelect.value = String(activeIndex);
  metaTo.textContent = rec.email;
  metaSubject.textContent = rec.subject;
  metaReason.innerHTML = '<strong>[' + esc(formatStatusLabel(rec.auditStatus)) + ']</strong> ' + esc(rec.customReason);

  if (renderMode === 'text') {
    emailFrame.style.display = 'none';
    plainBox.style.display = 'block';
    plainBox.textContent = rec.text;
  } else {
    plainBox.style.display = 'none';
    emailFrame.style.display = 'block';
    emailFrame.classList.toggle('mobile', viewportMode === 'mobile');
    let docHtml = rec.html;
    if (renderMode === 'video') {
      docHtml = docHtml.replace('</head>', '<style>.video-block{display:block!important;max-height:none!important;}.video-fallback{display:none!important;}</style></head>');
    } else {
      docHtml = docHtml.replace('</head>', '<style>.video-block{display:none!important;max-height:0!important;}.video-fallback{display:block!important;}</style></head>');
    }
    emailFrame.srcdoc = docHtml;
  }
}

function renderTable() {
  const q = searchInput.value.trim().toLowerCase();
  const sf = statusFilter.value;
  const rows = RECORDS.slice(1).filter((rec) => {
    if (sf !== 'all' && rec.auditStatus !== sf) return false;
    if (!q) return true;
    return [rec.id, rec.businessName, rec.category, rec.location, rec.email, rec.currentWebsite || '', rec.customReason]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
  visibleCount.textContent = 'Showing ' + rows.length + ' leads';
  leadsTbody.innerHTML = rows
    .map((rec) => {
      const realIdx = RECORDS.indexOf(rec);
      const badgeCls = ['no_website', 'broken_website', 'insecure_http'].includes(rec.auditStatus) ? 'amber' : 'cyan';
      const siteCell = rec.currentWebsite
        ? '<a href="' + esc(rec.currentWebsite) + '" target="_blank" rel="noopener">' + esc(rec.currentWebsite.replace(/^https?:\\/\\//i, '')) + '</a>'
        : '<span style="color:#f59e0b;">No standalone site</span>';
      return '<tr>' +
        '<td class="mono" style="white-space:nowrap;">' + esc(rec.id) + '</td>' +
        '<td><strong>' + esc(rec.businessName) + '</strong><br/>' + siteCell + '</td>' +
        '<td>' + esc(rec.category) + '<br/><span style="color:#94a3b8;font-size:12px;">' + esc(rec.location) + '</span></td>' +
        '<td class="mono" style="font-size:12px;">' + esc(rec.email) + '</td>' +
        '<td style="max-width:390px;"><span class="badge ' + badgeCls + ' mono">' + esc(formatStatusLabel(rec.auditStatus)) + '</span><div style="margin-top:6px;font-size:12px;line-height:1.45;color:#cbd5e1;">' + esc(rec.customReason) + '</div></td>' +
        '<td><a href="' + esc(rec.sourceUrl) + '" target="_blank" rel="noopener" style="font-size:12px;">Directory &#8599;</a></td>' +
        '<td><button class="preview-lead-btn" data-idx="' + realIdx + '">Preview Email</button></td>' +
      '</tr>';
    })
    .join('');
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const target = btn.dataset.tab;
    document.getElementById('panelPreview').classList.toggle('active', target === 'preview');
    document.getElementById('panelLeads').classList.toggle('active', target === 'leads');
  });
});

document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-mode]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderMode = btn.dataset.mode;
    renderPreview();
  });
});

document.querySelectorAll('[data-vp]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-vp]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    viewportMode = btn.dataset.vp;
    renderPreview();
  });
});

leadSelect.addEventListener('change', () => {
  activeIndex = Number(leadSelect.value) || 0;
  renderPreview();
});

document.getElementById('prevLeadBtn').addEventListener('click', () => {
  activeIndex = (activeIndex - 1 + RECORDS.length) % RECORDS.length;
  renderPreview();
});

document.getElementById('nextLeadBtn').addEventListener('click', () => {
  activeIndex = (activeIndex + 1) % RECORDS.length;
  renderPreview();
});

leadsTbody.addEventListener('click', (e) => {
  const btn = e.target.closest('.preview-lead-btn');
  if (!btn) return;
  activeIndex = Number(btn.dataset.idx) || 0;
  document.getElementById('tabBtnPreview').click();
  renderPreview();
});

searchInput.addEventListener('input', renderTable);
statusFilter.addEventListener('change', renderTable);

renderPreview();
renderTable();
</script>
</body>
</html>`;

  fs.writeFileSync(outPath, html);
  console.log(`[outreach:preview] Wrote interactive artifact (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB) to ${outPath}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  buildPreviewArtifactHtml(process.argv[2] || DEFAULT_OUT);
}
