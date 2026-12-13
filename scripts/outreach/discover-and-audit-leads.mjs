#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import {
  buildLedgerLookup,
  extractCustomDomainFromEmail,
  extractWebsiteDomain,
  isCandidateExcluded,
  loadCursor,
  loadLedger,
  loadLocalExclusionsIntoLedger,
  saveCursor,
  saveLedger,
  syncFromResend,
} from './ledger.mjs';
import { buildDirectorySources } from './sources.mjs';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'outreach');
const OUT_JSON = path.join(OUT_DIR, 'leads-100.json');
const OUT_CSV = path.join(OUT_DIR, 'leads-100.csv');
const RUN_META_JSON = path.join(OUT_DIR, 'run-meta.json');
const PRIOR_HISTORY_JSON = path.join(OUT_DIR, 'prior-sent-history.json');
const SEND_LOG_JSONL = path.join(OUT_DIR, 'send-log.jsonl');
const SUPPRESSED_JSON = path.join(OUT_DIR, 'suppressed.json');
const AUDITED_CACHE_JSON = path.join(OUT_DIR, 'audited-cache.json');

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

// Direct HTML US directories (filtered against prior sends)
const SEED_DIRECTORIES = [
  {
    url: 'https://www.uwsphx.com/directory',
    kind: 'duda_uwsphx',
    defaultLocation: 'Phoenix / Peoria, AZ',
    defaultCategory: 'Local Service & Retail',
  },
  {
    url: 'https://westernhomejournal.com/business-directory/',
    kind: 'connections',
    defaultLocation: 'Mountain West, USA',
    defaultCategory: 'Home Building & Trades',
  },
  {
    url: 'https://www.oldomaha.com/vendors/',
    kind: 'oldomaha',
    defaultLocation: 'Omaha, NE',
    defaultCategory: 'Home & Local Service Provider',
  },
  {
    url: 'https://www.marshallcountychamber.com/membership-directory',
    kind: 'marshall',
    defaultLocation: 'Ohio Valley / WV & OH',
    defaultCategory: 'Regional Chamber Member',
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
    url: 'https://www.carmichaelchamber.com/beauty-personal-care',
    kind: 'carmichael',
    defaultLocation: 'Carmichael, CA',
    defaultCategory: 'Beauty & Personal Care',
  },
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
];

// Large sitemap-backed US chamber directories crawled incrementally across days
const SITEMAP_SOURCES = [
  {
    sitemapUrl: 'https://swcrc.com/wpbdp_listing-sitemap.xml',
    kind: 'wpbdp_detail',
    defaultLocation: 'Southern Wayne County, MI',
    defaultCategory: 'Local Business',
  },
  {
    sitemapUrl: 'https://www.elsobrantechamber.com/wpbdp_listing-sitemap.xml',
    kind: 'wpbdp_detail',
    defaultLocation: 'El Sobrante / East Bay, CA',
    defaultCategory: 'Local Business',
  },
  {
    sitemapUrl: 'https://brownfieldchamber.com/wpbdp_listing-sitemap.xml',
    kind: 'wpbdp_detail',
    defaultLocation: 'Brownfield, TX',
    defaultCategory: 'Local Business',
  },
  {
    sitemapUrl: 'https://springfieldmnchamber.org/wpbdp_listing-sitemap.xml',
    kind: 'wpbdp_detail',
    defaultLocation: 'Springfield, MN',
    defaultCategory: 'Local Business',
  },
  {
    sitemapUrl: 'https://www.teaneckchamber.org/wpbdp_listing-sitemap.xml',
    kind: 'wpbdp_detail',
    defaultLocation: 'Teaneck / Bergen County, NJ',
    defaultCategory: 'Local Business',
  },
  {
    sitemapUrl: 'https://poanj.org/wpbdp_listing-sitemap.xml',
    kind: 'wpbdp_detail',
    defaultLocation: 'New Jersey, NJ',
    defaultCategory: 'Local Business',
  },
  {
    sitemapUrl: 'https://newkentchamber.org/wpbdp_listing-sitemap.xml',
    kind: 'wpbdp_detail',
    defaultLocation: 'New Kent County, VA',
    defaultCategory: 'Local Business',
  },
  {
    sitemapUrl: 'https://hamiltoncoc.org/wpbdp_listing-sitemap.xml',
    kind: 'wpbdp_detail',
    defaultLocation: 'Hamilton County, FL',
    defaultCategory: 'Local Business',
  },
  {
    sitemapUrl: 'https://ahchamber.com/directory-sitemap.xml',
    kind: 'ahchamber_detail',
    defaultLocation: 'Alleghany Highlands, VA',
    defaultCategory: 'Local Business',
  },
  {
    sitemapUrl: 'https://berlinchamber.org/wpbdp_listing-sitemap.xml',
    kind: 'wpbdp_detail',
    defaultLocation: 'Berlin / Eastern Shore, MD',
    defaultCategory: 'Local Business',
  },
  {
    sitemapUrl: 'https://tysonschamber.org/wpbdp_listing-sitemap.xml',
    kind: 'wpbdp_detail',
    defaultLocation: 'Tysons / Northern Virginia, VA',
    defaultCategory: 'Local Business',
  },
];

// Paginated WPBDP US chamber directories crawled incrementally when sitemaps aren't exposed
const PAGINATED_WPBDP_SOURCES = [
  {
    baseUrl: 'https://washingtonutchamber.com/business-directory/',
    kind: 'wpbdp_detail',
    defaultLocation: 'Washington / St. George, UT',
    defaultCategory: 'Local Business',
    maxPages: 25,
  },
  {
    baseUrl: 'https://belprechamber.com/membership-directory/',
    kind: 'wpbdp_detail',
    defaultLocation: 'Belpre / Mid-Ohio Valley, OH',
    defaultCategory: 'Local Business',
    maxPages: 25,
  },
  {
    baseUrl: 'https://rhchamber.com/business-directory/',
    kind: 'wpbdp_detail',
    defaultLocation: 'Raeford / Hoke County, NC',
    defaultCategory: 'Local Business',
    maxPages: 25,
  },
  {
    baseUrl: 'https://albanyclintonchamber.com/membership-directory/',
    kind: 'wpbdp_detail',
    defaultLocation: 'Albany / Clinton County, KY',
    defaultCategory: 'Local Business',
    maxPages: 20,
  },
  {
    baseUrl: 'https://yarmouthmaine.org/business-directory-wpbdp/',
    kind: 'wpbdp_detail',
    defaultLocation: 'Yarmouth, ME',
    defaultCategory: 'Local Business',
    maxPages: 20,
  },
  {
    baseUrl: 'https://pajarovalleychamber.com/business-directory/',
    kind: 'wpbdp_detail',
    defaultLocation: 'Watsonville / Pajaro Valley, CA',
    defaultCategory: 'Local Business',
    maxPages: 15,
  },
];

const EXCLUDED_DIRECTORY_DOMAINS = new Set([
  'kenorachamber.com',
  'marshallcountychamber.com',
  'bobcaygeonfarmersmarket.com',
  'ahchamber.com',
  'bozemanfarmersmarket.org',
  'windsorfarmersmarket.com',
  'brenchleyandmatfield-pc.gov.uk',
  'aschamber.com',
  'carmichaelchamber.com',
  'millcityfarmersmarket.org',
  'cfmatl.org',
  'downtowngrowers.org',
  'danburyfarmersmarket.org',
  'berlinchamber.org',
  'hamiltoncoc.org',
  'tysonschamber.org',
  'newkentchamber.org',
  'chambersmc.org',
  'uwsphx.com',
  'westernhomejournal.com',
  'oldomaha.com',
  'artonthegreende.net',
  'lanesborough-ma.gov',
  'swcrc.com',
  'elsobrantechamber.com',
  'brownfieldchamber.com',
  'springfieldmnchamber.org',
  'teaneckchamber.org',
  'poanj.org',
  'pajarovalleychamber.com',
  'washingtonutchamber.com',
  'belprechamber.com',
  'rhchamber.com',
  'albanyclintonchamber.com',
  'yarmouthmaine.org',
  'glenpoolchamber.org',
  'galvestonchamber.com',
  'pschamber.org',
  'ssfchamber.com',
  'rantoulchamber.com',
  'fennimore.com',
  'nanuetchamber.com',
  'glencovedowntown.org',
  'villageofhomerny.gov',
  'colombianchamberpa.org',
  'independenceohio.org',
  'insidetheisle.com',
  'donalsonville-seminole.org',
  'copticchamber.com',
  'chamberofthewillistons.com',
  'bgchamber.net',
  'carlisleiachamber.org',
  'mountaingrovechamber.com',
  'tremontil.gov',
  'farmvillencchamber.org',
]);

const EXCLUDED_DIRECTORY_EMAILS = new Set([
  'ryderlakeinfo@gmail.com',
]);

