import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { RawIndexDemo } from '@/components/HomepageConcepts';
import '@/components/upgrades/portfolio-polish.css';

export const metadata: Metadata = { title: 'Raw Index — Fictional technical directory concept', description: 'An interactive fictional editorial and technical index concept by Vince Alvarez. Keyboard filtering with local sample records.', alternates: { canonical: '/samples/raw-index/' } };
export default function RawIndexSample() {
  return <main id="main" className="sample-page sample-raw"><nav aria-label="Concept sample navigation"><a href="/#homepage-concepts"><ArrowLeft size={18} aria-hidden="true" />Back to portfolio</a><span>Fictional index / local sample records</span><a href="/samples/buddy-pantry/">Explore Buddy Pantry<ArrowRight size={18} aria-hidden="true" /></a></nav><RawIndexDemo full /><footer><span>Raw Index / A concept sample by Vince Alvarez</span><a href="/#contact">Start a project <ArrowRight size={18} aria-hidden="true" /></a></footer></main>;
}
