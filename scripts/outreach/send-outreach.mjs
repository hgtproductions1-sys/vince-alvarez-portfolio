#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  CALENDLY_URL,
  PORTFOLIO_URL,
  SHOWREEL_GIF_URL,
  SHOWREEL_MP4_URL,
  getTestLead,
  renderOutreachEmail,
} from './email-template.mjs';
import {
  buildLedgerLookup,
  extractCustomDomainFromEmail,
  extractWebsiteDomain,
  isCandidateExcluded,
  loadCursor,
  loadLedger,
  loadLocalExclusionsIntoLedger,
  recordEntryInLedger,
  saveCursor,
  saveLedger,
} from './ledger.mjs';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'outreach');
const LEADS_JSON = path.join(OUT_DIR, 'leads-100.json');
const RENDER_DIR = path.join(OUT_DIR, 'rendered');
const SEND_LOG = path.join(OUT_DIR, 'send-log.jsonl');
const RUN_META_JSON = path.join(OUT_DIR, 'run-meta.json');
const PRIOR_HISTORY_JSON = path.join(OUT_DIR, 'prior-sent-history.json');
const SUPPRESSED_JSON = path.join(OUT_DIR, 'suppressed.json');

const DOMAIN = 'vincealvarez.site';
const DEFAULT_FROM = process.env.OUTREACH_FROM || 'Vince Alvarez <hello@vincealvarez.site>';
const DEFAULT_REPLY_TO = process.env.OUTREACH_REPLY_TO || 'hgtproductions1@gmail.com';

function slugify(input) {
  return String(input || 'lead')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function normalizeBizKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/,?\s+(inc|llc|ltd|corp|co|pllc|pc|pa)\.?$/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function extractSubjectBizName(subj) {
  const s = String(subj || '');
  const m =
    s.match(/^A website idea for (.+)$/i) ||
    s.match(/^(?:quick website idea for|quick site note for)\s+(.+)$/i) ||
    s.match(/^(.+?)\s+(?:website check|mobile site note)(?:\s+\[test preview\])?$/i);
  return m ? m[1].trim() : null;
}

function loadLeads() {
  if (!fs.existsSync(LEADS_JSON)) {
    throw new Error(`Missing leads file: ${LEADS_JSON}. Run discover-and-audit-leads.mjs first.`);
  }
  const leads = JSON.parse(fs.readFileSync(LEADS_JSON, 'utf8'));
  if (!Array.isArray(leads)) {
    throw new Error('leads-100.json must be a JSON array');
  }
  return leads;
}

function loadLocalHistory() {
  const sentEmails = new Set();
  const sentBizKeys = new Set();
  const sentBizPrefixes = new Set();
  const sentDomains = new Set();

  const addEmailDom = (em) => {
    const dom = extractCustomDomainFromEmail(em);
    if (dom) sentDomains.add(dom);
  };

  if (fs.existsSync(PRIOR_HISTORY_JSON)) {
    try {
      const h = JSON.parse(fs.readFileSync(PRIOR_HISTORY_JSON, 'utf8'));
      for (const e of h.emails || []) {
        const em = String(e).toLowerCase();
        sentEmails.add(em);
        addEmailDom(em);
      }
      for (const n of h.normalizedBusinessNames || []) {
        if (n.length >= 3) sentBizKeys.add(n);
        if (n.length >= 14) sentBizPrefixes.add(n);
      }
      for (const d of h.bouncedDomains || []) sentDomains.add(String(d).toLowerCase());
    } catch {
      // ignore
    }
  }

  if (fs.existsSync(SUPPRESSED_JSON)) {
    try {
      const sup = JSON.parse(fs.readFileSync(SUPPRESSED_JSON, 'utf8'));
      for (const e of sup.emails || []) {
        const em = String(e).toLowerCase();
        sentEmails.add(em);
        addEmailDom(em);
      }
      for (const d of sup.domains || []) sentDomains.add(String(d).toLowerCase());
      for (const n of sup.businessNames || []) {
        const k = normalizeBizKey(n);
        if (k.length >= 3) sentBizKeys.add(k);
      }
    } catch {
      // ignore
    }
  }

  if (fs.existsSync(SEND_LOG)) {
    const lines = fs.readFileSync(SEND_LOG, 'utf8').split('\n').filter(Boolean);
    for (const line of lines) {
      try {
        const row = JSON.parse(line);
        if ((row.status === 'sent' || row.status === 'bounced') && row.email) {
          const em = String(row.email).toLowerCase();
          sentEmails.add(em);
          addEmailDom(em);
        }
        if (row.status === 'sent' && row.businessName) {
          const k = normalizeBizKey(row.businessName);
          if (k.length >= 3) sentBizKeys.add(k);
        }
      } catch {
        // ignore malformed log lines
      }
    }
  }

  return { sentEmails, sentBizKeys, sentBizPrefixes, sentDomains };
}

function appendSendLog(entry) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.appendFileSync(SEND_LOG, JSON.stringify({ ts: new Date().toISOString(), ...entry }) + '\n');
}

