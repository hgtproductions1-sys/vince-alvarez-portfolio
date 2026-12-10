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
  isCandidateExcluded,
  loadCursor,
  loadLedger,
  loadLocalExclusionsIntoLedger,
  normalizeBusinessKey,
  recordEntryInLedger,
  saveCursor,
  saveLedger,
  syncFromResend,
} from './ledger.mjs';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'outreach');
const LEADS_JSON = path.join(OUT_DIR, 'leads-100.json');
const RUN_META_JSON = path.join(OUT_DIR, 'run-meta.json');
const RENDER_DIR = path.join(OUT_DIR, 'rendered');
const SEND_LOG = path.join(OUT_DIR, 'send-log.jsonl');
const PRIOR_HISTORY_JSON = path.join(OUT_DIR, 'prior-sent-history.json');

const DOMAIN = 'vincealvarez.site';
const DAILY_FREE_CAP = 100;
const DEFAULT_FROM = process.env.OUTREACH_FROM || 'Vince Alvarez <hello@vincealvarez.site>';
const DEFAULT_REPLY_TO = process.env.OUTREACH_REPLY_TO || 'hgtproductions1@gmail.com';

function slugify(input) {
  return String(input || 'lead')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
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

function loadSentSet() {
  const sent = new Set();
  if (fs.existsSync(SEND_LOG)) {
    const lines = fs.readFileSync(SEND_LOG, 'utf8').split('\n').filter(Boolean);
    for (const line of lines) {
      try {
        const row = JSON.parse(line);
        if ((row.status === 'sent' || row.status === 'bounced') && row.email) {
          sent.add(String(row.email).toLowerCase());
        }
      } catch {
        // ignore malformed log lines
      }
    }
  }
  return sent;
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
      const k = normalizeBusinessKey(businessName);
      if (k.length >= 3) nameSet.add(k);
    }
    data.updatedAt = new Date().toISOString();
    data.emails = [...emailSet].sort();
    data.normalizedBusinessNames = [...nameSet].sort();
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(PRIOR_HISTORY_JSON, JSON.stringify(data, null, 2) + '\n');
  } catch {
    // non-fatal
  }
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

