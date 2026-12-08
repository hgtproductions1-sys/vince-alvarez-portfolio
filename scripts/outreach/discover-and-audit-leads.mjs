#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'outreach');
const OUT_JSON = path.join(OUT_DIR, 'leads-100.json');
const OUT_CSV = path.join(OUT_DIR, 'leads-100.csv');

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

const SEED_DIRECTORIES = [
  // Rich Chamber & Community Directories
  {
    url: 'https://kenorachamber.com/membership-directory/',
    kind: 'kenora',
    defaultLocation: 'Kenora, ON, Canada',
    defaultCategory: 'Local Chamber Member',
  },
  {
    url: 'https://www.marshallcountychamber.com/membership-directory',
    kind: 'marshall',
    defaultLocation: 'Ohio Valley / WV & OH',
    defaultCategory: 'Regional Chamber Member',
  },
  {
    url: 'https://ahchamber.com/facet-business-directory/',
    kind: 'ahchamber',
    defaultLocation: 'Vinton / Roanoke Valley, VA',
    defaultCategory: 'Local Business',
  },
  {
    url: 'https://www.oldomaha.com/vendors/',
    kind: 'oldomaha',
    defaultLocation: 'Omaha, NE',
    defaultCategory: 'Home & Local Service Provider',
  },
  {
    url: 'https://bozemanfarmersmarket.org/vendors/',
    kind: 'bozeman',
    defaultLocation: 'Bozeman, MT',
    defaultCategory: 'Specialty Food & Artisan Maker',
  },
  {
    url: 'https://windsorfarmersmarket.com/vendors/',
    kind: 'windsor',
    defaultLocation: 'Sonoma County, CA',
    defaultCategory: 'Artisan Food & Specialty Goods',
  },
  {
    url: 'https://lavender-plums-wfdz.squarespace.com/vendors',
    kind: 'squarespace_vendors',
    defaultLocation: 'Bobcaygeon / Kawartha Lakes, ON',
    defaultCategory: 'Local Producer & Maker',
  },
  // UK Parish / Council Directories (discover siblings too)
  {
    url: 'https://brenchleyandmatfield-pc.gov.uk/business/garden-tree-works/',
    kind: 'brenchley',
    defaultLocation: 'Kent, UK',
    defaultCategory: 'Garden & Tree Services',
  },
  {
    url: 'https://brenchleyandmatfield-pc.gov.uk/business/building-trades/',
    kind: 'brenchley',
    defaultLocation: 'Kent, UK',
    defaultCategory: 'Building & Trade Services',
  },
  {
    url: 'https://brenchleyandmatfield-pc.gov.uk/business/services/',
    kind: 'brenchley',
    defaultLocation: 'Kent, UK',
    defaultCategory: 'Local Services',
  },
  {
    url: 'https://brenchleyandmatfield-pc.gov.uk/business/shops-eat-drink/',
    kind: 'brenchley',
    defaultLocation: 'Kent, UK',
    defaultCategory: 'Hospitality & Retail',
  },
  {
    url: 'https://brenchleyandmatfield-pc.gov.uk/business/health-beauty/',
    kind: 'brenchley',
    defaultLocation: 'Kent, UK',
    defaultCategory: 'Health & Beauty',
  },
  {
    url: 'https://brenchleyandmatfield-pc.gov.uk/business/arts-crafts/',
    kind: 'brenchley',
    defaultLocation: 'Kent, UK',
    defaultCategory: 'Arts, Craft & Design',
  },
  // Armstrong Spallumcheen Chamber categories
  {
    url: 'https://aschamber.com/directory/printing-and-signage/',
    kind: 'aschamber',
    defaultLocation: 'Armstrong / Okanagan, BC',
    defaultCategory: 'Printing & Commercial Services',
  },
  {
    url: 'https://aschamber.com/directory/trades-and-construction/',
    kind: 'aschamber',
    defaultLocation: 'Armstrong / Okanagan, BC',
    defaultCategory: 'Trades & Construction',
  },
  {
    url: 'https://aschamber.com/directory/retail-and-shopping/',
    kind: 'aschamber',
    defaultLocation: 'Armstrong / Okanagan, BC',
    defaultCategory: 'Retail & Boutique Shop',
  },
  {
    url: 'https://aschamber.com/directory/health-and-wellness/',
    kind: 'aschamber',
    defaultLocation: 'Armstrong / Okanagan, BC',
    defaultCategory: 'Health & Wellness',
  },
  {
    url: 'https://aschamber.com/directory/food-and-beverage/',
    kind: 'aschamber',
    defaultLocation: 'Armstrong / Okanagan, BC',
    defaultCategory: 'Food, Dining & Hospitality',
  },
  // Carmichael CA Chamber categories
  {
    url: 'https://www.carmichaelchamber.com/beauty-personal-care',
    kind: 'carmichael',
    defaultLocation: 'Carmichael, CA',
    defaultCategory: 'Beauty & Personal Care',
  },
  {
    url: 'https://www.carmichaelchamber.com/contractors-home-services',
    kind: 'carmichael',
    defaultLocation: 'Carmichael, CA',
    defaultCategory: 'Contractors & Home Services',
  },
  {
    url: 'https://www.carmichaelchamber.com/restaurants-food-catering',
    kind: 'carmichael',
    defaultLocation: 'Carmichael, CA',
    defaultCategory: 'Restaurants & Catering',
  },
  // Additional farmers market & town directories
  {
    url: 'https://danburyfarmersmarket.org/vendors/',
    kind: 'generic_blocks',
    defaultLocation: 'Danbury, CT',
    defaultCategory: 'Local Food & Craft Vendor',
  },
  {
    url: 'https://www.millcityfarmersmarket.org/weekly-vendor-list/',
    kind: 'website_crawl',
    defaultLocation: 'Minneapolis, MN',
    defaultCategory: 'Artisan Food & Maker',
  },
  {
    url: 'https://www.downtowngrowers.org/this-years-vendors',
    kind: 'website_crawl',
    defaultLocation: 'Albuquerque, NM',
    defaultCategory: 'Local Producer & Goods',
  },
  {
    url: 'https://cfmatl.org/vendor-list/',
    kind: 'website_crawl',
    defaultLocation: 'Atlanta, GA',
    defaultCategory: 'Artisan Food & Bakery',
  },
  {
    url: 'https://www.lanesborough-ma.gov/business/business_directory/home_repair___general_construction.php',
    kind: 'lanesborough',
    defaultLocation: 'Lanesborough, MA',
    defaultCategory: 'Home Repair & Construction',
  },
  {
    url: 'https://www.lanesborough-ma.gov/business/business_directory/automotive.php',
    kind: 'lanesborough',
    defaultLocation: 'Lanesborough, MA',
    defaultCategory: 'Automotive Service',
  },
  {
    url: 'https://www.lanesborough-ma.gov/business/business_directory/dining.php',
    kind: 'lanesborough',
    defaultLocation: 'Lanesborough, MA',
    defaultCategory: 'Dining & Hospitality',
  },
  {
    url: 'https://www.lanesborough-ma.gov/business/business_directory/lodging.php',
    kind: 'lanesborough',
    defaultLocation: 'Lanesborough, MA',
    defaultCategory: 'Boutique Lodging',
  },
  {
    url: 'https://www.lanesborough-ma.gov/business/business_directory/retail.php',
    kind: 'lanesborough',
    defaultLocation: 'Lanesborough, MA',
    defaultCategory: 'Local Retail',
  },
  {
    url: 'https://artonthegreende.net/2024-arts-crafts-vendors-2/',
    kind: 'generic_blocks',
    defaultLocation: 'New Castle, DE',
    defaultCategory: 'Handcrafted Goods & Art',
  },
  {
    url: 'https://www.ryderlake.com/businessdirectory',
    kind: 'generic_blocks',
    defaultLocation: 'Chilliwack, BC',
    defaultCategory: 'Local Service',
  },
];

