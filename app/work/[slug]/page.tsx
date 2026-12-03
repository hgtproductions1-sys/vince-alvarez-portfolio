import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { caseStudies } from "@/lib/case-studies";
import { portfolio } from "@/lib/content";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return caseStudies.map(study => ({ slug: study.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const study = caseStudies.find(item => item.slug === slug);
  if (!study) return {};
  return {
    title: `${study.title} — A project by Vince Alvarez`,
    description: study.description,
    alternates: { canonical: `/work/${study.slug}/` },
    openGraph: {
      title: `${study.title} — Vince Alvarez`,
      description: study.description,
      images: [{ url: study.cover, alt: study.coverAlt, width: study.coverWidth, height: study.coverHeight }],
    },
  };
}

export default async function CaseStudyPage({ params }: Props) {
  const { slug } = await params;
  const study = caseStudies.find(item => item.slug === slug);
  if (!study) notFound();
  const fitness = study.slug === 'fitness-vault';
  const worldChapters = fitness ? ['membership', 'attendance', 'closing'] : ['discovery', 'library', 'studio'];
  return <>
    <nav className="case-header" aria-label="Case study navigation"><Link href="/#work" transitionTypes={['nav-back']}><span aria-hidden="true">←</span> All projects</Link><span className="case-header-index">Case study // {study.title}</span></nav>
    <main id="main" className="case-study">
      <section className="case-hero supporting-section" data-case-world-chapter={worldChapters[0]}><p className="section-kicker">Live personal project / 2026</p><h1>{study.title}</h1><p className="case-subtitle">{study.subtitle}</p><div className="case-info"><ul className="case-tags">{study.tags.map(tag => <li key={tag}>{tag}</li>)}</ul><a href={study.externalUrl} target="_blank" rel="noopener noreferrer" className="button">Visit live website <span aria-hidden="true">↗</span></a></div></section>
      <dl className="case-summary supporting-section"><div><dt>My role</dt><dd>Personal project creator</dd></div><div><dt>Scope</dt><dd>{study.scope}</dd></div><div><dt>Design focus</dt><dd>{study.focus}</dd></div><div><dt>Status</dt><dd>Live personal project</dd></div></dl>
      <figure className="case-cover">
        <ViewTransition name={`work-hero-${study.slug}`} share="work-morph" default="none">
          <Image src={study.cover} alt={study.coverAlt} width={study.coverWidth} height={study.coverHeight} sizes="(max-width: 760px) 94vw, 1240px" quality={82} fetchPriority="high" />
        </ViewTransition>
        {study.coverCaption && <figcaption>{study.coverCaption}</figcaption>}
      </figure>
      <section className="case-body supporting-section"><div className="section-heading"><p className="section-kicker">The idea</p><h2>{study.ideaHeading}</h2></div><div className="case-prose">{study.paragraphs.map(text => <p key={text}>{text}</p>)}<h3>{study.featuresHeading}</h3><ul>{study.features.map(item => <li key={item}>{item}</li>)}</ul><p>{study.limitation}</p>{study.evidence && <figure className="case-evidence" data-case-world-chapter="attendance"><img src={study.evidence.image} alt={study.evidence.alt} width={1440} height={1080} loading="lazy" /><figcaption>{study.evidence.caption}</figcaption></figure>}<h3>Decisions behind the design</h3><ol className="case-decisions">{study.decisions.map((item, index) => <li key={item.title} data-case-world-chapter={worldChapters[index]}><h4>{item.title}</h4><p>{item.description}</p></li>)}</ol><div className="case-status"><h3>Where it stands</h3><p>{study.status}</p></div><a href={study.externalUrl} target="_blank" rel="noopener noreferrer">Explore {study.title} <span aria-hidden="true">↗</span></a></div></section>
      <section className="case-cta supporting-section"><h2>Your next idea.<br />Let’s make it real.</h2><Link className="button" href="/#contact">Start a conversation <span aria-hidden="true">↗</span></Link></section>
    </main>
    <footer className="footer-meta"><span>© 2026 {portfolio.site.name}</span><Link href={study.next.href} prefetch={false}>Next: {study.next.title} <span aria-hidden="true">↗</span></Link></footer>
  </>;
}
