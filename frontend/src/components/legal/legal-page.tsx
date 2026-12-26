import type { ReactNode } from 'react'
import { PageHead } from '@/components/page-head/page-head'
import { Card } from '@/components/ui/card'
import { CONTACTS } from '@/lib/text/notices'
import { cn } from '@/lib/utils'

type LegalSection = { title: string; body: ReactNode }

type LegalPageProps = { title: string; updated: string; sections: LegalSection[] }

export function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-accent-text hover:underline">
      {children}
    </a>
  )
}

export function Contacts() {
  return (
    <ul className="space-y-1.5">
      {CONTACTS.map((c) => (
        <li key={c.email}>
          {c.name}:{' '}
          <a href={`mailto:${c.email}`} className="break-words text-accent-text hover:underline">
            {c.email}
          </a>
        </li>
      ))}
    </ul>
  )
}

export function LegalPage({ title, updated, sections }: LegalPageProps) {
  return (
    <>
      <PageHead title={title} sub={`Last updated ${updated}`} />
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {sections.map((s, i) => (
          <Card
            asChild
            key={s.title}
            className={cn(
              'shadow-1 p-6',
              i === sections.length - 1 && sections.length % 2 === 1 && 'md:col-span-2',
            )}
          >
            <section>
              <h2 className="text-section font-semibold text-foreground">{s.title}</h2>
              <div className="mt-2 space-y-3 text-muted-foreground">{s.body}</div>
            </section>
          </Card>
        ))}
      </div>
    </>
  )
}