// Verified direct legacy SMB seeds surfaced during search
const DIRECT_SITE_SEEDS = [
  {
    businessName: 'Surgical Care Specialists',
    category: 'Veterinary Surgical Practice',
    location: 'Connecticut',
    email: 'sheyman@snet.net',
    currentWebsite: 'http://surgical-care-specialists.com/',
    sourceUrl: 'http://surgical-care-specialists.com/for-veterinarians/how-to-schedule-cases/',
  },
  {
    businessName: 'Truly Organics',
    category: 'Organic Food & Wellness Products',
    location: 'United States',
    email: 'sales@truly-organics.com',
    currentWebsite: 'http://www.truly-organics.com/',
    sourceUrl: 'http://www.truly-organics.com/product/organic-pumpkin-seed-powder/',
  },
  {
    businessName: 'Glendale Collision',
    category: 'Auto Body & Collision Repair',
    location: 'United States',
    email: 'glendalecollision@sbcglobal.net',
    currentWebsite: 'https://glendalecollision.com/',
    sourceUrl: 'https://glendalecollision.com/contact-us/',
  },
  {
    businessName: 'AB Landscaping and Sod',
    category: 'Landscaping & Turf Installation',
    location: 'United States',
    email: 'info@ablandscapingandsod.com',
    currentWebsite: 'https://ablandscapingandsod.com/',
    sourceUrl: 'https://ablandscapingandsod.com/privacy-policy/',
  },
  {
    businessName: 'Pandy Inn Bed & Breakfast',
    category: 'Boutique B&B & Lodging',
    location: 'Wales, UK',
    email: null,
    currentWebsite: 'https://pandyinnbandb.co.uk/',
    sourceUrl: 'https://pandyinnbandb.co.uk/pages/contact.html',
  },
];

const EXCLUDED_DIRECTORY_EMAILS = new Set([
  'info@kenorachamber.com',
  'chamber@marshallcountychamber.com',
  'ryderlakeinfo@gmail.com',
  'info@bobcaygeonfarmersmarket.com',
  'admin@ahchamber.com',
  'director@ahchamber.com',
  'info@ahchamber.com',
  'info@bozemanfarmersmarket.org',
  'info@windsorfarmersmarket.com',
  'clerk@brenchleyandmatfield-pc.gov.uk',
  'manager@aschamber.com',
  'info@aschamber.com',
  'info@carmichaelchamber.com',
  'info@millcityfarmersmarket.org',
  'info@cfmatl.org',
  'info@downtowngrowers.org',
  'info@danburyfarmersmarket.org',
  'market@windsorfarmersmarket.com',
]);

const SKIP_EMAIL_LOCAL_RE =
  /^(noreply|no-reply|donotreply|do-not-reply|mailer-daemon|postmaster|bounce|abuse|spam|privacy|gdpr|dpo|webmaster|hostmaster|root|admin@wix|sentry|support@wordpress|support@squarespace|support@godaddy|accessibility)/i;

const SKIP_EMAIL_DOMAIN_RE =
  /(example\.com|test\.com|domain\.com|email\.com|yoursite\.com|yourdomain\.com|sentry\.io|wixpress\.com|squarespace\.com|godaddy\.com|weebly\.com|wordpress\.com|wordpress\.org|facebook\.com|instagram\.com|twitter\.com|x\.com|linkedin\.com|google\.com|gstatic\.com|w3\.org|schema\.org|\.gov$|\.gov\.uk$|\.edu$|\.mil$)/i;

const NON_TARGET_BUSINESS_RE =
  /\b(chamber of commerce|township|municipality|city of |town of |village of |county of |borough of |parish council|school district|public school|high school|elementary school|university|college|ministry|government|police|fire department|ambulance|rotary club|lions club|kiwanis|legion|church|baptist|methodist|catholic|synagogue|mosque|credit union|bank|savings bank|united way|red cross|ymca|ywca|library|museum|hospice|innovation centre|innovation center|economic development|historical society|preserve |web design|web development|seo agency|digital marketing|marketing agency|social media agency|graphic design|advertising agency|creative agency|wheelhouse creative|media group|it managed|software engineering|cloud consulting)\b/i;

