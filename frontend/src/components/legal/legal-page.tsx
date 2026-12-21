import type { ReactNode } from 'react'
import { PageHead } from '@/components/page-head/page-head'
import { Card } from '@/components/ui/card'

export type LegalSection = { title: string; body: ReactNode }

type LegalPageProps = { title: string; updated: string; sections: LegalSection[] }

export function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-accent-text hover:underline">
      {children}
    </a>
  )
}

export function LegalPage({ title, updated, sections }: LegalPageProps) {
  return (
    <>
      <PageHead title={title} sub={`Last updated ${updated}`} />
      <Card className="mt-6 max-w-[760px] divide-y divide-dashed divide-border shadow-1 px-6 md:px-8">
        {sections.map((s) => (
          <section key={s.title} className="py-6">
            <h2 className="text-section font-semibold text-foreground">{s.title}</h2>
            <div className="mt-2 space-y-3 text-muted-foreground">{s.body}</div>
          </section>
        ))}
      </Card>
    </>
  )
}
