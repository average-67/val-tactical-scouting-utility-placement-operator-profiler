import type { ReactNode } from 'react'

export function Section({
  title,
  sub,
  children,
}: {
  title: string
  sub?: string
  children: ReactNode
}) {
  return (
    <section className="mt-8">
      <h2 className="text-section font-semibold">{title}</h2>
      {sub && <p className="mt-0.5 text-label text-faint">{sub}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function EmptyState({
  what,
  why,
  remove,
}: {
  what: string
  why?: ReactNode
  remove?: { label: string; run: () => void }[]
}) {
  return (
    <div
      role="status"
      className="mt-6 max-w-xl rounded-lg border border-border bg-card shadow-1 p-5"
    >
      <h2 className="text-section font-semibold">{what}</h2>
      {why && <p className="mt-1 text-muted-foreground">{why}</p>}
      {remove && remove.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {remove.map((r) => (
            <button
              key={r.label}
              type="button"
              onClick={r.run}
              className="rounded-md bg-primary px-3 py-1.5 text-label font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