const SOCIAL_HOST_RE =
  /(facebook\.com|fb\.com|instagram\.com|tiktok\.com|twitter\.com|x\.com|linkedin\.com|youtube\.com|youtu\.be|pinterest\.com|yelp\.com|tripadvisor\.com|linktr\.ee)/i;

function decodeEntities(str) {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\u003c/gi, '<')
    .replace(/\\u003e/gi, '>')
    .replace(/\\u0026/gi, '&')
    .replace(/\\\//g, '/');
}

function stripTags(html) {
  return decodeEntities(
    String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6]|tr|td|th|fieldset)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function cleanTrackingParams(urlStr) {
  try {
    const u = new URL(urlStr);
    for (const k of [...u.searchParams.keys()]) {
      if (/^(fbclid|gclid|utm_|mc_|ref$|source$)/i.test(k)) {
        u.searchParams.delete(k);
      }
    }
    return u.href;
  } catch {
    return urlStr;
  }
}

function cleanEmailCandidate(raw) {
  if (!raw) return null;
  let email = decodeEntities(raw)
    .replace(/^mailto:/i, '')
    .split(/[?#&"'\s<>]/)[0]
    .trim()
    .replace(/^[.,;:()]+|[.,;:()]+$/g, '')
    .toLowerCase();

  // Reject escaped/mangled strings or image assets
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,10}$/.test(email)) return null;
  if (/\.(png|jpe?g|gif|webp|svg|ico|css|js|pdf|woff2?)$/i.test(email)) return null;
  if (/^\d+x\d+@/i.test(email)) return null;
  if (email.includes('..')) return null;

  const [local, domain] = email.split('@');
  if (!local || !domain || local.length > 64) return null;
  if (EXCLUDED_DIRECTORY_EMAILS.has(email)) return null;
  if (SKIP_EMAIL_LOCAL_RE.test(email)) return null;
  if (SKIP_EMAIL_DOMAIN_RE.test(domain)) return null;
  return email;
}

