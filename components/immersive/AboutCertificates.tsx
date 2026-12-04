'use client';

import { ArrowRight, ArrowUpRight, BadgeCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { portfolio } from '@/lib/content';
import { useExperience } from '../ExperienceProvider';
import { SpatialChassisCard } from '../spatial/SpatialChassisCard';

type Certificate = (typeof portfolio.about.certificates)[number];
const topics = ['All', 'AI & agents', 'AI in business', 'Participation', 'English'] as const;
type Topic = (typeof topics)[number];
const featuredTopics = ['AI systems', 'Agentic engineering', 'Prompt engineering'];
const issuedDate = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' });

function topicFor(certificate: Certificate): Exclude<Topic, 'All'> {
  if (certificate.category === 'language') return 'English';
  if (certificate.category === 'participation') return 'Participation';
  return certificate.title.includes('Business') ? 'AI in business' : 'AI & agents';
}

function CertificatePlaque({ certificate, detail }: { certificate: Certificate; detail: string }) {
  return <li>
    <SpatialChassisCard variant="module" className="credential-plaque">
      <a href={certificate.credentialUrl} target="_blank" rel="noopener noreferrer">
        <span className="credential-plaque-meta"><BadgeCheck size={15} aria-hidden="true" />{certificate.issuer}<time dateTime={certificate.issued}>{certificate.issued.slice(0, 4)}</time></span>
        <strong>{certificate.title}</strong>
        <span className="credential-plaque-topic">{detail}</span>
        <ArrowUpRight size={16} className="credential-plaque-arrow" aria-hidden="true" />
      </a>
    </SpatialChassisCard>
  </li>;
}

export function AboutCertificates({ compact = false }: { compact?: boolean }) {
  const { setGalleryOpen } = useExperience();
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<Topic>('All');
  const certificates = portfolio.about.certificates;
  const featured = certificates.slice(0, 3);
  const shown = filter === 'All' ? certificates : certificates.filter(certificate => topicFor(certificate) === filter);

  useEffect(() => {
    const dialog = drawer.current;
    return () => {
      if (dialog?.open) {
        dialog.close();
        setGalleryOpen(false);
      }
    };
  }, [setGalleryOpen]);

  function openDrawer() {
    if (!drawer.current || drawer.current.open) return;
    setFilter('All');
    drawer.current.showModal();
    setGalleryOpen(true);
  }

  function onClose() {
    setGalleryOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return <section className={`about-certificates credential-deck${compact ? ' credential-deck-compact' : ''}`} aria-labelledby="certificates-heading">
    {compact ? (
      <SpatialChassisCard variant="module" className="credential-compact-card" accentColor="245, 158, 11" maxTilt={3.2}>
        <div className="credential-compact-row">
          <div className="credential-compact-meta">
            <BadgeCheck size={16} aria-hidden="true" />
            <div>
              <h3 id="certificates-heading">{certificates.length} verified AI &amp; engineering credentials</h3>
              <p>Anthropic, DeepLearning.AI, EF SET · Interactive searchable vault</p>
            </div>
          </div>
          <button ref={trigger} type="button" className="credential-trigger" aria-haspopup="dialog" aria-controls="credential-vault"
            onClick={openDrawer}>Open vault <ArrowRight size={15} aria-hidden="true" /></button>
        </div>
      </SpatialChassisCard>
    ) : (
      <>
        <header className="certificates-heading">
          <h3 id="certificates-heading">Certificates &amp; learning</h3>
          <button ref={trigger} type="button" className="credential-trigger" aria-haspopup="dialog" aria-controls="credential-vault"
            onClick={openDrawer}>View {certificates.length - featured.length} more certificates <ArrowRight size={16} aria-hidden="true" /></button>
        </header>
        <ul className="credential-featured">
          {featured.map((certificate, index) => <CertificatePlaque key={certificate.credentialUrl} certificate={certificate} detail={featuredTopics[index]} />)}
        </ul>
      </>
    )}
    <dialog ref={drawer} id="credential-vault" className="credential-vault" aria-labelledby="credential-vault-heading" onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) drawer.current?.close(); }}>
      <div className="credential-vault-content" data-lenis-prevent>
        <header className="credential-vault-header">
          <div><p>Certificates &amp; learning</p><h2 id="credential-vault-heading">Credential vault</h2></div>
          <button type="button" aria-label="Close credential vault" autoFocus onClick={() => drawer.current?.close()}><X size={22} aria-hidden="true" /></button>
        </header>
        <div className="credential-filters" role="group" aria-label="Filter certificates by topic">
          {topics.map(topic => {
            const count = topic === 'All' ? certificates.length : certificates.filter(certificate => topicFor(certificate) === topic).length;
            return <button type="button" key={topic} aria-pressed={filter === topic} onClick={() => {
              setFilter(topic);
              results.current?.scrollTo({ top: 0 });
            }}>{topic} <span aria-hidden="true">{count}</span></button>;
          })}
        </div>
        <p className="credential-result-count" role="status">{shown.length} {shown.length === 1 ? 'credential' : 'credentials'}</p>
        <div className="credential-results" ref={results} data-lenis-prevent>
          <ul>{shown.map(certificate => <li key={certificate.credentialUrl}>
            <a href={certificate.credentialUrl} target="_blank" rel="noopener noreferrer">
              <span><strong>{certificate.title}</strong><small>{certificate.issuer} <span aria-hidden="true">·</span> <time dateTime={certificate.issued}>{issuedDate.format(new Date(`${certificate.issued}-01T00:00:00Z`))}</time></small></span>
              <ArrowUpRight size={18} aria-hidden="true" />
            </a>
          </li>)}</ul>
        </div>
      </div>
    </dialog>
  </section>;
}
