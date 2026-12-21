// The big wordmark behind the footer: letters filled with pixel dots, fading out towards the links.
export function FooterWord() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1000 150"
      className="pointer-events-none absolute inset-x-4 top-0 -z-10 mx-auto max-w-[1296px] sm:inset-x-6 lg:inset-x-8 text-foreground select-none"
    >
      <defs>
        <pattern id="footer-dots" width="5" height="5" patternUnits="userSpaceOnUse">
          <rect width="3" height="3" fill="currentColor" />
        </pattern>
        <linearGradient id="footer-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="footer-mask">
          <rect width="1000" height="150" fill="url(#footer-fade)" />
        </mask>
      </defs>
      <text
        x="500"
        y="138"
        textAnchor="middle"
        textLength="980"
        lengthAdjust="spacingAndGlyphs"
        mask="url(#footer-mask)"
        fill="url(#footer-dots)"
        stroke="currentColor"
        strokeOpacity="0.08"
        strokeWidth="1"
        opacity="0.16"
        style={{ font: '700 176px var(--font-mono)' }}
      >
        VANTAGE
      </text>
    </svg>
  )
}
