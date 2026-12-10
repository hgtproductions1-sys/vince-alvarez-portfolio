/**
 * Rotating multi-state US Business Directory source catalog for daily discovery.
 * Interleaved across US Chambers of Commerce and Main Street associations so
 * each daily 100-business batch spans multiple states and industries without
 * repeating previously crawled pages.
 */

function pushRange(buckets, key, urls, meta) {
  if (!buckets[key]) buckets[key] = [];
  for (const url of urls) {
    buckets[key].push({ url, ...meta });
  }
}

export function buildDirectorySources() {
  const buckets = {};

  // Palm Springs Chamber of Commerce (CA) - 60 pages of Connections directory
  pushRange(
    buckets,
    'pschamber',
    Array.from({ length: 60 }, (_, i) => `https://pschamber.org/business-directory/pg/${i + 1}/`),
    {
      kind: 'connections',
      defaultLocation: 'Palm Springs / Coachella Valley, CA',
      defaultCategory: 'Local Business',
    }
  );

  // South San Francisco Chamber of Commerce (CA) - rich HTML directory
  pushRange(buckets, 'ssfchamber', ['https://www.ssfchamber.com/directory.htm'], {
    kind: 'ssfchamber',
    defaultLocation: 'South San Francisco / Peninsula, CA',
    defaultCategory: 'Local Business',
  });

  // Belpre Chamber of Commerce (OH) - WPBDP
  pushRange(
    buckets,
    'belpre',
    [
      'https://belprechamber.com/membership-directory/?wpbdp_view=all_listings',
      'https://belprechamber.com/membership-directory/page/2/?wpbdp_view=all_listings',
      'https://belprechamber.com/membership-directory/page/3/?wpbdp_view=all_listings',
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Belpre / Mid-Ohio Valley, OH',
      defaultCategory: 'Local Business',
    }
  );

  // Rantoul Area Chamber of Commerce (IL) - WPBDP
  pushRange(
    buckets,
    'rantoul',
    [
      'https://rantoulchamber.com/business-directory/?wpbdp_view=all_listings',
      'https://rantoulchamber.com/business-directory/page/2/?wpbdp_view=all_listings',
      'https://rantoulchamber.com/business-directory/page/3/?wpbdp_view=all_listings',
      'https://rantoulchamber.com/business-directory/page/4/?wpbdp_view=all_listings',
      'https://rantoulchamber.com/business-directory/page/5/?wpbdp_view=all_listings',
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Rantoul / Champaign County, IL',
      defaultCategory: 'Local Business',
    }
  );

  // Teaneck Chamber of Commerce (NJ) - WPBDP
  pushRange(
    buckets,
    'teaneck',
    [
      'https://www.teaneckchamber.org/business-directory/?wpbdp_view=all_listings',
      'https://www.teaneckchamber.org/business-directory/page/2/?wpbdp_view=all_listings',
      'https://www.teaneckchamber.org/business-directory/page/3/?wpbdp_view=all_listings',
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Teaneck / Bergen County, NJ',
      defaultCategory: 'Local Business',
    }
  );

  // Berlin Chamber of Commerce (MD) - WPBDP
  pushRange(
    buckets,
    'berlin',
    [
      'https://berlinchamber.org/business-directory/?wpbdp_view=all_listings',
      'https://berlinchamber.org/business-directory/page/2/?wpbdp_view=all_listings',
      'https://berlinchamber.org/business-directory/page/3/?wpbdp_view=all_listings',
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Berlin / Eastern Shore, MD',
      defaultCategory: 'Local Business',
    }
  );

  // Fennimore Chamber / City Business Directory (WI) - 11 pages Connections
  pushRange(
    buckets,
    'fennimore',
    Array.from({ length: 11 }, (_, i) => `https://fennimore.com/business-directory/pg/${i + 1}/`),
    {
      kind: 'connections',
      defaultLocation: 'Fennimore / Southwest, WI',
      defaultCategory: 'Local Business',
    }
  );

  // Nanuet Chamber of Commerce (NY) - 11 pages Connections
  pushRange(
    buckets,
    'nanuet',
    Array.from({ length: 11 }, (_, i) => `https://nanuetchamber.com/about-the-chamber/business-directory/pg/${i + 1}/`),
    {
      kind: 'connections',
      defaultLocation: 'Nanuet / Rockland County, NY',
      defaultCategory: 'Local Business',
    }
  );

  // Springfield Chamber of Commerce (MN) - 22 pages WPBDP
  pushRange(
    buckets,
    'springfieldmn',
    [
      'https://springfieldmnchamber.org/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 21 },
        (_, i) => `https://springfieldmnchamber.org/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Springfield, MN',
      defaultCategory: 'Local Business',
    }
  );

  // New Kent Chamber of Commerce (VA) - WPBDP
  pushRange(
    buckets,
    'newkent',
    [
      'https://newkentchamber.org/chamber-of-commerce-resource-center/directory/?wpbdp_view=all_listings',
      'https://newkentchamber.org/chamber-of-commerce-resource-center/directory/page/2/?wpbdp_view=all_listings',
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'New Kent County, VA',
      defaultCategory: 'Local Business',
    }
  );

  // Tysons Regional Chamber of Commerce (VA) - WPBDP
  pushRange(
    buckets,
    'tysons',
    [
      'https://tysonschamber.org/business-directory/?wpbdp_view=all_listings',
      'https://tysonschamber.org/business-directory/page/2/?wpbdp_view=all_listings',
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Tysons / Northern Virginia, VA',
      defaultCategory: 'Local Business',
    }
  );

  // Glen Cove Downtown BID (NY) - WPBDP
  pushRange(
    buckets,
    'glencove',
    [
      'https://glencovedowntown.org/business-directory/',
      'https://glencovedowntown.org/business-directory/page/2/',
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Glen Cove / Long Island, NY',
      defaultCategory: 'Local Business',
    }
  );

  // Village of Homer NY Business Directory - WPBDP
  pushRange(
    buckets,
    'homer',
    [
      'https://www.villageofhomerny.gov/living/business-directory/?wpbdp_view=all_listings',
      'https://www.villageofhomerny.gov/living/business-directory/page/2/?wpbdp_view=all_listings',
      'https://www.villageofhomerny.gov/living/business-directory/page/3/?wpbdp_view=all_listings',
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Homer / Cortland County, NY',
      defaultCategory: 'Local Business',
    }
  );

  // Greater Philadelphia Hispanic/Colombian Chamber (PA/NJ/DE) - WPBDP
  pushRange(
    buckets,
    'colombianpa',
    [
      'https://colombianchamberpa.org/en/business-directory/?wpbdp_view=all_listings',
      'https://colombianchamberpa.org/en/business-directory/page/2/?wpbdp_view=all_listings',
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Greater Philadelphia, PA',
      defaultCategory: 'Local Business',
    }
  );

  // Independence OH Business Directory
  pushRange(
    buckets,
    'independence',
    ['https://www.independenceohio.org/business_resources/independence_business_directory.php'],
    {
      kind: 'generic_blocks',
      defaultLocation: 'Independence, OH',
      defaultCategory: 'Local Business',
    }
  );

  // Phoenix/Mountain West Local Service & Home Trades Directories
  pushRange(
    buckets,
    'uwsphx_whj',
    [
      'https://www.uwsphx.com/directory',
      'https://westernhomejournal.com/business-directory/',
    ],
    {
      kind: 'auto',
      defaultLocation: 'Mountain West / Southwest, USA',
      defaultCategory: 'Home & Local Service',
    }
  );

  // Additional US regional chambers & markets (legacy tail; deduped via sent-hashes)
  pushRange(
    buckets,
    'legacy_us',
    [
      'https://www.oldomaha.com/vendors/',
      'https://ahchamber.com/facet-business-directory/',
      'https://bozemanfarmersmarket.org/vendors/',
      'https://windsorfarmersmarket.com/vendors/',
      'https://www.carmichaelchamber.com/beauty-personal-care',
      'https://www.carmichaelchamber.com/contractors-home-services',
      'https://www.carmichaelchamber.com/restaurants-food-catering',
      'https://danburyfarmersmarket.org/vendors/',
      'https://www.millcityfarmersmarket.org/weekly-vendor-list/',
      'https://www.downtowngrowers.org/this-years-vendors',
      'https://cfmatl.org/vendor-list/',
      'https://www.lanesborough-ma.gov/business/business_directory/home_repair___general_construction.php',
      'https://www.lanesborough-ma.gov/business/business_directory/automotive.php',
      'https://www.lanesborough-ma.gov/business/business_directory/dining.php',
      'https://www.lanesborough-ma.gov/business/business_directory/lodging.php',
      'https://www.lanesborough-ma.gov/business/business_directory/retail.php',
    ],
    {
      kind: 'auto',
      defaultLocation: 'United States',
      defaultCategory: 'Local Business',
    }
  );

  // Interleave round-robin across buckets so every batch mixes states & industries
  const keys = Object.keys(buckets);
  const interleaved = [];
  let depth = 0;
  while (true) {
    let pushed = false;
    for (const k of keys) {
      if (depth < buckets[k].length) {
        interleaved.push(buckets[k][depth]);
        pushed = true;
      }
    }
    if (!pushed) break;
    depth++;
  }

  return interleaved;
}
