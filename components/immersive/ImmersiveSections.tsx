import { ContinuousText } from '../motion/ContinuousText';
import { ArrowUpRight, Check } from 'lucide-react';
import Link from 'next/link';
import { chapters } from '@/lib/chapters';
import { portfolio } from '@/lib/content';
import { OperatorDossier } from './OperatorDossier';
import { CapabilityMedia } from './CapabilityMedia';
import { SciFiSectionHeader, TelemetryDecodeText } from './SciFiSectionHeader';
import { CopyEmail } from '../InquiryForm';
import { ProjectSurvey } from '../ProjectSurvey';
import { ArsenalTicker } from './ArsenalTicker';
import { SpatialChassisCard } from '../spatial/SpatialChassisCard';
import { InteractiveKineticHeading } from './InteractiveKineticHeading';
import { ScrollKineticBand, ScrollLeadText } from './ScrollKineticBand';
import {
  ConvergenceUplinkCard,
  InteractiveFaqStage,
  InteractiveServicesDeck,
} from './InteractiveStoryDeck';

function ActIndex({ number, children }: { number: string; children: string }) {
  return (
    <p className="immersive-index">
      <span>[{number}]</span>
      <span><TelemetryDecodeText text={children} /></span>
      <i aria-hidden="true">+</i>
    </p>
  );
}

const capabilities = [
  {
    label: 'The interface',
    title: 'Interfaces with intent.',
    file: '01-interfaces-with-intent',
    alt: 'A cyan interface module connected to a server in orbit.',
    category: 'Frontend & serverless engineering',
    description: 'Considered interfaces, useful applications, and the systems that connect them. From the first screen to the edge request.',
    stack: ['Next.js', 'React', 'TypeScript', 'Cloudflare Workers'],
    note: 'Experience and engineering, considered together.',
  },
  {
    label: 'The architecture',
    title: 'Care at a different scale.',
    file: '02-care-at-a-different-scale',
    alt: 'A WordPress station connected to content, maintenance and quality satellites.',
    category: 'WordPress & website operations',
    description: 'Experience supporting a portfolio of 200+ WordPress websites at Clientverge, with content, maintenance, and quality checks that keep the everyday work moving.',
    stack: ['WordPress', 'ManageWP', 'Wordfence', 'Website QA'],
    note: '50+ websites configured to requirements.',
  },
  {
    label: 'The ecosystem',
    title: 'Ideas that keep moving.',
    file: '03-ideas-that-keep-moving',
    alt: 'A purple workstation turning a prompt into three visual story panels.',
    category: 'AI media & growth systems',
    description: 'Creator tools, AI-assisted media workflows, and thoughtful content systems. Connecting a useful product to the people it is made for.',
    stack: ['AI workflows', 'Video systems', 'Creator tools', 'Content strategy'],
    note: 'Explore The Faceless Prompts',
    noteHref: '/work/the-faceless-prompts/',
  },
];

const capabilityAccents = ['56, 189, 248', '96, 165, 250', '167, 139, 250'];
const toolLinks: Partial<Record<string, string>> = {
  'Next.js': 'https://nextjs.org/',
  React: 'https://react.dev/',
  TypeScript: 'https://www.typescriptlang.org/',
  'Cloudflare Workers': 'https://workers.cloudflare.com/',
  WordPress: 'https://wordpress.org/',
  ManageWP: 'https://managewp.com/',
  Wordfence: 'https://www.wordfence.com/',
};

