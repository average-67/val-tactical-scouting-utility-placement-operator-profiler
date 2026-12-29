import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

type EmptyStateProps = {
  what: string
  why?: ReactNode
  remove?: { label: string; run: () => void }[]
}

export function EmptyState({ what, why, remove }: EmptyStateProps) {
  return (
    <Card role="status" className="mt-(--g) max-w-xl p-(--g)">
      <h2 className="text-lg leading-6 font-bold">{what}</h2>
      {why && <p className="mt-1 text-muted-foreground">{why}</p>}
      {remove && remove.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {remove.map((r) => (
            <Button key={r.label} onClick={r.run} className="px-3 py-1.5 text-label font-medium">
              {r.label}
            </Button>
          ))}
        </div>
      )}
    </Card>
  )
}
