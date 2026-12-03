'use client';

import { useRef, useState } from 'react';
import { ArrowDown, ArrowRight, Check, ChefHat, CirclePlus, Clock3, Database, Leaf, Minus, PackageCheck, Search, ShoppingBasket, X } from 'lucide-react';
import type { Project } from '@/lib/content';
import { ConceptCarousel } from './ConceptCarousel';

const pantry = [
  { name: 'Avocados', amount: '2 ripe', category: 'Produce', days: 'Use today', color: '#7c9866', initial: 'Av', recipe: 'Avocado toast with lemon' },
  { name: 'Greek yogurt', amount: '450 g', category: 'Chilled', days: '3 days left', color: '#c6b896', initial: 'Gy', recipe: 'Creamy breakfast bowl' },
  { name: 'Red lentils', amount: '500 g', category: 'Cupboard', days: 'Pantry staple', color: '#bd7952', initial: 'Rl', recipe: 'One-pot lentil stew' },
];
const entries = [
  { id: '001', title: 'Interface systems', category: 'Design', year: '2026', description: 'A shared visual language, reusable components, and clear interaction states.' },
  { id: '002', title: 'Edge architecture', category: 'Engineering', year: '2026', description: 'Request boundaries, predictable responses, and a small surface for each service.' },
  { id: '003', title: 'Editorial structures', category: 'Content', year: '2025', description: 'A readable hierarchy for stories, categories, and a growing archive.' },
  { id: '004', title: 'Creative automation', category: 'Systems', year: '2026', description: 'Repeatable production steps with visible inputs, review points, and useful outputs.' },
  { id: '005', title: 'Motion studies', category: 'Design', year: '2026', description: 'Spatial continuity, reversible transitions, and a complete reduced-motion view.' },
];

export function BuddyPantryDemo({ full = false }: { full?: boolean }) {
  const [stock, setStock] = useState(72);
  const [item, setItem] = useState(0);
  const [added, setAdded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const inspect = (index: number) => { setItem(index); dialog.current?.showModal(); };
  const GreetingHeading = full ? 'h2' : 'h4';
  const GroceryHeading = full ? 'h3' : 'h5';
  const FreshHeading = full ? 'h2' : 'h4';
  return <div className={`pantry-demo${full ? ' demo-full' : ''}`} id={full ? 'buddy-pantry-demo' : undefined}
    data-pantrypreview data-world-ingredient={full ? pantry[item].name : undefined}>
    {full && <h1 className="concept-sr-only">Buddy Pantry — fictional kitchen product concept</h1>}
    <div className="pantry-top"><a href="/samples/buddy-pantry/" className="pantry-wordmark"><Leaf aria-hidden="true" />buddy pantry<span>Make room for good food.</span></a><span className="demo-label">Fictional product · local demo</span></div>
    <div className="pantry-greeting"><span>Your kitchen, considered.</span><GreetingHeading className="pantry-greeting-title">A little less waste.<br />A lot more possibility.</GreetingHeading><p>Know what’s fresh. Share what’s needed. Make something good.</p></div>
    <div className="pantry-dashboard"><section className="pantry-stock" aria-labelledby={full ? 'pantry-stock-full' : 'pantry-stock-card'}><div><span id={full ? 'pantry-stock-full' : 'pantry-stock-card'}>Your pantry, at a glance</span><PackageCheck aria-hidden="true" /></div><strong>{stock}<span>% stocked</span></strong><meter min={0} max={100} value={stock} aria-label="Sample pantry stock" /><p>{stock < 50 ? 'A few essentials are running low.' : 'Good things are already here.'}</p><div className="stock-controls"><button type="button" aria-label="Use sample pantry stock" onClick={() => setStock(value => Math.max(0, value - 8))}><Minus size={16} aria-hidden="true" /></button><button type="button" aria-label="Restock sample pantry" onClick={() => setStock(value => Math.min(100, value + 8))}><CirclePlus size={16} aria-hidden="true" /></button><span aria-live="polite">Local sample data</span></div></section><section className="pantry-grocery"><ShoppingBasket aria-hidden="true" /><GroceryHeading className="pantry-grocery-title">One household.<br />One shared list.</GroceryHeading><p>Oat milk, tomatoes, sourdough.</p><button type="button" aria-pressed={added} onClick={() => setAdded(value => !value)}>{added ? <Check size={16} aria-hidden="true" /> : <CirclePlus size={16} aria-hidden="true" />}{added ? 'Oat milk checked off' : 'Check off oat milk'}</button><small>Simulated sync · this browser session only</small></section></div>
    <div className="pantry-section-label"><FreshHeading className="pantry-fresh-title">Fresh things first.</FreshHeading><span><Clock3 size={14} aria-hidden="true" />A useful nudge, before it’s too late.</span></div>
    <div className="pantry-items">{pantry.map((food, index) => <button type="button" key={food.name} className="pantry-food" onClick={() => inspect(index)}><span className="pantry-food-art" style={{ '--food-color': food.color } as React.CSSProperties}>{food.initial}</span><span><b>{food.name}</b><small>{food.amount} · {food.category}</small></span><i>{food.days}</i><ArrowRight size={16} aria-hidden="true" /></button>)}</div>
    <div className="pantry-recipe"><ChefHat aria-hidden="true" /><div><b>Tonight, use what you have.</b><span>Quick-inspect an ingredient for a sample recipe match.</span></div><button type="button" onClick={() => inspect(2)}>Find a recipe <ArrowRight size={16} aria-hidden="true" /></button></div>
    <dialog ref={dialog} className="concept-inspect" aria-labelledby={full ? 'pantry-inspect-full' : 'pantry-inspect-card'} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}><button type="button" className="concept-close" aria-label="Close ingredient inspection" onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button><span className="demo-label">Sample ingredient inspection</span><h2 className="pantry-inspect-title" id={full ? 'pantry-inspect-full' : 'pantry-inspect-card'}>{pantry[item].name}</h2><p>{pantry[item].amount} in your sample pantry. {pantry[item].days}.</p><div><ChefHat aria-hidden="true" /><strong>{pantry[item].recipe}</strong><p>A fictional recipe suggestion based on this sample ingredient.</p></div><button type="button" onClick={() => { setStock(value => Math.max(0, value - 8)); dialog.current?.close(); }}>Mark a portion used <Check size={17} aria-hidden="true" /></button></dialog>
  </div>;
}

