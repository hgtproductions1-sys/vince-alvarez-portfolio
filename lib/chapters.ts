export const chapters = {
  1: {number: '01', label: 'Origin', href: '#main', coordinates: 'LAUNCH'},
  2: {number: '02', label: 'Architecture', href: '#architecture', coordinates: 'CORE'},
  3: {number: '03', label: 'Selected Work', href: '#work', coordinates: 'DEPLOYED'},
  4: {number: '04', label: 'Arsenal', href: '#arsenal', coordinates: 'STACK'},
  5: {number: '05', label: 'Connect', href: '#contact', coordinates: 'UPLINK'},
} as const;

export type Chapter = keyof typeof chapters;
