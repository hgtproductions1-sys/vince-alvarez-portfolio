import type { BackdropKey } from './scrollStore';
import design from './orbital-design-tokens.json';

export const orbitalPalette = design.palette;

export const stations = [
  '01_orbital_horizon_bay',
  '02_systems_bulkhead_corridor',
  '03_orbital_gallery_chamber',
  '04_telemetry_bridge_bay',
  '05_uplink_observation_deck',
] as const;

export type Station = typeof stations[number];
export const stationFor: Record<BackdropKey, Station> = {
  hero: stations[0],
  architecture: stations[1],
  work: stations[2],
  concepts: stations[2],
  showreel: stations[3],
  arsenal: stations[3],
  services: stations[3],
  about: stations[3],
  faq: stations[4],
  contact: stations[4],
};
export const stationFiles = '/3d/scifi/';
