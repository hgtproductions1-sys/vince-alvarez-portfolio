'use client';

import { useExperience } from '@/components/ExperienceProvider';

export function useSceneEffectsStore() {
  const { paused, reduced, openingComplete, galleryOpen } = useExperience();

  return {
    motionEnabled: !paused && !reduced,
    scenePaused: paused || galleryOpen,
    reduced,
    openingComplete,
    galleryOpen,
  };
}
