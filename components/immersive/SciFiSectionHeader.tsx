import {chapters, type Chapter} from '@/lib/chapters';

export function SciFiSectionHeader({ chapter, context }: { chapter: Chapter; context?: string }) {
  const {number, label, coordinates} = chapters[chapter];
  return <p className="sci-fi-section-header">
    <span><i aria-hidden="true">[{number}]</i> {label}</span>
    {context
      ? <span className="sci-fi-section-context">{context}</span>
      : <span className="sci-fi-coordinate" aria-hidden="true">SYS.{number} // {coordinates}</span>}
  </p>;
}
