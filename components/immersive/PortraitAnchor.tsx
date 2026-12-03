import styles from './PortraitAnchor.module.css';

export function PortraitAnchor() {
  return <div className="hero-portrait-anchor">
    <div
      className={styles.stage}
      data-immersive-portrait-anchor
      data-portrait-stage
      data-portrait-bounds
      role="img"
      aria-label="Faceless point-cloud bust of Vince Alvarez"
    >
      <picture>
        <source media="(max-width: 767px)" srcSet="/portrait/vince-shoulder-bust-mobile.webp" />
        <img className={styles.poster} src="/portrait/vince-shoulder-bust.webp" width={900} height={900} alt="" decoding="async" fetchPriority="high" />
      </picture>
    </div>
  </div>;
}
