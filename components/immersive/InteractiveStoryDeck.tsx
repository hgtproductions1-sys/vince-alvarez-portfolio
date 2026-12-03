'use client';

import { useEffect, useState } from 'react';
import { Activity, ArrowDown, Check, Cpu, Layers3, Radio, Sparkles, Timer } from 'lucide-react';
import { portfolio } from '@/lib/content';
import { ServiceInquiryLink } from '../InquiryForm';
import { SpatialChassisCard } from '../spatial/SpatialChassisCard';
import { SciFiMedia } from './SciFiMedia';
import { InteractiveKineticHeading } from './InteractiveKineticHeading';

const deliverables = [
  { label: 'Responsive page set', code: 'LAYOUT.SYS', spec: 'Fluid grid tuned from 390px mobile to wide desktop' },
  { label: 'Content model', code: 'SCHEMA.CMS', spec: 'Structured pages and reusable editable content types' },
  { label: 'Inquiry flow', code: 'INTAKE.API', spec: 'Guided scoping capture straight to direct email draft' },
  { label: 'Performance budget', code: 'PERF.V8', spec: 'Preloaded fonts, compressed media & tight script footprint' },
  { label: 'SEO foundations', code: 'META.INDEX', spec: 'Semantic headings, OpenGraph cards & sitemap readiness' },
  { label: 'CMS handover', code: 'DOCS.OPS', spec: 'Clean editing workflow & walkthrough you can run' },
  { label: 'Launch checklist', code: 'QA.SHIP', spec: 'Cross-device regression pass & console health check' },
] as const;

const buildCadence = [
  { step: '01', label: 'Scope & fixed quote', detail: 'Align on goals, sitemap, and exact price before kickoff.' },
  { step: '02', label: 'Live working preview', detail: 'Review interactive pages early in the browser, not static mocks.' },
  { step: '03', label: 'QA & clean handover', detail: 'Cross-device checks, speed pass, and documentation you can run.' },
] as const;

const telemetryBars = [18, 30, 22, 34, 26, 32, 20, 28];

