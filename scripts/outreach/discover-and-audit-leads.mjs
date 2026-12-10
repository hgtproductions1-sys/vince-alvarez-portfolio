#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import {
  buildLedgerLookup,
  isCandidateExcluded,
  loadCursor,
  loadLedger,
  loadLocalExclusionsIntoLedger,
  saveLedger,
  syncFromResend,
} from './ledger.mjs';
import { buildDirectorySources } from './sources.mjs';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'outreach');
const OUT_JSON = path.join(OUT_DIR, 'leads-100.json');
const OUT_CSV = path.join(OUT_DIR, 'leads-100.csv');
const OUT_META = path.join(OUT_DIR, 'run-meta.json');

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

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
  'info@pschamber.org',
  'membership@pschamber.org',
  'info@ssfchamber.com',
  'info@belprechamber.com',
  'info@rantoulchamber.com',
  'info@berlinchamber.org',
  'info@teaneckchamber.org',
  'info@tysonschamber.org',
  'info@newkentchamber.org',
  'info@nanuetchamber.com',
  'info@springfieldmnchamber.org',
  'info@glencovedowntown.org',
  'info@colombianchamberpa.org',
  'colombianchamberofcommerce@gmail.com',
]);

const SKIP_EMAIL_LOCAL_RE =
  /^(noreply|no-reply|donotreply|do-not-reply|mailer-daemon|postmaster|bounce|abuse|spam|privacy|gdpr|dpo|webmaster|hostmaster|root|sentry|accessibility|press|pr|media|newsroom|legal|compliance|ir|investor|investors|careers|jobs|hr|recruiting|recruit|payroll|billing|accounts-payable|ap|ar|helpdesk|unsubscribe|optout|subscriptions|listserv|notifications|alerts|sysadmin|website_support|site_support|techsupport|webdesign|xe\.iaso|support|leads|sales-leads|copyright|example|sample)/i;

const SKIP_EMAIL_DOMAIN_RE =
  /(example\.com|test\.com|domain\.com|email\.com|website\.com|yoursite\.com|yourdomain\.com|mysite\.com|mywebsite\.com|business\.com|sentry\.io|wixpress\.com|wix\.com|squarespace\.com|godaddy\.com|weebly\.com|wordpress\.com|wordpress\.org|connections-pro\.com|constantcontact\.com|mailchimp\.com|hubspot\.com|spoton\.com|toasttab\.com|chownow\.com|popmenu\.com|getbento\.com|bentobox\.com|vizergy\.com|techaro\.lol|acuityscheduling\.com|smugmug\.com|schoolloop\.com|facebook\.com|instagram\.com|twitter\.com|x\.com|linkedin\.com|google\.com|gstatic\.com|w3\.org|schema\.org|cloudflare\.com|d3corp\.com|staffordtechnologies\.net|website-media\.com|indiantypefoundry\.com|conceptdesignstudios\.com|m18pr\.com|edwardjones\.com|statefarm\.com|allstate\.com|farmers\.com|newyorklife\.com|countryfinancial\.com|guildmortgage\.net|amerigas\.com|alaskaair\.com|aspendental\.com|aadermatology\.com|kissito\.org|bcchospital\.org|ahcsb\.org|cesa3\.org|barcelectric\.com|comcast\.com|aep\.com|covestro\.com|anytimefitness\.com|mcdonalds\.com|walmart\.com|samsclub\.com|target\.com|cvs\.com|walgreens\.com|staples\.com|comerica\.com|expeditors\.com|dsv\.com|gene\.com|nipponexpress\.com|buffalowildwings\.com|foxrentacar\.com|sonesta\.com|cetera\.com|ceterainvestors\.com|truist\.com|scouting\.org|usi\.com|sevitahealth\.com|healthplan\.org|wheelingnailers\.com|jdk-perkins\.com|unitedfp\.com|unitedway\.org|redcross\.org|bbb\.org|k12\.|\.gov$|\.gov\.uk$|\.va\.us$|\.edu$|\.mil$|\.uk$|\.co\.uk$|\.ca$|\.au$|\.de$|\.it$|\.fr$|\.nl$|\.eu$|\.ru$|\.cn$)/i;

const NON_US_HOST_RE = /\.(?:uk|co\.uk|ca|au|nz|de|it|fr|nl|es|eu|ie|ru|cn|in)$/i;

const STALE_ISP_DOMAIN_RE =
  /^(?:twcbc\.com|ne\.twcbc\.com|fairpoint\.net|comcast\.net|sbcglobal\.net|bellsouth\.net|earthlink\.net|earthlink\.com|juno\.com|mindspring\.com|charter\.net|roadrunner\.com|rr\.com|frontier\.com|windstream\.net|centurytel\.net|centurylink\.net|embarqmail\.com|verizon\.net|optonline\.net|cox\.net|att\.net|snet\.net|swave\.net|hughesteam\.net|hughes\.net|wildblue\.net|zoominternet\.net|foothills\.net|prodigy\.net|netzero\.net|netscape\.net|cs\.com|live\.com|msn\.com|aol\.com|aim\.com|wyom\.net|wvdsl\.net|suddenlink\.net|suddenlinkmail\.com|cableone\.net|sparklight\.net|consolidated\.net|midco\.net|bresnan\.net|tds\.net|ptd\.net|epix\.net|pacbell\.net|swbell\.net|ameritech\.net|flash\.net|peoplepc\.com|sympatico\.ca|rogers\.com|shaw\.ca|telus\.net|btinternet\.com)$/i;

const LEGACY_ISP_EMAIL_DOMAINS = new Set([
  'comcast.net',
  'sbcglobal.net',
  'bellsouth.net',
  'verizon.net',
  'earthlink.net',
  'earthlink.com',
  'att.net',
  'charter.net',
  'cox.net',
  'optonline.net',
  'roadrunner.com',
  'rr.com',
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
  'live.com',
  'msn.com',
  'aol.com',
  'aim.com',
  'snet.net',
  'swave.net',
]);

