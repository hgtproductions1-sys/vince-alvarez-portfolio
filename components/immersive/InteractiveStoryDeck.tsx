'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Check, Cpu, Radio } from 'lucide-react';
import { portfolio } from '@/lib/content';
import { ServiceInquiryLink } from '../InquiryForm';
import { SpatialChassisCard } from '../spatial/SpatialChassisCard';
import { SciFiMedia } from './SciFiMedia';
import { InteractiveKineticHeading } from './InteractiveKineticHeading';

const serviceCadences = ['2–4 weeks', '2–4 weeks', '1–2 weeks', 'Ongoing / sprint'];
const serviceTrackStems = ['track-01', 'track-02', 'track-03', 'track-04'] as const;

const buildCadence = [
  { step: '01', label: 'Scope & fixed quote', detail: 'Goals, sitemap & fixed price before kickoff.' },
  { step: '02', label: 'Live browser preview', detail: 'Review real interactive routes early.' },
  { step: '03', label: 'QA & clean handover', detail: 'Cross-device speed pass & runnable docs.' },
] as const;

function ServiceSchematic({ index, active }: { index: number; active: boolean }) {
  return (
    <svg className="service-schematic-svg" data-active={active} viewBox="0 0 88 28" aria-hidden="true">
      {index === 0 && <>
        <path d="M4 22 L22 10 L44 10 L62 22 Z" className="schem-wire" />
        <path d="M12 18 Q34 3 58 14 T82 8" className="schem-pulse" />
        <circle cx="82" cy="8" r="2.2" className="schem-node" />
      </>}
      {index === 1 && <>
        <rect x="6" y="7" width="30" height="4" rx="2" className="schem-wire" />
        <rect x="6" y="16" width="66" height="5" rx="2.5" className="schem-pulse" />
        <circle cx="72" cy="18.5" r="2.5" className="schem-node" />
      </>}
      {index === 2 && <>
        <rect x="8" y="8" width="14" height="12" rx="2" className="schem-wire" />
        <rect x="37" y="8" width="14" height="12" rx="2" className="schem-pulse" />
        <rect x="66" y="8" width="14" height="12" rx="2" className="schem-wire" />
        <path d="M22 14 H37 M51 14 H66" className="schem-pulse" />
      </>}
      {index === 3 && <>
        <circle cx="20" cy="14" r="9" className="schem-wire" />
        <circle cx="20" cy="14" r="4" className="schem-pulse" />
        <path d="M36 18 L48 11 L60 15 L78 7" className="schem-pulse" />
        <circle cx="78" cy="7" r="2.2" className="schem-node" />
      </>}
    </svg>
  );
}

