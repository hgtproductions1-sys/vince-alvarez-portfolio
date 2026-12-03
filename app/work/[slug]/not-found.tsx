import Link from "next/link";

export default function WorkNotFound() {
  return <main id="main" className="supporting-section"><p className="section-kicker">Project not found</p><h1>Let’s find<br />another direction.</h1><p>This project address is unavailable. All eleven projects are in the work collection.</p><Link className="button" href="/#work">Explore the work <span aria-hidden="true">↗</span></Link></main>;
}
