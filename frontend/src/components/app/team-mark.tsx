// The average-67 logo in three layers, so on hover of the surrounding .group link the red
// stripe paints in and the star blinks. Dark and light themes have their own files.
const LAYERS = ['base', 'red', 'star'] as const

export function TeamMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`relative inline-block aspect-[235/162] shrink-0 ${className ?? ''}`}
    >
      {LAYERS.map((l) => (
        <span key={l} className={`t67-${l} absolute inset-0`}>
          <img src={`/team67/${l}.png`} alt="" className="logo-dark size-full object-contain" />
          <img
            src={`/team67/${l}-light.png`}
            alt=""
            className="logo-light size-full object-contain"
          />
        </span>
      ))}
    </span>
  )
}
