import type { ReactNode } from 'react'
import { PageHead } from '@/components/page-head/page-head'
import { Card } from '@/components/ui/card'

export type LegalSection = { id: string; title: string; body: ReactNode }

type LegalPageProps = {
  title: string
  updated: string
  intro: ReactNode
  sections: LegalSection[]
}

export function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-accent-text hover:underline">
      {children}
    </a>
  )
}

export function LegalPage({ title, updated, intro, sections }: LegalPageProps) {
  return (
    <>
      <PageHead title={title} sub={`Last updated ${updated}`} />
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[220px_1fr]">
        <nav aria-label="On this page" className="lg:sticky lg:top-6">
          <p className="mb-2 text-label text-faint">On this page</p>
          <ol className="space-y-1.5 text-label">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex gap-2 text-muted-foreground hover:text-foreground"
                >
                  <span className="font-mono text-faint">{String(i + 1).padStart(2, '0')}</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <Card className="shadow-1 p-6 md:p-8">
          <div className="max-w-[68ch] text-body text-muted-foreground">{intro}</div>
          {sections.map((s, i) => (
            <section
              key={s.id}
              id={s.id}
              className="mt-8 scroll-mt-6 border-t border-dashed border-border pt-6"
            >
              <h2 className="flex gap-3 text-section font-semibold text-foreground">
                <span className="font-mono text-accent-text">{String(i + 1).padStart(2, '0')}</span>
                {s.title}
              </h2>
              <div className="mt-3 max-w-[68ch] space-y-3 text-muted-foreground [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-foreground">
                {s.body}
              </div>
            </section>
          ))}
        </Card>
      </div>
    </>
  )
}