async function resendRequest(endpoint, { method = 'GET', body, idempotencyKey = null } = {}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not set in the environment.');
  }
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'User-Agent': 'VinceAlvarezOutreach/2.0',
  };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }
  const res = await fetch(`https://api.resend.com${endpoint}`, {
    method,
    headers,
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
    dailyQuotaHeader: res.headers.get('x-resend-daily-quota'),
    monthlyQuotaHeader: res.headers.get('x-resend-monthly-quota'),
  };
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

async function sendViaResend({ to, subject, html, text, id, utcDate }) {
  const from = DEFAULT_FROM;
  const replyTo = DEFAULT_REPLY_TO;
  const safeId = String(id || 'test').replace(/[^a-zA-Z0-9_-]/g, '_');
  const idempotencyKey = `vince-outreach/${utcDate}/${safeId}`;
  return resendRequest('/emails', {
    method: 'POST',
    idempotencyKey,
    body: {
      from,
      to: [to],
      reply_to: replyTo,
      subject,
      html,
      text,
      tags: [
        { name: 'campaign', value: 'vince_web_audit_outreach' },
        { name: 'lead_id', value: safeId },
        { name: 'utc_day', value: utcDate },
      ],
    },
  });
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

async function printStatusAndSync() {
  const ledger = loadLedger();
  const cursor = loadCursor();
  let syncStats = {
    synced: false,
    reason: 'RESEND_API_KEY not set',
    totalFetched: 0,
    sentTodayUtc: 0,
    todayUtc: new Date().toISOString().slice(0, 10),
    eventCounts: {},
    bounceRate: 0,
  };
  if (process.env.RESEND_API_KEY) {
    syncStats = await syncFromResend(ledger);
    loadLocalExclusionsIntoLedger(ledger, OUT_DIR);
    saveLedger(ledger);
  } else {
    loadLocalExclusionsIntoLedger(ledger, OUT_DIR);
  }

  const lookup = buildLedgerLookup(ledger);
  let queuedTotal = 0;
  let queuedUnsent = 0;
  if (fs.existsSync(LEADS_JSON)) {
    const leads = loadLeads();
    queuedTotal = leads.length;
    queuedUnsent = leads.filter((l) => !isCandidateExcluded(lookup, l)).length;
  }

  console.log('=== Vince Alvarez Outreach Status ===');
  console.log(`Resend sent total (API):     ${syncStats.totalFetched}`);
  console.log(`Resend by UTC day:           ${JSON.stringify(ledger.dailyCounts)}`);
  console.log(
    `Resend events:               ${JSON.stringify(syncStats.eventCounts)} (bounce rate: ${Number(
      syncStats.bounceRate || 0
    ).toFixed(2)}%)`
  );
  console.log(`UTC today (${syncStats.todayUtc}) sent: ${syncStats.sentTodayUtc} / ${DAILY_FREE_CAP} free daily cap`);
  console.log(`Next Resend UTC reset:       ${getNextUtcMidnightLabel()}`);
  console.log(
    `Ledger SHA-256 exclusions:   ${ledger.totalRecordedEmails} emails, ${ledger.domainHashes.length} domains, ${ledger.nameHashes.length} names`
  );
  console.log(`Directory cursor slice:      ${cursor.nextSourceIndex} (completedRuns=${cursor.completedRuns || 0})`);
  console.log(`Queued leads in leads-100:   ${queuedUnsent} unsent / ${queuedTotal} total`);
}

async function main() {
  const args = process.argv.slice(2);
  const doStatus = args.includes('--status') || args.includes('--sync-ledger');
  const doVerify = args.includes('--verify');
  const doRenderAll = args.includes('--render-all');
  const doSetupDomain = args.includes('--setup-domain');
  const testIdx = args.indexOf('--test');
  const doTest = testIdx !== -1;
  const doSendCampaign = args.includes('--send-campaign');
  const hasConfirm = args.includes('--confirm');
  const forceQuota = args.includes('--force-quota');
  const limitIdx = args.indexOf('--limit');
  const limit = limitIdx !== -1 ? Number(args[limitIdx + 1]) : DAILY_FREE_CAP;

  if (!doStatus && !doVerify && !doRenderAll && !doSetupDomain && !doTest && !doSendCampaign) {
    console.log(
      'Usage: node scripts/outreach/send-outreach.mjs [--status] [--verify] [--render-all] [--setup-domain] [--test caalnr13@gmail.com] [--send-campaign --confirm --limit 100]'
    );
    process.exit(0);
  }

  if (doStatus) {
    await printStatusAndSync();
  }

  if (doVerify || doRenderAll) {
    const leads = loadLeads();
    verifyAndRender(leads, { writeFiles: doRenderAll });
  }

  if (doSetupDomain) {
    await setupDomain();
  }

  const utcDate = new Date().toISOString().slice(0, 10);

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
    const res = await sendViaResend({ to: targetEmail, subject, html, text, id: lead.id, utcDate });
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

    const ledger = loadLedger();
    let sentTodayUtc = 0;
    try {
      const syncStats = await syncFromResend(ledger);
      sentTodayUtc = syncStats.sentTodayUtc || 0;
      loadLocalExclusionsIntoLedger(ledger, OUT_DIR);
      saveLedger(ledger);
      console.log(
        `[outreach:send] Synced Resend history (${syncStats.totalFetched} total, ${sentTodayUtc}/${DAILY_FREE_CAP} sent on ${syncStats.todayUtc} UTC, bounceRate=${Number(
          syncStats.bounceRate || 0
        ).toFixed(2)}%).`
      );
    } catch (err) {
      loadLocalExclusionsIntoLedger(ledger, OUT_DIR);
      console.warn(`[outreach:send] Resend sync warning: ${err.message}`);
    }

    const remainingToday = Math.max(0, DAILY_FREE_CAP - sentTodayUtc);
    const requestedLimit = Number.isFinite(limit) && limit > 0 ? limit : DAILY_FREE_CAP;
    const effectiveLimit = forceQuota ? requestedLimit : Math.min(requestedLimit, remainingToday);

    if (!forceQuota && effectiveLimit <= 0) {
      console.log(
        `[outreach:send] Daily free cap (${sentTodayUtc}/${DAILY_FREE_CAP}) already reached for ${utcDate} UTC. Next reset: ${getNextUtcMidnightLabel()}`
      );
      return;
    }

    const lookup = buildLedgerLookup(ledger);
    const leads = loadLeads();
    verifyAndRender(leads, { writeFiles: false });

    const sentSet = loadSentSet();
    const pending = leads.filter((l) => {
      if (sentSet.has(l.email.toLowerCase())) return false;
      if (isCandidateExcluded(lookup, l)) return false;
      return true;
    });
    const batch = pending.slice(0, effectiveLimit);

    console.log(
      `[outreach:send] Ready to send ${batch.length} new leads (${leads.length - pending.length} skipped by local/ledger deduplication)...`
    );

    if (batch.length === 0) {
      console.log('[outreach:send] Zero unsent leads left in leads-100.json. Re-run discover-and-audit-leads.mjs.');
      return;
    }

    let sentCount = 0;
    let consecutiveErrors = 0;
    let hitDailyQuota = false;

    for (const lead of batch) {
      const { subject, html, text } = renderOutreachEmail(lead);
      let res = await sendViaResend({ to: lead.email, subject, html, text, id: lead.id, utcDate });

      if (res.status === 429) {
        const errBlob = JSON.stringify(res.data || {});
        if (/daily_quota_exceeded|monthly_quota_exceeded/i.test(errBlob)) {
          appendSendLog({
            id: lead.id,
            businessName: lead.businessName,
            email: lead.email,
            mode: 'campaign',
            status: 'error',
            resendStatus: res.status,
            resendId: null,
            error: res.data,
          });
          console.warn('[outreach:send] Hit Resend quota limit (daily/monthly). Stopping gracefully for next UTC day.');
          console.warn(`[outreach:send] Next UTC daily quota reset: ${getNextUtcMidnightLabel()}`);
          hitDailyQuota = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 2000));
        res = await sendViaResend({ to: lead.email, subject, html, text, id: lead.id, utcDate });
        const retryBlob = JSON.stringify(res.data || {});
        if (res.status === 429 && /daily_quota_exceeded|monthly_quota_exceeded/i.test(retryBlob)) {
          appendSendLog({
            id: lead.id,
            businessName: lead.businessName,
            email: lead.email,
            mode: 'campaign',
            status: 'error',
            resendStatus: res.status,
            resendId: null,
            error: res.data,
          });
          console.warn('[outreach:send] Hit Resend quota limit after retry. Stopping gracefully.');
          console.warn(`[outreach:send] Next UTC daily quota reset: ${getNextUtcMidnightLabel()}`);
          hitDailyQuota = true;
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
        dailyQuotaHeader: res.dailyQuotaHeader,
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
        recordEntryInLedger(ledger, {
          email: lead.email,
          businessName: lead.businessName,
          currentWebsite: lead.currentWebsite,
          status: 'sent',
          dateUtc: utcDate,
        });
        recordInPriorHistory(lead.email, lead.businessName);
        console.log(
          `  [${sentCount}/${batch.length}] sent -> ${lead.email} (${lead.businessName})${
            res.dailyQuotaHeader ? ` [quota:${res.dailyQuotaHeader}]` : ''
          }`
        );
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
        cur.lastRunUtcDate = utcDate;
        saveCursor(cur);
        console.log(`[outreach:send] Advanced directory cursor to slice ${cur.nextSourceIndex}.`);
      } catch {
        // ignore meta parse error
      }
    }

    console.log(
      `[outreach:send] Batch complete. Sent ${sentCount} emails in this run.${
        hitDailyQuota ? ' Stopped cleanly on Resend quota cap.' : ''
      }`
    );
  }
}

main().catch((err) => {
  console.error('[outreach] FATAL:', err.message);
  process.exit(1);
});