function recordInPriorHistory(email, businessName) {
  try {
    let data = { updatedAt: new Date().toISOString(), emails: [], normalizedBusinessNames: [], bouncedDomains: [] };
    if (fs.existsSync(PRIOR_HISTORY_JSON)) {
      data = JSON.parse(fs.readFileSync(PRIOR_HISTORY_JSON, 'utf8'));
    }
    const emailSet = new Set((data.emails || []).map((e) => String(e).toLowerCase()));
    const nameSet = new Set(data.normalizedBusinessNames || []);
    if (email) emailSet.add(String(email).toLowerCase());
    if (businessName) {
      const k = normalizeBizKey(businessName);
      if (k.length >= 3) nameSet.add(k);
    }
    data.updatedAt = new Date().toISOString();
    data.emails = [...emailSet].sort();
    data.normalizedBusinessNames = [...nameSet].sort();
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(PRIOR_HISTORY_JSON, JSON.stringify(data, null, 2));
  } catch {
    // non-fatal
  }
}

async function resendRequest(endpoint, { method = 'GET', body } = {}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not set in the environment.');
  }
  const res = await fetch(`https://api.resend.com${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return {
    ok: res.ok,
    status: res.status,
    data,
    dailyQuotaUsed: res.headers.get('x-resend-daily-quota'),
    monthlyQuotaUsed: res.headers.get('x-resend-monthly-quota'),
  };
}

async function fetchAllResendHistory() {
  const all = [];
  let after = null;
  for (let page = 0; page < 250; page++) {
    let res = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      res = await resendRequest(`/emails?limit=100${after ? `&after=${after}` : ''}`);
      if (res.status !== 429) break;
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
    if (!res || !res.ok) {
      throw new Error(`Resend /emails history failed with HTTP ${res?.status || 'network'}`);
    }
    const rows = res.data?.data || [];
    if (rows.length === 0) break;
    all.push(...rows);
    if (!res.data?.has_more) break;
    after = rows[rows.length - 1].id;
    await new Promise((r) => setTimeout(r, 550));
  }

  const todayUtc = new Date().toISOString().slice(0, 10);
  const byUtcDate = {};
  const byEvent = {};
  const remoteEmails = new Set();
  const remoteBizKeys = new Set();
  const remoteBouncedDomains = new Set();
  const remoteSentDomains = new Set();

  for (const r of all) {
    const d = String(r.created_at || '').slice(0, 10);
    byUtcDate[d] = (byUtcDate[d] || 0) + 1;
    byEvent[r.last_event || 'unknown'] = (byEvent[r.last_event || 'unknown'] || 0) + 1;
    for (const t of r.to || []) {
      const em = String(t).toLowerCase();
      remoteEmails.add(em);
      const customDom = extractCustomDomainFromEmail(em);
      if (customDom) remoteSentDomains.add(customDom);
      if (r.last_event === 'bounced' || r.last_event === 'complained') {
        const dom = em.split('@')[1];
        if (dom && !/^(gmail|yahoo|ymail|outlook|hotmail|aol|icloud|live|msn|protonmail)\.com$|^proton\.me$/i.test(dom)) {
          remoteBouncedDomains.add(dom);
        }
      }
    }
    const bn = extractSubjectBizName(r.subject);
    if (bn) {
      const k = normalizeBizKey(bn);
      if (k.length >= 3) remoteBizKeys.add(k);
    }
  }

  const total = all.length;
  const bounced = byEvent.bounced || 0;
  const bounceRate = total > 0 ? (bounced / total) * 100 : 0;

  return {
    total,
    todayUtc,
    todayUtcSent: byUtcDate[todayUtc] || 0,
    byUtcDate,
    byEvent,
    bounced,
    bounceRate,
    remoteEmails,
    remoteBizKeys,
    remoteBouncedDomains,
    remoteSentDomains,
  };
}

function getNextUtcMidnightLabel() {
  const now = new Date();
  const nextMidnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
  const diffMs = nextMidnight.getTime() - now.getTime();
  const hrs = Math.floor(diffMs / 3_600_000);
  const mins = Math.round((diffMs % 3_600_000) / 60_000);
  const pstStr = nextMidnight.toLocaleString('en-US', {
    timeZone: 'America/Los_Angeles',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
  return `${nextMidnight.toISOString()} (${pstStr}, in ~${hrs}h ${mins}m)`;
}

async function setupDomain() {
  if (!process.env.RESEND_API_KEY) {
    console.error('[outreach:setup-domain] RESEND_API_KEY is missing. Add RESEND_API_KEY first.');
    process.exit(1);
  }

  const list = await resendRequest('/domains');
  if (!list.ok) {
    console.error('[outreach:setup-domain] Failed to list Resend domains:', list.status, list.data);
    process.exit(1);
  }

  let domainObj = (list.data?.data || []).find((d) => d.name === DOMAIN);
  if (!domainObj) {
    console.log(`[outreach:setup-domain] Registering domain ${DOMAIN} in Resend...`);
    const created = await resendRequest('/domains', {
      method: 'POST',
      body: { name: DOMAIN, region: 'us-east-1' },
    });
    if (!created.ok) {
      console.error('[outreach:setup-domain] Create domain failed:', created.status, created.data);
      process.exit(1);
    }
    domainObj = created.data;
  }

  const detail = await resendRequest(`/domains/${domainObj.id}`);
  const domainData = detail.ok ? detail.data : domainObj;

  console.log(`[outreach:setup-domain] Domain: ${domainData.name} (${domainData.id})`);
  console.log(`[outreach:setup-domain] Status: ${domainData.status}`);
  console.log('[outreach:setup-domain] Required DNS records:');
  console.log(JSON.stringify(domainData.records || [], null, 2));

  if (domainData.status !== 'verified') {
    const verify = await resendRequest(`/domains/${domainData.id}/verify`, { method: 'POST' });
    console.log('[outreach:setup-domain] Triggered verify:', verify.status, JSON.stringify(verify.data));
  }
}

async function sendViaResend({ to, subject, html, text, id }) {
  const from = DEFAULT_FROM;
  const replyTo = DEFAULT_REPLY_TO;
  return resendRequest('/emails', {
    method: 'POST',
    body: {
      from,
      to: [to],
      reply_to: replyTo,
      subject,
      html,
      text,
      tags: [
        { name: 'campaign', value: 'vince_web_audit_outreach' },
        { name: 'lead_id', value: String(id || 'test').replace(/[^a-zA-Z0-9_-]/g, '_') },
      ],
    },
  });
}

function verifyAndRender(leads, { writeFiles }) {
  if (leads.length < 100) {
    throw new Error(`Expected >= 100 leads in ${LEADS_JSON}, found ${leads.length}`);
  }

  const seenEmails = new Set();
  let maxBytes = 0;

  if (writeFiles) {
    fs.mkdirSync(RENDER_DIR, { recursive: true });
  }

  const testLead = getTestLead('caalnr13@gmail.com');
  const testRendered = renderOutreachEmail(testLead);
  assertValidRender(testLead, testRendered);
  maxBytes = Math.max(maxBytes, Buffer.byteLength(testRendered.html, 'utf8'));

  if (writeFiles) {
    fs.writeFileSync(path.join(RENDER_DIR, '000-test-caalnr13.html'), testRendered.html);
  }

  for (const lead of leads) {
    const email = String(lead.email || '').toLowerCase();
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,10}$/.test(email)) {
      throw new Error(`Invalid email for ${lead.id}: ${lead.email}`);
    }
    if (seenEmails.has(email)) {
      throw new Error(`Duplicate email in leads-100.json: ${email}`);
    }
    seenEmails.add(email);

    if (!lead.mxVerified) {
      throw new Error(`Lead ${lead.id} (${email}) is missing mxVerified=true`);
    }
    if (!lead.customReason || lead.customReason.length < 40) {
      throw new Error(`Lead ${lead.id} has empty or too-short customReason`);
    }

    const rendered = renderOutreachEmail(lead);
    assertValidRender(lead, rendered);
    maxBytes = Math.max(maxBytes, Buffer.byteLength(rendered.html, 'utf8'));

    if (writeFiles) {
      const file = `${lead.id}-${slugify(lead.businessName)}.html`;
      fs.writeFileSync(path.join(RENDER_DIR, file), rendered.html);
    }
  }

  console.log(
    `[outreach:verify] PASS — Verified ${leads.length} unique MX-checked leads + test preview (max HTML size: ${(
      maxBytes / 1024
    ).toFixed(2)} KB < 35 KB Gmail-safe ceiling).`
  );
  if (writeFiles) {
    console.log(`[outreach:render] Wrote ${leads.length + 1} customized HTML files to ${RENDER_DIR}`);
  }
}

function assertValidRender(lead, rendered) {
  const bytes = Buffer.byteLength(rendered.html, 'utf8');
  if (bytes >= 35 * 1024) {
    throw new Error(`Rendered email for ${lead.id} exceeds 35 KB (${bytes} bytes)`);
  }
  if (!rendered.html.includes(CALENDLY_URL)) {
    throw new Error(`Rendered email for ${lead.id} missing Calendly CTA ${CALENDLY_URL}`);
  }
  if (!rendered.html.includes(SHOWREEL_MP4_URL) || !rendered.html.includes(SHOWREEL_GIF_URL)) {
    throw new Error(`Rendered email for ${lead.id} missing showreel video/GIF fallback`);
  }
  if (!rendered.html.includes(PORTFOLIO_URL)) {
    throw new Error(`Rendered email for ${lead.id} missing portfolio link`);
  }
  if (!rendered.html.includes('hgtproductions1@gmail.com')) {
    throw new Error(`Rendered email for ${lead.id} missing working reply address`);
  }
  if (!rendered.html.includes('Philippines 4600')) {
    throw new Error(`Rendered email for ${lead.id} missing CAN-SPAM physical postal address`);
  }
  if (!rendered.html.includes('Reply "no thanks"')) {
    throw new Error(`Rendered email for ${lead.id} missing opt-out footer`);
  }
  if (!rendered.text || !rendered.text.includes(CALENDLY_URL)) {
    throw new Error(`Plain-text body for ${lead.id} incomplete`);
  }
}

function isAlreadySent(lead, localHist, remoteHist, ledgerLookup = null) {
  const em = String(lead.email || '').toLowerCase();
  if (localHist.sentEmails.has(em) || remoteHist.remoteEmails.has(em)) return true;
  const dom = extractCustomDomainFromEmail(em);
  if (dom && (localHist.sentDomains?.has(dom) || remoteHist.remoteSentDomains?.has(dom) || remoteHist.remoteBouncedDomains?.has(dom))) return true;
  const webDom = extractWebsiteDomain(lead.currentWebsite);
  if (webDom && (localHist.sentDomains?.has(webDom) || remoteHist.remoteSentDomains?.has(webDom) || remoteHist.remoteBouncedDomains?.has(webDom))) return true;
  const bk = normalizeBizKey(lead.businessName);
  if (bk && (localHist.sentBizKeys.has(bk) || remoteHist.remoteBizKeys.has(bk))) return true;
  for (const pref of localHist.sentBizPrefixes) {
    if (bk.startsWith(pref) || pref.startsWith(bk)) return true;
  }
  if (ledgerLookup && isCandidateExcluded(ledgerLookup, lead)) return true;
  return false;
}

async function main() {
  const args = process.argv.slice(2);
  const doStatus = args.includes('--status');
  const doVerify = args.includes('--verify');
  const doRenderAll = args.includes('--render-all');
  const doSetupDomain = args.includes('--setup-domain');
  const testIdx = args.indexOf('--test');
  const doTest = testIdx !== -1;
  const doSendCampaign = args.includes('--send-campaign');
  const hasConfirm = args.includes('--confirm');
  const ignoreDailyCap = args.includes('--ignore-daily-cap');
  const limitIdx = args.indexOf('--limit');
  const limit = limitIdx !== -1 ? Number(args[limitIdx + 1]) : 100;

  if (!doStatus && !doVerify && !doRenderAll && !doSetupDomain && !doTest && !doSendCampaign) {
    console.log(
      'Usage: node scripts/outreach/send-outreach.mjs [--status] [--verify] [--render-all] [--setup-domain] [--test caalnr13@gmail.com] [--send-campaign --confirm --limit 100]'
    );
    process.exit(0);
  }

  if (doStatus) {
    const localHist = loadLocalHistory();
    const remoteHist = process.env.RESEND_API_KEY
      ? await fetchAllResendHistory()
      : { total: 0, todayUtc: 'N/A', todayUtcSent: 0, byUtcDate: {}, byEvent: {}, bounced: 0, bounceRate: 0, remoteEmails: new Set(), remoteBizKeys: new Set(), remoteBouncedDomains: new Set(), remoteSentDomains: new Set() };
    const ledger = loadLedger();
    loadLocalExclusionsIntoLedger(ledger, OUT_DIR);
    const ledgerLookup = buildLedgerLookup(ledger);

    let queuedTotal = 0;
    let queuedUnsent = 0;
    if (fs.existsSync(LEADS_JSON)) {
      const leads = loadLeads();
      queuedTotal = leads.length;
      queuedUnsent = leads.filter((l) => !isAlreadySent(l, localHist, remoteHist, ledgerLookup)).length;
    }

    console.log('=== Vince Alvarez Outreach Status ===');
    console.log(`Resend sent total (30d API): ${remoteHist.total}`);
    console.log(`Resend by UTC day:           ${JSON.stringify(remoteHist.byUtcDate)}`);
    console.log(`Resend events:               ${JSON.stringify(remoteHist.byEvent)} (bounce rate: ${remoteHist.bounceRate.toFixed(2)}%)`);
    console.log(`UTC today (${remoteHist.todayUtc}) sent: ${remoteHist.todayUtcSent} / 100 free daily cap`);
    console.log(`Next Resend UTC reset:       ${getNextUtcMidnightLabel()}`);
    console.log(`Master exclusion emails:     ${new Set([...localHist.sentEmails, ...remoteHist.remoteEmails]).size} (SHA-256 ledger: ${ledger.totalRecordedEmails})`);
    console.log(`Queued leads in leads-100:   ${queuedUnsent} unsent / ${queuedTotal} total`);
  }

  if (doVerify || doRenderAll) {
    const leads = loadLeads();
    verifyAndRender(leads, { writeFiles: doRenderAll });
  }

  if (doSetupDomain) {
    await setupDomain();
  }

  if (doTest) {
    const targetEmail =
      args[testIdx + 1] && !args[testIdx + 1].startsWith('--') ? args[testIdx + 1] : 'caalnr13@gmail.com';
    if (!process.env.RESEND_API_KEY) {
      console.error(
        `[outreach:test] RESEND_API_KEY is missing. Set RESEND_API_KEY and re-run: node scripts/outreach/send-outreach.mjs --test ${targetEmail}`
      );
      process.exit(2);
    }
    const lead = getTestLead(targetEmail);
    const { subject, html, text } = renderOutreachEmail(lead);
    const res = await sendViaResend({ to: targetEmail, subject, html, text, id: lead.id });
    appendSendLog({
      id: lead.id,
      businessName: lead.businessName,
      email: targetEmail,
      mode: 'test',
      status: res.ok ? 'sent' : 'error',
      resendStatus: res.status,
      data: res.data,
    });
    if (!res.ok) {
      console.error('[outreach:test] Resend API error:', res.status, res.data);
      process.exit(1);
    }
    console.log(`[outreach:test] Test email sent to ${targetEmail} (Resend ID: ${res.data?.id})`);
  }

  if (doSendCampaign) {
    if (!hasConfirm) {
      console.error('[outreach:send] Refusing to send campaign without explicit --confirm flag.');
      process.exit(1);
    }
    if (!process.env.RESEND_API_KEY) {
      console.error('[outreach:send] RESEND_API_KEY is missing.');
      process.exit(2);
    }

    const leads = loadLeads();
    verifyAndRender(leads, { writeFiles: false });

    const localHist = loadLocalHistory();
    const remoteHist = await fetchAllResendHistory();
    const ledger = loadLedger();
    loadLocalExclusionsIntoLedger(ledger, OUT_DIR);
    for (const em of remoteHist.remoteEmails) {
      recordEntryInLedger(ledger, { email: em, status: 'sent' });
    }
    const ledgerLookup = buildLedgerLookup(ledger);

    const remainingDailyCap = ignoreDailyCap ? (Number.isFinite(limit) && limit > 0 ? limit : 100) : Math.max(0, 100 - remoteHist.todayUtcSent);
    const effectiveLimit = Math.min(Number.isFinite(limit) && limit > 0 ? limit : 100, remainingDailyCap);

    console.log(
      `[outreach:send] Resend UTC today (${remoteHist.todayUtc}) sent=${remoteHist.todayUtcSent}/100, cumulative bounceRate=${remoteHist.bounceRate.toFixed(2)}%.`
    );

    if (effectiveLimit <= 0) {
      console.log(`[outreach:send] Daily cap already reached for ${remoteHist.todayUtc} (${remoteHist.todayUtcSent}/100).`);
      console.log(`[outreach:send] Next Resend UTC reset: ${getNextUtcMidnightLabel()}`);
      process.exit(0);
    }

    const pending = leads.filter((l) => !isAlreadySent(l, localHist, remoteHist, ledgerLookup));
    const batch = pending.slice(0, effectiveLimit);

    console.log(
      `[outreach:send] ${batch.length} new uncontacted leads queued (${leads.length - pending.length} filtered as already sent, ${pending.length} total unsent)...`
    );

    if (batch.length === 0) {
      console.log('[outreach:send] Zero unsent leads left in leads-100.json. Re-run discover-and-audit-leads.mjs.');
      process.exit(0);
    }

    let sentCount = 0;
    let consecutiveErrors = 0;
    let hitDailyQuota = false;

    for (const lead of batch) {
      const { subject, html, text } = renderOutreachEmail(lead);
      let res = await sendViaResend({ to: lead.email, subject, html, text, id: lead.id });

      if (res.status === 429) {
        const errBlob = JSON.stringify(res.data || {});
        if (/daily_quota_exceeded|monthly_quota_exceeded/i.test(errBlob)) {
          hitDailyQuota = true;
          console.warn(
            `[outreach:send] Resend quota limit reached (${res.data?.name || 'quota_exceeded'}: ${res.data?.message || errBlob}).`
          );
          console.warn(`[outreach:send] Next UTC daily quota reset: ${getNextUtcMidnightLabel()}`);
          break;
        }
        await new Promise((r) => setTimeout(r, 2000));
        res = await sendViaResend({ to: lead.email, subject, html, text, id: lead.id });
        const retryBlob = JSON.stringify(res.data || {});
        if (res.status === 429 && /daily_quota_exceeded|monthly_quota_exceeded/i.test(retryBlob)) {
          hitDailyQuota = true;
          console.warn('[outreach:send] Resend quota limit reached after retry. Stopping cleanly.');
          console.warn(`[outreach:send] Next UTC daily quota reset: ${getNextUtcMidnightLabel()}`);
          break;
        }
      }

      appendSendLog({
        id: lead.id,
        businessName: lead.businessName,
        email: lead.email,
        mode: 'campaign',
        status: res.ok ? 'sent' : 'error',
        resendStatus: res.status,
        resendId: res.data?.id || null,
        error: res.ok ? null : res.data,
      });

      if (!res.ok) {
        consecutiveErrors++;
        console.error(`[outreach:send] Error sending to ${lead.email}:`, res.status, res.data);
        if (consecutiveErrors >= 3) {
          saveLedger(ledger);
          console.error('[outreach:send] Aborting after 3 consecutive non-quota errors.');
          process.exit(1);
        }
      } else {
        consecutiveErrors = 0;
        sentCount++;
        recordInPriorHistory(lead.email, lead.businessName);
        recordEntryInLedger(ledger, {
          email: lead.email,
          businessName: lead.businessName,
          currentWebsite: lead.currentWebsite,
          status: 'sent',
          dateUtc: remoteHist.todayUtc,
        });
        const qInfo = res.dailyQuotaUsed ? ` [dailyQuota=${res.dailyQuotaUsed}]` : '';
        console.log(`  [${sentCount}/${batch.length}] sent -> ${lead.email} (${lead.businessName})${qInfo}`);
      }

      await new Promise((r) => setTimeout(r, 850));
    }

    saveLedger(ledger);
    if (sentCount > 0 && fs.existsSync(RUN_META_JSON)) {
      try {
        const meta = JSON.parse(fs.readFileSync(RUN_META_JSON, 'utf8'));
        const cur = loadCursor();
        cur.nextSourceIndex = meta.nextSourceIndex ?? cur.nextSourceIndex;
        cur.completedRuns = (cur.completedRuns || 0) + 1;
        cur.lastRunUtcDate = remoteHist.todayUtc;
        saveCursor(cur);
      } catch {
        // ignore
      }
    }

    console.log(
      `[outreach:send] Run complete. Sent ${sentCount} new emails in this run.${hitDailyQuota ? ' (Stopped at Resend daily quota boundary.)' : ''}`
    );
    if (hitDailyQuota && sentCount === 0) {
      process.exitCode = 0;
    }
  }
}

main().catch((err) => {
  console.error('[outreach] FATAL:', err.message);
  process.exit(1);
});