function extractEmailsFromHtml(html) {
  const found = new Set();
  const decoded = decodeEntities(html);
  for (const m of decoded.matchAll(/mailto:([^"'\s<>?#]+)/gi)) {
    const clean = cleanEmailCandidate(m[1]);
    if (clean) found.add(clean);
  }
  for (const m of decoded.matchAll(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,10}\b/g)) {
    const clean = cleanEmailCandidate(m[0]);
    if (clean) found.add(clean);
  }
  return [...found];
}

function extractWebsiteFromHtml(html, sourceHost) {
  const candidates = [];
  const decoded = decodeEntities(html);
  for (const m of decoded.matchAll(/href=["']([^"']+)["']/gi)) {
    const href = m[1].trim();
    if (!/^https?:\/\//i.test(href)) continue;
    try {
      const u = new URL(href);
      const host = u.hostname.toLowerCase();
      if (host === sourceHost || host.endsWith('.' + sourceHost)) continue;
      if (/\.(png|jpe?g|gif|webp|svg|pdf|css|js)$/i.test(u.pathname)) continue;
      if (/google\.com\/maps|goo\.gl\/maps|share\.|twitter\.com\/intent|facebook\.com\/sharer|vimeo\.com/i.test(href)) continue;
      candidates.push(cleanTrackingParams(u.href));
    } catch {
      // skip invalid url
    }
  }
  // Prefer non-social standalone domains over social profiles
  const standalone = candidates.find((u) => !SOCIAL_HOST_RE.test(new URL(u).hostname));
  if (standalone) return { url: standalone, socialOnlyUrl: null };
  if (candidates.length > 0) return { url: null, socialOnlyUrl: candidates[0] };

  // Also check bare domain mentions like Website: www.example.com
  const bareMatch = decoded.match(/(?:website|web|site)\s*[:\-]\s*(?:https?:\/\/)?((?:www\.)?[a-z0-9-]+\.[a-z]{2,}(?:\/[^\s<"]*)?)/i);
  if (bareMatch) {
    const normalized = bareMatch[1].startsWith('http') ? bareMatch[1] : `http://${bareMatch[1]}`;
    try {
      const u = new URL(normalized);
      if (!SOCIAL_HOST_RE.test(u.hostname) && u.hostname !== sourceHost) {
        return { url: cleanTrackingParams(u.href), socialOnlyUrl: null };
      }
    } catch {
      // ignore
    }
  }

  return { url: null, socialOnlyUrl: null };
}

function normalizeBusinessName(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .replace(/^[•\-–—|:\s]+|[•\-–—|:\s]+$/g, '')
    .replace(/\s*\b(?:Chamber member|Visit Our Website|Visit Website|Read More|View Profile)\b/gi, '')
    .trim();
}

function isPlausibleBusinessName(name) {
  if (!name || name.length < 3 || name.length > 90) return false;
  if (/^https?:\/\//i.test(name) || /@/.test(name)) return false;
  if (/^(home|about|contact|website|email|phone|address|categories|vendors|directory|members|search|menu|skip to content)$/i.test(name)) {
    return false;
  }
  if (NON_TARGET_BUSINESS_RE.test(name)) return false;
  return /[a-zA-Z]{2,}/.test(name);
}

function parseDirectoryCards(html, dirSeed) {
  const sourceHost = new URL(dirSeed.url).hostname.toLowerCase();
  const entries = [];

  const pushCard = (rawName, blockHtml, categoryOverride = null, locationOverride = null) => {
    const businessName = normalizeBusinessName(stripTags(rawName));
    if (!isPlausibleBusinessName(businessName)) return;

    const emails = extractEmailsFromHtml(blockHtml);
    const { url: currentWebsite, socialOnlyUrl } = extractWebsiteFromHtml(blockHtml, sourceHost);

    // Filter out chamber/directory self-domain emails
    const filteredEmails = emails.filter((e) => !e.endsWith('@' + sourceHost.replace(/^www\./, '')));
    if (filteredEmails.length === 0 && !currentWebsite) return;

    const plain = stripTags(blockHtml);
    const phoneMatch = plain.match(/(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}|\b0\d{3,4}[\s-]?\d{5,6}\b/);
    let location = locationOverride || dirSeed.defaultLocation;
    const cityStateMatch = plain.match(/\b([A-Z][a-z]+(?:\s[A-Z][a-z]+)?,\s*(?:[A-Z]{2}|ON|BC|AB|UK|MN|NE|MT|CA|VA|WV|OH|MA|CT|GA|NM|DE))\b/);
    if (cityStateMatch) location = cityStateMatch[1];

    const categoryMatch = plain.match(/Categories?\s*[:\-]?\s*([^\n]{3,60})/i);
    const rawCat =
      categoryOverride ||
      (categoryMatch ? normalizeBusinessName(categoryMatch[1]).slice(0, 48) : dirSeed.defaultCategory);
    const category = inferFriendlyCategory(rawCat, businessName);

    entries.push({
      businessName,
      category,
      location,
      email: filteredEmails[0] || null,
      currentWebsite,
      socialOnlyUrl,
      hasPhone: Boolean(phoneMatch),
      sourceUrl: dirSeed.url,
    });
  };

  if (dirSeed.kind === 'kenora') {
    const parts = html.split(/<div[^>]+class=["'][^"']*ebd-each-directory/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h[2-5][^>]*>([\s\S]*?)<\/h[2-5]>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (dirSeed.kind === 'marshall') {
    const parts = html.split(/<div[^>]+class=["'][^"']*dmNewParagraph/i).slice(1);
    for (const part of parts) {
      if (!/mailto:/i.test(part) && !/http/i.test(part)) continue;
      const firstLine = part.match(/<(?:strong|b|p|h[2-4])[^>]*>([\s\S]*?)<\/(?:strong|b|p|h[2-4])>/i);
      if (firstLine) pushCard(firstLine[1], part);
    }
  } else if (dirSeed.kind === 'ahchamber') {
    const parts = html.split(/<div[^>]+class=["'][^"']*uabb-post-wrapper/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h3[^>]+uabb-post-heading[^>]*>([\s\S]*?)<\/h3>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (dirSeed.kind === 'bozeman') {
    const parts = html.split(/<div[^>]+class=["'][^"']*vendor["'\s>]/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (dirSeed.kind === 'oldomaha') {
    const catSections = html.split(/<div[^>]+class=["']vendor-category["']/i).slice(1);
    for (const sec of catSections) {
      const catMatch = sec.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
      const cat = catMatch ? normalizeBusinessName(stripTags(catMatch[1])) : dirSeed.defaultCategory;
      const parts = sec.split(/<div[^>]+class=["']vendor["']/i).slice(1);
      for (const part of parts) {
        const titleMatch = part.match(/<h4[^>]*>([\s\S]*?)<\/h4>/i);
        if (titleMatch) pushCard(titleMatch[1], part, cat);
      }
    }
  } else if (dirSeed.kind === 'windsor') {
    const parts = html.split(/<div[^>]+class=["'][^"']*et_pb_toggle\b/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h5[^>]+et_pb_toggle_title[^>]*>([\s\S]*?)<\/h5>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (dirSeed.kind === 'brenchley') {
    const parts = html.split(/<div[^>]+id=["']node-\d+["']/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (dirSeed.kind === 'squarespace_vendors') {
    const decoded = decodeEntities(html);
    for (const m of decoded.matchAll(/"title"\s*:\s*"([^"]{3,80})"\s*,[\s\S]{0,600}?"description"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) {
      pushCard(m[1], m[2]);
    }
    const parts = html.split(/<div[^>]+class=["'][^"']*sqs-block-html/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (dirSeed.kind === 'aschamber') {
    const parts = html.split(/<article\b|<div[^>]+class=["'][^"']*(?:listing|member|card|director)/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h[2-5][^>]*>([\s\S]*?)<\/h[2-5]>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else {
    // Generic headings + cards / list items / table rows / Lanesborough PHP / Carmel chamber
    const cardChunks = html.split(/<(?:article|tr|li|div[^>]+class=["'][^"']*(?:vendor|member|listing|business|card|item|toggle)[^"']*["'])[^>]*>/i).slice(1);
    for (const chunk of cardChunks) {
      if (chunk.length > 6000) continue;
      const heading =
        chunk.match(/<h[2-5][^>]*>([\s\S]*?)<\/h[2-5]>/i) ||
        chunk.match(/<strong[^>]*>([\s\S]*?)<\/strong>/i) ||
        chunk.match(/<a[^>]+href=["']https?:\/\/[^"']+["'][^>]*>([\s\S]*?)<\/a>/i);
      if (heading) pushCard(heading[1], chunk);
    }
  }

  return entries;
}

async function fetchWithTimeout(url, timeoutMs = 7500) {
  const start = Date.now();
  const res = await fetch(url, {
    headers: REQUEST_HEADERS,
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  const ttfbMs = Date.now() - start;
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
    return { ok: res.ok, status: res.status, finalUrl: res.url, ttfbMs, html: '', nonHtml: true };
  }
  const html = await res.text();
  return { ok: res.ok, status: res.status, finalUrl: res.url, ttfbMs, html, nonHtml: false };
}

async function findEmailOnWebsite(siteUrl, baseHtml) {
  const siteHost = new URL(siteUrl).hostname.toLowerCase().replace(/^www\./, '');
  const pickBest = (emails) =>
    emails.find((e) => e.endsWith('@' + siteHost)) || emails[0] || null;

  let emails = extractEmailsFromHtml(baseHtml);
  let best = pickBest(emails);
  if (best) return best;

  // Find likely contact page link
  const origin = new URL(siteUrl).origin;
  const contactHrefMatch = baseHtml.match(/href=["']([^"']*(?:contact|about|quote|estimate|book|inquir)[^"']*)["']/i);
  const tryUrls = [];
  if (contactHrefMatch) {
    try {
      const resolved = new URL(contactHrefMatch[1], origin).href;
      if (new URL(resolved).hostname.toLowerCase().endsWith(siteHost)) {
        tryUrls.push(resolved);
      }
    } catch {
      // ignore
    }
  }
  if (!tryUrls.includes(`${origin}/contact`) && !tryUrls.includes(`${origin}/contact-us`)) {
    tryUrls.push(`${origin}/contact`, `${origin}/contact-us`);
  }

  for (const cu of tryUrls.slice(0, 2)) {
    try {
      const res = await fetchWithTimeout(cu, 6000);
      if (res.ok && res.html) {
        best = pickBest(extractEmailsFromHtml(res.html));
        if (best) return best;
      }
    } catch {
      // ignore timeout on fallback contact URL
    }
  }
  return null;
}

const mxCache = new Map();
async function verifyMx(email) {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain) return false;
  if (mxCache.has(domain)) return mxCache.get(domain);

  const check = (async () => {
    try {
      const records = await Promise.race([
        dns.resolveMx(domain),
        new Promise((_, reject) => setTimeout(() => reject(new Error('MX timeout')), 4500)),
      ]);
      return Array.isArray(records) && records.some((r) => r.exchange && r.exchange.length > 0);
    } catch {
      return false;
    }
  })();

  mxCache.set(domain, check);
  return check;
}

function inferFriendlyCategory(rawCategory, businessName) {
  const cat = normalizeBusinessName(rawCategory);
  const genericRe = /^(local chamber member|regional chamber member|local business|local services?|regional|community service partners?|community service providers?|members?)$/i;
  if (cat && !genericRe.test(cat)) {
    return cat;
  }
  const n = String(businessName || '').toLowerCase();
  if (/\b(dental|dentist|dentistry|dds|orthodont)\b/.test(n)) return 'Dental Care';
  if (/\b(hvac|plumb|heating|cooling|air comfort|furnace)\b/.test(n)) return 'Heating, Cooling & Plumbing';
  if (/\b(roof|roofing|siding|exteriors|gutter)\b/.test(n)) return 'Roofing & Exterior';
  if (/\b(carpent|carpentry|wood|woodwork|cabinet|millwork|timber)\b/.test(n)) return 'Custom Woodworking & Carpentry';
  if (/\b(construct|remodel|contract|builder|builders|excavat|drywall|masonry|concrete|paving|paint|painting)\b/.test(n)) return 'Construction & Remodeling';
  if (/\b(landscap|lawn|tree|garden|sod|nursery|turf)\b/.test(n)) return 'Landscaping & Outdoor';
  if (/\b(auto|collision|repair|garage|motor|motors|cars|tire|brake|speedway)\b/.test(n)) return 'Automotive Service';
  if (/\b(salon|hair|barber|nail|nails|spa|beauty|massage)\b/.test(n)) return 'Salon & Wellness';
  if (/\b(bak|bakery|cafe|grill|restaurant|cater|catering|deli|cookie|cookies|bbq|seafood|pizz|taco|coffee|honey|dairy|farm)\b/.test(n)) return 'Food & Hospitality';
  if (/\b(print|sign|signs|graphics|banner|decal|banners)\b/.test(n)) return 'Printing & Signage';
  if (/\b(law|pllc|attorney|esq|legal|counsel|cpa|accounting|tax|financial|insurance)\b/.test(n)) return 'Professional & Legal Service';
  if (/\b(realtor|realty|real estate|property|properties|homes|inn|lodge|hotel)\b/.test(n)) return 'Real Estate & Hospitality';
  if (/\b(pharmacy|clinic|medical|vet|veterinary|chiropract|health|wellness|therapy)\b/.test(n)) return 'Healthcare Practice';
  if (/\b(jewel|gallery|flor|flower|bloom|craft|pottery)\b/.test(n)) return 'Artisan & Specialty Shop';
  return 'Local Service';
}

function mapConceptByIndustry(category, businessName) {
  const text = `${category} ${businessName}`.toLowerCase();
  if (/\b(remodel|remodeling|bathroom|kitchen|plumb|plumbing|roof|roofing|electric|electrical|hvac|heating|cooling|construct|construction|contract|contractor|contracting|paint|painting|fence|fencing|deck|excavat|excavating|landscap|landscaping|lawn|tree|garden|welding|collision|auto|automotive|garage|towing|window|door|handy)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/northline/',
      label: 'Northline — Precision Local Brand & Booking Concept',
    };
  }
  if (/\b(furniture|wood|woodwork|woodworking|woodworkers|cabinet|carpenter|carpentry|joiner|millwork|interiors|flooring|carpet|pottery|ceramics|candle)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/stillform/',
      label: 'Stillform — Craft & Architectural Product Concept',
    };
  }
  if (/\b(hotel|inn|lodge|lodging|resort|real estate|realtor|realty|architect|architecture|architectural|property|survey)\b/.test(text) || /b&b|bed\s*&\s*breakfast/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/aurel-house/',
      label: 'Aurel House — Architectural & Boutique Hospitality Concept',
    };
  }
  if (/\b(restaurant|bar and grill|cafe|bakery|baker|cookie|cookies|deli|cater|catering|bbq|bistro|pizza|taco|seafood|creamery|coffee|honey|jam|produce|organic|butcher|food|dairy|farm)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/opera-sol/',
      label: 'Opera Sol — Culinary & Editorial Venue Concept',
    };
  }
  if (/\b(pet|pets|dog|cat|vet|veterinary|groom|grooming|kennel|animal|boarding|equine)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/buddy-pantry/',
      label: 'Buddy Pantry — Pet Care & Storefront Concept',
    };
  }
  if (/\b(fitness|gym|martial|yoga|pilates|chiropractic|chiropractor|dental|dentist|dentistry|dds|orthodont|clinic|wellness|therapy|pharmacy|medical|spa|massage|salon|nail|nails|barber|hair|beauty)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/work/fitness-vault/',
      label: 'Fitness Vault — Live Client Platform Case Study',
    };
  }
  if (/\b(jewel|jeweler|jewelers|jewelry|watch|boutique|apparel|bridal|florist|floral|flower|flowers|bloom|blooms|gallery)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/maison-vela/',
      label: 'Maison Vela — Luxury Atelier & Showcase Concept',
    };
  }
  return {
    url: 'https://vincealvarez.site/concepts/quest-mart/',
    label: 'Quest Mart — High-Conversion Modern Storefront Concept',
  };
}

function buildTailoredCopy(lead, audit) {
  const { businessName, category, location, currentWebsite, socialOnlyUrl } = lead;
  const domainLabel = currentWebsite ? new URL(currentWebsite).hostname.replace(/^www\./, '') : null;

  if (audit.auditStatus === 'no_website') {
    const channelNote = socialOnlyUrl
      ? 'currently relies on a third-party social page without a standalone domain'
      : `shows directory listings in ${location} but no dedicated standalone website`;
    return {
      customReason: `${businessName} ${channelNote}, meaning customers searching Google for ${category.toLowerCase()} in ${location} cannot verify pricing, hours, or request a direct inquiry from an owned storefront. A fast custom website on your own domain captures those searches immediately and routes leads straight to your inbox.`,
      recommendedUpgrades: [
        `Custom mobile-first website for ${businessName} built around local ${location} search queries`,
        'Instant quote and inquiry form connected straight to your email so warm leads never go to a competitor',
        'Clear service showcase with trust credentials, hours, and click-to-call buttons on mobile',
      ],
    };
  }

  if (audit.auditStatus === 'broken_website') {
    return {
      customReason: `When checking ${domainLabel} (${audit.reasonDetail}), the site failed to load cleanly, which makes visitors searching for ${category.toLowerCase()} in ${location} bounce back to search results within seconds. Rebuilding ${domainLabel} on fast, reliably hosted infrastructure protects your credibility and recovers those lost inquiries.`,
      recommendedUpgrades: [
        `Full rebuild and reliable HTTPS hosting for ${domainLabel} with zero downtime warnings`,
        'Mobile-responsive service layout engineered for sub-second loading on cellular connections',
        'Direct inquiry and appointment capture form routed reliably to your inbox',
      ],
    };
  }

  if (audit.auditStatus === 'insecure_http') {
    return {
      customReason: `${domainLabel} is currently serving over plain HTTP without HTTPS encryption, which causes Chrome and Safari to flag the page as "Not Secure" before customers even read about your ${category.toLowerCase()} services in ${location}. Upgrading to a modern HTTPS build removes the browser warning immediately and modernizes the desktop and mobile layout.`,
      recommendedUpgrades: [
        `Forced SSL/HTTPS security and clean domain canonicalization across ${domainLabel}`,
        'Responsive mobile-first redesign eliminating pinch-to-zoom friction for phone visitors',
        'Prominent quote request and callback CTA above the fold to turn traffic into bookings',
      ],
    };
  }

  if (audit.auditStatus === 'non_mobile_legacy') {
    return {
      customReason: `A live check on ${domainLabel} showed no mobile viewport configuration${audit.extraNote ? ` (${audit.extraNote})` : ''}, so phone visitors have to pinch and zoom to navigate your ${category.toLowerCase()} info and find how to reach you. Since over 65% of local searches in ${location} happen on mobile, a clean responsive redesign makes it effortless for customers to book or request an estimate.`,
      recommendedUpgrades: [
        `Mobile-first responsive layout engineered for fast thumb navigation on ${domainLabel}`,
        'Streamlined service sections with clear pricing context and trust signals above the fold',
        'Interactive booking / quote intake connected directly to your business email',
      ],
    };
  }

  // outdated_design
  return {
    customReason: `Auditing ${domainLabel} revealed clear signs of an older web build (${audit.reasonDetail}) with no streamlined online intake flow to convert visitors browsing from ${location}. Refreshing ${businessName} with a sharp, fast-loading layout gives prospective clients an instant, confident first impression and a frictionless way to reach you.`,
    recommendedUpgrades: [
      `Contemporary visual overhaul tailored to ${businessName} with crisp typography and fast loading`,
      'Clear conversion path replacing generic email links with a structured quote/booking form',
      'Clean technical SEO metadata and OpenGraph tags for Google Maps and local referrals',
    ],
  };
}

async function auditWebsite(siteUrl) {
  if (!siteUrl) {
    return {
      auditStatus: 'no_website',
      auditSignals: ['no_standalone_website'],
      reasonDetail: 'no standalone domain',
      extraNote: '',
      html: '',
    };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(siteUrl);
  } catch {
    return {
      auditStatus: 'broken_website',
      auditSignals: ['malformed_url'],
      reasonDetail: 'malformed URL in directory',
      extraNote: '',
      html: '',
    };
  }

  const startedAt = Date.now();
  try {
    const res = await fetchWithTimeout(parsedUrl.href, 7500);
    const ttfbMs = Date.now() - startedAt;
    const html = res.html || '';
    const lower = html.toLowerCase();
    const signals = [];

    if (!res.ok || res.status >= 400) {
      if ([401, 403, 405, 406, 429].includes(res.status)) {
        return {
          auditStatus: 'already_modern',
          auditSignals: ['waf_protected'],
          reasonDetail: 'waf protected',
          extraNote: '',
          html: '',
        };
      }
      if (res.status === 404 || res.status === 410 || res.status >= 500) {
        signals.push(`http_${res.status}`);
        return {
          auditStatus: 'broken_website',
          auditSignals: signals,
          reasonDetail: `returned HTTP ${res.status}`,
          extraNote: '',
          html,
        };
      }
      return {
        auditStatus: 'already_modern',
        auditSignals: [`http_${res.status}`],
        reasonDetail: 'non-fatal status',
        extraNote: '',
        html: '',
      };
    }

    const parkedRe =
      /(domain is for sale|buy this domain|hugedomains|godaddy\.com\/forsale|sedoparking|afternic|this site can.?t be reached|account suspended|cgi-sys\/suspendedpage|website coming soon)/i;
    const isTinyNonSpa = html.trim().length < 280 && !/<script\b/i.test(html);
    if (parkedRe.test(html) || isTinyNonSpa) {
      signals.push('parked_or_empty_page');
      return {
        auditStatus: 'broken_website',
        auditSignals: signals,
        reasonDetail: 'parked or placeholder page detected',
        extraNote: '',
        html,
      };
    }

    const stayedHttp = res.finalUrl.startsWith('http://') && parsedUrl.protocol === 'http:';
    if (stayedHttp) signals.push('no_https_redirect');

    // Check if an https attempt fails when listed as http://
    let httpOnlyConfirmed = stayedHttp;
    if (stayedHttp) {
      try {
        const httpsCheck = await fetchWithTimeout(res.finalUrl.replace(/^http:\/\//i, 'https://'), 4500);
        if (!httpsCheck.ok) httpOnlyConfirmed = true;
      } catch {
        httpOnlyConfirmed = true;
      }
    }

    const hasViewport = /<meta[^>]+name=["']viewport["'][^>]*>/i.test(html);
    if (!hasViewport) signals.push('missing_viewport_meta');

    const tableCount = (html.match(/<table\b/gi) || []).length;
    if (tableCount >= 6) signals.push(`legacy_table_layout_${tableCount}`);

    const copyrightYears = [...html.matchAll(/(?:©|&copy;|copyright)\s*(?:19\d\d|20\d\d)(?:\s*[-–]\s*(20\d\d))?/gi)]
      .map((m) => Number(m[1] || m[0].match(/20\d\d|19\d\d/)?.[0]))
      .filter((y) => Number.isFinite(y) && y >= 1995 && y <= 2026);
    const maxCopyYear = copyrightYears.length ? Math.max(...copyrightYears) : null;
    if (maxCopyYear && maxCopyYear <= 2022) signals.push(`copyright_${maxCopyYear}`);

    const legacyGen =
      /(frontpage|dreamweaver|jquery-1\.[0-9]|wixstatic\.com\/media\/.*v1|weebly\.com|godaddysites|websiteserver|joomla! 1\.|generator" content="WordPress [234]\.)/i.test(
        lower
      );
    if (legacyGen) signals.push('legacy_cms_markup');

    const hasForm = /<form\b/i.test(html);
    if (!hasForm) signals.push('missing_inline_form');

    if (ttfbMs > 2200) signals.push(`slow_ttfb_${ttfbMs}ms`);

    const textWords = stripTags(html).split(/\s+/).filter(Boolean).length;
    if (textWords < 130) signals.push('sparse_copy');

    if (httpOnlyConfirmed) {
      return {
        auditStatus: 'insecure_http',
        auditSignals: signals,
        reasonDetail: 'serves unencrypted HTTP without HTTPS redirect',
        extraNote: '',
        html,
      };
    }

    if (!hasViewport || tableCount >= 8) {
      return {
        auditStatus: 'non_mobile_legacy',
        auditSignals: signals,
        reasonDetail: !hasViewport ? 'missing mobile viewport tag' : 'legacy multi-table layout',
        extraNote: maxCopyYear && maxCopyYear <= 2023 ? `copyright ${maxCopyYear}` : '',
        html,
      };
    }

    // Score outdatedness for already-HTTPS responsive sites
    const outdatedDetails = [];
    if (maxCopyYear && maxCopyYear <= 2022) outdatedDetails.push(`copyright ${maxCopyYear}`);
    if (ttfbMs > 2200) outdatedDetails.push(`${(ttfbMs / 1000).toFixed(1)}s server response`);
    if (legacyGen) outdatedDetails.push('aging template markup');
    if (!hasForm) outdatedDetails.push('no direct quote or booking form on the landing page');
    if (textWords < 130) outdatedDetails.push('minimal service content');

    const outdatedScore =
      (maxCopyYear && maxCopyYear <= 2022 ? 2 : 0) +
      (legacyGen ? 2 : 0) +
      (ttfbMs > 2200 ? 1 : 0) +
      (!hasForm ? 1 : 0) +
      (textWords < 130 ? 1 : 0);

    if (outdatedScore >= 2) {
      return {
        auditStatus: 'outdated_design',
        auditSignals: signals,
        reasonDetail: outdatedDetails.slice(0, 2).join(' and '),
        extraNote: '',
        html,
      };
    }

    return {
      auditStatus: 'already_modern',
      auditSignals: signals,
      reasonDetail: 'modern HTTPS responsive site with form',
      extraNote: '',
      html,
    };
  } catch (err) {
    const code = String(err?.cause?.code || err?.code || '');
    const msg = String(err?.cause?.message || err?.message || '');
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError' || /timeout/i.test(msg)) {
      return {
        auditStatus: 'already_modern',
        auditSignals: ['timeout_skipped'],
        reasonDetail: 'transient timeout skipped',
        extraNote: '',
        html: '',
      };
    }
    if (/CERT_|UNABLE_TO_VERIFY|ERR_TLS_CERT|SSL/i.test(code + ' ' + msg)) {
      return {
        auditStatus: 'broken_website',
        auditSignals: ['ssl_certificate_error'],
        reasonDetail: 'SSL certificate error in modern browsers',
        extraNote: '',
        html: '',
      };
    }
    if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ERR_NAME_NOT_RESOLVED/i.test(code + ' ' + msg)) {
      return {
        auditStatus: 'broken_website',
        auditSignals: [code || 'dns_or_connection_refused'],
        reasonDetail: 'domain failed to resolve or refused connection',
        extraNote: '',
        html: '',
      };
    }
    return {
      auditStatus: 'already_modern',
      auditSignals: ['transient_fetch_skipped'],
      reasonDetail: 'skipped transient fetch error',
      extraNote: '',
      html: '',
    };
  }
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

function toCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

async function main() {
  console.log('[outreach:discover] Fetching seed business directories...');
  const rawCandidates = [];

  await runPool(SEED_DIRECTORIES, 8, async (dir) => {
    try {
      const res = await fetchWithTimeout(dir.url, 10000);
      if (!res.ok || !res.html) {
        console.log(`  skip ${res.status} ${dir.url}`);
        return;
      }
      const cards = parseDirectoryCards(res.html, dir);
      console.log(`  ok   ${res.status} ${dir.url} -> ${cards.length} candidates`);
      rawCandidates.push(...cards);
    } catch (e) {
      console.log(`  err  ${dir.url} -> ${e.message}`);
    }
  });

  // Add direct legacy site seeds
  for (const seed of DIRECT_SITE_SEEDS) {
    rawCandidates.push({
      ...seed,
      socialOnlyUrl: null,
      hasPhone: true,
    });
  }

  // Deduplicate raw candidates by normalized name before live auditing
  const byName = new Map();
  for (const c of rawCandidates) {
    const key = c.businessName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!key) continue;
    const prev = byName.get(key);
    if (!prev || (!prev.email && c.email) || (!prev.currentWebsite && c.currentWebsite)) {
      byName.set(key, c);
    }
  }

  const uniqueCandidates = [...byName.values()];
  console.log(`[outreach:discover] Total unique business candidates parsed: ${uniqueCandidates.length}`);

  // Live audit + email enrichment + MX verification
  const audited = await runPool(uniqueCandidates, 12, async (cand) => {
    let audit = await auditWebsite(cand.currentWebsite);
    if (audit.auditStatus === 'already_modern') return null;

    let email = cand.email ? cleanEmailCandidate(cand.email) : null;
    if (!email && cand.currentWebsite && audit.html) {
      email = await findEmailOnWebsite(cand.currentWebsite, audit.html);
    }
    if (!email) return null;

    const mxVerified = await verifyMx(email);
    if (!mxVerified) return null;

    const concept = mapConceptByIndustry(cand.category, cand.businessName);
    const copy = buildTailoredCopy(cand, audit);

    return {
      businessName: cand.businessName,
      category: cand.category,
      location: cand.location,
      email,
      currentWebsite: cand.currentWebsite || null,
      sourceUrl: cand.sourceUrl,
      auditStatus: audit.auditStatus,
      auditSignals: audit.auditSignals,
      customReason: copy.customReason,
      recommendedUpgrades: copy.recommendedUpgrades,
      matchedConceptUrl: concept.url,
      matchedConceptLabel: concept.label,
      mxVerified: true,
    };
  });

  const valid = audited.filter(Boolean);

  // Final strict dedupe by email AND businessName
  const seenEmails = new Set();
  const seenNames = new Set();
  const deduped = [];
  for (const item of valid) {
    const ek = item.email.toLowerCase();
    const nk = item.businessName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (seenEmails.has(ek) || seenNames.has(nk)) continue;
    seenEmails.add(ek);
    seenNames.add(nk);
    deduped.push(item);
  }

  // Prioritize strongest website upgrade opportunities first (website issues + no-website mix)
  const priorityRank = {
    insecure_http: 1,
    non_mobile_legacy: 2,
    outdated_design: 3,
    broken_website: 4,
    no_website: 5,
  };
  deduped.sort((a, b) => (priorityRank[a.auditStatus] || 9) - (priorityRank[b.auditStatus] || 9));

  // Balance cap at 115 leads so there is safety headroom above 100 while ensuring strong quality
  // Make sure we keep plenty of website-issue leads AND no-website leads
  const websiteIssues = deduped.filter((l) => l.auditStatus !== 'no_website');
  const noWebsiteLeads = deduped.filter((l) => l.auditStatus === 'no_website');

  const selected = [];
  selected.push(...websiteIssues.slice(0, 75));
  for (const nw of noWebsiteLeads) {
    if (selected.length >= 115) break;
    selected.push(nw);
  }
  for (const wi of websiteIssues.slice(75)) {
    if (selected.length >= 115) break;
    selected.push(wi);
  }

  const finalLeads = selected.map((item, idx) => ({
    id: `lead-${String(idx + 1).padStart(3, '0')}`,
    ...item,
  }));

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify(finalLeads, null, 2));

  const csvHeader = [
    'id',
    'businessName',
    'category',
    'location',
    'email',
    'currentWebsite',
    'auditStatus',
    'auditSignals',
    'customReason',
    'matchedConceptUrl',
    'sourceUrl',
    'mxVerified',
  ];
  const csvLines = [
    csvHeader.join(','),
    ...finalLeads.map((l) =>
      [
        l.id,
        l.businessName,
        l.category,
        l.location,
        l.email,
        l.currentWebsite || 'None',
        l.auditStatus,
        l.auditSignals.join(';'),
        l.customReason,
        l.matchedConceptUrl,
        l.sourceUrl,
        l.mxVerified,
      ]
        .map(toCsvCell)
        .join(',')
    ),
  ];
  fs.writeFileSync(OUT_CSV, csvLines.join('\n'));

  const breakdown = finalLeads.reduce((acc, l) => {
    acc[l.auditStatus] = (acc[l.auditStatus] || 0) + 1;
    return acc;
  }, {});
  console.log(`\n[outreach:discover] Wrote ${finalLeads.length} verified leads to ${OUT_JSON}`);
  console.log('[outreach:discover] Audit breakdown:', breakdown);

  if (finalLeads.length < 100) {
    console.error(`[outreach:discover] ERROR: Found ${finalLeads.length} < 100 leads. Add more directory seeds.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