export function InteractiveServicesDeck() {
  const [activeTrack, setActiveTrack] = useState(0);
  const current = portfolio.services[activeTrack] ?? portfolio.services[0];
  const stem = serviceTrackStems[activeTrack] ?? 'track-01';

  useEffect(() => {
    for (const s of serviceTrackStems) {
      const preload = new window.Image();
      preload.decoding = 'async';
      preload.src = `/images/services/${s}.webp`;
    }
  }, []);

  return (
    <section
      id="services"
      className="immersive-workshop-section immersive-services services-compact"
      data-section-stop
      data-story-stage="4a"
      aria-labelledby="services-heading"
    >
      <div className="wrap">
        <header className="services-story-header services-story-header-compact">
          <div>
            <p className="immersive-index"><span>[04.1]</span><span>Capabilities &amp; scope</span><i aria-hidden="true">+</i></p>
            <InteractiveKineticHeading as="h2" id="services-heading" text="Pick the track you need." accent="cyan" />
            <p className="services-active-pill" aria-live="polite">
              <Cpu size={13} aria-hidden="true" />
              <span>TRACK 0{activeTrack + 1} // {current.title} · {serviceCadences[activeTrack] ?? 'Custom'}</span>
            </p>
          </div>
          <div className="services-track-monitor" aria-hidden="true">
            <SpatialChassisCard variant="module" accentColor={activeTrack === 3 ? '245, 158, 11' : '56, 189, 248'} maxTilt={3.2} className="services-monitor-chassis">
              <div className="spatial-chassis__viewport services-monitor-viewport" data-track-stem={stem}>
                <SciFiMedia
                  src={`/images/services/${stem}.webm`}
                  poster={`/images/services/${stem}.webp`}
                  gifFallback={`/images/services/${stem}.gif`}
                  alt={`${current.title} live architecture preview`}
                  width={480}
                  height={270}
                  className="services-track-preview"
                />
                <span className="services-monitor-scanline" key={stem} />
              </div>
            </SpatialChassisCard>
          </div>
        </header>
        <div className="services-story-grid">
          {portfolio.services.map((service, index) => (
            <article
              className="service-story-item"
              id={`service-${index}`}
              key={service.title}
              tabIndex={-1}
              data-story-card
              data-track-active={activeTrack === index}
              onMouseEnter={() => setActiveTrack(index)}
              onFocus={() => setActiveTrack(index)}
              onClick={() => {
                setActiveTrack(index);
                window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'reticle' }));
              }}
            >
              <SpatialChassisCard variant="module" accentColor={index === 3 ? '245, 158, 11' : '56, 189, 248'} maxTilt={4.6} className="service-story-chassis">
                <div className="service-story-top">
                  <span className="service-story-coord">0{index + 1}</span>
                  <ServiceSchematic index={index} active={activeTrack === index} />
                  <span className="service-story-cadence">{serviceCadences[index] ?? 'Custom'}</span>
                </div>
                <h3>{service.title}</h3>
                <p className="service-story-desc">{service.description}</p>
                <ul className="service-story-pills" aria-label={`${service.title} deliverables`}>
                  {service.deliverables.slice(0, 3).map(item => (
                    <li key={item}><Check size={12} aria-hidden="true" /><span>{item}</span></li>
                  ))}
                </ul>
                <div className="service-story-action">
                  <ServiceInquiryLink service={service.inquiry}>
                    <span>{service.action}</span>
                  </ServiceInquiryLink>
                </div>
              </SpatialChassisCard>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const essentialFaqIndices = [0, 1, 2, 6] as const;

export function InteractiveFaqStage() {
  const essentialFaqs = essentialFaqIndices.map(i => portfolio.faqs[i]).filter(Boolean);
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section id="faq" className="immersive-workshop-section immersive-faq workshop-observatory" data-story-stage="4c" aria-labelledby="faq-heading">
      <div className="wrap faq-compact-wrap">
        <div className="workshop-heading faq-compact-head" data-story-card>
          <div>
            <p className="immersive-index">Before we begin</p>
            <InteractiveKineticHeading as="h2" id="faq-heading" text="What clients ask first" accent="amber" />
          </div>
          <a className="faq-bridge-link" href="#contact">
            <span>Ready to scope yours? Launch console</span>
            <ArrowDown size={15} aria-hidden="true" />
          </a>
        </div>

        <ol className="faq-cadence-strip" aria-label="Build cadence">
          {buildCadence.map(item => (
            <li key={item.step}>
              <SpatialChassisCard variant="module" accentColor="56, 189, 248" maxTilt={3.2} className="faq-cadence-card">
                <span className="faq-cadence-step">{item.step}</span>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </SpatialChassisCard>
            </li>
          ))}
        </ol>

        <div className="faq-archive" data-lenis-prevent data-story-card>
          {essentialFaqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={faq.question} className="faq-item" data-open={isOpen}>
                <h3 className="faq-item-heading">
                  <button
                    type="button"
                    className="faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${idx}`}
                    onClick={() => {
                      const next = isOpen ? -1 : idx;
                      setOpenIndex(next);
                      if (next >= 0) window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'reticle' }));
                    }}
                  >
                    <span className="faq-summary-label">
                      <small className="faq-summary-num">0{idx + 1}</small>
                      <span>{faq.question}</span>
                    </span>
                    <i aria-hidden="true">+</i>
                  </button>
                </h3>
                <div id={`faq-panel-${idx}`} className="faq-panel" role="region" hidden={!isOpen}>
                  <p>{faq.answer}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

type SurveySync = { step: 1 | 2 | 3; service: string; timing: string; review: boolean };

export function ConvergenceUplinkCard() {
  const [sync, setSync] = useState<SurveySync>({ step: 1, service: '', timing: '', review: false });
  const wasReviewRef = useRef(false);

  useEffect(() => {
    const onSync = (event: Event) => {
      const detail = (event as CustomEvent<SurveySync>).detail;
      if (!detail) return;
      if (detail.review && !wasReviewRef.current) {
        window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'uplink' }));
      }
      wasReviewRef.current = detail.review;
      setSync(detail);
    };
    window.addEventListener('vince:survey-state', onSync);
    return () => window.removeEventListener('vince:survey-state', onSync);
  }, []);

  const progress = sync.review ? 100 : sync.step === 3 ? 90 : sync.step === 2 ? 66 : sync.service ? 45 : 24;
  const activeBars = sync.review || sync.step === 3 ? 3 : sync.step === 2 ? 2 : 1;
  const statusLine = sync.review
    ? `${sync.service || 'Scope'} brief ready to transmit`
    : sync.step === 3
      ? `${sync.service || 'Track'} · ${sync.timing || 'Timing'} locked — add goals`
      : sync.step === 2
        ? `${sync.service || 'Track'} locked — select timeline window`
        : sync.service
          ? `Track armed: ${sync.service}`
          : 'Select a track on the right to calibrate brief';

  return (
    <div className="uplink-telemetry-wrap">
      <SpatialChassisCard variant="module" accentColor={sync.review ? '52, 211, 153' : '56, 189, 248'} maxTilt={3.5} className="uplink-telemetry-card">
        <div className="uplink-telemetry-grid">
          <div className="spatial-chassis__viewport uplink-video-viewport">
            <SciFiMedia
              src="/generated/videos/contact-signal-uplink.webm"
              poster="/images/backgrounds/contact-signal-uplink.webp"
              gifFallback="/images/backgrounds/contact-signal-uplink.gif"
              alt="Orbital launch console telemetry feed"
              width={1440}
              height={750}
              className="uplink-media"
            />
          </div>
          <div className="uplink-readout" aria-live="polite">
            <div className="uplink-readout-top">
              <span className="uplink-status-pill" data-ready={sync.review}>
                <Radio size={12} aria-hidden="true" /> UPLINK {progress}%
              </span>
              <span className="uplink-bars" aria-hidden="true">
                {[1, 2, 3].map(level => <i key={level} data-lit={level <= activeBars} />)}
              </span>
            </div>
            <p className="uplink-readout-copy">{statusLine}</p>
          </div>
        </div>
      </SpatialChassisCard>
    </div>
  );
}
