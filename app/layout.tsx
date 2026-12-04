import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './site.css';
import { ExperienceProvider } from '@/components/ExperienceProvider';
import { Header } from '@/components/Header';
import { OpeningSequence } from '@/components/OpeningSequence';
import { ButtonMotion } from '@/components/ButtonMotion';
import { OrbitalCursor } from '@/components/OrbitalCursor';
import { OrbitalCanvasHost } from '@/components/immersive/OrbitalCanvasHost';
import { isProduction, siteUrl } from '@/lib/site';

const manrope = localFont({
  src: '../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
  variable: '--font-manrope',
  weight: '200 800',
  display: 'optional',
});

const geistMono = localFont({
  src: '../node_modules/@fontsource/geist-mono/files/geist-mono-latin-400-normal.woff2',
  variable: '--font-geist-mono',
  weight: '400',
  display: 'optional',
});

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: 'Vince Alvarez — Studio-grade websites', template: '%s — Vince Alvarez' },
  description: 'Custom websites for small businesses, creators, and agents. Explore the work of Vince Elijah Alvarez, an independent website designer based in the Philippines.',
  alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'en_US', siteName: 'Vince Alvarez', title: 'Vince Alvarez — Studio-grade websites', description: 'Studio-grade design, motion, and interactive 3D with independent pricing.', images: [{ url: '/generated/optimized/og-vince-alvarez-scifi.png', width: 1200, height: 630, alt: 'Vince Alvarez. Studio-grade sci-fi websites. Independent pricing.' }] },
  twitter: { card: 'summary_large_image' },
  manifest: '/manifest.webmanifest',
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml', sizes: 'any' }, { url: '/favicon.ico', sizes: '16x16 32x32 48x48' }], apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }] },
  appleWebApp: { title: 'Vince Alvarez', statusBarStyle: 'black-translucent', capable: true },
  robots: { index: isProduction, follow: isProduction },
};
export const viewport: Viewport = { themeColor: '#05070b', colorScheme: 'dark light' };

