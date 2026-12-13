#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  buildLedgerLookup,
  extractCustomDomainFromEmail,
  extractWebsiteDomain,
  isCandidateExcluded,
  loadLedger,
  loadLocalExclusionsIntoLedger,
} from './ledger.mjs';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'outreach');
const LEADS_JSON = path.join(OUT_DIR, 'leads-100.json');
const PRIOR_HISTORY_JSON = path.join(OUT_DIR, 'prior-sent-history.json');
const SEND_LOG = path.join(OUT_DIR, 'send-log.jsonl');
const SUPPRESSED_JSON = path.join(OUT_DIR, 'suppressed.json');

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

async function getResendSnapshot() {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY is missing from environment.');
  const all = [];
  let after = null;
  for (let page = 0; page < 250; page++) {
    let res = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      res = await fetch(`https://api.resend.com/emails?limit=100${after ? `&after=${after}` : ''}`, {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(12000),
      });
      if (res.status !== 429) break;
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
    if (!res || !res.ok) {
      throw new Error(`Resend /emails snapshot failed with HTTP ${res?.status || 'network'}`);
    }
    const json = await res.json();
    const rows = json.data || [];
    if (rows.length === 0) break;
    all.push(...rows);
    if (!json.has_more) break;
    after = rows[rows.length - 1].id;
    await new Promise((r) => setTimeout(r, 550));
  }

  const todayUtc = new Date().toISOString().slice(0, 10);
  let todayUtcSent = 0;
  const remoteEmails = new Set();
  const remoteBizKeys = new Set();
  const remoteDomains = new Set();
  for (const r of all) {
    if (String(r.created_at || '').slice(0, 10) === todayUtc) todayUtcSent++;
    for (const t of r.to || []) {
      const em = String(t).toLowerCase();
      remoteEmails.add(em);
      const dom = extractCustomDomainFromEmail(em);
      if (dom) remoteDomains.add(dom);
    }
    const bn = extractSubjectBizName(r.subject);
    if (bn) {
      const k = normalizeBizKey(bn);
      if (k.length >= 3) remoteBizKeys.add(k);
    }
  }
  return { total: all.length, todayUtc, todayUtcSent, remoteEmails, remoteBizKeys, remoteDomains };
}

function countUnsentLeads(remote) {
  if (!fs.existsSync(LEADS_JSON)) return 0;
  let leads;
  try {
    leads = JSON.parse(fs.readFileSync(LEADS_JSON, 'utf8'));
  } catch {
    return 0;
  }
  if (!Array.isArray(leads)) return 0;

  const excludedEmails = new Set(remote.remoteEmails);
  const excludedBiz = new Set(remote.remoteBizKeys);
  const excludedDomains = new Set(remote.remoteDomains || []);

  const ledger = loadLedger();
  loadLocalExclusionsIntoLedger(ledger, OUT_DIR);
  const ledgerLookup = buildLedgerLookup(ledger);

  for (const p of [PRIOR_HISTORY_JSON, SUPPRESSED_JSON]) {
    if (!fs.existsSync(p)) continue;
    try {
      const d = JSON.parse(fs.readFileSync(p, 'utf8'));
      for (const e of d.emails || []) {
        const em = String(e).toLowerCase();
        excludedEmails.add(em);
        const dom = extractCustomDomainFromEmail(em);
        if (dom) excludedDomains.add(dom);
      }
      for (const dom of d.domains || []) excludedDomains.add(String(dom).toLowerCase());
      for (const dom of d.bouncedDomains || []) excludedDomains.add(String(dom).toLowerCase());
      for (const n of d.normalizedBusinessNames || []) excludedBiz.add(n);
      for (const n of d.businessNames || []) excludedBiz.add(normalizeBizKey(n));
    } catch {
      // ignore
    }
  }

  if (fs.existsSync(SEND_LOG)) {
    for (const line of fs.readFileSync(SEND_LOG, 'utf8').split('\n').filter(Boolean)) {
      try {
        const row = JSON.parse(line);
        if ((row.status === 'sent' || row.status === 'bounced') && row.email) {
          const em = String(row.email).toLowerCase();
          excludedEmails.add(em);
          const dom = extractCustomDomainFromEmail(em);
          if (dom) excludedDomains.add(dom);
        }
        if (row.status === 'sent' && row.businessName) {
          excludedBiz.add(normalizeBizKey(row.businessName));
        }
      } catch {
        // ignore
      }
    }
  }

  return leads.filter((l) => {
    const em = String(l.email || '').toLowerCase();
    const bk = normalizeBizKey(l.businessName);
    const ed = extractCustomDomainFromEmail(em);
    const wd = extractWebsiteDomain(l.currentWebsite);
    if (!em || excludedEmails.has(em)) return false;
    if (bk && excludedBiz.has(bk)) return false;
    if (ed && excludedDomains.has(ed)) return false;
    if (wd && excludedDomains.has(wd)) return false;
    if (isCandidateExcluded(ledgerLookup, l)) return false;
    return true;
  }).length;
}

function runNodeScript(relScript, args = []) {
  execFileSync(process.execPath, [path.join(ROOT_DIR, relScript), ...args], {
    stdio: 'inherit',
    env: process.env,
  });
}

async function main() {
  const args = process.argv.slice(2);
  const forceRefresh = args.includes('--refresh-leads');
  const dryRun = args.includes('--dry-run');

  const snap = await getResendSnapshot();
  const remaining = Math.max(0, 100 - snap.todayUtcSent);
  console.log(`[outreach:daily] UTC date ${snap.todayUtc}: sent=${snap.todayUtcSent}/100, remaining=${remaining}.`);

  if (remaining <= 0 && !dryRun) {
    console.log('[outreach:daily] Today’s 100-email UTC cap is already filled. Run again after 00:00 UTC.');
    runNodeScript('scripts/outreach/send-outreach.mjs', ['--status']);
    return;
  }

  const queuedUnsent = countUnsentLeads(snap);
  console.log(`[outreach:daily] Currently queued unsent leads: ${queuedUnsent}`);

  if (forceRefresh || queuedUnsent < Math.max(remaining, 100)) {
    console.log('[outreach:daily] Discovering & auditing a fresh batch of 120 verified US business leads...');
    runNodeScript('scripts/outreach/discover-and-audit-leads.mjs', ['--target', '120']);
  }

  runNodeScript('scripts/outreach/send-outreach.mjs', ['--verify']);
  runNodeScript('scripts/outreach/build-preview-artifact.mjs');

  if (dryRun) {
    console.log('[outreach:daily] Dry run complete — skipping live sends.');
    return;
  }

  runNodeScript('scripts/outreach/send-outreach.mjs', ['--send-campaign', '--confirm', '--limit', String(remaining)]);
  runNodeScript('scripts/outreach/send-outreach.mjs', ['--status']);
}

main().catch((err) => {
  console.error('[outreach:daily] FATAL:', err.message);
  process.exit(1);
});
