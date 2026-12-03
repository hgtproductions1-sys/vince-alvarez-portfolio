import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BuddyPantryDemo } from '@/components/HomepageConcepts';
import '@/components/upgrades/portfolio-polish.css';

export const metadata: Metadata = { title: 'Buddy Pantry — Fictional kitchen product concept', description: 'An interactive fictional kitchen and pantry product sample by Vince Alvarez. Local sample data only.', alternates: { canonical: '/samples/buddy-pantry/' } };
export default function BuddyPantrySample() {
  return <main id="main" className="sample-page sample-pantry"><nav aria-label="Concept sample navigation"><a href="/#homepage-concepts"><ArrowLeft size={18} aria-hidden="true" />Back to portfolio</a><span>Fictional product concept / local demo</span><a href="/samples/raw-index/">Explore Raw Index<ArrowRight size={18} aria-hidden="true" /></a></nav><BuddyPantryDemo full /><footer><span>Buddy Pantry / A concept sample by Vince Alvarez</span><a href="/#contact">Start a project <ArrowRight size={18} aria-hidden="true" /></a></footer></main>;
}