const NON_TARGET_BUSINESS_RE =
  /\b(chamber of commerce|township|municipality|city of |town of |village of |county of |county administrative|county parks|county fair|state fair|parks & recreation|parks and recreation|borough of |parish council|school district|public school|adult education|high school|elementary school|middle school|christian academy|charter school|university|college|ministry|ministries|government|police|sheriff|fire department|fire company|ambulance|rotary club|lions club|kiwanis|legion|vfw|shriners|boy scouts|girl scouts|junior league|soccer club|little league|booster club|roller derby|humane society|church|baptist|methodist|catholic|presbyterian|lutheran|episcopal|synagogue|mosque|fellowship|credit union|bank\b|bancorp|truist|chase bank|wells fargo|bank of america|pnc bank|us bank|huntington bank|fifth third|keybank|united way|red cross|salvation army|ymca|ywca|goodwill|library|museum|hospice|hospital|medical center|health department|health plan|sevita health|housing authority|workforce|economic development|development foundation|community foundation|community services board|discovery center|trails alliance|arts council|artist council|arts & crafts center|cesa \d|coastal trust|big brothers|counseling center|non[- ]?profit|nonprofit|historical society|preserve |better business bureau|bbb\b|web design|web development|seo agency|digital marketing|marketing agency|social media agency|graphic design|advertising agency|creative agency|media group|growth marketer|non-agency|it managed|software engineering|cloud consulting|type foundry|barrett business services|bbsi\b|edward jones|state farm|allstate|farmers insurance|new york life|country financial|guild mortgage|cetera investors|re\/max|remax|coldwell banker|keller williams|century 21|berkshire hathaway|anytime fitness|planet fitness|mcdonald'?s|chick-fil-a|ihop|perkins restaurant|subway|walmart|sam'?s club|costco|kroger|aldi|target|home depot|lowe'?s|sherwin.?williams|walgreens|cvs|staples|comcast|verizon|at&t|mediacom|nicor gas|covestro|genentech|westlake|expeditors|dsv air|nippon express|affinity gaming|acadia healthcare|holiday inn|marriott|hilton|hampton inn|best western|comfort inn|motel 6|super 8|days inn|four seasons|sonesta|fox rent a car|buffalo wild wings|alaska airlines|amerigas|aspen dental|anne arundel dermatology|barc electric|roto-rooter|servpro|mr\.?\s*rooter|benjamin franklin|one hour heating|chevrolet|ford motor|toyota|honda|volvo cars|genesis of|mercedes-benz|bmw |lexus|porsche|cadillac|subaru|nissan|hyundai|kia |volkswagen|pro color|aep[- ]|amc theatres|regal cinemas|h\s*&\s*r\s*block|jackson hewitt|liberty tax|ups store|fedex)\b/i;

const NON_TARGET_CATEGORY_RE =
  /\b(web design|web development|digital marketing|seo agency|marketing agency|social media agency|advertising agency|creative agency|branding\s*,?\s*digital marketing)\b/i;

const FAQ_OR_HEADING_RE =
  /^(what we|how to|becoming a|welcome to|about us|contact us|apply |become a|frequently asked|meet the|join the|upcoming |vendor application|sponsor|privacy policy|terms of service|sitemap|skip to)/i;

const BUSINESS_WORD_HINT_RE =
  /\b(inc|llc|ltd|corp|co|pllc|pc|lp|llp|group|studio|studios|salon|spa|dental|dentistry|clinic|chiropractic|therapy|care|health|wellness|plumbing|heating|cooling|hvac|electric|electrical|roofing|siding|remodeling|construction|contracting|contractors|builders|landscaping|lawn|tree|garden|auto|automotive|collision|motors|garage|towing|bakery|cafe|coffee|bistro|grill|pizza|restaurant|catering|kitchen|deli|taco|bbq|foods|market|shop|boutique|store|florist|floral|jewelers|jewelry|photography|design|interiors|flooring|carpentry|woodworking|cleaning|maids|pest|moving|storage|insurance|realty|real estate|properties|law|legal|attorney|cpa|accounting|tax|consulting|veterinary|vet|pet|grooming|boarding|fitness|gym|inn|hotel|lodge|supply|equipment|printing|signs|graphics|glass|window|door|locksmith|services?|solutions|associates|partners|enterprises)\b/i;

const SOCIAL_OR_PLATFORM_HOST_RE =
  /(facebook\.com|fb\.com|instagram\.com|tiktok\.com|twitter\.com|x\.com|linkedin\.com|youtube\.com|youtu\.be|pinterest\.com|yelp\.com|tripadvisor\.com|linktr\.ee|connections-pro\.com|openstreetmap\.org|tile\.openstreetmap|wp\.org|wordpress\.org|wordpress\.com|w3\.org|schema\.org|google\.com|goo\.gl|g\.page|googleapis\.com|gstatic\.com|bing\.com|duckduckgo\.com|yahoo\.com|constantcontact\.com|mailchimp\.com|eventbrite\.com|shopify\.com\/admin|wixstatic\.com|parastorage\.com|gravatar\.com|acuityscheduling\.com|smugmug\.com|mealhi5\.com|schoolloop\.com|vizergy\.com|media\.com|alaskaair\.com|newyorklife\.com|buffalowildwings\.com|foxrentacar\.com|sonesta\.com|staples\.com|comerica\.com|expeditors\.com|dsv\.com|gene\.com|nipponexpress\.com|cetera\.com|acadiacareers\.com|procolor\.com|guildmortgage\.com)/i;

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

function decodeCloudflareEmail(hex) {
  if (!hex || hex.length < 4 || hex.length % 2 !== 0) return null;
  try {
    const key = parseInt(hex.slice(0, 2), 16);
    let out = '';
    for (let i = 2; i < hex.length; i += 2) {
      out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
    }
    return out;
  } catch {
    return null;
  }
}

function cleanEmailCandidate(raw) {
  if (!raw) return null;
  const email = decodeEntities(raw)
    .replace(/^mailto:/i, '')
    .split(/[?#&"'\s<>]/)[0]
    .trim()
    .replace(/^[.,;:()]+|[.,;:()]+$/g, '')
    .toLowerCase();

  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,10}$/.test(email)) return null;
  if (/\.(png|jpe?g|gif|webp|svg|ico|css|js|pdf|woff2?)$/i.test(email)) return null;
  if (/^\d+x\d+@/i.test(email)) return null;
  if (email.includes('..')) return null;

  const [local, domain] = email.split('@');
  if (!local || !domain || local.length > 64) return null;
  if (EXCLUDED_DIRECTORY_EMAILS.has(email)) return null;
  if (SKIP_EMAIL_LOCAL_RE.test(email)) return null;
  if (SKIP_EMAIL_DOMAIN_RE.test(domain)) return null;
  if (STALE_ISP_DOMAIN_RE.test(domain)) return null;
  if (NON_US_HOST_RE.test(domain)) return null;
  return email;
}

function extractEmailsFromHtml(html) {
  const found = new Set();
  const decoded = decodeEntities(html);
  for (const m of decoded.matchAll(/data-cfemail=["']([0-9a-f]+)["']/gi)) {
    const cf = cleanEmailCandidate(decodeCloudflareEmail(m[1]));
    if (cf) found.add(cf);
  }
  for (const m of decoded.matchAll(/mailto:([^"'\s<>?#]+)/gi)) {
    const clean = cleanEmailCandidate(m[1]);
    if (clean) found.add(clean);
  }
  const visibleHtml = decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  for (const m of visibleHtml.matchAll(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,10}\b/g)) {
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
      if (NON_US_HOST_RE.test(host)) continue;
      if (/\.(png|jpe?g|gif|webp|svg|pdf|css|js)$/i.test(u.pathname)) continue;
      if (/google\.com\/maps|goo\.gl\/maps|share\.|twitter\.com\/intent|facebook\.com\/sharer|vimeo\.com/i.test(href)) {
        continue;
      }
      if (SOCIAL_OR_PLATFORM_HOST_RE.test(host)) continue;
      candidates.push(cleanTrackingParams(u.href));
    } catch {
      // skip invalid url
    }
  }
  if (candidates.length > 0) return { url: candidates[0], socialOnlyUrl: null };

  const bareMatch = decoded.match(
    /(?:website|web|site)\s*[:\-]\s*(?:https?:\/\/)?((?:www\.)?[a-z0-9-]+\.[a-z]{2,}(?:\/[^\s<"]*)?)/i
  );
  if (bareMatch) {
    const normalized = bareMatch[1].startsWith('http') ? bareMatch[1] : `http://${bareMatch[1]}`;
    try {
      const u = new URL(normalized);
      if (
        !SOCIAL_OR_PLATFORM_HOST_RE.test(u.hostname) &&
        !NON_US_HOST_RE.test(u.hostname) &&
        u.hostname !== sourceHost &&
        !/\.(png|jpe?g|gif|webp|svg|pdf|css|js)$/i.test(u.pathname)
      ) {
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
    .replace(/\s*\b(?:Chamber member|Visit Our Website|Visit Website|Read More|View Profile|Website)\b/gi, '')
    .trim();
}

function isPlausibleBusinessName(name, currentWebsite = null) {
  if (!name || name.length < 3 || name.length > 85) return false;
  if (/^https?:\/\//i.test(name) || /@/.test(name)) return false;
  if (FAQ_OR_HEADING_RE.test(name)) return false;
  if (
    /^(home|about|contact|website|email|phone|address|categories|vendors|directory|members?|search|menu|skip to content|individual|community member|new|featured|sponsors?|listings?|more info|click here|learn more)$/i.test(
      name
    )
  ) {
    return false;
  }
  if (NON_TARGET_BUSINESS_RE.test(name)) return false;
  if (!/[a-zA-Z]{2,}/.test(name)) return false;

  // Reject bare 2-word person names (e.g. "Larry Fraleigh") unless paired with a business word or custom website
  const words = name.replace(/[.,]/g, '').trim().split(/\s+/);
  if (
    words.length === 2 &&
    /^[A-Z][a-z]{1,18}$/.test(words[0]) &&
    /^[A-Z][a-z]{1,20}$/.test(words[1]) &&
    !BUSINESS_WORD_HINT_RE.test(name) &&
    !currentWebsite
  ) {
    return false;
  }
  if (/^(?:dr\.?|mr\.?|mrs\.?|ms\.?)\s+[A-Z]/i.test(name) && !BUSINESS_WORD_HINT_RE.test(name)) {
    return false;
  }

  return true;
}

function inferFriendlyCategory(rawCategory, businessName) {
  const cat = normalizeBusinessName(rawCategory);
  const genericRe =
    /^(local chamber member|regional chamber member|local business|local services?|regional|community service partners?|community service providers?|members?|general|unassigned)$/i;
  if (cat && !genericRe.test(cat) && cat.length <= 45) {
    return cat;
  }
  const n = String(businessName || '').toLowerCase();
  if (/\b(dental|dentist|dentistry|dds|orthodont)\b/.test(n)) return 'Dental Care';
  if (/\b(hvac|plumb|heating|cooling|air comfort|furnace)\b/.test(n)) return 'Heating, Cooling & Plumbing';
  if (/\b(roof|roofing|siding|exteriors|gutter)\b/.test(n)) return 'Roofing & Exterior';
  if (/\b(carpent|carpentry|wood|woodwork|cabinet|millwork|timber)\b/.test(n)) return 'Custom Woodworking & Carpentry';
  if (/\b(construct|remodel|contract|builder|builders|excavat|drywall|masonry|concrete|paving|paint|painting|electric)\b/.test(n)) {
    return 'Construction & Remodeling';
  }
  if (/\b(landscap|lawn|tree|garden|sod|nursery|turf)\b/.test(n)) return 'Landscaping & Outdoor';
  if (/\b(auto|collision|repair|garage|motor|motors|cars|tire|brake|towing)\b/.test(n)) return 'Automotive Service';
  if (/\b(salon|hair|barber|nail|nails|spa|beauty|massage|aesthetics)\b/.test(n)) return 'Salon & Wellness';
  if (/\b(bak|bakery|cafe|grill|restaurant|cater|catering|deli|cookie|cookies|bbq|seafood|pizz|taco|coffee|honey|dairy|farm|pub|bistro)\b/.test(n)) {
    return 'Food & Hospitality';
  }
  if (/\b(print|sign|signs|graphics|banner|decal|banners)\b/.test(n)) return 'Printing & Signage';
  if (/\b(law|pllc|attorney|esq|legal|counsel|cpa|accounting|tax|insurance|notary)\b/.test(n)) {
    return 'Professional & Legal Service';
  }
  if (/\b(realtor|realty|real estate|property|properties|homes|inn|lodge|hotel)\b/.test(n)) return 'Real Estate & Hospitality';
  if (/\b(pharmacy|clinic|medical|vet|veterinary|chiropract|health|wellness|therapy|orthopaedic)\b/.test(n)) {
    return 'Healthcare Practice';
  }
  if (/\b(jewel|gallery|flor|flower|bloom|craft|pottery|boutique)\b/.test(n)) return 'Artisan & Specialty Shop';
  return 'Local Service';
}

function parseDirectoryCards(html, dirSeed) {
  const sourceHost = new URL(dirSeed.url).hostname.toLowerCase();
  const entries = [];

  const pushCard = (rawName, blockHtml, { categoryOverride = null, locationOverride = null, detailUrl = null } = {}) => {
    const businessName = normalizeBusinessName(stripTags(rawName));
    const { url: currentWebsite, socialOnlyUrl } = extractWebsiteFromHtml(blockHtml, sourceHost);
    if (!isPlausibleBusinessName(businessName, currentWebsite)) return;

    const emails = extractEmailsFromHtml(blockHtml).filter(
      (e) => !e.endsWith('@' + sourceHost.replace(/^www\./, ''))
    );

    if (emails.length === 0 && !currentWebsite && !detailUrl) return;

    const plain = stripTags(blockHtml);
    let location = locationOverride || dirSeed.defaultLocation;
    const cityStateMatch = plain.match(
      /\b([A-Z][a-z]+(?:[ \t][A-Z][a-z]+){0,2},[ \t]*(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC))\b/
    );
    if (cityStateMatch) {
      location = cityStateMatch[1]
        .replace(/\s+/g, ' ')
        .trim()
        .replace(
          /^(?:Ave|Avenue|Rd|Road|Dr|Drive|Hwy|Highway|Blvd|Boulevard|Ln|Lane|Ct|Court|Pl|Place|Pkwy|Parkway|Cir|Circle|Trl|Trail|Ste|Suite|Unit|Apt|Box|Fl|Floor|Way|Turnpike|Tpke|Freeway|Fwy|Expressway|Expy)\s+/i,
          ''
        );
    }

    const categoryMatch = plain.match(/(?:Categories?|Listing Category|Business Genre|Listing Industria)\s*[:\-]?\s*([^\n]{3,60})/i);
    const rawCat =
      categoryOverride ||
      (categoryMatch ? normalizeBusinessName(categoryMatch[1]).slice(0, 48) : dirSeed.defaultCategory);
    if (NON_TARGET_CATEGORY_RE.test(rawCat) || NON_TARGET_BUSINESS_RE.test(rawCat)) return;
    const category = inferFriendlyCategory(rawCat, businessName);

    entries.push({
      businessName,
      category,
      location,
      email: emails[0] || null,
      emailFromDirectory: Boolean(emails[0]),
      currentWebsite,
      socialOnlyUrl,
      detailUrl: detailUrl || null,
      sourceUrl: dirSeed.url,
    });
  };

  if (dirSeed.kind === 'connections' || (dirSeed.kind === 'auto' && /cn-entry\b/i.test(html))) {
    const parts = html.split(/<div[^>]+class=["'][^"']*cn-entry\b/i).slice(1);
    for (const part of parts) {
      const nameMatch =
        part.match(/<span[^>]+class=["'][^"']*\borg fn\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i) ||
        part.match(/<span[^>]+class=["'][^"']*organization-name[^"']*["'][^>]*>([\s\S]*?)<\/span>/i) ||
        part.match(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/i);
      if (!nameMatch) continue;

      const locMatch = part.match(/<span[^>]+class=["']locality["'][^>]*>([^<]+)<\/span>/i);
      const regMatch = part.match(/<span[^>]+class=["']region["'][^>]*>([^<]+)<\/span>/i);
      const locationOverride =
        locMatch && regMatch ? `${stripTags(locMatch[1])}, ${stripTags(regMatch[1])}` : null;

      const catMatch = part.match(/<span[^>]+class=["'][^"']*cn-category-name[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
      const detailMatch = part.match(/href=["'](https?:\/\/[^"']+\/(?:name|member)\/[^"']+)["']/i);
      pushCard(nameMatch[1], part, {
        categoryOverride: catMatch ? stripTags(catMatch[1]) : null,
        locationOverride,
        detailUrl: detailMatch ? detailMatch[1] : null,
      });
    }
  } else if (dirSeed.kind === 'wpbdp' || (dirSeed.kind === 'auto' && /wpbdp-listing\b/i.test(html))) {
    const parts = html.split(/<div[^>]+id=["']wpbdp-listing-\d+["'][^>]*>/i).slice(1);
    for (const part of parts) {
      const titleBlock = part.match(/<div[^>]+class=["'][^"']*listing-title[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
      const titleHtml = titleBlock ? titleBlock[1] : part;
      const nameMatch = titleHtml.match(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/i) || titleHtml.match(/<a[^>]*>([\s\S]*?)<\/a>/i);
      if (!nameMatch) continue;
      const detailMatch = titleHtml.match(/href=["']([^"']+)["']/i);
      let detailUrl = null;
      if (detailMatch) {
        try {
          const resolved = new URL(detailMatch[1], dirSeed.url);
          if (resolved.hostname === new URL(dirSeed.url).hostname) {
            detailUrl = resolved.href;
          }
        } catch {
          // ignore
        }
      }
      pushCard(nameMatch[1], part, { detailUrl });
    }
  } else if (dirSeed.kind === 'ssfchamber') {
    const parts = html.split(/<div[^>]+class=["']featuredContent["'][^>]*>/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h2[^>]+featureListItemHeading[^>]*>([\s\S]*?)<\/h2>/i);
      if (titleMatch) {
        pushCard(titleMatch[1], part);
      }
    }
  } else if (dirSeed.kind === 'oldomaha' || /vendor-category/i.test(html)) {
    const catSections = html.split(/<div[^>]+class=["']vendor-category["']/i).slice(1);
    for (const sec of catSections) {
      const catMatch = sec.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
      const cat = catMatch ? normalizeBusinessName(stripTags(catMatch[1])) : dirSeed.defaultCategory;
      const parts = sec.split(/<div[^>]+class=["']vendor["']/i).slice(1);
      for (const part of parts) {
        const titleMatch = part.match(/<h4[^>]*>([\s\S]*?)<\/h4>/i);
        if (titleMatch) pushCard(titleMatch[1], part, { categoryOverride: cat });
      }
    }
  } else if (/uabb-post-wrapper/i.test(html)) {
    const parts = html.split(/<div[^>]+class=["'][^"']*uabb-post-wrapper/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h3[^>]+uabb-post-heading[^>]*>([\s\S]*?)<\/h3>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (/et_pb_toggle/i.test(html)) {
    const parts = html.split(/<div[^>]+class=["'][^"']*et_pb_toggle\b/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h5[^>]+et_pb_toggle_title[^>]*>([\s\S]*?)<\/h5>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else {
    const cardChunks = html
      .split(/<(?:article|tr|li|div[^>]+class=["'][^"']*(?:vendor|member|listing|business|card|item|toggle)[^"']*["'])[^>]*>/i)
      .slice(1);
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

function extractScopedDetailBlock(detailHtml) {
  const wpbdpMatch = detailHtml.match(/<div[^>]+id=["']wpbdp-listing-\d+["'][\s\S]*?(?=<footer|<div[^>]+id=["']footer|<\/main>)/i);
  if (wpbdpMatch) return wpbdpMatch[0];
  const cnMatch = detailHtml.match(/<div[^>]+class=["'][^"']*cn-entry\b[\s\S]*?(?=<footer|<div[^>]+id=["']footer|<\/main>)/i);
  if (cnMatch) return cnMatch[0];
  return detailHtml;
}

async function enrichFromDirectoryDetail(cand) {
  if (!cand.detailUrl || (cand.currentWebsite && cand.email)) return cand;
  try {
    const res = await fetchWithTimeout(cand.detailUrl, 6000);
    if (!res.ok || !res.html) return cand;
    const scoped = extractScopedDetailBlock(res.html);
    const sourceHost = new URL(cand.detailUrl).hostname.toLowerCase();
    const { url: site } = extractWebsiteFromHtml(scoped, sourceHost);
    const emails = extractEmailsFromHtml(scoped).filter((e) => !e.endsWith('@' + sourceHost.replace(/^www\./, '')));
    return {
      ...cand,
      currentWebsite: cand.currentWebsite || site || null,
      email: cand.email || emails[0] || null,
      emailFromDirectory: cand.emailFromDirectory || Boolean(emails[0]),
    };
  } catch {
    return cand;
  }
}

const FALLBACK_WEBMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'aol.com',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
  'ymail.com',
]);

const GENERIC_DOMAIN_TOKENS = new Set([
  'shop',
  'store',
  'home',
  'site',
  'web',
  'mail',
  'email',
  'tech',
  'cloud',
  'host',
  'hosting',
  'media',
  'studio',
  'group',
  'corp',
  'inc',
  'llc',
  'service',
  'services',
  'solution',
  'solutions',
  'support',
  'help',
  'online',
  'digital',
  'design',
  'agency',
  'company',
  'business',
  'center',
  'local',
  'usa',
]);

function domainsShareBrandToken(siteHost, emailDomain) {
  const cleanSite = siteHost.replace(/\.[a-z]{2,}(?:\.[a-z]{2,})?$/i, '');
  const cleanEmail = emailDomain.replace(/\.[a-z]{2,}(?:\.[a-z]{2,})?$/i, '');
  const siteBase = cleanSite.replace(/[^a-z0-9]/g, '');
  const emailBase = cleanEmail.replace(/[^a-z0-9]/g, '');
  if (siteBase.length >= 5 && emailBase.includes(siteBase)) return true;
  if (emailBase.length >= 5 && siteBase.includes(emailBase)) return true;
  const siteTokens = cleanSite
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4 && !GENERIC_DOMAIN_TOKENS.has(t));
  const emailTokens = cleanEmail
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4 && !GENERIC_DOMAIN_TOKENS.has(t));
  return siteTokens.some((st) => emailTokens.includes(st) || (emailBase.length >= 5 && emailBase.includes(st)));
}

async function findEmailOnWebsite(siteUrl, baseHtml) {
  const siteHost = new URL(siteUrl).hostname.toLowerCase().replace(/^www\./, '');
  const pickBest = (emails) => {
    const exactOrSub = emails.find((e) => {
      const d = e.split('@')[1] || '';
      return d === siteHost || d.endsWith('.' + siteHost) || siteHost.endsWith('.' + d);
    });
    if (exactOrSub) return exactOrSub;
    const safeFallback = emails.find((e) => {
      const [local = '', d = ''] = e.split('@');
      if (!d) return false;
      if (/^(?:support|help|sales|abuse|security|privacy|legal|billing|compliance|noreply|no-reply|webmaster|postmaster|dev|team)$/i.test(local)) {
        return false;
      }
      return FALLBACK_WEBMAIL_DOMAINS.has(d) || domainsShareBrandToken(siteHost, d);
    });
    return safeFallback || null;
  };

  let best = pickBest(extractEmailsFromHtml(baseHtml));
  if (best) return best;

  const origin = new URL(siteUrl).origin;
  const tryUrls = [];
  for (const m of baseHtml.matchAll(/href=["']([^"']*(?:contact|about|quote|estimate|book|inquir|team)[^"']*)["']/gi)) {
    try {
      const resolved = new URL(m[1], origin).href;
      if (new URL(resolved).hostname.toLowerCase().endsWith(siteHost) && !tryUrls.includes(resolved)) {
        tryUrls.push(resolved);
      }
    } catch {
      // ignore
    }
  }
  for (const fallback of [`${origin}/contact`, `${origin}/contact-us`, `${origin}/about`]) {
    if (!tryUrls.includes(fallback)) tryUrls.push(fallback);
  }

  for (const cu of tryUrls.slice(0, 3)) {
    try {
      const res = await fetchWithTimeout(cu, 5500);
      if (res.ok && res.html) {
        best = pickBest(extractEmailsFromHtml(res.html));
        if (best) return best;
      }
    } catch {
      // ignore timeout
    }
  }
  return null;
}

const mxCache = new Map();
async function verifyMxStrict(email) {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain) return false;
  if (mxCache.has(domain)) return mxCache.get(domain);

  const check = (async () => {
    try {
      const records = await Promise.race([
        dns.resolveMx(domain),
        new Promise((_, reject) => setTimeout(() => reject(new Error('MX timeout')), 4500)),
      ]);
      if (!Array.isArray(records) || records.length === 0) return false;

      // Reject null/placeholder/parked MX hosts like "~", ".", "localhost", "0.0.0.0"
      const validHosts = records
        .map((r) => String(r.exchange || '').trim().toLowerCase().replace(/\.$/, ''))
        .filter(
          (host) =>
            host &&
            /^[a-z0-9.-]+\.[a-z]{2,12}$/.test(host) &&
            !/(^localhost$|park|sedoparking|bodis|above\.com|hugedomains|unconfigured)/i.test(host)
        );
      if (validHosts.length === 0) return false;

      // Confirm at least one MX host resolves to a real IPv4 or IPv6 address
      let hostResolves = false;
      for (const mxHost of validHosts.slice(0, 2)) {
        try {
          const ips = await Promise.race([
            dns.resolve4(mxHost),
            new Promise((_, reject) => setTimeout(() => reject(new Error('A timeout')), 3000)),
          ]);
          if (Array.isArray(ips) && ips.length > 0 && ips[0] !== '0.0.0.0' && ips[0] !== '127.0.0.1') {
            hostResolves = true;
            break;
          }
        } catch {
          try {
            const ip6 = await dns.resolve6(mxHost);
            if (Array.isArray(ip6) && ip6.length > 0) {
              hostResolves = true;
              break;
            }
          } catch {
            // continue checking next MX
          }
        }
      }
      if (!hostResolves) return false;

      // Reject explicit null-SPF domains ("v=spf1 -all" with no authorized senders)
      try {
        const txt = await Promise.race([
          dns.resolveTxt(domain),
          new Promise((_, reject) => setTimeout(() => reject(new Error('TXT timeout')), 2500)),
        ]);
        const spfRecords = txt.flat().filter((t) => /^v=spf1\b/i.test(t));
        if (spfRecords.some((s) => /^v=spf1\s+-all$/i.test(s.trim()))) {
          return false;
        }
      } catch {
        // TXT optional
      }

      return true;
    } catch {
      return false;
    }
  })();

  mxCache.set(domain, check);
  return check;
}

function mapConceptByIndustry(category, businessName) {
  const text = `${category} ${businessName}`.toLowerCase();
  if (
    /\b(remodel|remodeling|bathroom|kitchen|plumb|plumbing|roof|roofing|electric|electrical|hvac|heating|cooling|construct|construction|contract|contractor|contracting|paint|painting|fence|fencing|deck|excavat|excavating|landscap|landscaping|lawn|tree|garden|welding|collision|auto|automotive|garage|towing|window|door|handy)\b/.test(
      text
    )
  ) {
    return {
      url: 'https://vincealvarez.site/concepts/northline/',
      label: 'Northline — Precision Local Brand & Booking Concept',
    };
  }
  if (
    /\b(furniture|wood|woodwork|woodworking|woodworkers|cabinet|carpenter|carpentry|joiner|millwork|interiors|flooring|carpet|pottery|ceramics|candle)\b/.test(
      text
    )
  ) {
    return {
      url: 'https://vincealvarez.site/concepts/stillform/',
      label: 'Stillform — Craft & Architectural Product Concept',
    };
  }
  if (
    /\b(hotel|inn|lodge|lodging|resort|real estate|realtor|realty|architect|architecture|architectural|property|survey)\b/.test(
      text
    ) ||
    /b&b|bed\s*&\s*breakfast/.test(text)
  ) {
    return {
      url: 'https://vincealvarez.site/concepts/aurel-house/',
      label: 'Aurel House — Architectural & Boutique Hospitality Concept',
    };
  }
  if (
    /\b(restaurant|bar and grill|cafe|bakery|baker|cookie|cookies|deli|cater|catering|bbq|bistro|pizza|taco|seafood|creamery|coffee|honey|jam|produce|organic|butcher|food|dairy|farm|pub)\b/.test(
      text
    )
  ) {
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
  if (
    /\b(fitness|gym|martial|yoga|pilates|chiropractic|chiropractor|dental|dentist|dentistry|dds|orthodont|clinic|wellness|therapy|pharmacy|medical|spa|massage|salon|nail|nails|barber|hair|beauty|orthopaedic|aesthetics)\b/.test(
      text
    )
  ) {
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
      : `shows directory listings in ${location} without a dedicated standalone website`;
    return {
      customReason: `${businessName} ${channelNote}, so people searching Google for ${category.toLowerCase()} in ${location} cannot check your services, hours, or request an estimate on an owned site. A fast custom site on your own domain captures those local searches and sends inquiries straight to your inbox.`,
      recommendedUpgrades: [
        `Custom mobile-first website for ${businessName} tailored to local ${location} searches`,
        'Direct quote and inquiry form connected straight to your email so warm leads stay with you',
        'Clear service breakdown with trust credentials, hours, and tap-to-call buttons on mobile',
      ],
    };
  }

  if (audit.auditStatus === 'broken_website') {
    return {
      customReason: `Checking ${domainLabel} returned an error (${audit.reasonDetail}), which causes visitors searching for ${category.toLowerCase()} in ${location} to leave before seeing your services. Moving ${domainLabel} onto a clean, reliably hosted build brings those lost inquiries back.`,
      recommendedUpgrades: [
        `Fresh rebuild and reliable HTTPS hosting for ${domainLabel} with zero error screens`,
        'Mobile-responsive service layout built to load quickly on cellular connections',
        'Direct quote and appointment intake routed reliably to your inbox',
      ],
    };
  }

  if (audit.auditStatus === 'insecure_http') {
    return {
      customReason: `${domainLabel} still loads over plain HTTP without HTTPS encryption, so Chrome and Safari display a "Not Secure" banner before customers even read about your ${category.toLowerCase()} work in ${location}. Moving to a modern HTTPS build removes that browser warning and updates the desktop and mobile experience together.`,
      recommendedUpgrades: [
        `Clean HTTPS/SSL security and domain canonicalization across ${domainLabel}`,
        'Responsive mobile-first layout eliminating pinch-to-zoom friction on phones',
        'Prominent quote request and callback CTA above the fold to turn traffic into bookings',
      ],
    };
  }

  if (audit.auditStatus === 'non_mobile_legacy') {
    return {
      customReason: `A live check on ${domainLabel} showed no mobile viewport setup${audit.extraNote ? ` (${audit.extraNote})` : ''}, forcing phone visitors to pinch and zoom to read your ${category.toLowerCase()} info or find how to reach you. A responsive redesign makes it simple for local customers in ${location} to call or book from their phone.`,
      recommendedUpgrades: [
        `Mobile-first responsive layout engineered for fast thumb navigation on ${domainLabel}`,
        'Clear service sections and local trust signals placed right above the fold',
        'Interactive booking or quote form wired straight to your business inbox',
      ],
    };
  }

  return {
    customReason: `Reviewing ${domainLabel} showed an older web build (${audit.reasonDetail}) with no streamlined online intake flow for prospective clients in ${location}. Refreshing ${businessName} with a sharp, fast-loading layout gives visitors a stronger first impression and a direct path to contact you.`,
    recommendedUpgrades: [
      `Clean visual refresh tailored to ${businessName} with sharp typography and fast loading`,
      'Direct quote or booking form replacing generic mailto links',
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
      siteLive: false,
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
      siteLive: false,
    };
  }

  if (NON_US_HOST_RE.test(parsedUrl.hostname)) {
    return {
      auditStatus: 'already_modern',
      auditSignals: ['non_us_domain_skipped'],
      reasonDetail: 'non-US domain skipped',
      extraNote: '',
      html: '',
      siteLive: false,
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
          siteLive: true,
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
          siteLive: false,
        };
      }
      return {
        auditStatus: 'already_modern',
        auditSignals: [`http_${res.status}`],
        reasonDetail: 'non-fatal status',
        extraNote: '',
        html: '',
        siteLive: true,
      };
    }

    const botChallengeRe =
      /(<title>\s*Just a moment\.\.\.\s*<\/title>|anubis_challenge|id=["']anubis|making sure you['’]?re not a bot|checking your browser before accessing|cf-mitigated|enable javascript and cookies to continue|__cf_chl_opt|techaro\.lol)/i;
    if (botChallengeRe.test(html)) {
      signals.push('bot_challenge_skipped');
      return {
        auditStatus: 'already_modern',
        auditSignals: signals,
        reasonDetail: 'bot protection challenge skipped',
        extraNote: '',
        html: '',
        siteLive: false,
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
        siteLive: false,
      };
    }

    const stayedHttp = res.finalUrl.startsWith('http://') && parsedUrl.protocol === 'http:';
    if (stayedHttp) signals.push('no_https_redirect');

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
    if (maxCopyYear && maxCopyYear <= 2023) signals.push(`copyright_${maxCopyYear}`);

    const legacyGen =
      /(frontpage|dreamweaver|jquery-1\.[0-9]|wixstatic\.com\/media\/.*v1|weebly\.com|godaddysites|websiteserver|joomla! 1\.|generator" content="WordPress [234]\.)/i.test(
        lower
      );
    if (legacyGen) signals.push('legacy_cms_markup');

    const hasForm = /<form\b/i.test(html);
    if (!hasForm) signals.push('missing_inline_form');

    if (ttfbMs > 2000) signals.push(`slow_ttfb_${ttfbMs}ms`);

    const textWords = stripTags(html).split(/\s+/).filter(Boolean).length;
    if (textWords < 140) signals.push('sparse_copy');

    if (httpOnlyConfirmed) {
      return {
        auditStatus: 'insecure_http',
        auditSignals: signals,
        reasonDetail: 'serves unencrypted HTTP without HTTPS redirect',
        extraNote: '',
        html,
        siteLive: true,
      };
    }

    if (!hasViewport || tableCount >= 8) {
      return {
        auditStatus: 'non_mobile_legacy',
        auditSignals: signals,
        reasonDetail: !hasViewport ? 'missing mobile viewport tag' : 'legacy multi-table layout',
        extraNote: maxCopyYear && maxCopyYear <= 2023 ? `copyright ${maxCopyYear}` : '',
        html,
        siteLive: true,
      };
    }

    const outdatedDetails = [];
    if (maxCopyYear && maxCopyYear <= 2023) outdatedDetails.push(`copyright ${maxCopyYear}`);
    if (ttfbMs > 2000) outdatedDetails.push(`${(ttfbMs / 1000).toFixed(1)}s server response`);
    if (legacyGen) outdatedDetails.push('aging template markup');
    if (!hasForm) outdatedDetails.push('no direct quote or booking form on the landing page');
    if (textWords < 140) outdatedDetails.push('minimal service content');

    const outdatedScore =
      (maxCopyYear && maxCopyYear <= 2023 ? 2 : 0) +
      (legacyGen ? 2 : 0) +
      (ttfbMs > 2000 ? 1 : 0) +
      (!hasForm ? 1 : 0) +
      (textWords < 140 ? 1 : 0);

    if (outdatedScore >= 2) {
      return {
        auditStatus: 'outdated_design',
        auditSignals: signals,
        reasonDetail: outdatedDetails.slice(0, 2).join(' and '),
        extraNote: '',
        html,
        siteLive: true,
      };
    }

    return {
      auditStatus: 'already_modern',
      auditSignals: signals,
      reasonDetail: 'modern HTTPS responsive site with form',
      extraNote: '',
      html,
      siteLive: true,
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
        siteLive: false,
      };
    }
    if (/CERT_|UNABLE_TO_VERIFY|ERR_TLS_CERT|SSL/i.test(code + ' ' + msg)) {
      return {
        auditStatus: 'broken_website',
        auditSignals: ['ssl_certificate_error'],
        reasonDetail: 'SSL certificate error in modern browsers',
        extraNote: '',
        html: '',
        siteLive: false,
      };
    }
    if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ERR_NAME_NOT_RESOLVED/i.test(code + ' ' + msg)) {
      return {
        auditStatus: 'broken_website',
        auditSignals: [code || 'dns_or_connection_refused'],
        reasonDetail: 'domain failed to resolve or refused connection',
        extraNote: '',
        html: '',
        siteLive: false,
      };
    }
    return {
      auditStatus: 'already_modern',
      auditSignals: ['transient_fetch_skipped'],
      reasonDetail: 'skipped transient fetch error',
      extraNote: '',
      html: '',
      siteLive: false,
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
  const args = process.argv.slice(2);
  const targetIdx = args.indexOf('--target');
  const targetCount = targetIdx !== -1 ? Math.max(100, Number(args[targetIdx + 1]) || 120) : 120;

  const ledger = loadLedger();
  if (process.env.RESEND_API_KEY) {
    try {
      const syncStats = await syncFromResend(ledger);
      saveLedger(ledger);
      console.log(
        `[outreach:discover] Synced Resend ledger (${syncStats.totalFetched} emails recorded, ${syncStats.sentTodayUtc} sent today UTC).`
      );
    } catch (err) {
      console.warn(`[outreach:discover] Resend sync warning: ${err.message}`);
    }
  }
  loadLocalExclusionsIntoLedger(ledger, OUT_DIR);
  const ledgerLookup = buildLedgerLookup(ledger);

  const allSources = buildDirectorySources();
  const cursorState = loadCursor();
  const startSourceIdx = Number.isInteger(cursorState.nextSourceIndex)
    ? cursorState.nextSourceIndex % allSources.length
    : 0;

  console.log(
    `[outreach:discover] Ledger exclusions active (${ledger.totalRecordedEmails} emails, ${ledger.domainHashes.length} domains, ${ledger.nameHashes.length} names). Starting at directory slice ${startSourceIdx}/${allSources.length}...`
  );

  const collected = [];
  const seenEmails = new Set();
  const seenNames = new Set();
  const seenDomains = new Set();

  let cursorOffset = 0;
  let lastScannedIndex = startSourceIdx;
  const BATCH_SIZE = 12;

  while (collected.length < targetCount && cursorOffset < allSources.length) {
    const sliceBatch = [];
    for (let i = 0; i < BATCH_SIZE && cursorOffset < allSources.length; i++, cursorOffset++) {
      const idx = (startSourceIdx + cursorOffset) % allSources.length;
      lastScannedIndex = idx;
      sliceBatch.push(allSources[idx]);
    }

    const cardsBySource = sliceBatch.map(() => []);
    await runPool(sliceBatch, 6, async (dir, batchIdx) => {
      try {
        const res = await fetchWithTimeout(dir.url, 10000);
        if (!res.ok || !res.html) {
          console.log(`  skip ${res.status} ${dir.url}`);
          return;
        }
        const cards = parseDirectoryCards(res.html, dir);
        console.log(`  ok   ${res.status} ${dir.url} -> ${cards.length} candidates`);
        cardsBySource[batchIdx] = cards;
      } catch (e) {
        console.log(`  err  ${dir.url} -> ${e.message}`);
      }
    });

    // Interleave round-robin across directories and cap per-source density for state/industry diversity
    const MAX_CARDS_PER_SOURCE = 28;
    const rawCandidates = [];
    for (let round = 0; round < MAX_CARDS_PER_SOURCE; round++) {
      let added = false;
      for (const cards of cardsBySource) {
        if (round < cards.length) {
          rawCandidates.push(cards[round]);
          added = true;
        }
      }
      if (!added) break;
    }

    // Local dedupe & ledger pre-filter before doing live website crawls
    const filteredRaw = [];
    const batchSeenNames = new Set();
    for (const c of rawCandidates) {
      const nk = c.businessName.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!nk || seenNames.has(nk) || batchSeenNames.has(nk)) continue;
      if (isCandidateExcluded(ledgerLookup, c)) continue;
      batchSeenNames.add(nk);
      filteredRaw.push(c);
    }

    for (let chunkStart = 0; chunkStart < filteredRaw.length && collected.length < targetCount; chunkStart += 36) {
      const chunk = filteredRaw.slice(chunkStart, chunkStart + 36);
      const auditedBatch = await runPool(chunk, 10, async (rawCand) => {
        const cand = await enrichFromDirectoryDetail(rawCand);
        if (isCandidateExcluded(ledgerLookup, cand)) return null;

        const audit = await auditWebsite(cand.currentWebsite);
        if (audit.auditStatus === 'already_modern') return null;

        let email = cand.email ? cleanEmailCandidate(cand.email) : null;
        let emailFromLiveSite = false;
        if (cand.currentWebsite && audit.html && audit.siteLive) {
          const liveEmail = await findEmailOnWebsite(cand.currentWebsite, audit.html);
          if (liveEmail) {
            email = cleanEmailCandidate(liveEmail);
            emailFromLiveSite = true;
          }
        }
        if (!email) return null;

        const emailDomain = email.split('@')[1]?.toLowerCase() || '';
        if (STALE_ISP_DOMAIN_RE.test(emailDomain) || LEGACY_ISP_EMAIL_DOMAINS.has(emailDomain) || NON_US_HOST_RE.test(emailDomain)) {
          return null;
        }
        if (/^(?:yahoo|ymail|rocketmail)\.com$/i.test(emailDomain) && !emailFromLiveSite) {
          return null;
        }

        // Skip broken websites whose email is on the exact same broken domain (high bounce risk)
        if (audit.auditStatus === 'broken_website' && cand.currentWebsite) {
          try {
            const siteHost = new URL(cand.currentWebsite).hostname.toLowerCase().replace(/^www\./, '');
            if (emailDomain === siteHost || emailDomain.endsWith('.' + siteHost)) return null;
          } catch {
            // ignore
          }
        }

        // When a live site exists, avoid unverified custom-domain directory emails not matching the live site domain
        if (cand.currentWebsite && audit.siteLive && !emailFromLiveSite) {
          try {
            const siteHost = new URL(cand.currentWebsite).hostname.toLowerCase().replace(/^www\./, '');
            const isModernWebmail = /^(gmail|outlook|hotmail|icloud|me|protonmail)\.com$|^proton\.me$/i.test(emailDomain);
            const matchesSite = emailDomain === siteHost || emailDomain.endsWith('.' + siteHost) || domainsShareBrandToken(siteHost, emailDomain);
            if (!isModernWebmail && !matchesSite) return null;
          } catch {
            // ignore
          }
        }

        // Final exclusion check after live enrichment
        if (isCandidateExcluded(ledgerLookup, { ...cand, email })) return null;

        const mxOk = await verifyMxStrict(email);
        if (!mxOk) return null;

        const concept = mapConceptByIndustry(cand.category, cand.businessName);
        const copy = buildTailoredCopy(cand, audit);

        return {
          businessName: cand.businessName,
          category: cand.category,
          location: cand.location,
          email,
          emailSource: emailFromLiveSite ? 'live_website' : 'directory',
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

      for (const item of auditedBatch.filter(Boolean)) {
        const ek = item.email.toLowerCase();
        const nk = item.businessName.toLowerCase().replace(/[^a-z0-9]/g, '');
        let dk = null;
        if (item.currentWebsite) {
          try {
            dk = new URL(item.currentWebsite).hostname.toLowerCase().replace(/^www\./, '');
          } catch {
            dk = null;
          }
        }
        if (seenEmails.has(ek) || seenNames.has(nk) || (dk && seenDomains.has(dk))) continue;
        seenEmails.add(ek);
        seenNames.add(nk);
        if (dk) seenDomains.add(dk);
        collected.push(item);
      }
    }

    console.log(
      `[outreach:discover] Progress: ${collected.length}/${targetCount} verified unique leads collected (scanned ${cursorOffset} slices)...`
    );
  }

  // Prioritize active live-website upgrade opportunities first (lowest bounce risk, highest relevance)
  const priorityRank = {
    insecure_http: 1,
    non_mobile_legacy: 2,
    outdated_design: 3,
    broken_website: 4,
    no_website: 5,
  };
  collected.sort((a, b) => {
    const srcScore = (b.emailSource === 'live_website' ? 1 : 0) - (a.emailSource === 'live_website' ? 1 : 0);
    if (srcScore !== 0) return srcScore;
    return (priorityRank[a.auditStatus] || 9) - (priorityRank[b.auditStatus] || 9);
  });

  // Cap no_website leads to <= 20% of the batch when website-issue leads are abundant
  const websiteIssues = collected.filter((l) => l.auditStatus !== 'no_website');
  const noWebsiteLeads = collected.filter((l) => l.auditStatus === 'no_website');
  const selected = [...websiteIssues.slice(0, targetCount)];
  for (const nw of noWebsiteLeads) {
    if (selected.length >= targetCount) break;
    if (selected.filter((s) => s.auditStatus === 'no_website').length >= Math.floor(targetCount * 0.2)) break;
    selected.push(nw);
  }
  for (const nw of noWebsiteLeads) {
    if (selected.length >= targetCount) break;
    if (!selected.includes(nw)) selected.push(nw);
  }

  const finalLeads = selected.slice(0, targetCount).map((item, idx) => ({
    id: `lead-${String(idx + 1).padStart(3, '0')}`,
    ...item,
  }));

  const breakdown = finalLeads.reduce((acc, l) => {
    acc[l.auditStatus] = (acc[l.auditStatus] || 0) + 1;
    return acc;
  }, {});
  const sourceBreakdown = finalLeads.reduce((acc, l) => {
    acc[l.emailSource] = (acc[l.emailSource] || 0) + 1;
    return acc;
  }, {});

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify(finalLeads, null, 2));
  fs.writeFileSync(
    OUT_META,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        startSourceIndex: startSourceIdx,
        nextSourceIndex: (lastScannedIndex + 1) % allSources.length,
        slicesScanned: cursorOffset,
        totalLeads: finalLeads.length,
        auditBreakdown: breakdown,
        emailSourceBreakdown: sourceBreakdown,
      },
      null,
      2
    )
  );

  const csvHeader = [
    'id',
    'businessName',
    'category',
    'location',
    'email',
    'emailSource',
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
        l.emailSource,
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
  console.log(`\n[outreach:discover] Wrote ${finalLeads.length} NEW verified leads to ${OUT_JSON}`);
  console.log('[outreach:discover] Audit breakdown:', breakdown);
  console.log('[outreach:discover] Email source breakdown:', sourceBreakdown);

  if (finalLeads.length < 100) {
    console.error(`[outreach:discover] ERROR: Found ${finalLeads.length} < 100 leads.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