/* Keep the document-opening panel available before the app styles and hydration. */
const openingCriticalCss = `
.orbital-entrance{display:none}
html[data-opening="pending"]{overflow:hidden;overscroll-behavior:none}
html[data-opening="pending"] .orbital-entrance{display:grid;place-items:center;position:fixed;inset:0;z-index:2147483001;background:radial-gradient(ellipse 46% 52% at 50% 48%,rgba(14,52,88,.24),transparent 76%),radial-gradient(circle at 50% 50%,#060d19 0%,#03060c 72%,#020408 100%);color:#c7d9e8;touch-action:none;overflow:hidden}
html[data-opening="pending"] .skip-link:focus{z-index:2147483002}
.orbital-entrance-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(56,189,248,.038) 1px,transparent 1px),linear-gradient(90deg,rgba(56,189,248,.038) 1px,transparent 1px);background-size:48px 48px;mask-image:radial-gradient(ellipse 66% 62% at 50% 50%,#000 18%,transparent 86%);pointer-events:none}
.orbital-entrance-hud{position:absolute;inset:clamp(16px,2.8vw,34px);pointer-events:none;font:10px/1.3 var(--font-geist-mono),ui-monospace,monospace;letter-spacing:.16em;color:#6e93ad}
.orbital-entrance-corner{position:absolute;width:18px;height:18px;border-color:rgba(125,211,252,.42);border-style:solid}
.orbital-entrance-corner.tl{top:0;left:0;border-width:1px 0 0 1px}
.orbital-entrance-corner.tr{top:0;right:0;border-width:1px 1px 0 0}
.orbital-entrance-corner.bl{bottom:0;left:0;border-width:0 0 1px 1px}
.orbital-entrance-corner.br{bottom:0;right:0;border-width:0 1px 1px 0}
.orbital-entrance-topbar,.orbital-entrance-bottombar{position:absolute;left:14px;right:14px;display:flex;justify-content:space-between;align-items:center;gap:12px}
.orbital-entrance-topbar{top:10px}
.orbital-entrance-bottombar{bottom:10px;color:#5a7b94}
.orbital-entrance-ping{display:inline-flex;align-items:center;gap:7px;color:#8fd6fb}
.orbital-entrance-ping i{width:6px;height:6px;border-radius:50%;background:#38bdf8;box-shadow:0 0 8px #38bdf8;animation:portfolio-orbital-pulse 1.5s ease-in-out infinite}
.orbital-entrance-mark{position:relative;display:grid;inline-size:min(22rem,88vw);justify-items:center;gap:22px;font:11px/1.25 var(--font-geist-mono),ui-monospace,monospace;letter-spacing:.14em}
.orbital-entrance-emblem{display:grid;position:relative;place-items:center;width:clamp(144px,18vw,176px);aspect-ratio:1;color:#f2f7fc}
.orbital-entrance-emblem::before{content:"";position:absolute;inset:23%;border:1px solid rgba(125,211,252,.22);border-radius:50%;background:radial-gradient(circle,#0f2338 0%,#060d18 76%);box-shadow:inset 0 0 20px rgba(56,189,248,.16),0 0 28px rgba(14,116,178,.18)}
.orbital-entrance-emblem>svg:last-child{position:relative;width:48px;height:43px;filter:drop-shadow(0 0 10px rgba(125,211,252,.32))}
.orbital-entrance-aperture{position:absolute;inset:0;width:100%;height:100%;fill:none}
.orbital-entrance-outer-ring{stroke:rgba(125,201,239,.38);stroke-width:1.25;stroke-dasharray:2 7;transform-origin:center;animation:portfolio-orbital-spin 22s linear infinite}
.orbital-entrance-vernier{stroke:rgba(56,189,248,.28);stroke-width:1.1;stroke-dasharray:18 11 4 11;transform-origin:center;animation:portfolio-orbital-spin-rev 14s linear infinite}
.orbital-entrance-track{stroke:rgba(44,72,98,.62);stroke-width:2}
.orbital-entrance-progress{stroke:#7dd3fc;stroke-width:2.2;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:96;transform:rotate(-90deg);transform-origin:center;filter:drop-shadow(0 0 5px #38bdf8)}
.orbital-entrance-dials{stroke:rgba(168,213,237,.62);stroke-width:1.1}
.orbital-entrance-diagonals{stroke:rgba(125,211,252,.28);stroke-width:1}
.orbital-entrance-readout{display:grid;inline-size:100%;gap:10px}
.orbital-entrance-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.orbital-entrance-label{color:#9cc2db;font-size:10px;letter-spacing:.16em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.orbital-entrance-counter{color:#eef8ff;font-size:15px;font-variant-numeric:tabular-nums;letter-spacing:.10em;text-shadow:0 0 12px rgba(56,189,248,.35)}
.orbital-entrance-bar{position:relative;display:block;height:2px;inline-size:100%;background:rgba(51,78,104,.52);border-radius:999px;overflow:hidden}
.orbital-entrance-bar-fill{display:block;height:100%;inline-size:100%;background:linear-gradient(90deg,#1d6fa3,#7dd3fc 82%,#e0f4ff);transform:scaleX(.04);transform-origin:left center;box-shadow:0 0 10px #38bdf8}
.orbital-entrance-subsystems{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;padding-top:3px}
.orbital-entrance-pip{display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:4px 3px;border:1px solid rgba(72,110,140,.28);border-radius:3px;background:rgba(7,15,28,.65);color:#5c7d96;font-size:8.5px;letter-spacing:.11em;transition:border-color .25s ease,color .25s ease,background-color .25s ease}
.orbital-entrance-pip i{width:4px;height:4px;border-radius:50%;background:#365168;transition:background-color .25s ease,box-shadow .25s ease}
.orbital-entrance-pip[data-ready="true"]{border-color:rgba(56,189,248,.46);background:rgba(12,33,54,.72);color:#ccebfb}
.orbital-entrance-pip[data-ready="true"] i{background:#38bdf8;box-shadow:0 0 6px #38bdf8}
html[data-opening-mode="reveal"] .orbital-entrance{animation:portfolio-orbital-open 720ms cubic-bezier(.16,1,.3,1) both;pointer-events:none}
html[data-opening-mode="reveal"] .orbital-entrance-emblem{animation:portfolio-orbital-aperture 720ms cubic-bezier(.16,1,.3,1) both}
html[data-opening-mode="reveal"] .orbital-entrance-readout,html[data-opening-mode="reveal"] .orbital-entrance-hud{animation:portfolio-orbital-hud-exit 520ms cubic-bezier(.16,1,.3,1) both}
@keyframes portfolio-orbital-spin{to{transform:rotate(360deg)}}
@keyframes portfolio-orbital-spin-rev{to{transform:rotate(-360deg)}}
@keyframes portfolio-orbital-pulse{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes portfolio-orbital-open{0%{opacity:1}100%{opacity:0}}
@keyframes portfolio-orbital-aperture{0%{transform:scale(1)}100%{transform:scale(1.16)}}
@keyframes portfolio-orbital-hud-exit{to{opacity:0;transform:translateY(6px)}}
@media(max-width:640px){.orbital-entrance-bottombar span:first-child{display:none}.orbital-entrance-bottombar{justify-content:center}.orbital-entrance-subsystems{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){.orbital-entrance-outer-ring,.orbital-entrance-vernier,.orbital-entrance-ping i{animation:none}}
`;
const openingBootstrap = `(function(){
  var html=document.documentElement, paused=false, warm=false;
  var motion=matchMedia('(prefers-reduced-motion: reduce)');
  var entrance=document.querySelector('.orbital-entrance');
  try{
    paused=localStorage.getItem('vince-archive-motion-v1')==='paused';
    warm=sessionStorage.getItem('va_hero_warm')==='1';
  }catch(ignore){}
  var nav=performance.getEntriesByType('navigation')[0];
  var started=performance.now();
  performance.mark('portfolio-hero-bootstrap');
  html.dataset.heroBootAt=String(started);

  function markRelease(mode){
    html.dataset.heroRelease=mode;
    html.dataset.heroReleaseAt=String(performance.now());
    performance.mark('portfolio-hero-release');
    html.dataset.opening='released';
  }

  if(location.pathname!=='/' || location.hash || (warm && nav && nav.type==='back_forward')){
    markRelease('navigation');
    return;
  }

  if(paused || motion.matches){
    markRelease('poster');
    return;
  }

  var deadline, exitTimer;
  html.dataset.opening='pending';
  if(entrance)entrance.dataset.preloaderActive='true';

  function release(mode){
    if(html.dataset.opening!=='pending')return;
    markRelease(html.dataset.openingMode==='reveal'?'live':mode);
    delete html.dataset.openingMode;
    if(entrance)delete entrance.dataset.preloaderActive;
    clearTimeout(deadline);
    clearTimeout(exitTimer);
    document.removeEventListener('animationend',animationFinished);
    window.removeEventListener('vince:hero-gate',gate);
    window.dispatchEvent(new Event('vince:opening-release'));
  }

  function animationFinished(event){
    if(event.animationName==='portfolio-orbital-open')release('live');
  }

  function gate(event){
    if(event.detail==='poster' || motion.matches){
      release('poster');
      return;
    }
    if(event.detail!=='live' || html.dataset.openingMode==='reveal')return;
    html.dataset.openingMode='reveal';
    exitTimer=setTimeout(function(){release('live');},750);
  }

  document.addEventListener('animationend',animationFinished);
  window.addEventListener('vince:hero-gate',gate);
  deadline=setTimeout(function(){release('timeout');},14000);

  ['/portrait/vince-shoulder-bust.bin','/3d/scifi/scifi-orbital-reflections.exr','/world/blender/01_orbital_horizon_bay.glb'].forEach(function(url){
    var link=document.createElement('link');
    link.rel='preload';
    link.as='fetch';
    link.crossOrigin='anonymous';
    link.href=url;
    document.head.appendChild(link);
  });
})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${manrope.variable} ${geistMono.variable}`} suppressHydrationWarning><head><style id="portfolio-opening-critical" dangerouslySetInnerHTML={{ __html: openingCriticalCss }} /></head><body><ExperienceProvider>
    <a className="skip-link" href="#main">Skip to content</a>
    <OpeningSequence />
    <script id="portfolio-opening-bootstrap" dangerouslySetInnerHTML={{ __html: openingBootstrap }} />
    <ButtonMotion /><OrbitalCursor /><Header /><OrbitalCanvasHost />{children}
  </ExperienceProvider></body></html>;
}

