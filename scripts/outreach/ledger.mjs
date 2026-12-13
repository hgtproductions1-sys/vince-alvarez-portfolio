import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const STATE_DIR = path.join(process.cwd(), 'scripts', 'outreach', 'state');
export const SENT_HASHES_PATH = path.join(STATE_DIR, 'sent-hashes.json');
export const CURSOR_PATH = path.join(STATE_DIR, 'directory-cursor.json');

export const SHARED_WEBMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'ymail.com',
  'rocketmail.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'aol.com',
  'aim.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'gmx.com',
  'mail.com',
  'zoho.com',
  'comcast.net',
  'sbcglobal.net',
  'att.net',
  'verizon.net',
  'bellsouth.net',
  'charter.net',
  'cox.net',
  'earthlink.net',
  'earthlink.com',
  'optonline.net',
  'snet.net',
  'swave.net',
  'juno.com',
  'netzero.net',
  'windstream.net',
  'centurylink.net',
  'centurytel.net',
  'embarqmail.com',
  'frontier.com',
  'twcbc.com',
  'ne.twcbc.com',
  'fairpoint.net',
  'roadrunner.com',
  'rr.com',
  'mindspring.com',
  'hughes.net',
  'hughesteam.net',
  'wildblue.net',
  'zoominternet.net',
  'foothills.net',
  'prodigy.net',
  'netscape.net',
  'cs.com',
  'wyom.net',
  'wvdsl.net',
  'suddenlink.net',
  'suddenlinkmail.com',
  'cableone.net',
  'sparklight.net',
  'consolidated.net',
  'midco.net',
  'bresnan.net',
  'tds.net',
  'ptd.net',
  'epix.net',
  'pacbell.net',
  'swbell.net',
  'ameritech.net',
  'flash.net',
  'peoplepc.com',
  'shaw.ca',
  'telus.net',
  'rogers.com',
  'sympatico.ca',
  'btinternet.com',
]);

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function normalizeBusinessKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/,?\s+\b(inc|llc|ltd|corp|co|pllc|pc|lp|llp|pa)\.?$/gi, '')
    .replace(/[^a-z0-9]/g, '');
}

export function extractCustomDomainFromEmail(email) {
  const norm = normalizeEmail(email);
  const at = norm.indexOf('@');
  if (at === -1) return null;
  const dom = norm.slice(at + 1).replace(/^www\./, '');
  if (!dom || SHARED_WEBMAIL_DOMAINS.has(dom)) return null;
  return dom;
}