export function CapabilityAct() {
  return (
    <section id="architecture" className="immersive-act immersive-capabilities capability-gif-section"
      data-immersive-act="2" aria-labelledby="architecture-heading" data-corridor-enhanced="false">
      <ScrollKineticBand
        chapterLabel="SYS.02 // ORBITAL ARCHITECTURE"
        topLine="DESIGN · ENGINEERING · SYSTEMS BETWEEN THEM · NEXT.JS · REACT · EDGE PIPELINES · "
        bottomLine="CORRIDOR LOCK · SPATIAL CHASSIS · HIGH-RELIABILITY OPS · 200+ PRODUCTION SITES · "
        accent="cyan"
      />
      <div className="capability-pin" data-corridor-pin>
        <div className="wrap capability-split">
          <div className="capability-blueprint" aria-hidden="true">
            <span className="capability-blueprint-grid" />
            <span className="capability-blueprint-glow" />
            <i className="capability-cross capability-cross-1" />
            <i className="capability-cross capability-cross-2" />
          </div>
          <div className="capability-hud">
            <div className="immersive-act-heading">
              <ActIndex number={chapters[2].number}>The hybrid architect</ActIndex>
              <div>
                <h2 id="architecture-heading"><ContinuousText mode="heading" effect="mask-reveal-up"
                  text={'Design, engineering,\nand the systems between them.'}
                  accessibleText="Design, engineering, and the systems between them." /></h2>
                <ScrollLeadText text="Design, engineering, and the work that keeps a website useful. Follow the thread from the interface to the wider system." />
                <svg className="capability-circuit-svg" viewBox="0 0 360 54" aria-hidden="true">
                  <path className="circuit-rail" d="M 8 27 H 112 L 138 11 H 238 L 262 43 H 352" />
                  <path data-arch-circuit-fill pathLength={1} className="circuit-fill" d="M 8 27 H 112 L 138 11 H 238 L 262 43 H 352" />
                  <circle cx="8" cy="27" r="3.5" />
                  <circle cx="188" cy="11" r="3.5" />
                  <circle cx="352" cy="43" r="3.5" />
                </svg>
              </div>
            </div>
            <nav className="corridor-navigation" aria-label="Capability chapters">
              <i className="capability-journey-progress" data-arch-progress-bar aria-hidden="true" />
              {capabilities.map(({ label, file }, index) => (
                <a data-corridor-jump href={`#capability-${index}`} key={file}>
                  <span>0{index + 1}</span>{label}<i aria-hidden="true">↗</i>
                </a>
              ))}
            </nav>
          </div>
          <div className="capability-corridor" data-corridor-stage>
            {capabilities.map(({ title, file, alt, category, description, stack, note, noteHref }, index) => (
              <article className={`capability-card capability-card-${index} capability-card-media`}
                id={`capability-${index}`} key={file} data-corridor-card data-capability-slide tabIndex={-1}
                aria-labelledby={`capability-title-${index}`}>
                <SpatialChassisCard variant="capability" accentColor={capabilityAccents[index]}>
                  <div className="spatial-chassis__viewport"><CapabilityMedia file={file} alt={alt} /></div>
                  <div className="capability-media-copy spatial-chassis__meta">
                    <div className="capability-media-header">
                      <p className="capability-media-category"><span aria-hidden="true">0{index + 1} / </span>{category}</p>
                      <span className="capability-spec-coord" aria-hidden="true">SYS // 0{index + 1}</span>
                    </div>
                    <h3 id={`capability-title-${index}`}>{title}</h3>
                    <p className="capability-card-desc">{description}</p>
                    <ul className="capability-tools" aria-label={`${category} tools`}>{stack.map(tool => <li key={tool}>
                      {toolLinks[tool] ? <a href={toolLinks[tool]} target="_blank" rel="noopener noreferrer">{tool}</a> : tool}
                    </li>)}</ul>
                    <p className="capability-note">{noteHref ? <Link href={noteHref} transitionTypes={['nav-forward']}>{note}<ArrowUpRight size={13} aria-hidden="true" /></Link> : note}</p>
                  </div>
                </SpatialChassisCard>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const dossierBeats = [
  { href: '#services', code: '04.1', label: 'Capabilities & scope' },
  { href: '#about', code: '04.2', label: 'Behind the systems' },
  { href: '#faq', code: '04.3', label: 'Pre-flight FAQ' },
] as const;

export function ArsenalAct() {
  return (
    <section id="arsenal" className="immersive-act immersive-arsenal" data-immersive-act="4" data-dossier-enhanced="false" aria-labelledby="arsenal-heading">
      <ScrollKineticBand
        chapterLabel="SYS.04 // SYSTEM DOSSIER"
        topLine="CAPABILITIES & SCOPE · OPERATOR DOSSIER · PRE-FLIGHT FAQ · DIRECT COLLABORATION · "
        bottomLine="24H DIRECT RESPONSE · NAGA CITY PH · WORLDWIDE DELIVERY · FIXED-SCOPE SPRINT · "
        accent="amber"
      />
      <div className="dossier-pin" data-dossier-pin>
        <div className="wrap dossier-split">
          <aside className="dossier-rail">
            <SciFiSectionHeader chapter={4} />
            <InteractiveKineticHeading as="h2" id="arsenal-heading" text="Direct collaboration. Built to ship." accent="cyan" />
            <ScrollLeadText className="dossier-rail-lead" text="From architecture to handover, you work directly with the person designing the interface and writing the code." />
            <nav className="dossier-rail-nav" aria-label="Collaboration dossier chapters">
              <span className="dossier-rail-track" aria-hidden="true"><i data-dossier-spine-fill /></span>
              {dossierBeats.map(({ href, code, label }) => (
                <a key={href} href={href} data-dossier-jump>
                  <span>{code}</span>
                  <b>{label}</b>
                </a>
              ))}
            </nav>
            <ArsenalTicker />
          </aside>
          <div className="dossier-stage" data-dossier-stage>
            <div className="dossier-slide" data-dossier-slide>
              <InteractiveServicesDeck />
            </div>
            <div className="dossier-slide" data-dossier-slide>
              <OperatorDossier />
            </div>
            <div className="dossier-slide" data-dossier-slide>
              <InteractiveFaqStage />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FinaleAct() {
  return (
    <section id="convergence" className="immersive-act immersive-finale project-convergence" data-immersive-act="5" data-story-stage="5" aria-labelledby="contact-heading">
      <ScrollKineticBand
        chapterLabel="SYS.05 // LAUNCH UPLINK"
        topLine="START A PROJECT · FIXED-PRICE SCOPE · ZERO HANDOFFS · BRIEF TELEMETRY READY · "
        bottomLine="DIRECT UPLINK ACTIVE · CUSTOM BUILDS · WORDPRESS OPS · AI CREATOR PLATFORMS · "
        accent="emerald"
      />
      <div className="convergence-horizon-wrap" aria-hidden="true">
        <svg className="convergence-horizon-arc" viewBox="0 0 1200 96" preserveAspectRatio="none">
          <path className="horizon-rail" d="M 24 88 Q 600 -34 1176 88" />
          <path data-convergence-horizon pathLength={1} className="horizon-fill" d="M 24 88 Q 600 -34 1176 88" />
        </svg>
      </div>
      <div id="contact" className="convergence-content">
        <div className="convergence-copy" data-story-card>
          <SciFiSectionHeader chapter={5} />
          <InteractiveKineticHeading as="h2" id="contact-heading" text="Start a project." accent="cyan" />
          <ScrollLeadText text="Tell me what you’re building and when you’d like to launch. I’ll use your brief to propose a fixed-price scope." />
          <ConvergenceUplinkCard />
          <ul className="convergence-assurances" aria-label="Engagement assurances">
            <li><Check size={13} aria-hidden="true" /><span>Fixed-price quote before kickoff</span></li>
            <li><Check size={13} aria-hidden="true" /><span>Direct collaboration, zero handoffs</span></li>
            <li><Check size={13} aria-hidden="true" /><span>Replies within 24h · {portfolio.site.location}</span></li>
          </ul>
          <a className="convergence-email" href={`mailto:${portfolio.site.email}`}>
            {portfolio.site.email}<ArrowUpRight size={15} aria-hidden="true" />
          </a>
          <CopyEmail />
        </div>
        <div className="convergence-console" data-story-card>
          <SpatialChassisCard variant="console"><ProjectSurvey /></SpatialChassisCard>
        </div>
      </div>
      <footer className="immersive-footer portfolio-footer">
        <a className="portfolio-footer-brand" href="#main" aria-label="Vince Alvarez — back to top">Vince Alvarez <span aria-hidden="true">↑</span></a>
        <span className="portfolio-footer-copyright">© {new Date().getFullYear()} {portfolio.site.name}</span>
        <a className="portfolio-footer-social" href={portfolio.site.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn <span aria-hidden="true">↗</span></a>
        <span className="portfolio-footer-location">{portfolio.site.location}</span>
      </footer>
    </section>
  );
}
