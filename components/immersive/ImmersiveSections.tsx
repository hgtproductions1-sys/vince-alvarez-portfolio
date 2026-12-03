import { ContinuousText } from '../motion/ContinuousText';
import { ArrowUpRight, Check } from 'lucide-react';
import Link from 'next/link';
import { chapters } from '@/lib/chapters';
import { portfolio } from '@/lib/content';
import { OperatorDossier } from './OperatorDossier';
import { CapabilityMedia } from './CapabilityMedia';
import { SciFiSectionHeader } from './SciFiSectionHeader';
import { CopyEmail } from '../InquiryForm';
import { ProjectSurvey } from '../ProjectSurvey';
import { ArsenalTicker } from './ArsenalTicker';
import { SpatialChassisCard } from '../spatial/SpatialChassisCard';
import { InteractiveKineticHeading } from './InteractiveKineticHeading';
import {
  ConvergenceUplinkCard,
  InteractiveArsenalDeck,
  InteractiveFaqStage,
  InteractiveServicesDeck,
} from './InteractiveStoryDeck';

function ActIndex({ number, children }: { number: string; children: React.ReactNode }) {
  return <p className="immersive-index"><span>[{number}]</span><span>{children}</span><i aria-hidden="true">+</i></p>;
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
      <div className="capability-pin" data-corridor-pin>
        <div className="wrap">
          <div className="capability-blueprint" aria-hidden="true">
            <span className="capability-blueprint-grid" />
            <span className="capability-blueprint-glow" />
            <i className="capability-cross capability-cross-1" />
            <i className="capability-cross capability-cross-2" />
            <i className="capability-cross capability-cross-3" />
            <i className="capability-cross capability-cross-4" />
          </div>
          <div className="capability-ticks" aria-hidden="true" />
          <div className="capability-spine" aria-hidden="true"><i /><i /><i /></div>
          <div className="immersive-act-heading">
            <ActIndex number={chapters[2].number}>The hybrid architect</ActIndex>
            <div>
              <h2 id="architecture-heading"><ContinuousText mode="heading" effect="mask-reveal-up"
                text={'Design, engineering,\nand the systems between them.'}
                accessibleText="Design, engineering, and the systems between them." /></h2>
              <p>Design, engineering, and the work that keeps a website useful. Follow the thread from the interface to the wider system.</p>
              <ul className="capability-axis" aria-hidden="true">
                <li><b>x</b> interface</li><li><b>y</b> architecture</li><li><b>z</b> craft</li>
              </ul>
              <dl className="capability-index">
                <div><dt><span>01</span> Interface</dt><dd>Pages, components and motion that answer the question a visitor arrived with.</dd></div>
                <div><dt><span>02</span> Architecture</dt><dd>Content models, edge delivery and the systems that stay maintainable after launch.</dd></div>
                <div><dt><span>03</span> Craft</dt><dd>Copy, QA and the polish pass that decides whether the work feels finished.</dd></div>
              </dl>
            </div>
          </div>
          <div className="capability-corridor" data-corridor-stage>
            {capabilities.map(({ title, file, alt, category, description, stack, note, noteHref }, index) => (
              <article className={`capability-card capability-card-${index} capability-card-media`}
                id={`capability-${index}`} key={file} data-corridor-card data-capability-slide tabIndex={-1}
                aria-labelledby={`capability-title-${index}`}>
                <SpatialChassisCard variant="capability" accentColor={capabilityAccents[index]}>
                  <div className="spatial-chassis__viewport"><CapabilityMedia file={file} alt={alt} /></div>
                  <div className="capability-media-copy spatial-chassis__meta">
                    <h3 className="sr-only" id={`capability-title-${index}`}>{title}</h3>
                    <p className="sr-only">{description}</p>
                    <p className="capability-media-category"><span aria-hidden="true">0{index + 1} / </span>{category}</p>
                    <ul className="capability-tools" aria-label={`${category} tools`}>{stack.map(tool => <li key={tool}>
                      {toolLinks[tool] ? <a href={toolLinks[tool]} target="_blank" rel="noopener noreferrer">{tool}</a> : tool}
                    </li>)}</ul>
                    <p className="capability-note">{noteHref ? <Link href={noteHref} transitionTypes={['nav-forward']}>{note}<ArrowUpRight size={13} aria-hidden="true" /></Link> : note}</p>
                    {!noteHref && <span className="capability-spec-coord" aria-hidden="true">SYS // 0{index + 1}</span>}
                  </div>
                </SpatialChassisCard>
              </article>
            ))}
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
      </div>
    </section>
  );
}

export function ArsenalAct() {
  return (
    <section id="arsenal" className="immersive-act immersive-arsenal" data-immersive-act="4" data-story-flow aria-labelledby="arsenal-heading">
      <div className="story-rail-spine" data-story-spine aria-hidden="true">
        <span className="story-rail-fill" data-story-spine-fill />
        <div className="story-rail-nodes">
          <span className="story-rail-node" data-story-node="4a" data-active="true">04.1</span>
          <span className="story-rail-node" data-story-node="4b">04.2</span>
          <span className="story-rail-node" data-story-node="4c">04.3</span>
          <span className="story-rail-node" data-story-node="4d">04.4</span>
        </div>
      </div>
      <div className="wrap">
        <div className="arsenal-overview" data-section-stop data-story-stage="4a">
          <div className="arsenal-overview-canvas">
            <div className="arsenal-overview-heading" data-story-heading>
              <SciFiSectionHeader chapter={4} />
              <InteractiveKineticHeading as="h2" id="arsenal-heading" text="Direct collaboration. Built to ship." accent="cyan" />
              <p>From architecture to handover, you work directly with the person writing the code.</p>
              <ArsenalTicker />
            </div>
            <InteractiveArsenalDeck />
          </div>
        </div>
        <div className="immersive-workshop">
          <InteractiveServicesDeck />
          <OperatorDossier />
          <InteractiveFaqStage />
        </div>
      </div>
    </section>
  );
}

export function FinaleAct() {
  return (
    <section id="convergence" className="immersive-act immersive-finale project-convergence" data-immersive-act="5" data-story-stage="5" aria-labelledby="contact-heading">
      <div id="contact" className="convergence-content">
        <div className="convergence-copy" data-story-card>
          <SciFiSectionHeader chapter={5} />
          <InteractiveKineticHeading as="h2" id="contact-heading" text="Start a project." accent="cyan" />
          <p>Tell me what you’re building and when you’d like to launch. I’ll use your brief to propose a fixed-price scope.</p>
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
