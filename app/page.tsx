import { Hero } from '@/components/Hero';
import { ImmersivePortfolio } from '@/components/immersive/ImmersivePortfolio';
import { SelectedWork } from '@/components/SelectedWork';
import { CapabilityAct, ArsenalAct, FinaleAct } from '@/components/immersive/ImmersiveSections';
import { portfolio } from '@/lib/content';
import { getProjects } from '@/lib/sanity';
import { siteUrl } from '@/lib/site';
import './home.css';

export const metadata = {
  title: 'Vince Alvarez — Studio-grade websites with independent pricing',
  description: 'Custom websites, motion and interactive 3D for small businesses, creators and agents. Explore shipped work or request a fixed-price scope.',
};

export default async function Home() {
  const projects = await getProjects();
  const { site } = portfolio;
  const home = siteUrl.href;
  const personId = new URL('#vince-alvarez', siteUrl).href;
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': new URL('#website', siteUrl).href,
        url: home,
        name: site.shortName,
        description: metadata.description,
        inLanguage: 'en',
        about: { '@id': personId },
      },
      {
        '@type': 'Person',
        '@id': personId,
        name: site.name,
        alternateName: site.shortName,
        jobTitle: site.role,
        url: home,
        sameAs: [site.linkedin],
      },
    ],
  };
  return <>
    <script type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
    <link rel="preload" as="image" type="image/avif" href="/generated/optimized/hero-orbital-poster-mobile.avif"
      media="(max-width: 767px)" fetchPriority="high" />
    <link rel="preload" as="image" type="image/avif" href="/generated/optimized/hero-orbital-poster.avif"
      media="(min-width: 768px)" fetchPriority="high" />
    <main id="main"><ImmersivePortfolio><div data-immersive-act="1" className="immersive-origin"><Hero immersive /></div><CapabilityAct /><SelectedWork projects={projects} /><ArsenalAct /><FinaleAct /></ImmersivePortfolio></main>
  </>;
}
