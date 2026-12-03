import Link from 'next/link';
export default function NotFound() {
  return <main id="main" className="not-found"><div className="lost-window" aria-hidden="true"><div className="browser-chrome"><i/><i/><i/><span>Somewhere on the web</span></div><span>404</span><div className="lost-cursor">↖</div></div><p className="section-kicker">A small detour</p><h1>This page<br /><em>slipped away.</em></h1><p>The address may have changed. There’s still plenty to explore.</p><div className="form-actions"><Link className="button" href="/">Back to the beginning</Link><Link className="button button-secondary" href="/#work">Explore the work</Link></div></main>;
}
