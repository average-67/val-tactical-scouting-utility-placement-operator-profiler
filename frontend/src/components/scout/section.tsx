import type { ReactNode } from 'react'

export function Section({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="flex items-center gap-2 text-section font-semibold">
        <span aria-hidden className="size-2 bg-brand" />
        {title}
      </h2>
      {sub && <p className="mt-0.5 text-label text-faint">{sub}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function Panel({ children }: { children: ReactNode }) {
  return <div className="panel-live rounded-lg border border-border bg-card p-5">{children}</div>
}
