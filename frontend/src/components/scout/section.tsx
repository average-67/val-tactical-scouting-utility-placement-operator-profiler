import type { ReactNode } from 'react'
import { useReveal } from './reveal'

export function Section({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="mt-8">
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
  return <div {...useReveal()} className="panel-live rounded-lg border border-border bg-card p-5">{children}</div>
}

/** A chart panel: a title that asks the question, one line of basis, then the visual. */
export function Card({ title, sub, children, className, attn }: { title: string; sub?: string; children: ReactNode; className?: string; attn?: string }) {
  return (
    <div {...useReveal()} data-attn={attn} className={`panel-live min-w-0 rounded-lg border border-border bg-card p-5 ${className ?? ''}`}>
      <h3 className="text-section font-semibold">{title}</h3>
      {sub && <p className="mt-0.5 text-label text-faint">{sub}</p>}
      <div className="mt-4">{children}</div>
    </div>
  )
}

/** Main visuals: 2 columns from 1280, 1 below. */
export function Grid2({ children }: { children: ReactNode }) {
  return <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-2">{children}</div>
}