// Legacy residential ISP domains with high historical bounce rates + non-target hosts
const STALE_ISP_DOMAIN_RE =
  /^(?:[a-z0-9-]+\.)?(?:twcbc\.com|rr\.com)$|^(?:fairpoint\.net|fairpoint\.com|ntelos\.net|lumos\.net|comcast\.net|sbcglobal\.net|bellsouth\.net|earthlink\.net|earthlink\.com|earthlink\.org|juno\.com|mindspring\.com|charter\.net|roadrunner\.com|frontier\.com|frontiernet\.net|windstream\.net|windstream\.com|centurytel\.net|centurylink\.net|centurylink\.com|embarqmail\.com|embarq\.com|verizon\.net|optonline\.net|cox\.net|att\.net|swave\.net|hughesteam\.net|hughes\.net|hughes\.com|wildblue\.net|zoominternet\.net|foothills\.net|prodigy\.net|netzero\.net|netscape\.net|cs\.com|live\.com|msn\.com|aol\.com|aim\.com|snet\.net|wyom\.net|wvdsl\.net|suddenlink\.net|suddenlink\.com|suddenlinkmail\.com|cableone\.net|cableone\.com|sparklight\.net|consolidated\.net|midco\.net|bresnan\.net|tds\.net|ptd\.net|ptdprolog\.net|epix\.net|atlanticbb\.net|breezeline\.net|rcn\.com|astound\.net|wowway\.com|mchsi\.com|mediacombb\.net|insightbb\.com|knology\.net|sonic\.net|gvtc\.com|comporium\.net|gci\.net|acsalaska\.net|mtaonline\.net|alaska\.net|twc\.com|spectrum\.net|pacbell\.net|swbell\.net|ameritech\.net|flash\.net|peoplepc\.com|sympatico\.ca|rogers\.com|shaw\.ca|telus\.net|btinternet\.com)$/i;

const LEGACY_WEBMAIL_DOMAIN_RE =
  /^(?:yahoo|ymail|rocketmail|hotmail|live|msn|aol|aim|mac|googlemail)\.com$/i;

const SKIP_EMAIL_LOCAL_RE =
  /^(?:noreply|no-reply|donotreply|do-not-reply|mailer-daemon|postmaster|bounce|abuse|spam|privacy|gdpr|dpo|webmaster|hostmaster|root|sentry|accessibility|careers|jobs|hr|press|legal|dmca|security|compliance|billing|leads|sales-leads|webdesign|copyright|example|sample|test|user|email|name|marketing|newsletter|feedback|media|news|editor|membership|volunteer|donations|fraud(?:\.finders)?|support@)/i;

const SKIP_EMAIL_DOMAIN_RE =
  /(example\.com|mysite\.com|website\.com|mywebsite\.com|business\.com|test\.com|domain\.com|email\.com|yoursite\.com|yourdomain\.com|sentry\.io|sentry-next\.wixpress\.com|wixpress\.com|wix\.com|squarespace\.com|godaddy\.com|weebly\.com|wordpress\.com|wordpress\.org|facebook\.com|instagram\.com|twitter\.com|x\.com|linkedin\.com|google\.com|gstatic\.com|w3\.org|schema\.org|cloudflare\.com|d3corp\.com|staffordtechnologies\.net|website-media\.com|indiantypefoundry\.com|conceptdesignstudios\.com|m18pr\.com|foodbooking\.com|wellnessliving\.com|erieinsurance\.com|ncdar\.org|chilivingcommunities\.org|commonspirit\.org|gardant\.com|sales\.[a-z0-9-]+\.|\.gov$|\.gov\.uk$|\.edu$|\.mil$|\.k12\.|\.uk$|\.co\.uk$|\.ca$|\.au$|\.de$|\.it$|\.fr$|\.nl$|\.eu$|\.ru$|\.cn$)/i;

const NON_US_HOST_RE = /\.(?:uk|co\.uk|ca|au|nz|de|it|fr|nl|es|eu|ie|ru|cn|in)$/i;

const NON_US_TEXT_RE =
  /\b(?:[A-Z]\d[A-Z]\s*\d[A-Z]\d|Canada|United Kingdom|British Columbia|Alberta|Saskatchewan|Manitoba|Quebec|Nova Scotia|New Brunswick|Newfoundland|Australia|Deutschland|Germany|France|Netherlands)\b|(?:,\s*(?:ON|BC|AB|QC|MB|SK|NS|NB|NL|PE|YT|NT|NU)\b)/i;