export function RawIndexDemo({ full = false }: { full?: boolean }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('001');
  const filtered = entries.filter(entry => `${entry.title} ${entry.category} ${entry.year}`.toLowerCase().includes(query.toLowerCase()));
  const active = filtered.find(entry => entry.id === selected) || filtered[0];
  const input = useRef<HTMLInputElement>(null);
  const RecordHeading = full ? 'h2' : 'h4';
  return <div className={`raw-demo${full ? ' demo-full' : ''}`} id={full ? 'raw-index-demo' : undefined} data-rawpreview
    data-world-record={full ? active?.id || '' : undefined}
    data-world-discipline={full ? active?.category || '' : undefined}
    data-world-record-count={full ? filtered.length : undefined} onKeyDown={event => {
    if (event.key === '/' && document.activeElement !== input.current) { event.preventDefault(); input.current?.focus(); }
    if (['ArrowDown', 'ArrowUp'].includes(event.key) && filtered.length && event.target !== input.current) { event.preventDefault(); const index = Math.max(0, filtered.findIndex(entry => entry.id === active?.id)); setSelected(filtered[(index + (event.key === 'ArrowDown' ? 1 : filtered.length - 1)) % filtered.length].id); }
    if (event.key === 'Escape') { setQuery(''); input.current?.focus(); }
  }}>{full && <h1 className="concept-sr-only">Raw Index — fictional technical directory concept</h1>}<div className="raw-top"><span>Independent systems directory</span><span>VOL. 001 / 2026</span></div><a className="raw-masthead" href="/samples/raw-index/">RAW INDEX<span>®</span></a><div className="raw-rule"><span>No ornament. Clear information.</span><span>Fictional index · interactive sample</span></div><div className="raw-search"><label><Search size={18} aria-hidden="true" /><span className="concept-sr-only">Filter Raw Index entries</span><input ref={input} value={query} onChange={event => setQuery(event.target.value)} placeholder="Filter by title, discipline, or year" /></label><kbd>/</kbd><span role="status">{filtered.length.toString().padStart(2, '0')} records</span></div><div className="raw-table-head" aria-hidden="true"><span>REF</span><span>RECORD</span><span>DISCIPLINE</span><span>YEAR</span></div><div className="raw-entries" role="group" aria-label="Sample technical index entries">{filtered.map(entry => <button type="button" key={entry.id} aria-pressed={active?.id === entry.id} onClick={() => setSelected(entry.id)} onPointerEnter={() => setSelected(entry.id)} onFocus={() => setSelected(entry.id)}><span>{entry.id}</span><b>{entry.title}</b><span>{entry.category}</span><span>{entry.year}</span><ArrowRight size={17} aria-hidden="true" /></button>)}</div>{active ? <aside className="raw-record"><span>{active.id} // RECORD INSPECTION</span><RecordHeading className="raw-record-title">{active.title}</RecordHeading><p>{active.description}</p><span>Keyboard: ↑ ↓ select / filter / Esc reset</span></aside> : <div className="raw-empty"><p>No matching records.</p><button type="button" onClick={() => setQuery('')}>Clear filter</button></div>}<footer className="raw-footer"><Database size={16} aria-hidden="true" /><span>Sample records. No external data or account connection.</span><span>INDEX / {entries.length.toString().padStart(2, '0')}</span></footer></div>;
}

export function HomepageConcepts(props: { projects: Project[]; onInspect: (project: Project, trigger: HTMLButtonElement) => void }) {
  return <ConceptCarousel {...props} />;
}