export function InteractiveArsenalDeck() {
  const [activePod, setActivePod] = useState(0);
  const [activeStep, setActiveStep] = useState(1);
  const [pulseCount, setPulseCount] = useState(0);
  const [simulatedMs, setSimulatedMs] = useState(42);

  function triggerPulse() {
    setPulseCount(count => count + 1);
    setSimulatedMs(current => (current === 42 ? 38 : current === 38 ? 46 : 42));
  }

  return (
    <div className="arsenal-story-grid" data-bento>
      <article className="bento-cell arsenal-story-card" data-bento-cell data-story-card aria-labelledby="arsenal-title-deliverables">
        <SpatialChassisCard variant="module" accentColor="56, 189, 248" maxTilt={5.2}>
          <div className="arsenal-story-inner">
            <div className="story-holo-viewport story-holo-pods" aria-hidden="true">
              <div className="story-holo-hud">
                <span>POD 0{activePod + 1} // {deliverables[activePod].code}</span>
                <span>07 ACTIVE</span>
              </div>
              <div className="story-pods-row">
                {deliverables.map((item, idx) => (
                  <span
                    key={item.code}
                    className="story-pod-bar"
                    data-active={activePod === idx}
                  >
                    <i>0{idx + 1}</i>
                  </span>
                ))}
              </div>
              <p className="story-holo-spec">{deliverables[activePod].spec}</p>
            </div>
            <p className="media-kicker"><Layers3 size={14} aria-hidden="true" /> 01 // Deliverables</p>
            <h3 id="arsenal-title-deliverables">Seven things every launch</h3>
            <p>Select a deliverable to inspect its launch role.</p>
            <ol className="story-deliverables-list">
              {deliverables.map((item, idx) => (
                <li key={item.label}>
                  <button
                    type="button"
                    className="story-deliverable-btn"
                    data-active={activePod === idx}
                    aria-pressed={activePod === idx}
                    onMouseEnter={() => setActivePod(idx)}
                    onFocus={() => setActivePod(idx)}
                    onClick={() => setActivePod(idx)}
                  >
                    <span>0{idx + 1}</span>
                    <b>{item.label}</b>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </SpatialChassisCard>
      </article>

      <article className="bento-cell arsenal-story-card" data-bento-cell data-story-card aria-labelledby="arsenal-title-targets">
        <SpatialChassisCard variant="module" accentColor="125, 211, 252" maxTilt={5.2}>
          <div className="arsenal-story-inner">
            <div className="story-holo-viewport story-holo-gyro">
              <div className="story-holo-hud">
                <span>EDGE POP // SIN·MNL</span>
                <span>{simulatedMs}MS TARGET SIM</span>
              </div>
              <div className="story-gyro-stage">
                <span key={pulseCount} className={`story-gyro-core${pulseCount > 0 ? ' is-pulsing' : ''}`} aria-hidden="true">
                  <i className="story-gyro-ring story-gyro-ring-a" />
                  <i className="story-gyro-ring story-gyro-ring-b" />
                  <b className="story-gyro-dot" />
                </span>
                <span className="story-wave-bars" aria-hidden="true">
                  {telemetryBars.map((height, idx) => (
                    <i key={idx} style={{ height: `${height}px`, animationDelay: `${idx * -.18}s` }} />
                  ))}
                </span>
                <button type="button" className="story-pulse-btn" onClick={triggerPulse}>
                  <Activity size={12} aria-hidden="true" /> Test pulse
                </button>
              </div>
            </div>
            <p className="media-kicker"><Timer size={14} aria-hidden="true" /> 02 // Engineering targets</p>
            <h3 id="arsenal-title-targets">Built to feel instant</h3>
            <p>Engineered for smooth interaction and fast first paint across edge networks.</p>
            <ul className="story-target-checks">
              <li><Check size={12} aria-hidden="true" /><span><b>CLS &lt;= 0.001</b> · Zero layout-shift font &amp; media reservation</span></li>
              <li><Check size={12} aria-hidden="true" /><span><b>KTX2 / WebP</b> · Compressed GPU textures &amp; edge caching</span></li>
            </ul>
            <dl className="story-targets-grid">
              <div>
                <dt><strong data-impact-counter data-counter-target="60">60</strong><span>fps</span></dt>
                <dd>Motion design target</dd>
              </div>
              <div>
                <dt><strong>&lt;100</strong><span>ms</span></dt>
                <dd>Edge TTFB target</dd>
              </div>
            </dl>
            <p className="story-target-note">Design engineering goals; real-world speed varies by region, device, and media payload.</p>
          </div>
        </SpatialChassisCard>
      </article>

      <article className="bento-cell arsenal-story-card" data-bento-cell data-story-card aria-labelledby="arsenal-title-cadence">
        <SpatialChassisCard variant="module" accentColor="245, 158, 11" maxTilt={5.2}>
          <div className="arsenal-story-inner">
            <div className="story-holo-viewport story-holo-cubes" aria-hidden="true">
              <div className="story-holo-hud">
                <span>STAGE 0{activeStep + 1} // {buildCadence[activeStep].label.toUpperCase()}</span>
                <span>ISOMETRIC.SYNC</span>
              </div>
              <svg className="story-iso-svg" viewBox="0 0 220 62" fill="none">
                {[0, 1, 2].map(layer => {
                  const selected = activeStep === layer;
                  const yBase = 41 - layer * 10 - (selected ? 5 : 0);
                  const stroke = selected ? '#f59e0b' : '#38bdf866';
                  const fill = selected ? 'rgba(245, 158, 11, 0.22)' : 'rgba(56, 189, 248, 0.08)';
                  return (
                    <g key={layer} className="story-iso-layer" style={{ transform: `translateY(${selected ? -3 : 0}px)` }}>
                      <polygon
                        points={`110,${yBase - 11} 152,${yBase} 110,${yBase + 11} 68,${yBase}`}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={selected ? '1.4' : '1'}
                      />
                      <text x="164" y={yBase + 3} fill={selected ? '#fbbf24' : '#7ea3c4'} fontSize="8" fontFamily="monospace">
                        0{layer + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <p className="media-kicker"><Sparkles size={14} aria-hidden="true" /> 03 // Process</p>
            <h3 id="arsenal-title-cadence">Define. Build. Refine.</h3>
            <ol className="story-cadence-steps">
              {buildCadence.map((item, idx) => (
                <li key={item.step}>
                  <button
                    type="button"
                    className="story-cadence-btn"
                    data-active={activeStep === idx}
                    aria-pressed={activeStep === idx}
                    onMouseEnter={() => setActiveStep(idx)}
                    onFocus={() => setActiveStep(idx)}
                    onClick={() => setActiveStep(idx)}
                  >
                    <span>{item.step}</span>
                    <div>
                      <strong>{item.label}</strong>
                      <small>{item.detail}</small>
                    </div>
                  </button>
                </li>
              ))}
            </ol>
            <a className="immersive-text-link story-inline-cta" href="#contact">
              Start your brief <span aria-hidden="true">&#8599;</span>
            </a>
          </div>
        </SpatialChassisCard>
      </article>
    </div>
  );
}

const serviceCadences = ['2–4 weeks', '2–4 weeks', '1–2 weeks', 'Ongoing / sprint'];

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

  return (
    <section
      id="services"
      className="immersive-workshop-section immersive-services services-compact"
      data-section-stop
      data-story-stage="4b"
      aria-labelledby="services-heading"
    >
      <div className="wrap">
        <header className="services-story-header">
          <div>
            <p className="immersive-index"><span>[04.2]</span><span>Capabilities &amp; scope</span><i aria-hidden="true">+</i></p>
            <InteractiveKineticHeading as="h2" id="services-heading" text="Pick the track you need." accent="cyan" />
          </div>
          <div className="services-header-aside">
            <p>Select any capability to pre-fill your launch brief below with matching scope and timeline.</p>
            <p className="services-active-pill" aria-live="polite">
              <Cpu size={13} aria-hidden="true" />
              <span>TRACK 0{activeTrack + 1} // {current.title} · {serviceCadences[activeTrack] ?? 'Custom'}</span>
            </p>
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
                  {service.deliverables.map(item => (
                    <li key={item}><Check size={12} aria-hidden="true" /><span>{item}</span></li>
                  ))}
                </ul>
                {service.detail && <p className="service-story-note">{service.detail}</p>}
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

const essentialFaqIndices = [0, 1, 2, 6, 4] as const;
const faqCodes = ['TIMELINE', 'PLATFORM', 'CMS.EDIT', 'HOSTING', 'BRIEF.PREP'] as const;

export function InteractiveFaqStage() {
  const essentialFaqs = essentialFaqIndices.map(i => portfolio.faqs[i]).filter(Boolean);
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section className="immersive-workshop-section immersive-faq workshop-observatory" data-story-stage="4d" aria-labelledby="faq-heading">
      <div className="wrap">
        <div className="workshop-heading" data-story-card>
          <p className="immersive-index">Before we begin</p>
          <InteractiveKineticHeading as="h2" id="faq-heading" text="What clients ask first" accent="amber" />
          <div className="faq-holo-wrap">
            <SpatialChassisCard variant="module" accentColor="245, 158, 11" maxTilt={4.4} className="faq-holo-card">
              <div className="spatial-chassis__viewport faq-holo-viewport">
                <SciFiMedia
                  src="/images/section-art/faq-holographic-archive.webm"
                  poster="/images/section-art/faq-holographic-archive.webp"
                  gifFallback="/images/section-art/faq-holographic-archive.gif"
                  alt="Holographic FAQ archive core visualization"
                  width={1080}
                  height={720}
                  className="faq-holo-media"
                />
                <span className="faq-holo-badge">
                  ARCHIVE NODE // Q.0{Math.max(0, openIndex) + 1} · {faqCodes[Math.max(0, openIndex)] ?? 'INDEX'}
                </span>
              </div>
            </SpatialChassisCard>
          </div>
          <a className="faq-bridge-link" href="#contact">
            <span>Ready to scope yours? Continue to the launch console</span>
            <ArrowDown size={15} aria-hidden="true" />
          </a>
        </div>
        <div className="faq-archive" data-lenis-prevent data-story-card>
          {essentialFaqs.map((faq, idx) => (
            <details key={faq.question} name="portfolio-faq" open={openIndex === idx}>
              <summary
                onClick={event => {
                  event.preventDefault();
                  setOpenIndex(current => (current === idx ? -1 : idx));
                }}
              >
                <span className="faq-summary-label">
                  <small className="faq-summary-num">0{idx + 1}</small>
                  <span>{faq.question}</span>
                </span>
                <i aria-hidden="true">+</i>
              </summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

type SurveySync = { step: 1 | 2 | 3; service: string; timing: string; review: boolean };

export function ConvergenceUplinkCard() {
  const [sync, setSync] = useState<SurveySync>({ step: 1, service: '', timing: '', review: false });

  useEffect(() => {
    const onSync = (event: Event) => {
      const detail = (event as CustomEvent<SurveySync>).detail;
      if (detail) setSync(detail);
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