export function extractWebsiteDomain(urlStr) {
  if (!urlStr) return null;
  try {
    const host = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
    if (!host || SHARED_WEBMAIL_DOMAINS.has(host)) return null;
    if (/^(facebook|fb|instagram|linkedin|twitter|x|youtube|tiktok|yelp|linktr)\./i.test(host)) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

export function extractBusinessNameFromSubject(subject) {
  const s = String(subject || '').trim();
  if (!s) return null;
  let m = s.match(/^(?:quick website idea for|quick site note for|a website idea for)\s+(.+)$/i);
  if (m) return m[1].replace(/\s*\[test preview\]$/i, '').trim();
  m = s.match(/^(.+?)\s+(?:website check|mobile site note)(?:\s*\[test preview\])?$/i);
  if (m) return m[1].trim();
  return null;
}

export function createEmptyLedger() {
  return {
    version: 1,
    updatedAt: null,
    totalRecordedEmails: 0,
    emailHashes: [],
    domainHashes: [],
    nameHashes: [],
    namePrefixHashes: [],
    suppressedHashes: [],
    dailyCounts: {},
  };
}

export function loadLedger(filePath = SENT_HASHES_PATH) {
  if (!fs.existsSync(filePath)) {
    return createEmptyLedger();
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return {
      ...createEmptyLedger(),
      ...parsed,
      emailHashes: Array.isArray(parsed.emailHashes) ? parsed.emailHashes : [],
      domainHashes: Array.isArray(parsed.domainHashes) ? parsed.domainHashes : [],
      nameHashes: Array.isArray(parsed.nameHashes) ? parsed.nameHashes : [],
      namePrefixHashes: Array.isArray(parsed.namePrefixHashes) ? parsed.namePrefixHashes : [],
      suppressedHashes: Array.isArray(parsed.suppressedHashes) ? parsed.suppressedHashes : [],
      dailyCounts: parsed.dailyCounts && typeof parsed.dailyCounts === 'object' ? parsed.dailyCounts : {},
    };
  } catch {
    return createEmptyLedger();
  }
}

export function buildLedgerLookup(ledger) {
  return {
    emailSet: new Set(ledger.emailHashes),
    domainSet: new Set(ledger.domainHashes),
    nameSet: new Set(ledger.nameHashes),
    prefixSet: new Set(ledger.namePrefixHashes),
    suppressedSet: new Set(ledger.suppressedHashes),
  };
}

export function isCandidateExcluded(lookup, { email, businessName, currentWebsite }) {
  const normEmail = normalizeEmail(email);
  if (normEmail) {
    const eh = sha256(normEmail);
    if (lookup.emailSet.has(eh) || lookup.suppressedSet.has(eh)) {
      return 'already_emailed_or_suppressed_email';
    }
  }

  const emailDomain = extractCustomDomainFromEmail(normEmail);
  if (emailDomain) {
    const dh = sha256(emailDomain);
    if (lookup.domainSet.has(dh) || lookup.suppressedSet.has(dh)) {
      return 'already_emailed_email_domain';
    }
  }

  const siteDomain = extractWebsiteDomain(currentWebsite);
  if (siteDomain) {
    const sh = sha256(siteDomain);
    if (lookup.domainSet.has(sh) || lookup.suppressedSet.has(sh)) {
      return 'already_emailed_website_domain';
    }
  }

  const nameKey = normalizeBusinessKey(businessName);
  if (nameKey && nameKey.length >= 4) {
    const nh = sha256(nameKey);
    if (lookup.nameSet.has(nh)) {
      return 'already_emailed_business_name';
    }
    if (nameKey.length >= 14 && lookup.prefixSet.has(sha256(nameKey.slice(0, 14)))) {
      return 'already_emailed_business_prefix';
    }
  }

  return null;
}

export function recordEntryInLedger(ledger, { email, businessName, currentWebsite, status = 'sent', isPrefixOnly = false, dateUtc = null }) {
  const emailSet = new Set(ledger.emailHashes);
  const domainSet = new Set(ledger.domainHashes);
  const nameSet = new Set(ledger.nameHashes);
  const prefixSet = new Set(ledger.namePrefixHashes);
  const suppressedSet = new Set(ledger.suppressedHashes);

  let addedNewEmail = false;
  const normEmail = normalizeEmail(email);
  if (normEmail) {
    const eh = sha256(normEmail);
    if (!emailSet.has(eh)) {
      emailSet.add(eh);
      addedNewEmail = true;
    }
    if (status === 'bounced' || status === 'complained' || status === 'suppressed') {
      suppressedSet.add(eh);
    }
  }

  const emailDomain = extractCustomDomainFromEmail(normEmail);
  if (emailDomain) {
    const dh = sha256(emailDomain);
    domainSet.add(dh);
    if (status === 'bounced' || status === 'complained' || status === 'suppressed') {
      suppressedSet.add(dh);
    }
  }

  const siteDomain = extractWebsiteDomain(currentWebsite);
  if (siteDomain) {
    const sh = sha256(siteDomain);
    domainSet.add(sh);
    if (status === 'bounced' || status === 'complained' || status === 'suppressed') {
      suppressedSet.add(sh);
    }
  }

  const nameKey = normalizeBusinessKey(businessName);
  if (nameKey && nameKey.length >= 4) {
    if (isPrefixOnly && nameKey.length >= 14) {
      prefixSet.add(sha256(nameKey.slice(0, 14)));
    } else {
      nameSet.add(sha256(nameKey));
      if (nameKey.length >= 14) {
        prefixSet.add(sha256(nameKey.slice(0, 14)));
      }
    }
  }

  ledger.emailHashes = [...emailSet];
  ledger.domainHashes = [...domainSet];
  ledger.nameHashes = [...nameSet];
  ledger.namePrefixHashes = [...prefixSet];
  ledger.suppressedHashes = [...suppressedSet];
  ledger.totalRecordedEmails = ledger.emailHashes.length;
  ledger.updatedAt = new Date().toISOString();

  if (addedNewEmail && dateUtc && status !== 'bounced') {
    ledger.dailyCounts[dateUtc] = (ledger.dailyCounts[dateUtc] || 0) + 1;
  }

  return addedNewEmail;
}

export function loadLocalExclusionsIntoLedger(ledger, outDir = path.join(process.cwd(), 'outreach')) {
  const priorPath = path.join(outDir, 'prior-sent-history.json');
  if (fs.existsSync(priorPath)) {
    try {
      const hist = JSON.parse(fs.readFileSync(priorPath, 'utf8'));
      for (const e of hist.emails || []) {
        recordEntryInLedger(ledger, { email: e, status: 'sent' });
      }
      for (const n of hist.normalizedBusinessNames || []) {
        recordEntryInLedger(ledger, { businessName: n, status: 'sent' });
      }
      for (const d of hist.bouncedDomains || []) {
        const cleanDom = String(d || '').toLowerCase().replace(/^www\./, '');
        if (cleanDom) {
          recordEntryInLedger(ledger, { currentWebsite: `https://${cleanDom}/`, status: 'bounced' });
        }
      }
    } catch {
      // ignore malformed local prior history
    }
  }

  const supPath = path.join(outDir, 'suppressed.json');
  if (fs.existsSync(supPath)) {
    try {
      const sup = JSON.parse(fs.readFileSync(supPath, 'utf8'));
      for (const e of sup.emails || []) {
        recordEntryInLedger(ledger, { email: e, status: 'suppressed' });
      }
      for (const d of sup.domains || []) {
        const cleanDom = String(d || '').toLowerCase().replace(/^www\./, '');
        if (cleanDom) {
          recordEntryInLedger(ledger, { currentWebsite: `https://${cleanDom}/`, status: 'suppressed' });
        }
      }
      for (const n of sup.businessNames || []) {
        recordEntryInLedger(ledger, { businessName: n, status: 'suppressed' });
      }
    } catch {
      // ignore malformed suppressed file
    }
  }

  const logPath = path.join(outDir, 'send-log.jsonl');
  if (fs.existsSync(logPath)) {
    try {
      const lines = fs.readFileSync(logPath, 'utf8').split('\n').filter(Boolean);
      for (const line of lines) {
        try {
          const row = JSON.parse(line);
          if (row.status === 'sent' || row.status === 'bounced') {
            recordEntryInLedger(ledger, {
              email: row.email,
              businessName: row.businessName,
              status: row.status,
            });
          }
        } catch {
          // ignore malformed line
        }
      }
    } catch {
      // ignore read failure
    }
  }
}

export function saveLedger(ledger, filePath = SENT_HASHES_PATH) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  ledger.updatedAt = new Date().toISOString();
  ledger.totalRecordedEmails = ledger.emailHashes.length;
  fs.writeFileSync(filePath, JSON.stringify(ledger, null, 2) + '\n');
}

export function loadCursor(filePath = CURSOR_PATH) {
  if (!fs.existsSync(filePath)) {
    return { version: 1, nextSourceIndex: 0, completedRuns: 0, lastRunUtcDate: null };
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return { version: 1, nextSourceIndex: 0, completedRuns: 0, lastRunUtcDate: null };
  }
}

export function saveCursor(cursor, filePath = CURSOR_PATH) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(cursor, null, 2) + '\n');
}

