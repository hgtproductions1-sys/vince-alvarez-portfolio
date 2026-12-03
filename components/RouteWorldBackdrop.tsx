import Script from 'next/script';
import '../public/assets/portfolio-worlds/worlds.css';

type RouteWorld = 'fitness-vault' | 'the-faceless-prompts' | 'pantry-sample' | 'index-sample';

export function RouteWorldBackdrop({ world }: { world: RouteWorld }) {
  return <>
    <div className="portfolio-route-world" data-portfolio-world={world} aria-hidden="true">
      <div className="portfolio-world-layer" />
    </div>
    <Script src="/assets/portfolio-worlds/worlds.js" type="module" strategy="lazyOnload" />
  </>;
}
