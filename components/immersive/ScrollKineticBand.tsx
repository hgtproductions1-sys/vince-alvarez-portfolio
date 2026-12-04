import type { CSSProperties } from 'react';

export function ScrollKineticBand({
  chapterLabel,
  topLine,
  bottomLine,
  accent = 'cyan',
}: {
  chapterLabel: string;
  topLine: string;
  bottomLine: string;
  accent?: 'cyan' | 'indigo' | 'amber' | 'emerald';
}) {
  const accentRgb =
    accent === 'indigo'
      ? '129, 140, 248'
      : accent === 'amber'
        ? '245, 158, 11'
        : accent === 'emerald'
          ? '52, 211, 153'
          : '56, 189, 248';

  return (
    <div
      className={`scroll-kinetic-band scroll-kinetic-band--${accent}`}
      data-kinetic-band
      aria-hidden="true"
      style={{ '--band-accent': accentRgb } as CSSProperties}
    >
      <div className="scroll-kinetic-hairline scroll-kinetic-hairline-top" data-band-hairline />
      <div className="scroll-kinetic-rail scroll-kinetic-rail-ltr" data-band-ltr>
        <span>{topLine}</span>
        <span>{topLine}</span>
      </div>
      <div className="scroll-kinetic-badge-row">
        <span className="scroll-kinetic-badge" data-band-badge>
          <i aria-hidden="true" />
          <span>{chapterLabel}</span>
        </span>
      </div>
      <div className="scroll-kinetic-rail scroll-kinetic-rail-rtl" data-band-rtl>
        <span>{bottomLine}</span>
        <span>{bottomLine}</span>
      </div>
      <div className="scroll-kinetic-hairline scroll-kinetic-hairline-bottom" data-band-hairline />
    </div>
  );
}

export function ScrollLeadText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <p className={`scroll-lead-copy ${className}`.trim()} data-scroll-lead>
      {text.split(/(\s+)/).map((token, idx) =>
        /^\s+$/.test(token) ? (
          token
        ) : (
          <span key={idx} className="scroll-lead-word">
            {token}
          </span>
        ),
      )}
    </p>
  );
}