const NON_TARGET_BUSINESS_RE =
  /\b(chamber of commerce|township|municipality|city of |town of |village of |county of |county administrative|county auditor|county treasurer|county commissioners|county parks|county fair|state fair|parks & recreation|parks and recreation|borough of |parish council|online services only|school district|school board|public schools?|adult education|high school|elementary school|middle school|christian academy|charter school|education foundation|university|college|ministry|ministries|fellowship|government|police|sheriff|fire department|fire engine|fire company|ambulance|rotary club|lions club|kiwanis|legion|vfw|shriners|boy scouts|girl scouts|junior league|soccer club|little league|booster club|woman[’']?s club|women[’']?s club|garden club|civic club|newspaper|county times|abc store|power company|electric cooperative|public utility|natural gas|task force|food pantry|drop in center|legacy of hope|share group|roller derby|roller dolls|what we are bringing|children with hair loss|land trust|soroptimist|clean energy program|conservatory foundation|legacy foundation|disability network|santa society|integrated health network|proclaiming grace|humane society|heritage center|healthcare district|chapter dar\b|nami\b|church|baptist|methodist|catholic|presbyterian|lutheran|episcopal|synagogue|mosque|credit union|bank\b|bancorp|savings bank|truist|chase bank|wells fargo|bank of america|pnc bank|us bank|huntington bank|fifth third|keybank|united way|red cross|salvation army|ymca|ywca|goodwill|library|museum|hospice|hospital|medical center|health department|health plan|sevita health|housing authority|head start|family resource|workforce|casa |innovation centre|innovation center|economic development|development foundation|community foundation|community services board|discovery center|trails alliance|arts council|artist council|arts & crafts center|cesa \d|coastal trust|big brothers|counseling center|non[- ]?profit|nonprofit|historical society|preserve |better business bureau|bbb\b|web design|web development|seo agency|digital marketing|media marketing|marketing agency|social media agency|graphic design|advertising agency|creative agency|branding consulting|brand consulting|marketing consulting|wheelhouse creative|media group|growth marketer|non-agency|it managed|software engineering|cloud consulting|type foundry|barrett business services|bbsi\b|state farm|allstate|farmers insurance|new york life|edward jones|country financial|guild mortgage|ruoff mortgage|cetera investors|re\/max|remax|coldwell banker|keller williams|century 21|berkshire hathaway|exp realty|holiday inn|marriott|hilton|hampton inn|best western|comfort inn|motel 6|super 8|days inn|four seasons|sonesta|anytime fitness|planet fitness|h\s*&\s*r\s*block|jackson hewitt|liberty tax|operating engineers|international union|teamsters|afl-cio|mcdonald'?s|chick-fil-a|dairy queen|texas roadhouse|bealls|ihop|perkins restaurant|subway|walmart|sam'?s club|costco|kroger|aldi|target|home depot|lowe'?s|sherwin.?williams|walgreens|cvs|staples|comcast|verizon|at&t|mediacom|nicor gas|covestro|genentech|westlake|expeditors|dsv air|nippon express|affinity gaming|acadia healthcare|fox rent a car|buffalo wild wings|alaska airlines|amerigas|aspen dental|anne arundel dermatology|barc electric|roto-rooter|servpro|mr\.?\s*rooter|benjamin franklin|one hour heating|chevrolet|ford motor|toyota|honda|volvo cars|genesis of|mercedes-benz|bmw |lexus|porsche|cadillac|subaru|nissan|hyundai|kia |volkswagen|pro color|aep[- ]|amc theatres|regal cinemas|steptoe|amazon|ups store|fedex)\b/i;

const NON_TARGET_CATEGORY_RE =
  /\b(web design|web development|digital marketing|seo agency|marketing agency|social media agency|advertising agency|creative agency|branding\s*,?\s*digital marketing)\b/i;

const FAQ_OR_HEADING_RE =
  /^(?:\*+|what we|how to|becoming a|welcome to|about us|contact us|apply |become a|frequently asked|meet the|join the|upcoming |vendor application|sponsor|privacy policy|terms of service|sitemap|skip to)/i;

const BUSINESS_WORD_HINT_RE =
  /\b(inc|llc|ltd|corp|co|pllc|pc|lp|llp|group|studio|studios|salon|spa|dental|dentistry|clinic|chiropractic|therapy|care|health|wellness|plumbing|heating|cooling|hvac|electric|electrical|roofing|siding|remodeling|construction|contracting|contractors|builders|landscaping|lawn|tree|garden|auto|automotive|collision|motors|garage|towing|bakery|cafe|coffee|bistro|grill|pizza|restaurant|catering|kitchen|deli|taco|bbq|foods|market|shop|boutique|store|florist|floral|jewelers|jewelry|photography|design|interiors|flooring|carpentry|woodworking|cleaning|maids|pest|moving|storage|insurance|realty|real estate|properties|law|legal|attorney|cpa|accounting|tax|consulting|veterinary|vet|pet|grooming|boarding|fitness|gym|inn|hotel|lodge|supply|equipment|printing|signs|graphics|glass|window|door|locksmith|services?|solutions|associates|partners|enterprises)\b/i;

const SOCIAL_HOST_RE =
  /(facebook\.com|fb\.com|instagram\.com|tiktok\.com|twitter\.com|x\.com|linkedin\.com|youtube\.com|youtu\.be|pinterest\.com|yelp\.com|tripadvisor\.com|linktr\.ee|maps\.app\.goo\.gl|goo\.gl\/maps|google\.com\/maps)/i;

const NON_CLIENT_SITE_RE =
  /(d3corp\.com|staffordtechnologies\.net|wordpress\.org|wp\.org|w3\.org|schema\.org|gmpg\.org|website-media\.com|fonts\.googleapis\.com|typekit\.net|wpconsent\.com|cloudfront\.net|cloudflare\.com|cdn-website\.com|squarespace\.com|wixstatic\.com|connections-pro\.com|openstreetmap\.org|tile\.openstreetmap|parastorage\.com|gravatar\.com|acuityscheduling\.com|smugmug\.com|constantcontact\.com|mailchimp\.com|eventbrite\.com|foodbooking\.com|wellnessliving\.com|erieinsurance\.com|ncdar\.org|chilivingcommunities\.org|commonspirit\.org|gardant\.com|alaskaair\.com|newyorklife\.com|buffalowildwings\.com|foxrentacar\.com|sonesta\.com|staples\.com|comerica\.com|expeditors\.com|dsv\.com|gene\.com|nipponexpress\.com|cetera\.com|acadiacareers\.com|procolor\.com|guildmortgage\.com)/i;

function normalizeBizKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/,?\s+(inc|llc|ltd|corp|co|pllc|pc|pa)\.?$/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function getRootHost(urlOrHost) {
  try {
    const host = urlOrHost.includes('://') ? new URL(urlOrHost).hostname : urlOrHost;
    return host.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function decodeEntities(str) {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;|&#34;|&ldquo;|&rdquo;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ndash;|&mdash;/gi, '-')
    .replace(/&hellip;/gi, '...')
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
      if (/^(fbclid|gclid|utm_|mc_|ref$|source$|se_campaign)/i.test(k)) {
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
  let pre = decodeEntities(raw);
  try {
    pre = decodeURIComponent(pre);
  } catch {
    pre = pre.replace(/%20/gi, ' ');
  }
  let email = pre
    .replace(/^mailto:/i, '')
    .trim()
    .split(/[?#&"'\s<>]/)[0]
    .trim()
    .replace(/^[.,;:()]+|[.,;:()]+$/g, '')
    .toLowerCase();

  if (!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,10}$/.test(email)) return null;
  if (/\.(png|jpe?g|gif|webp|svg|ico|css|js|pdf|woff2?)$/i.test(email)) return null;
  if (/^\d+x\d+@/i.test(email)) return null;
  if (email.includes('..')) return null;

  const [local, domain] = email.split('@');
  if (!local || !domain || local.length > 64) return null;
  if (EXCLUDED_DIRECTORY_EMAILS.has(email)) return null;
  if ([...EXCLUDED_DIRECTORY_DOMAINS].some((d) => domain === d || domain.endsWith('.' + d))) return null;
  if (SKIP_EMAIL_LOCAL_RE.test(email)) return null;
  if (SKIP_EMAIL_DOMAIN_RE.test(domain)) return null;
  if (STALE_ISP_DOMAIN_RE.test(domain)) return null;
  if (LEGACY_WEBMAIL_DOMAIN_RE.test(domain)) return null;
  return email;
}

function extractEmailsFromHtml(html) {
  const found = new Set();
  const decoded = decodeEntities(html);
  for (const m of decoded.matchAll(/data-cfemail=["']([0-9a-f]+)["']/gi)) {
    const cf = cleanEmailCandidate(decodeCloudflareEmail(m[1]));
    if (cf) found.add(cf);
  }
  for (const m of decoded.matchAll(/mailto:\s*([^"'\s<>?#]+)/gi)) {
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
      if (NON_CLIENT_SITE_RE.test(host)) continue;
      if (/\.(png|jpe?g|gif|webp|svg|pdf|css|js|xml|ico)$/i.test(u.pathname)) continue;
      if (/google\.com\/maps|goo\.gl\/maps|share\.|twitter\.com\/intent|facebook\.com\/sharer|vimeo\.com/i.test(href)) continue;
      candidates.push(cleanTrackingParams(u.href));
    } catch {
      // skip invalid url
    }
  }
  const standalone = candidates.find((u) => {
    const host = new URL(u).hostname;
    return !SOCIAL_HOST_RE.test(host) && !NON_US_HOST_RE.test(host);
  });
  if (standalone) return { url: standalone, socialOnlyUrl: null };
  const anyNonSocial = candidates.find((u) => !SOCIAL_HOST_RE.test(new URL(u).hostname));
  if (anyNonSocial) return { url: anyNonSocial, socialOnlyUrl: null };
  if (candidates.length > 0) return { url: null, socialOnlyUrl: candidates[0] };

  const bareMatch = decoded.match(/(?:website|web|site)\s*[:\-]\s*(?:https?:\/\/)?((?:www\.)?[a-z0-9-]+\.[a-z]{2,}(?:\/[^\s<"]*)?)/i);
  if (bareMatch) {
    const normalized = bareMatch[1].startsWith('http') ? bareMatch[1] : `http://${bareMatch[1]}`;
    try {
      const u = new URL(normalized);
      if (!SOCIAL_HOST_RE.test(u.hostname) && u.hostname !== sourceHost && !NON_CLIENT_SITE_RE.test(u.hostname)) {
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
    .replace(/\s+\|\s+.*$/, '')
    .replace(/\s+/g, ' ')
    .replace(/^[•\-–—|:\s]+|[•\-–—|:\s]+$/g, '')
    .replace(/\.\.+$/, '.')
    .replace(/\s*\b(?:Chamber member|Visit Our Website|Visit Website|Read More|View Profile)\b/gi, '')
    .trim();
}

function isPlausibleBusinessName(name, currentWebsite = null) {
  if (!name || name.length < 3 || name.length > 90) return false;
  if (/^https?:\/\//i.test(name) || /@/.test(name)) return false;
  if (FAQ_OR_HEADING_RE.test(name)) return false;
  if (
    /^(home|about|contact|website|email|phone|address|categories|vendors|directory|business directory|member directory|membership directory|listing|members?|search|menu|skip to content|individual|community member|new|featured|sponsors?|listings?|more info|click here|learn more)$/i.test(
      name
    )
  ) {
    return false;
  }
  if (NON_TARGET_BUSINESS_RE.test(name)) return false;
  if (!/[a-zA-Z]{2,}/.test(name)) return false;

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
  const genericRe = /^(local chamber member|regional chamber member|local business|local services?|regional|community service partners?|community service providers?|members?|local service & retail|general|unassigned)$/i;
  if (cat && !genericRe.test(cat) && cat.length <= 48) {
    return cat;
  }
  const n = String(businessName || '').toLowerCase();
  if (/\b(dental|dentist|dentistry|dds|orthodont)\b/.test(n)) return 'Dental Care';
  if (/\b(hvac|plumb|heating|cooling|air comfort|furnace)\b/.test(n)) return 'Heating, Cooling & Plumbing';
  if (/\b(roof|roofing|siding|exteriors|gutter)\b/.test(n)) return 'Roofing & Exterior';
  if (/\b(carpent|carpentry|wood|woodwork|cabinet|millwork|timber)\b/.test(n)) return 'Custom Woodworking & Carpentry';
  if (/\b(construct|remodel|contract|builder|builders|excavat|drywall|masonry|concrete|paving|paint|painting|insulat|flooring|electric)\b/.test(n)) return 'Construction & Remodeling';
  if (/\b(landscap|lawn|tree|garden|sod|nursery|turf)\b/.test(n)) return 'Landscaping & Outdoor';
  if (/\b(auto|collision|repair|garage|motor|motors|cars|tire|brake|towing|rv)\b/.test(n)) return 'Automotive & Repair Service';
  if (/\b(salon|hair|barber|nail|nails|spa|beauty|massage|aesthetics)\b/.test(n)) return 'Salon & Wellness';
  if (/\b(bak|bakery|cafe|grill|restaurant|cater|catering|deli|cookie|cookies|bbq|seafood|pizz|taco|coffee|honey|dairy|farm|winery|vineyard|distill|pub|bistro)\b/.test(n)) return 'Food & Hospitality';
  if (/\b(print|sign|signs|graphics|banner|decal|banners)\b/.test(n)) return 'Printing & Signage';
  if (/\b(law|pllc|attorney|esq|legal|counsel|cpa|accounting|tax|financial|insurance|notary)\b/.test(n)) return 'Professional & Legal Service';
  if (/\b(realtor|realty|real estate|property|properties|homes|inn|lodge|hotel)\b/.test(n)) return 'Real Estate & Hospitality';
  if (/\b(pharmacy|clinic|medical|vet|veterinary|chiropract|health|wellness|therapy|orthopaedic)\b/.test(n)) return 'Healthcare Practice';
  if (/\b(jewel|gallery|flor|flower|bloom|craft|pottery|boutique)\b/.test(n)) return 'Artisan & Specialty Shop';
  return 'Local Service';
}

function parseDirectoryCards(html, dirSeed) {
  const sourceHost = new URL(dirSeed.url).hostname.toLowerCase();
  const entries = [];

  const pushCard = (rawName, blockHtml, categoryOverride = null, locationOverride = null, explicitWebsite = null, detailUrl = null) => {
    const businessName = normalizeBusinessName(stripTags(rawName));
    const extracted = explicitWebsite ? { url: explicitWebsite, socialOnlyUrl: null } : extractWebsiteFromHtml(blockHtml, sourceHost);
    const currentWebsite = extracted.url;
    const socialOnlyUrl = extracted.socialOnlyUrl;
    if (!isPlausibleBusinessName(businessName, currentWebsite)) return;

    const emails = extractEmailsFromHtml(blockHtml);
    const filteredEmails = emails.filter((e) => !e.endsWith('@' + sourceHost.replace(/^www\./, '')));
    if (filteredEmails.length === 0 && !currentWebsite && !detailUrl) return;

    const plain = stripTags(blockHtml);
    const phoneMatch = plain.match(/(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}/);
    let location = locationOverride || dirSeed.defaultLocation;
    const cityStateMatch = plain.match(/\b([A-Z][a-z]+(?:\s[A-Z][a-z]+)?,\s*(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC))\b/);
    if (cityStateMatch) {
      location = cityStateMatch[1]
        .replace(/\s+/g, ' ')
        .trim()
        .replace(
          /^(?:Ave|Avenue|Rd|Road|Dr|Drive|Hwy|Highway|Blvd|Boulevard|Ln|Lane|Ct|Court|Pl|Place|Pkwy|Parkway|Cir|Circle|Trl|Trail|Ste|Suite|Unit|Apt|Box|Fl|Floor|Way|Turnpike|Tpke)\s+/i,
          ''
        );
    }

    const categoryMatch = plain.match(/(?:Categories?|Listing Category|Business Genre)\s*[:\-]?\s*([^\n]{3,60})/i);
    const rawCat =
      categoryOverride ||
      (categoryMatch ? normalizeBusinessName(categoryMatch[1]).slice(0, 48) : dirSeed.defaultCategory);
    if (NON_TARGET_CATEGORY_RE.test(rawCat) || NON_TARGET_BUSINESS_RE.test(rawCat)) return;
    const category = inferFriendlyCategory(rawCat, businessName);

    entries.push({
      businessName,
      category,
      location,
      email: filteredEmails[0] || null,
      emailSource: filteredEmails[0] ? 'directory' : null,
      currentWebsite,
      socialOnlyUrl,
      detailUrl: detailUrl || null,
      hasPhone: Boolean(phoneMatch),
      sourceUrl: dirSeed.url,
    });
  };

  if (dirSeed.kind === 'duda_uwsphx') {
    const parts = html.split(/<div[^>]+class=["'][^"']*dmRespCol[^"']*["'][^>]*>/i).slice(1);
    for (const part of parts) {
      if (!/mailto:/i.test(part) && !/runtime_url=/i.test(part)) continue;
      if (part.length > 7000) continue;
      const titleMatch = part.match(/<h[2-5][^>]*>([\s\S]*?)<\/h[2-5]>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (dirSeed.kind === 'connections' || (dirSeed.kind === 'auto' && /\bcn-entry\b/i.test(html))) {
    const parts = html.split(/<div[^>]+class=["'][^"']*\bcn-entry\b[^"']*["']/i).slice(1);
    for (const part of parts) {
      const nameMatch =
        part.match(/class=["'][^"']*organization-name[^"']*["'][^>]*>([\s\S]*?)<\/span>/i) ||
        part.match(/class=["'][^"']*org fn[^"']*["'][^>]*>([\s\S]*?)<\/span>/i) ||
        part.match(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/i);
      const webMatch =
        part.match(/class=["'][^"']*cn-link\s+website[^"']*["'][\s\S]{0,300}?href=["'](https?:\/\/[^"']+)["']/i) ||
        part.match(/<span class=["']cn-image-style["'][\s\S]{0,200}?href=["'](https?:\/\/[^"']+)["']/i);
      const catMatch = part.match(/cn-category-name[^>]*>([\s\S]*?)<\/span>/i);
      const locMatch = part.match(/<span class=["']locality["']>([^<]+)<\/span>[\s\S]{0,80}?<span class=["']region["']>([^<]+)<\/span>/i);
      const loc = locMatch ? `${stripTags(locMatch[1])}, ${stripTags(locMatch[2])}` : dirSeed.defaultLocation;
      const detailMatch = part.match(/href=["'](https?:\/\/[^"']+\/(?:name|member)\/[^"']+)["']/i);
      if (nameMatch) {
        pushCard(
          nameMatch[1],
          part,
          catMatch ? stripTags(catMatch[1]) : null,
          loc,
          webMatch ? cleanTrackingParams(webMatch[1]) : null,
          detailMatch ? detailMatch[1] : null
        );
      }
    }
  } else if (dirSeed.kind === 'wpbdp' || (dirSeed.kind === 'auto' && /\bwpbdp-listing\b/i.test(html))) {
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
      pushCard(nameMatch[1], part, null, null, null, detailUrl);
    }
  } else if (dirSeed.kind === 'ssfchamber') {
    const parts = html.split(/<div[^>]+class=["']featuredContent["'][^>]*>/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h2[^>]+featureListItemHeading[^>]*>([\s\S]*?)<\/h2>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (dirSeed.kind === 'marshall') {
    const parts = html.split(/<div[^>]+class=["'][^"']*dmNewParagraph/i).slice(1);
    for (const part of parts) {
      if (!/mailto:/i.test(part) && !/http/i.test(part)) continue;
      const firstLine = part.match(/<(?:strong|b|p|h[2-4])[^>]*>([\s\S]*?)<\/(?:strong|b|p|h[2-4])>/i);
      if (firstLine) pushCard(firstLine[1], part);
    }
  } else if (dirSeed.kind === 'bozeman') {
    const parts = html.split(/<div[^>]+class=["'][^"']*vendor["'\s>]/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (dirSeed.kind === 'oldomaha' || (dirSeed.kind === 'auto' && /vendor-category/i.test(html))) {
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
  } else if (dirSeed.kind === 'windsor' || (dirSeed.kind === 'auto' && /et_pb_toggle\b/i.test(html))) {
    const parts = html.split(/<div[^>]+class=["'][^"']*et_pb_toggle\b/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h5[^>]+et_pb_toggle_title[^>]*>([\s\S]*?)<\/h5>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else if (dirSeed.kind === 'auto' && /uabb-post-wrapper/i.test(html)) {
    const parts = html.split(/<div[^>]+class=["'][^"']*uabb-post-wrapper/i).slice(1);
    for (const part of parts) {
      const titleMatch = part.match(/<h3[^>]+uabb-post-heading[^>]*>([\s\S]*?)<\/h3>/i);
      if (titleMatch) pushCard(titleMatch[1], part);
    }
  } else {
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

function parseDetailListingPage(html, detailUrl, source) {
  const sourceHost = new URL(detailUrl).hostname.toLowerCase();
  if (source.kind === 'ahchamber_detail') {
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const businessName = normalizeBusinessName(stripTags(h1?.[1] || ''));
    if (!isPlausibleBusinessName(businessName)) return null;

    const webMatch = html.match(/href=["'](https?:\/\/[^"']+)["'][^>]*>\s*<span[^>]*>\s*VISIT OUR WEBSITE/i)
      || html.match(/class=["'][^"']*fl-button[^"']*["'][^>]*href=["'](https?:\/\/[^"']+)["']/i);
    const currentWebsite = webMatch && !SOCIAL_HOST_RE.test(webMatch[1]) ? cleanTrackingParams(webMatch[1]) : null;

    // Extract email from the EMAIL tab block
    const emailBlock = html.match(/uabb-tab-title[^>]*>\s*EMAIL[\s\S]{0,600}?class=["'][^"']*uabb-text-editor[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const emails = emailBlock ? extractEmailsFromHtml(emailBlock[1]) : [];
    const email = emails.find((e) => !e.endsWith('@' + sourceHost.replace(/^www\./, ''))) || null;

    if (!email && !currentWebsite) return null;
    const catMatch = html.match(/rel=["']tag["'][^>]*>([^<]+)<\/a>/i);
    const category = inferFriendlyCategory(catMatch ? stripTags(catMatch[1]) : source.defaultCategory, businessName);

    return {
      businessName,
      category,
      location: source.defaultLocation,
      email,
      emailSource: email ? 'directory' : null,
      currentWebsite,
      socialOnlyUrl: null,
      hasPhone: true,
      sourceUrl: detailUrl,
    };
  }

  // wpbdp_detail
  const listingStart = html.indexOf('class="listing-details') !== -1 ? html.indexOf('class="listing-details') : html.indexOf('wpbdp-listing');
  const titleMatch =
    html.match(/<div class=["']listing-title["'][^>]*>\s*<h\d[^>]*>([\s\S]*?)<\/h\d>/i) ||
    html.match(/wpbdp-field-(?:business_name|company_name)[\s\S]{0,250}?class=["']value["'][^>]*>([\s\S]*?)<\/(?:span|div)>/i) ||
    html.match(/<h1[^>]*class=["'][^"']*entry-title[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i) ||
    html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const businessName = normalizeBusinessName(stripTags(titleMatch?.[1] || ''));
  if (!isPlausibleBusinessName(businessName)) return null;

  const detailsScope = listingStart !== -1 ? html.slice(listingStart, listingStart + 24000) : html;
  if (NON_US_TEXT_RE.test(stripTags(detailsScope))) return null;

  const websiteBlock = detailsScope.match(
    /wpbdp-field-(?:website|business_website|website_address|business_website_address|company_website|url)\b[\s\S]{0,650}?(?:<\/div>\s*<\/div>|<\/div>)/i
  );
  const websiteHrefMatch =
    detailsScope.match(/wpbdp-field-(?:website|business_website|website_address|business_website_address|company_website|url)\b[\s\S]{0,600}?href=["'](https?:\/\/[^"']+)["']/i) ||
    (websiteBlock ? websiteBlock[0].match(/class=["']value["'][^>]*>[\s\S]{0,200}?((?:https?:\/\/)?(?:www\.)?[a-z0-9-]+\.[a-z]{2,}(?:\/[^\s<"]*)?)/i) : null);

  const emailField = detailsScope.match(
    /wpbdp-field-(?:email|business_email|business_contact_email|contact_email|email_address)\b[\s\S]{0,600}?class=["']value["'][^>]*>([\s\S]*?)<\/div>/i
  );
  const catField = detailsScope.match(
    /wpbdp-field-(?:listing_category|category|business_genre|business_type)\b[\s\S]{0,700}?(?:rel=["']tag["'][^>]*>([^<]+)<\/a>|class=["']value["'][^>]*>([\s\S]*?)<\/div>)/i
  );
  const cityField = detailsScope.match(/wpbdp-field-city\b[\s\S]{0,250}?class=["']value["'][^>]*>([^<]+)<\/div>/i);
  const stateField = detailsScope.match(/wpbdp-field-state\b[\s\S]{0,250}?class=["']value["'][^>]*>([^<]+)<\/div>/i);
  const addrField = detailsScope.match(/wpbdp-field-(?:address_?|business_address|street_address)\b[\s\S]{0,400}?class=["']value["'][^>]*>([\s\S]*?)<\/div>/i);

  let currentWebsite = null;
  let socialOnlyUrl = null;
  if (websiteHrefMatch) {
    try {
      const rawWeb = /^https?:\/\//i.test(websiteHrefMatch[1]) ? websiteHrefMatch[1] : `https://${websiteHrefMatch[1]}`;
      const u = new URL(rawWeb);
      if (!SOCIAL_HOST_RE.test(u.hostname) && !NON_CLIENT_SITE_RE.test(u.hostname) && u.hostname !== sourceHost) {
        currentWebsite = cleanTrackingParams(u.href);
      } else if (SOCIAL_HOST_RE.test(u.hostname)) {
        socialOnlyUrl = cleanTrackingParams(u.href);
      }
    } catch {
      // ignore invalid URL
    }
  }

  const emails = emailField ? extractEmailsFromHtml(emailField[1]) : [];
  const email = emails.find((e) => !e.endsWith('@' + sourceHost.replace(/^www\./, ''))) || null;

  if (!email && !currentWebsite) return null;

  let location = source.defaultLocation;
  if (cityField && stateField) {
    location = `${stripTags(cityField[1])}, ${stripTags(stateField[1])}`;
  } else if (cityField) {
    location = `${stripTags(cityField[1])}, ${source.defaultLocation.split(',').pop()?.trim() || 'USA'}`;
  } else if (addrField) {
    const addrPlain = stripTags(addrField[1]);
    const cs = addrPlain.match(/\b([A-Z][a-z]+(?:\s[A-Z][a-z]+)?,?\s+(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY))\b/);
    if (cs) location = cs[1].replace(/\s+([A-Z]{2})$/, ', $1').replace(',,', ',');
  }

  const rawCat = catField ? stripTags(catField[1] || catField[2] || '') : source.defaultCategory;
  const category = inferFriendlyCategory(rawCat, businessName);
  return {
    businessName,
    category,
    location,
    email,
    emailSource: email ? 'directory' : null,
    currentWebsite,
    socialOnlyUrl,
    hasPhone: true,
    sourceUrl: detailUrl,
  };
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
  if (!contentType.includes('text/html') && !contentType.includes('application/xhtml') && !contentType.includes('xml')) {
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
    const { url: site, socialOnlyUrl } = extractWebsiteFromHtml(scoped, sourceHost);
    const emails = extractEmailsFromHtml(scoped).filter((e) => !e.endsWith('@' + sourceHost.replace(/^www\./, '')));
    return {
      ...cand,
      currentWebsite: cand.currentWebsite || site || null,
      socialOnlyUrl: cand.socialOnlyUrl || socialOnlyUrl || null,
      email: cand.email || emails[0] || null,
      emailSource: cand.emailSource || (emails[0] ? 'directory' : null),
    };
  } catch {
    return cand;
  }
}

function emailMatchesBrandOrSite(email, siteHost, businessName = '', trustedDirectoryEmail = null) {
  if (trustedDirectoryEmail && email === trustedDirectoryEmail.toLowerCase()) return true;
  const domain = email.split('@')[1] || '';
  if (domain === siteHost || domain.endsWith('.' + siteHost)) return true;
  if (/^(gmail|outlook|icloud|me|protonmail)\.com$|^proton\.me$/i.test(domain)) {
    return true;
  }
  const siteBase = siteHost.replace(/\.[a-z0-9-]+$/, '').replace(/[^a-z0-9]/g, '');
  const domBase = domain.replace(/\.[a-z0-9-]+$/, '').replace(/[^a-z0-9]/g, '');
  if (siteBase.length >= 4 && domBase.length >= 4 && (domBase.includes(siteBase) || siteBase.includes(domBase))) {
    return true;
  }
  const tokens = `${businessName} ${siteHost.replace(/\.[a-z0-9-]+$/, '')}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4 && !/^(services|solutions|design|studio|group|company|enterprises|home|homes|local|omaha|atlanta|arizona|mountain|valley)$/i.test(t));
  return tokens.some((tok) => domBase.includes(tok));
}

async function findEmailOnWebsite(siteUrl, baseHtml, businessName = '', trustedDirectoryEmail = null) {
  const siteHost = getRootHost(siteUrl);
  const pickBest = (emails) => {
    const exact = emails.filter((e) => e.endsWith('@' + siteHost));
    const roleEmail = exact.find((e) => /^(info|contact|hello|office|sales|estimates|estimate|service|support|team|inquiries|admin|mail|frontdesk|booking|bookings|appointments|reservations|desk|orders|help)@/i.test(e));
    if (roleEmail) return roleEmail;
    if (exact.length > 0) return exact[0];
    const relevant = emails.filter((e) => emailMatchesBrandOrSite(e, siteHost, businessName, trustedDirectoryEmail));
    const custom = relevant.find((e) => !/@(gmail|yahoo|ymail|outlook|hotmail|icloud|me|protonmail)\.com$|@proton\.me$/i.test(e));
    return custom || relevant[0] || null;
  };

  let best = pickBest(extractEmailsFromHtml(baseHtml));
  if (best) return { email: best, source: 'website' };

  const origin = new URL(siteUrl).origin;
  const tryUrls = [];
  for (const m of baseHtml.matchAll(/href=["']([^"']*(?:contact|about|quote|estimate|book|inquir|reach|team|connect)[^"']*)["']/gi)) {
    try {
      const resolved = new URL(m[1], origin).href;
      if (getRootHost(resolved) === siteHost && !tryUrls.includes(resolved) && !/\.(pdf|jpe?g|png|gif|webp|svg)$/i.test(resolved)) {
        tryUrls.push(resolved);
      }
    } catch {
      // ignore
    }
    if (tryUrls.length >= 4) break;
  }
  for (const fallback of [`${origin}/contact`, `${origin}/contact-us`, `${origin}/about`, `${origin}/about-us`]) {
    if (!tryUrls.includes(fallback)) tryUrls.push(fallback);
  }

  const subResults = await Promise.allSettled(
    tryUrls.slice(0, 4).map((cu) => fetchWithTimeout(cu, 4000))
  );
  for (const r of subResults) {
    if (r.status === 'fulfilled' && r.value?.ok && r.value?.html) {
      best = pickBest(extractEmailsFromHtml(r.value.html));
      if (best) return { email: best, source: 'website' };
    }
  }
  return { email: null, source: null };
}

const mxCache = new Map();
async function verifyMxAndHost(email) {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain || STALE_ISP_DOMAIN_RE.test(domain) || LEGACY_WEBMAIL_DOMAIN_RE.test(domain) || NON_US_HOST_RE.test(domain)) return false;
  if (mxCache.has(domain)) return mxCache.get(domain);

  const check = (async () => {
    try {
      const records = await Promise.race([
        dns.resolveMx(domain),
        new Promise((_, reject) => setTimeout(() => reject(new Error('MX timeout')), 4500)),
      ]);
      if (!Array.isArray(records) || records.length === 0) return false;
      const validMx = records
        .filter((r) => r.exchange && r.exchange.length > 2 && !/^(?:localhost|0\.0\.0\.0|\.)$/i.test(r.exchange) && !/(?:sedoparking|bodis|nullmx|parked|park-mx|parkingcrew|above\.com|hugedomains|uniregistry)/i.test(r.exchange))
        .sort((a, b) => a.priority - b.priority);
      if (validMx.length === 0) return false;
      // Confirm lowest-priority MX exchange resolves to a live A/AAAA IP
      const host = validMx[0].exchange.replace(/\.$/, '');
      try {
        const ips = await Promise.race([
          dns.resolve4(host).catch(() => dns.resolve6(host)),
          new Promise((_, reject) => setTimeout(() => reject(new Error('A timeout')), 3500)),
        ]);
        return Array.isArray(ips) && ips.length > 0;
      } catch {
        return false;
      }
    } catch {
      return false;
    }
  })();

  mxCache.set(domain, check);
  return check;
}

function mapConceptByIndustry(category, businessName) {
  const text = `${category} ${businessName}`.toLowerCase();
  if (/\b(remodel|remodeling|bathroom|kitchen|plumb|plumbing|roof|roofing|electric|electrical|hvac|heating|cooling|construct|construction|contract|contractor|contracting|paint|painting|fence|fencing|deck|excavat|excavating|landscap|landscaping|lawn|tree|garden|welding|collision|auto|automotive|garage|towing|window|door|handy|rv)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/northline/',
      label: 'Northline · Precision Local Brand & Booking Concept',
    };
  }
  if (/\b(furniture|wood|woodwork|woodworking|woodworkers|cabinet|carpenter|carpentry|joiner|millwork|interiors|flooring|carpet|pottery|ceramics|candle|insulation)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/stillform/',
      label: 'Stillform · Craft & Architectural Product Concept',
    };
  }
  if (/\b(hotel|inn|lodge|lodging|resort|real estate|realtor|realty|architect|architecture|architectural|property|survey)\b/.test(text) || /b&b|bed\s*&\s*breakfast/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/aurel-house/',
      label: 'Aurel House · Architectural & Boutique Hospitality Concept',
    };
  }
  if (/\b(restaurant|bar and grill|cafe|bakery|baker|cookie|cookies|deli|cater|catering|bbq|bistro|pizza|taco|seafood|creamery|coffee|honey|jam|produce|organic|butcher|food|dairy|farm|winery|vineyard|whiskey)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/opera-sol/',
      label: 'Opera Sol · Culinary & Editorial Venue Concept',
    };
  }
  if (/\b(pet|pets|dog|cat|vet|veterinary|groom|grooming|kennel|animal|boarding|equine)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/buddy-pantry/',
      label: 'Buddy Pantry · Pet Care & Storefront Concept',
    };
  }
  if (/\b(fitness|gym|martial|yoga|pilates|chiropractic|chiropractor|dental|dentist|dentistry|dds|orthodont|clinic|wellness|therapy|pharmacy|medical|spa|massage|salon|nail|nails|barber|hair|beauty)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/work/fitness-vault/',
      label: 'Fitness Vault · Live Client Platform Case Study',
    };
  }
  if (/\b(jewel|jeweler|jewelers|jewelry|watch|boutique|apparel|bridal|florist|floral|flower|flowers|bloom|blooms|gallery)\b/.test(text)) {
    return {
      url: 'https://vincealvarez.site/concepts/maison-vela/',
      label: 'Maison Vela · Luxury Atelier & Showcase Concept',
    };
  }
  return {
    url: 'https://vincealvarez.site/concepts/quest-mart/',
    label: 'Quest Mart · High-Conversion Modern Storefront Concept',
  };
}

function buildTailoredCopy(lead, audit) {
  const { businessName, category, location, currentWebsite, socialOnlyUrl } = lead;
  const domainLabel = currentWebsite ? getRootHost(currentWebsite) : null;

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
      customReason: `A live check on ${domainLabel} showed no mobile viewport configuration${audit.extraNote ? ` (${audit.extraNote})` : ''}, so phone visitors have to pinch and zoom to navigate your ${category.toLowerCase()} info and find how to reach you. Since most local searches in ${location} happen on mobile, a clean responsive redesign makes it effortless for customers to book or request an estimate.`,
      recommendedUpgrades: [
        `Mobile-first responsive layout engineered for fast thumb navigation on ${domainLabel}`,
        'Streamlined service sections with clear pricing context and trust signals above the fold',
        'Interactive booking / quote intake connected directly to your business email',
      ],
    };
  }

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

  if (NON_US_HOST_RE.test(parsedUrl.hostname)) {
    return {
      auditStatus: 'already_modern',
      auditSignals: ['non_us_domain_skipped'],
      reasonDetail: 'non-US domain skipped',
      extraNote: '',
      html: '',
    };
  }

  const startedAt = Date.now();
  try {
    const res = await fetchWithTimeout(parsedUrl.href, 7500);
    const ttfbMs = Date.now() - startedAt;
    const finalHost = getRootHost(res.finalUrl || parsedUrl.href);
    if (finalHost && (SOCIAL_HOST_RE.test(finalHost) || NON_CLIENT_SITE_RE.test(finalHost) || NON_US_HOST_RE.test(finalHost))) {
      return {
        auditStatus: 'already_modern',
        auditSignals: ['redirected_to_non_client_or_social'],
        reasonDetail: 'redirected to third-party social or platform host',
        extraNote: '',
        html: '',
      };
    }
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
      /(frontpage|dreamweaver|jquery-1\.[0-9]|weebly\.com|godaddysites|websiteserver|joomla! 1\.|generator" content="WordPress [234]\.)/i.test(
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

function extractSubjectBizName(subj) {
  const s = String(subj || '');
  const m =
    s.match(/^A website idea for (.+)$/i) ||
    s.match(/^(?:quick website idea for|quick site note for)\s+(.+)$/i) ||
    s.match(/^(.+?)\s+(?:website check|mobile site note)(?:\s+\[test preview\])?$/i);
  return m ? m[1].trim() : null;
}

async function loadExclusionHistory() {
  const excludedEmails = new Set();
  const excludedBizKeys = new Set();
  const excludedBizPrefixes = new Set();
  const bouncedDomains = new Set();
  const sentDomains = new Set();

  const addBizName = (raw) => {
    const key = normalizeBizKey(raw);
    if (key.length >= 3) excludedBizKeys.add(key);
    if (key.length >= 14) excludedBizPrefixes.add(key);
  };

  const addSentDomainFromEmail = (em) => {
    const dom = extractCustomDomainFromEmail(em);
    if (dom) sentDomains.add(dom);
  };

  const ledger = loadLedger();
  let resendSync = null;
  if (process.env.RESEND_API_KEY) {
    try {
      resendSync = await syncFromResend(ledger);
    } catch (err) {
      console.warn(`[outreach:discover] Warning: Could not sync Resend ledger (${err.message})`);
    }
  }
  loadLocalExclusionsIntoLedger(ledger, OUT_DIR);
  saveLedger(ledger);
  const ledgerLookup = buildLedgerLookup(ledger);

  if (resendSync?.synced) {
    for (const em of resendSync.remoteEmails || []) {
      excludedEmails.add(em);
      addSentDomainFromEmail(em);
    }
    for (const bk of resendSync.remoteBizKeys || []) {
      if (bk.length >= 3) excludedBizKeys.add(bk);
      if (bk.length >= 14) excludedBizPrefixes.add(bk);
    }
    for (const dom of resendSync.remoteSentDomains || []) sentDomains.add(dom);
    for (const dom of resendSync.remoteBouncedDomains || []) bouncedDomains.add(dom);
  }

  if (fs.existsSync(PRIOR_HISTORY_JSON)) {
    try {
      const hist = JSON.parse(fs.readFileSync(PRIOR_HISTORY_JSON, 'utf8'));
      for (const e of hist.emails || []) {
        const em = String(e).toLowerCase();
        excludedEmails.add(em);
        addSentDomainFromEmail(em);
      }
      for (const n of hist.normalizedBusinessNames || []) {
        if (n.length >= 3) excludedBizKeys.add(n);
        if (n.length >= 14) excludedBizPrefixes.add(n);
      }
      for (const d of hist.bouncedDomains || []) bouncedDomains.add(String(d).toLowerCase());
    } catch {
      // ignore malformed
    }
  }

  if (fs.existsSync(SUPPRESSED_JSON)) {
    try {
      const sup = JSON.parse(fs.readFileSync(SUPPRESSED_JSON, 'utf8'));
      for (const e of sup.emails || []) {
        const em = String(e).toLowerCase();
        excludedEmails.add(em);
        addSentDomainFromEmail(em);
      }
      for (const d of sup.domains || []) bouncedDomains.add(String(d).toLowerCase());
      for (const n of sup.businessNames || []) addBizName(n);
    } catch {
      // ignore
    }
  }

  if (fs.existsSync(SEND_LOG_JSONL)) {
    for (const line of fs.readFileSync(SEND_LOG_JSONL, 'utf8').split('\n').filter(Boolean)) {
      try {
        const row = JSON.parse(line);
        if (row.email) {
          const em = String(row.email).toLowerCase();
          excludedEmails.add(em);
          addSentDomainFromEmail(em);
        }
        if (row.businessName) addBizName(row.businessName);
      } catch {
        // ignore
      }
    }
  }

  return { excludedEmails, excludedBizKeys, excludedBizPrefixes, bouncedDomains, sentDomains, ledger, ledgerLookup };
}

function isExcludedCandidate(cand, exclusions) {
  const key = normalizeBizKey(cand.businessName);
  if (!key) return true;
  if (exclusions.excludedBizKeys.has(key)) return true;
  for (const prefix of exclusions.excludedBizPrefixes) {
    if (key.startsWith(prefix) || prefix.startsWith(key)) return true;
  }
  if (cand.location && NON_US_TEXT_RE.test(cand.location)) return true;
  if (cand.email) {
    const em = String(cand.email).toLowerCase();
    if (exclusions.excludedEmails.has(em)) return true;
    const dom = em.split('@')[1];
    if (dom && (exclusions.bouncedDomains.has(dom) || exclusions.sentDomains.has(dom) || STALE_ISP_DOMAIN_RE.test(dom) || NON_US_HOST_RE.test(dom))) return true;
  }
  if (cand.currentWebsite) {
    const host = getRootHost(cand.currentWebsite);
    const webDom = extractWebsiteDomain(cand.currentWebsite);
    if (NON_US_HOST_RE.test(host) || exclusions.bouncedDomains.has(host) || (webDom && exclusions.sentDomains.has(webDom))) return true;
  }
  if (exclusions.ledgerLookup && isCandidateExcluded(exclusions.ledgerLookup, cand)) {
    return true;
  }
  return false;
}

const CONSUMER_EMAIL_DOMAIN_RE = /^(?:gmail|googlemail|yahoo|ymail|rocketmail|outlook|hotmail|live|msn|aol|icloud|me|mac|protonmail)\.com$|^proton\.me$/i;
const SAFE_MODERN_WEBMAIL_RE = /^(?:gmail|outlook|icloud|me|protonmail)\.com$|^proton\.me$/i;

async function auditAndEnrichCandidate(cand, exclusions) {
  if (isExcludedCandidate(cand, exclusions)) return null;

  const enrichedCand = cand.detailUrl ? await enrichFromDirectoryDetail(cand) : cand;
  if (isExcludedCandidate(enrichedCand, exclusions)) return null;

  let effectiveCand = { ...enrichedCand };
  let email = effectiveCand.email ? cleanEmailCandidate(effectiveCand.email) : null;
  let emailSource = effectiveCand.emailSource || (email ? 'directory' : null);

  // If no website is listed in directory, check whether a custom email domain hosts an actual site
  if (!effectiveCand.currentWebsite && email) {
    const emDom = email.split('@')[1]?.toLowerCase();
    if (emDom && !CONSUMER_EMAIL_DOMAIN_RE.test(emDom) && !STALE_ISP_DOMAIN_RE.test(emDom)) {
      const probe = await auditWebsite(`https://${emDom}`);
      if (probe.auditStatus === 'broken_website') {
        // Dead/broken SSL/parked domain matching the email -> high hard-bounce risk
        return null;
      }
      if (probe.auditStatus === 'already_modern') {
        return null;
      }
      effectiveCand.currentWebsite = `https://${emDom}`;
    }
  }

  const audit = await auditWebsite(effectiveCand.currentWebsite);
  if (audit.auditStatus === 'already_modern') return null;

  if (effectiveCand.currentWebsite && audit.html && audit.auditStatus !== 'broken_website') {
    const siteHit = await findEmailOnWebsite(effectiveCand.currentWebsite, audit.html, effectiveCand.businessName, email);
    if (siteHit.email) {
      email = siteHit.email;
      emailSource = 'website';
    } else {
      // Never fall back to a stale directory email when the business's live website doesn't publish it
      return null;
    }
  }

  if (!email) return null;
  const emailLower = email.toLowerCase();
  const emailDomain = emailLower.split('@')[1];

  if (
    exclusions.excludedEmails.has(emailLower) ||
    exclusions.bouncedDomains.has(emailDomain) ||
    exclusions.sentDomains.has(emailDomain) ||
    (exclusions.ledgerLookup && isCandidateExcluded(exclusions.ledgerLookup, { ...effectiveCand, email: emailLower }))
  ) {
    return null;
  }

  // Reject broken/dead websites with unverified directory emails (closed-business / stale-Gmail bounce risk)
  if (audit.auditStatus === 'broken_website' && emailSource !== 'website') {
    return null;
  }

  // For no_website directory-only leads, allow only modern mainstream webmail (not stale Yahoo/Hotmail/Live/AOL/ISPs)
  if (audit.auditStatus === 'no_website' && emailSource !== 'website') {
    if (!SAFE_MODERN_WEBMAIL_RE.test(emailDomain)) {
      return null;
    }
  }

  const mxVerified = await verifyMxAndHost(emailLower);
  if (!mxVerified) return null;

  const concept = mapConceptByIndustry(effectiveCand.category, effectiveCand.businessName);
  const copy = buildTailoredCopy(effectiveCand, audit);

  return {
    businessName: effectiveCand.businessName,
    category: effectiveCand.category,
    location: effectiveCand.location,
    email: emailLower,
    emailSource,
    currentWebsite: effectiveCand.currentWebsite || null,
    sourceUrl: effectiveCand.sourceUrl,
    auditStatus: audit.auditStatus,
    auditSignals: audit.auditSignals,
    customReason: copy.customReason,
    recommendedUpgrades: copy.recommendedUpgrades,
    matchedConceptUrl: concept.url,
    matchedConceptLabel: concept.label,
    mxVerified: true,
  };
}

function extractPaginatedWpbdpListingUrls(html, baseUrl) {
  const base = baseUrl.replace(/\/+$/, '');
  const escapedBase = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const urls = new Set();

  // Match listing links inside wpbdp listing cards (supports slug URLs and _viewsearch links)
  const re = new RegExp(`href=["'](${escapedBase}(?:_viewsearch)?/[^"'?#]+)["']`, 'gi');
  for (const m of html.matchAll(re)) {
    const u = m[1].split('#')[0].split('?')[0];
    if (/\/page\/\d+\/?$/i.test(u)) continue;
    if (/\/wpbdp[_-]?category\//i.test(u)) continue;
    if (u.replace(/\/+$/, '') === base) continue;
    urls.add(u);
  }
  const hasNext = /class=["'][^"']*next[^"']*["']/i.test(html) || /rel=["']next["']/i.test(html) || /\bNext\s*(?:&raquo;|›|→)?<\/a>/i.test(html);
  return { urls: [...urls], hasNext };
}

async function main() {
  const args = process.argv.slice(2);
  const targetIdx = args.indexOf('--target');
  const targetCount = targetIdx !== -1 ? Number(args[targetIdx + 1]) || 120 : 120;
  const refreshCache = args.includes('--refresh');

  console.log(`[outreach:discover] Syncing exclusion history (Resend + SHA-256 ledger + Gmail history + local log)...`);
  const exclusions = await loadExclusionHistory();
  console.log(
    `[outreach:discover] Excluding ${exclusions.excludedEmails.size} emails, ${exclusions.excludedBizKeys.size} businesses, ${exclusions.sentDomains.size} sent domains, ${exclusions.bouncedDomains.size} bounced domains (ledger: ${exclusions.ledger.totalRecordedEmails} emails).`
  );

  let auditedCache = { modernOrSkippedUrls: [], visitedListingUrls: [] };
  if (!refreshCache && fs.existsSync(AUDITED_CACHE_JSON)) {
    try {
      auditedCache = JSON.parse(fs.readFileSync(AUDITED_CACHE_JSON, 'utf8'));
    } catch {
      // ignore
    }
  }
  const visitedListings = new Set(auditedCache.visitedListingUrls || []);
  const skippedUrls = new Set(auditedCache.modernOrSkippedUrls || []);
  exclusions.skippedUrls = skippedUrls;

  const getSkipKey = (cand) => {
    if (cand?.currentWebsite) return getRootHost(cand.currentWebsite) || null;
    if (cand?.detailUrl) return cand.detailUrl;
    if (cand?.email) return String(cand.email).toLowerCase();
    return null;
  };

  const runAudit = async (cand) => {
    const sk = getSkipKey(cand);
    if (sk && skippedUrls.has(sk)) return null;
    const res = await auditAndEnrichCandidate(cand, exclusions);
    if (!res && sk) {
      skippedUrls.add(sk);
    }
    return res;
  };

  const valid = [];
  const seenEmails = new Set(exclusions.excludedEmails);
  const seenNames = new Set(exclusions.excludedBizKeys);
  const seenWebHosts = new Set(exclusions.sentDomains);

  const websiteLeadCount = () => valid.filter((l) => l.auditStatus !== 'no_website' && l.auditStatus !== 'broken_website').length;
  const hasEnoughLeads = () => websiteLeadCount() >= targetCount || (websiteLeadCount() >= Math.min(105, targetCount) && valid.length >= targetCount);
  const saveVisitedCache = () => {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(
      AUDITED_CACHE_JSON,
      JSON.stringify(
        {
          updatedAt: new Date().toISOString(),
          modernOrSkippedUrls: [...skippedUrls].slice(-15000),
          visitedListingUrls: [...visitedListings],
        },
        null,
        2
      )
    );
  };

  const acceptLeads = (items) => {
    for (const item of items) {
      if (!item) continue;
      const ek = item.email.toLowerCase();
      const nk = normalizeBizKey(item.businessName);
      const wh = item.currentWebsite ? getRootHost(item.currentWebsite) : '';
      const ed = extractCustomDomainFromEmail(ek) || '';
      if (seenEmails.has(ek) || seenNames.has(nk) || (wh && seenWebHosts.has(wh)) || (ed && seenWebHosts.has(ed))) continue;
      seenEmails.add(ek);
      seenNames.add(nk);
      if (wh) seenWebHosts.add(wh);
      if (ed) seenWebHosts.add(ed);
      valid.push(item);
    }
  };

  console.log('[outreach:discover] Phase 1: Fetching direct US business directories...');
  const rawCandidates = [];
  await runPool(SEED_DIRECTORIES, 6, async (dir) => {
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

  // Dedupe raw candidates by normalized name & filter already-emailed/cached before live auditing
  const byName = new Map();
  for (const c of rawCandidates) {
    if (isExcludedCandidate(c, exclusions)) continue;
    const sk = getSkipKey(c);
    if (sk && skippedUrls.has(sk)) continue;
    const key = normalizeBizKey(c.businessName);
    if (!key) continue;
    const prev = byName.get(key);
    if (!prev || (!prev.email && c.email) || (!prev.currentWebsite && c.currentWebsite)) {
      byName.set(key, c);
    }
  }
  const phase1Candidates = [...byName.values()];
  console.log(`[outreach:discover] Phase 1 uncontacted candidates to audit: ${phase1Candidates.length}`);

  const phase1Audited = await runPool(phase1Candidates, 20, runAudit);
  acceptLeads(phase1Audited);
  saveVisitedCache();
  console.log(`[outreach:discover] Phase 1 qualified leads: ${valid.length} (${websiteLeadCount()} website-verified) / target ${targetCount}`);

  // Phase 2: Rotating multi-state US chamber & Main Street directories (fast multi-card pages)
  const allSources = buildDirectorySources();
  const cursorState = loadCursor();
  const startSourceIdx = Number.isInteger(cursorState.nextSourceIndex) ? cursorState.nextSourceIndex % allSources.length : 0;
  let cursorOffset = 0;
  let lastScannedIndex = startSourceIdx;
  const maxPhase2Slices = allSources.length;

  if (!hasEnoughLeads()) {
    console.log(`[outreach:discover] Phase 2: Scanning rotating multi-state US directories from slice ${startSourceIdx}/${allSources.length}...`);
    const SLICE_BATCH_SIZE = 12;
    while (!hasEnoughLeads() && cursorOffset < maxPhase2Slices) {
      const sliceBatch = [];
      for (let i = 0; i < SLICE_BATCH_SIZE && cursorOffset < maxPhase2Slices; i++, cursorOffset++) {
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

      const sliceRaw = [];
      for (let round = 0; round < 45; round++) {
        let added = false;
        for (const cards of cardsBySource) {
          if (round < cards.length) {
            sliceRaw.push(cards[round]);
            added = true;
          }
        }
        if (!added) break;
      }

      const sliceByName = new Map();
      for (const c of sliceRaw) {
        if (isExcludedCandidate(c, exclusions)) continue;
        const sk = getSkipKey(c);
        if (sk && skippedUrls.has(sk)) continue;
        const key = normalizeBizKey(c.businessName);
        if (!key || seenNames.has(key)) continue;
        const prev = sliceByName.get(key);
        if (!prev || (!prev.email && c.email) || (!prev.currentWebsite && c.currentWebsite)) {
          sliceByName.set(key, c);
        }
      }

      const sliceCandidates = [...sliceByName.values()];
      for (let i = 0; i < sliceCandidates.length && !hasEnoughLeads(); i += 40) {
        const chunk = sliceCandidates.slice(i, i + 40);
        const audited = await runPool(chunk, 18, runAudit);
        acceptLeads(audited);
      }
      saveVisitedCache();
      console.log(`    rotating slice ${cursorOffset}/${allSources.length}: total=${valid.length} (${websiteLeadCount()} website-verified)`);
    }
  }

  // Phase 3: Incrementally crawl sitemap-backed US chamber directories if more website-verified leads are needed
  if (!hasEnoughLeads()) {
    console.log('[outreach:discover] Phase 3: Crawling sitemap-backed US chamber listings incrementally...');
    for (const src of SITEMAP_SOURCES) {
      if (hasEnoughLeads()) break;
      try {
        const xmlRes = await fetchWithTimeout(src.sitemapUrl, 10000);
        if (!xmlRes.ok || !xmlRes.html) continue;
        const locs = [...xmlRes.html.matchAll(/<loc>(?:<!\[CDATA\[)?([^<\]]+)(?:\]\]>)?<\/loc>/g)]
          .map((m) => m[1].trim())
          .filter((u) => !u.endsWith('/directory/') && !u.endsWith('/business-directory/') && !visitedListings.has(u));

        console.log(`  sitemap ${src.sitemapUrl} -> ${locs.length} unvisited listings`);
        for (let i = 0; i < locs.length && !hasEnoughLeads(); i += 60) {
          const chunk = locs.slice(i, i + 60);
          const parsedChunk = await runPool(chunk, 20, async (listingUrl) => {
            visitedListings.add(listingUrl);
            try {
              const pageRes = await fetchWithTimeout(listingUrl, 7000);
              if (!pageRes.ok || !pageRes.html) return null;
              return parseDetailListingPage(pageRes.html, listingUrl, src);
            } catch {
              return null;
            }
          });
          const candidates = parsedChunk.filter((c) => c && !isExcludedCandidate(c, exclusions));
          const enriched = await runPool(candidates, 20, (cand) => auditAndEnrichCandidate(cand, exclusions));
          acceptLeads(enriched);
          saveVisitedCache();
          console.log(`    chunk ${i + 1}-${i + chunk.length}: total=${valid.length} (${websiteLeadCount()} website-verified)`);
        }
      } catch (e) {
        console.log(`  err sitemap ${src.sitemapUrl} -> ${e.message}`);
      }
    }
  }

  // Phase 4: Incrementally crawl paginated WPBDP US chamber directories if more leads are needed
  if (!hasEnoughLeads()) {
    console.log('[outreach:discover] Phase 4: Crawling paginated WPBDP US chamber directories...');
    for (const src of PAGINATED_WPBDP_SOURCES) {
      if (hasEnoughLeads()) break;
      const base = src.baseUrl.replace(/\/+$/, '');
      for (let page = 1; page <= (src.maxPages || 25) && !hasEnoughLeads(); page++) {
        const pageUrl = page === 1 ? `${base}/?wpbdp_view=all_listings` : `${base}/page/${page}/?wpbdp_view=all_listings`;
        try {
          const listRes = await fetchWithTimeout(pageUrl, 9000);
          if (!listRes.ok || !listRes.html) break;
          const { urls, hasNext } = extractPaginatedWpbdpListingUrls(listRes.html, base);
          const freshUrls = urls.filter((u) => !visitedListings.has(u));
          if (freshUrls.length > 0) {
            console.log(`  page ${pageUrl} -> ${freshUrls.length} unvisited listings`);
            const parsedChunk = await runPool(freshUrls, 20, async (listingUrl) => {
              visitedListings.add(listingUrl);
              try {
                const pageRes = await fetchWithTimeout(listingUrl, 7000);
                if (!pageRes.ok || !pageRes.html) return null;
                return parseDetailListingPage(pageRes.html, listingUrl, src);
              } catch {
                return null;
              }
            });
            const candidates = parsedChunk.filter((c) => c && !isExcludedCandidate(c, exclusions));
            const enriched = await runPool(candidates, 20, (cand) => auditAndEnrichCandidate(cand, exclusions));
            acceptLeads(enriched);
            saveVisitedCache();
            console.log(`    qualified total=${valid.length} (${websiteLeadCount()} website-verified)`);
          }
          if (!hasNext || urls.length === 0) break;
        } catch (e) {
          console.log(`  err paginated ${pageUrl} -> ${e.message}`);
          break;
        }
      }
    }
  }

  // Prioritize strongest website upgrade opportunities first
  const priorityRank = {
    insecure_http: 1,
    non_mobile_legacy: 2,
    outdated_design: 3,
    broken_website: 4,
    no_website: 5,
  };
  valid.sort((a, b) => (priorityRank[a.auditStatus] || 9) - (priorityRank[b.auditStatus] || 9));

  const websiteIssues = valid.filter((l) => l.auditStatus !== 'no_website' && l.auditStatus !== 'broken_website');
  const noWebsiteLeads = valid.filter((l) => l.auditStatus === 'no_website');

  // Prefer live website-verified leads first (up to targetCount), capping no_website fallback to <=12
  const selected = [];
  selected.push(...websiteIssues.slice(0, targetCount));
  for (const nw of noWebsiteLeads.slice(0, 12)) {
    if (selected.length >= targetCount) break;
    selected.push(nw);
  }
  for (const nw of noWebsiteLeads.slice(12)) {
    if (selected.length >= targetCount) break;
    selected.push(nw);
  }

  const finalLeads = selected.map((item, idx) => ({
    id: `lead-${String(idx + 1).padStart(3, '0')}`,
    ...item,
  }));

  for (const item of valid) {
    if (item.sourceUrl) visitedListings.delete(item.sourceUrl);
  }

  const breakdown = finalLeads.reduce((acc, l) => {
    acc[l.auditStatus] = (acc[l.auditStatus] || 0) + 1;
    return acc;
  }, {});
  const byEmailSrc = finalLeads.reduce((acc, l) => {
    acc[l.emailSource || 'directory'] = (acc[l.emailSource || 'directory'] || 0) + 1;
    return acc;
  }, {});

  const nextSourceIndex = cursorOffset > 0 ? (lastScannedIndex + 1) % allSources.length : startSourceIdx;
  if (cursorOffset > 0) {
    saveCursor({
      ...cursorState,
      nextSourceIndex,
    });
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify(finalLeads, null, 2));
  saveVisitedCache();
  fs.writeFileSync(
    RUN_META_JSON,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        startSourceIndex: startSourceIdx,
        nextSourceIndex,
        slicesScanned: cursorOffset,
        totalLeads: finalLeads.length,
        auditBreakdown: breakdown,
        emailSourceBreakdown: byEmailSrc,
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
        l.emailSource || 'directory',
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

  console.log(`\n[outreach:discover] Wrote ${finalLeads.length} NEW verified US leads to ${OUT_JSON}`);
  console.log('[outreach:discover] Audit breakdown:', breakdown);
  console.log('[outreach:discover] Email verification source:', byEmailSrc);

  if (finalLeads.length < 100) {
    console.error(`[outreach:discover] ERROR: Found ${finalLeads.length} < 100 leads. Add more directory/sitemap seeds.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
