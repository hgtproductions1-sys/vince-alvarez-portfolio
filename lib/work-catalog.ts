import type { Project } from './content';

export const workFilters = [
  { id: 'all', label: 'All' },
  { id: 'live', label: 'Live Builds' },
  { id: 'business', label: 'Small Business' },
  { id: 'creators', label: 'Creators' },
  { id: 'services', label: 'Agents & Services' },
  { id: 'commerce', label: 'E-Commerce' },
] as const;

export type WorkFilter = (typeof workFilters)[number]['id'];
type Buyer = Exclude<WorkFilter, 'all' | 'live'>;

const catalog: Record<string, {
  title?: string;
  buyer: Buyer;
  detail: string;
  scope: string;
  poster?: string;
}> = {
  'fitness-vault': { buyer: 'business', detail: 'Gym operations platform', scope: 'Membership, attendance and front-desk workflows' },
  'the-faceless-prompts': { buyer: 'creators', detail: 'Creator resources', scope: 'Browsable prompt library and production planning' },
  'aurel-house': { title: 'Aurel House', buyer: 'business', detail: 'Boutique hotels and independent stays', scope: 'Room directory, stay planner and editorial reveals', poster: '/images/retina/aurel-house-2880x1800.webp' },
  'opera-sol': { title: 'Opera Sol', buyer: 'business', detail: 'Private dining, venues and event businesses', scope: 'Event menus, a celebration planner and theatrical transitions', poster: '/images/retina/opera-sol-2880x1800.webp' },
  northline: { title: 'Northline', buyer: 'services', detail: 'Tour operators and independent travel specialists', scope: 'Itinerary atlas, seasonal filtering and a journey planner', poster: '/images/retina/northline-2880x1800.webp' },
  aeris: { title: 'Aeris', buyer: 'commerce', detail: 'Fragrance and beauty brands', scope: 'Product discovery, scent recommendations and glass-inspired motion', poster: '/images/retina/aeris-2880x1800.webp' },
  'buddy-pantry': { title: 'Buddy Pantry', buyer: 'commerce', detail: 'Pet brands and subscription box shops', scope: 'Product selection, build-a-box flow and an animated character', poster: '/images/retina/buddy-pantry-2880x1800.webp' },
  'quest-mart': { title: 'Quest Mart', buyer: 'creators', detail: 'Independent game studios and collectible creators', scope: 'Explorable shop, item inspection and an interactive inventory', poster: '/images/retina/quest-mart-2880x1800.webp' },
  'maison-vela': { title: 'Maison Vela', buyer: 'commerce', detail: 'Jewellery brands and small ateliers', scope: 'Collection discovery, signature typography and product detail pages', poster: '/images/retina/maison-vela-2880x1800.webp' },
  stillform: { title: 'Stillform', buyer: 'services', detail: 'Interior designers, property stylists and furniture studios', scope: 'Material library, furniture previews and a room planner', poster: '/images/retina/stillform-2880x1800.webp' },
  'cherry-byte': { title: 'Cherry Byte', buyer: 'commerce', detail: 'Accessory and lifestyle shops', scope: 'Product browsing, movable windows and a sample shopping bag', poster: '/images/retina/cherry-byte-2880x1800.webp' },
  'raw-index': { title: 'Raw Index', buyer: 'creators', detail: 'Independent publications and creative collectives', scope: 'Editorial catalog, topic filters and a full article reader', poster: '/images/retina/raw-index-2880x1800.webp' },
  'cipher-grid': { title: 'Cipher Grid', buyer: 'services', detail: 'Technology consultancies and specialist service firms', scope: 'Service overview and a fictional interactive scenario', poster: '/images/retina/cipher-grid-2880x1800.webp' },
  afterhours: { title: 'Afterhours', buyer: 'creators', detail: 'Music promoters, artists and event collectives', scope: 'Lineup explorer, event passes and immersive landscape motion', poster: '/images/retina/afterhours-2880x1800.webp' },
};

export function workDetails(project: Project) {
  const info = catalog[project.slug];
  const thumbnail =
    project.slug === 'fitness-vault'
      ? '/images/fitness.webp'
      : project.slug === 'the-faceless-prompts'
        ? '/images/faceless-site-preview.webp'
        : `/images/concept-previews/${project.slug}-1280.webp`;
  return {
    title: info?.title ?? project.title,
    poster: info?.poster ?? project.image,
    thumbnail,
    detail: info?.detail ?? project.category,
    scope: info?.scope ?? project.description,
  };
}

export function matchesWorkFilter(project: Project, filter: WorkFilter) {
  if (filter === 'all') return true;
  if (filter === 'live') return project.kind === 'live';
  return catalog[project.slug]?.buyer === filter;
}

export const WORK_REFERENCE_EVENT = 'vince:work-reference';
