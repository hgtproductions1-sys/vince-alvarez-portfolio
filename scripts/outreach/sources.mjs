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

  // Palm Springs Chamber of Commerce (CA) - cap at 20 pages so CA never starves other states
  pushRange(
    buckets,
    'pschamber',
    Array.from({ length: 20 }, (_, i) => `https://pschamber.org/business-directory/pg/${i + 1}/`),
    {
      kind: 'connections',
      defaultLocation: 'Palm Springs / Coachella Valley, CA',
      defaultCategory: 'Local Business',
    }
  );

  // Isle of Wight Economic Development (VA) - 15 pages Connections
  pushRange(
    buckets,
    'insidetheisle',
    Array.from({ length: 15 }, (_, i) => `https://www.insidetheisle.com/business-directory/pg/${i + 1}/`),
    {
      kind: 'connections',
      defaultLocation: 'Isle of Wight / Windsor, VA',
      defaultCategory: 'Local Business',
    }
  );

  // Donalsonville-Seminole County Chamber (GA) - 5 pages Connections
  pushRange(
    buckets,
    'donalsonville',
    Array.from({ length: 5 }, (_, i) => `https://donalsonville-seminole.org/business-directory/pg/${i + 1}/`),
    {
      kind: 'connections',
      defaultLocation: 'Donalsonville / Seminole County, GA',
      defaultCategory: 'Local Business',
    }
  );

  // Southern Wayne County Regional Chamber (MI) - 20 pages WPBDP
  pushRange(
    buckets,
    'swcrc',
    [
      'https://swcrc.com/directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 19 },
        (_, i) => `https://swcrc.com/directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Southern Wayne County, MI',
      defaultCategory: 'Local Business',
    }
  );

  // El Sobrante Chamber of Commerce (CA) - 10 pages WPBDP
  pushRange(
    buckets,
    'elsobrante',
    [
      'https://www.elsobrantechamber.com/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 9 },
        (_, i) => `https://www.elsobrantechamber.com/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'El Sobrante / East Bay, CA',
      defaultCategory: 'Local Business',
    }
  );

  // Brownfield Chamber of Commerce (TX) - 12 pages WPBDP
  pushRange(
    buckets,
    'brownfield',
    [
      'https://brownfieldchamber.com/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 11 },
        (_, i) => `https://brownfieldchamber.com/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Brownfield, TX',
      defaultCategory: 'Local Business',
    }
  );

  // Property Owners Association / NJ Business Directory (NJ) - 12 pages WPBDP
  pushRange(
    buckets,
    'poanj',
    [
      'https://poanj.org/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 11 },
        (_, i) => `https://poanj.org/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'New Jersey, NJ',
      defaultCategory: 'Local Business',
    }
  );

  // Washington Area Chamber of Commerce (UT) - 5 pages WPBDP
  pushRange(
    buckets,
    'washingtonut',
    [
      'https://washingtonutchamber.com/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 4 },
        (_, i) => `https://washingtonutchamber.com/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Washington / St. George, UT',
      defaultCategory: 'Local Business',
    }
  );

  // Raeford-Hoke Chamber of Commerce (NC) - 6 pages WPBDP
  pushRange(
    buckets,
    'rhchamber',
    [
      'https://rhchamber.com/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 5 },
        (_, i) => `https://rhchamber.com/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Raeford / Hoke County, NC',
      defaultCategory: 'Local Business',
    }
  );

  // Albany-Clinton Chamber of Commerce (KY) - 8 pages WPBDP
  pushRange(
    buckets,
    'albanyclinton',
    [
      'https://albanyclintonchamber.com/membership-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 7 },
        (_, i) => `https://albanyclintonchamber.com/membership-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Albany / Clinton County, KY',
      defaultCategory: 'Local Business',
    }
  );

  // Yarmouth Chamber of Commerce (ME) - 5 pages WPBDP
  pushRange(
    buckets,
    'yarmouthme',
    [
      'https://yarmouthmaine.org/business-directory-wpbdp/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 4 },
        (_, i) => `https://yarmouthmaine.org/business-directory-wpbdp/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Yarmouth, ME',
      defaultCategory: 'Local Business',
    }
  );

  // Pajaro Valley Chamber of Commerce (CA) - 8 pages WPBDP
  pushRange(
    buckets,
    'pajarovalley',
    [
      'https://pajarovalleychamber.com/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 7 },
        (_, i) => `https://pajarovalleychamber.com/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Watsonville / Pajaro Valley, CA',
      defaultCategory: 'Local Business',
    }
  );

  // Coptic Chamber US Business Directory (NY/NJ/FL/CA/MD) - 5 pages WPBDP
  pushRange(
    buckets,
    'copticchamber',
    [
      'https://copticchamber.com/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 4 },
        (_, i) => `https://copticchamber.com/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'United States',
      defaultCategory: 'Local Business',
    }
  );

  // South San Francisco Chamber of Commerce (CA) - rich HTML directory
  pushRange(buckets, 'ssfchamber', ['https://www.ssfchamber.com/directory.htm'], {
    kind: 'ssfchamber',
    defaultLocation: 'South San Francisco / Peninsula, CA',
    defaultCategory: 'Local Business',
  });

  // Belpre Chamber of Commerce (OH) - 10 pages WPBDP
  pushRange(
    buckets,
    'belpre',
    [
      'https://belprechamber.com/membership-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 9 },
        (_, i) => `https://belprechamber.com/membership-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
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

  // Berlin Chamber of Commerce (MD) - 11 pages WPBDP
  pushRange(
    buckets,
    'berlin',
    [
      'https://berlinchamber.org/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 10 },
        (_, i) => `https://berlinchamber.org/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Berlin / Eastern Shore, MD',
      defaultCategory: 'Local Business',
    }
  );

  // Chamber of the Willistons (Long Island, NY) - 10 pages WPBDP
  pushRange(
    buckets,
    'willistons',
    [
      'https://www.chamberofthewillistons.com/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 9 },
        (_, i) => `https://www.chamberofthewillistons.com/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Williston Park / Long Island, NY',
      defaultCategory: 'Local Business',
    }
  );

  // Bowling Green Chamber of Commerce (OH) - 16 pages WPBDP
  pushRange(
    buckets,
    'bgchamber',
    [
      'https://bgchamber.net/investor-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 15 },
        (_, i) => `https://bgchamber.net/investor-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Bowling Green, OH',
      defaultCategory: 'Local Business',
    }
  );

  // Carlisle Chamber of Commerce (IA) - 6 pages WPBDP
  pushRange(
    buckets,
    'carlisleia',
    [
      'https://carlisleiachamber.org/chamber-membership/members-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 5 },
        (_, i) => `https://carlisleiachamber.org/chamber-membership/members-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Carlisle, IA',
      defaultCategory: 'Local Business',
    }
  );

  // Mountain Grove Chamber of Commerce (MO) - 20 pages WPBDP
  pushRange(
    buckets,
    'mountaingrove',
    [
      'https://mountaingrovechamber.com/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 19 },
        (_, i) => `https://mountaingrovechamber.com/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Mountain Grove, MO',
      defaultCategory: 'Local Business',
    }
  );

  // Tremont Illinois Business Directory (IL) - 6 pages WPBDP
  pushRange(
    buckets,
    'tremontil',
    [
      'https://www.tremontil.gov/community/business-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 5 },
        (_, i) => `https://www.tremontil.gov/community/business-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Tremont, IL',
      defaultCategory: 'Local Business',
    }
  );

  // Farmville Chamber of Commerce (NC) - 10 pages WPBDP
  pushRange(
    buckets,
    'farmvillenc',
    [
      'https://www.farmvillencchamber.org/member-directory/?wpbdp_view=all_listings',
      ...Array.from(
        { length: 9 },
        (_, i) => `https://www.farmvillencchamber.org/member-directory/page/${i + 2}/?wpbdp_view=all_listings`
      ),
    ],
    {
      kind: 'wpbdp',
      defaultLocation: 'Farmville, NC',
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

  // Alleghany Highlands Chamber (VA) - FacetWP directory
  pushRange(
    buckets,
    'ahchamber',
    ['https://ahchamber.com/facet-business-directory/'],
    {
      kind: 'auto',
      defaultLocation: 'Alleghany Highlands, VA',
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
