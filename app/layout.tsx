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
  title: { default: 'Vince Alvarez â€” Studio-grade websites', template: '%s â€” Vince Alvarez' },
  description: 'Custom websites for small businesses, creators, and agents. Explore the work of Vince Elijah Alvarez, an independent website designer based in the Philippines.',
  alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'en_US', siteName: 'Vince Alvarez', title: 'Vince Alvarez â€” Studio-grade websites', description: 'Studio-grade design, motion, and interactive 3D with independent pricing.', images: [{ url: '/generated/optimized/og-vince-alvarez-scifi.png', width: 1200, height: 630, alt: 'Vince Alvarez. Studio-grade sci-fi websites. Independent pricing.' }] },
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
html[data-opening="pending"] .orbital-entrance{display:grid;place-items:center;position:fixed;inset:0;z-index:2147483001;background:radial-gradient(ellipse 38% 46% at 50% 49%,#38bdf814,transparent 90%),#04060b;color:#c7d9e8;touch-action:none}
html[data-opening="pending"] .skip-link:focus{z-index:2147483002}
.orbital-entrance-mark{display:grid;inline-size:min(15rem,90vw);justify-items:center;gap:13px;font:12px/1.2 var(--font-geist-mono),monospace;letter-spacing:.14em}
.orbital-entrance-emblem{display:grid;position:relative;place-items:center;width:clamp(122px,16vw,152px);aspect-ratio:1;color:#f4f7fb}
.orbital-entrance-emblem::before{content:"";position:absolute;inset:22%;border:1px solid #7dc9ef24;border-radius:50%;background:radial-gradient(circle,#122333,#070e18);box-shadow:inset 0 0 14px #38bdf815}
.orbital-entrance-emblem>svg:last-child{position:relative;width:49px;height:44px}
.orbital-entrance-aperture{position:absolute;inset:0;width:100%;height:100%;fill:none}
.orbital-entrance-ticks{stroke:#7dc9ef8d;stroke-width:2;stroke-dasharray:1 6}
.orbital-entrance-track{stroke:#334b60;stroke-width:2}
.orbital-entrance-progress{stroke:#7dd3fc;stroke-width:2;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100;transform:rotate(-90deg);transform-origin:center;filter:drop-shadow(0 0 3px #38bdf8);transition:stroke-dashoffset .22s ease-out}
.orbital-entrance-dials{stroke:#a8d5ed88;stroke-width:1}
.orbital-entrance-counter{color:#e6f5ff;font-size:16px;font-variant-numeric:tabular-nums}
.orbital-entrance-label{inline-size:100%;color:#9bbacc;font-size:10px;text-align:center}
html[data-opening-mode="reveal"] .orbital-entrance{animation:portfolio-orbital-open 650ms cubic-bezier(.22,1,.36,1) both;pointer-events:none}
html[data-opening-mode="reveal"] .orbital-entrance-emblem{animation:portfolio-orbital-aperture 650ms cubic-bezier(.22,1,.36,1) both}
@keyframes portfolio-orbital-open{to{opacity:0}}
@keyframes portfolio-orbital-aperture{to{transform:scale(1.12)}}
@media(prefers-reduced-motion:reduce){.orbital-entrance-progress{transition:none}}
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
    if(performance.now()-started>=4850){release('live');return;}
    html.dataset.openingMode='reveal';
    exitTimer=setTimeout(function(){release('live');},670);
  }

  document.addEventListener('animationend',animationFinished);
  window.addEventListener('vince:hero-gate',gate);
  deadline=setTimeout(function(){release('timeout');},5500);

  ['/portrait/vince-shoulder-bust.bin','/3d/scifi/scifi-orbital-reflections.exr'].forEach(function(url){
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

