const LAYERS = [
  ['base', ''],
  ['red', 'bg-brand'],
  ['star', 'bg-(--gold,var(--foreground))'],
] as const

export function TeamMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`relative inline-block aspect-[235/162] shrink-0 ${className ?? ''}`}
    >
      {LAYERS.map(([layer, tint]) => (
        <span key={layer} className={`t67-${layer} absolute inset-0`}>
          {tint ? (
            <span
              className={`block size-full ${tint}`}
              style={{ mask: `url(/team67/${layer}.png) center / contain no-repeat` }}
            />
          ) : (
            <>
              <img
                src={`/team67/${layer}.png`}
                alt=""
                className="logo-dark size-full object-contain"
              />
              <img
                src={`/team67/${layer}-light.png`}
                alt=""
                className="logo-light size-full object-contain"
              />
            </>
          )}
        </span>
      ))}
    </span>
  )
}