export async function syncFromResend(ledger, apiKey = process.env.RESEND_API_KEY) {
  if (!apiKey) {
    return {
      synced: false,
      reason: 'RESEND_API_KEY not set',
      totalFetched: 0,
      sentTodayUtc: 0,
      todayUtc: new Date().toISOString().slice(0, 10),
      eventCounts: {},
      bounceRate: 0,
      remoteEmails: new Set(),
      remoteBizKeys: new Set(),
      remoteBouncedDomains: new Set(),
      remoteSentDomains: new Set(),
      byUtcDate: {},
    };
  }

  const todayUtc = new Date().toISOString().slice(0, 10);
  let after = null;
  let totalFetched = 0;
  let sentTodayUtc = 0;
  const eventCounts = {};
  const syncedDaily = {};
  const remoteEmails = new Set();
  const remoteBizKeys = new Set();
  const remoteBouncedDomains = new Set();
  const remoteSentDomains = new Set();

  for (let page = 0; page < 250; page++) {
    const endpoint = `/emails?limit=100${after ? `&after=${encodeURIComponent(after)}` : ''}`;
    let res = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      res = await fetch(`https://api.resend.com${endpoint}`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'User-Agent': 'VinceAlvarezOutreach/2.0',
        },
        signal: AbortSignal.timeout(15000),
      });
      if (res.status !== 429) break;
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }

    if (!res || !res.ok) {
      throw new Error(`Resend /emails sync failed with HTTP ${res?.status || 'network'}`);
    }

    const payload = await res.json();
    const items = Array.isArray(payload?.data) ? payload.data : [];
    totalFetched += items.length;

    for (const item of items) {
      const ev = item.last_event || 'unknown';
      eventCounts[ev] = (eventCounts[ev] || 0) + 1;

      const day = String(item.created_at || '').slice(0, 10);
      if (day) {
        syncedDaily[day] = (syncedDaily[day] || 0) + 1;
      }
      if (day === todayUtc) {
        sentTodayUtc++;
      }

      const bizName = extractBusinessNameFromSubject(item.subject);
      if (bizName) {
        const bk = normalizeBusinessKey(bizName);
        if (bk.length >= 3) remoteBizKeys.add(bk);
      }
      const recipients = Array.isArray(item.to) ? item.to : item.to ? [item.to] : [];
      const status = ev === 'bounced' || ev === 'complained' ? ev : 'sent';

      for (const rcpt of recipients) {
        const em = normalizeEmail(rcpt);
        if (!em) continue;
        remoteEmails.add(em);
        const customDom = extractCustomDomainFromEmail(em);
        if (customDom) remoteSentDomains.add(customDom);
        if (status === 'bounced' || status === 'complained') {
          const dom = em.split('@')[1];
          if (dom && !SHARED_WEBMAIL_DOMAINS.has(dom)) {
            remoteBouncedDomains.add(dom);
          }
        }
        recordEntryInLedger(ledger, {
          email: em,
          businessName: bizName,
          currentWebsite: null,
          status,
        });
      }
    }

    if (!payload?.has_more || items.length === 0) break;
    after = items[items.length - 1].id;
    await new Promise((r) => setTimeout(r, 550));
  }

  for (const [day, count] of Object.entries(syncedDaily)) {
    ledger.dailyCounts[day] = Math.max(ledger.dailyCounts[day] || 0, count);
  }

  const bounced = eventCounts.bounced || 0;
  const bounceRate = totalFetched > 0 ? (bounced / totalFetched) * 100 : 0;

  return {
    synced: true,
    totalFetched,
    sentTodayUtc,
    todayUtc,
    eventCounts,
    bounceRate,
    remoteEmails,
    remoteBizKeys,
    remoteBouncedDomains,
    remoteSentDomains,
    byUtcDate: syncedDaily,
  };
}
