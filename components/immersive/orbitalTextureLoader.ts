'use client';

import { createContext, useContext } from 'react';
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

export const OrbitalTextureLoaderContext = createContext<KTX2Loader | null>(null);

export function useOrbitalTextureLoader() {
  return useContext(OrbitalTextureLoaderContext);
}
