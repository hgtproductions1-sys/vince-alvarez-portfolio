'use client';

import { useMemo } from 'react';
import manifest from '@/public/portrait/manifest.json';

// The SVG and WebGL use the same seeded subset and orthographic projection.
// These are the actual starting positions of the surface dots, not a spinner.
export function PortraitLoader({ width, height, progress }: { width: number; height: number; progress: number | null }) {
  const zoom = Math.min(height / 5.4, width / 3.1);
  const radius = 1.32 * zoom;
  const dots = useMemo(() => {
    const result: { x: number; y: number; size: number }[] = [];
    for (let i = 0; i < manifest.count; i++) {
      const seed = Math.fround(((i + 1) * .61803398875) % 1);
      if ((seed * 113.13) % 1 < .992) continue;
      const angle = seed * Math.PI * 2;
      result.push({ x: Math.cos(angle), y: -Math.sin(angle), size: 1.05 + 2.1 * Math.pow((seed * 47.17) % 1, 1.65) });
    }
    return result;
  }, []);
  const circumference = Math.PI * 2 * radius;
  return <div className="portrait-loader" role="progressbar" aria-label="Portrait download" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress ?? undefined} aria-valuetext={progress === 100 ? 'Download complete. Forming the portrait.' : progress === null ? 'Preparing portrait.' : `${progress}% downloaded.`}>
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <g fill="#b4b7bd" opacity=".48">{dots.map((dot, i) => <circle key={i} cx={width / 2 + dot.x * radius} cy={height / 2 + dot.y * radius} r={dot.size * .35} />)}</g>
      {progress !== null && <circle className="portrait-download-arc" cx={width / 2} cy={height / 2} r={radius + 8} transform={`rotate(-90 ${width / 2} ${height / 2})`} fill="none" stroke="#738aff" strokeWidth="1" strokeDasharray={circumference + Math.PI * 16} strokeDashoffset={(circumference + Math.PI * 16) * (1 - progress / 100)} />}
    </svg>
    <span className="portrait-loader-label"><span>{progress === null ? 'Preparing portrait' : `${progress}%`}</span>{progress !== null && <small>{progress === 100 ? 'Forming the portrait' : 'Loading portrait'}</small>}</span>
  </div>;
}
