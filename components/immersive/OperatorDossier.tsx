'use client';

import { Activity, ArrowDown, ArrowUpRight, Check, CirclePlus, Network } from 'lucide-react';
import { useState } from 'react';
import { portfolio } from '@/lib/content';
import { ManilaClock } from '../ManilaClock';
import { SpatialChassisCard } from '../spatial/SpatialChassisCard';
import { AboutCertificates } from './AboutCertificates';
import { InteractiveKineticHeading } from './InteractiveKineticHeading';

const metrics = [
  { ...portfolio.about.experience[0], detail: 'Content updates, layout care and production QA.', Icon: Activity },
  { ...portfolio.about.experience[1], detail: 'Website builds and configuration from supplied requirements.', Icon: CirclePlus },
  { value: 'Clientverge', label: 'Professional experience', detail: portfolio.about.context, Icon: Network },
];

function DossierMetrics() {
  const [active, setActive] = useState<number | null>(0);
  return <ul className="dossier-metrics" aria-label="Track record">
    {metrics.map(({ value, label, detail, Icon }, index) => <li key={label}>
      <SpatialChassisCard variant="module" className="dossier-metric" accentColor={active === index ? '125, 211, 252' : '56, 189, 248'}>
        <button type="button" className="dossier-metric-button" data-active={active === index} aria-expanded={active === index}
          aria-controls={`dossier-metric-${index}`} onClick={() => setActive(current => current === index ? null : index)}>
          <Icon size={15} aria-hidden="true" />
          <strong>{value}</strong><span>{label}</span>
        </button>
        <p className="dossier-metric-detail" id={`dossier-metric-${index}`} data-active={active === index}>{detail}</p>
      </SpatialChassisCard>
    </li>)}
  </ul>;
}

function DossierAperture() {
  return <figure className="dossier-portrait" data-story-card>
    <SpatialChassisCard variant="module" className="dossier-aperture" maxTilt={5}>
      <div className="dossier-aperture-housing">
        <div className="dossier-ring dossier-ring-scale" aria-hidden="true" />
        <div className="dossier-ring dossier-ring-reticle" aria-hidden="true" />
        <div className="dossier-ring dossier-ring-optic" aria-hidden="true" />
        <span className="dossier-degree dossier-degree-top" aria-hidden="true">0°</span>
        <span className="dossier-degree dossier-degree-right" aria-hidden="true">90°</span>
        <span className="dossier-degree dossier-degree-bottom" aria-hidden="true">180°</span>
        <span className="dossier-degree dossier-degree-left" aria-hidden="true">270°</span>
        <div className="dossier-aperture-optic">
          <img src={portfolio.site.portraitCutout ?? portfolio.site.originalPortrait} width={1254} height={1254}
            alt="Studio portrait of Vince Alvarez" loading="eager" decoding="async" />
        </div>
      </div>
    </SpatialChassisCard>
    <figcaption className="dossier-portrait-readout">
      <Check size={14} aria-hidden="true" />
      <span>{portfolio.site.location} <span aria-hidden="true">·</span> {portfolio.site.availability}</span>
      <ManilaClock />
      <small aria-label="13.6218 degrees north, 123.1948 degrees east">13.6218°N · 123.1948°E</small>
    </figcaption>
  </figure>;
}

export function OperatorDossier() {
  return <section id="about" className="immersive-workshop-section immersive-about about-refined workshop-observatory operator-dossier"
    aria-labelledby="about-heading" data-behind-systems data-story-stage="4c">
    <div className="wrap">
      <div className="about-copy" data-story-card>
        <p className="immersive-index">Behind the systems</p>
        <InteractiveKineticHeading as="h2" id="about-heading" text="Vince Alvarez." accent="amber" />
        <h3>{portfolio.about.headline}</h3>
        <p className="about-bio">{portfolio.about.paragraphs[0]}</p>
        <DossierMetrics />
        <div className="dossier-actions">
          <a href={portfolio.site.linkedin} target="_blank" rel="noopener noreferrer">Connect on LinkedIn <ArrowUpRight size={15} aria-hidden="true" /></a>
          <a href="#contact">Start a conversation <ArrowDown size={15} aria-hidden="true" /></a>
        </div>
      </div>
      <DossierAperture />
      <AboutCertificates />
    </div>
  </section>;
}
