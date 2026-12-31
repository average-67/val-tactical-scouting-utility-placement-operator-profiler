import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { Go } from '@/lib/nav/go'
import { cn } from '@/lib/utils'

type EmptyStateProps = {
  what: string
  why?: ReactNode
  remove?: { label: string; run: () => void }[]
  next?: { label: string; go: Go }
}

export function EmptyState({ what, why, remove, next }: EmptyStateProps) {
  return (
    <Card role="status" className="mt-(--g) max-w-xl p-(--g)">
      <h2 className="text-lg leading-6 font-bold">{what}</h2>
      {why && <p className="mt-1 text-muted-foreground">{why}</p>}
      {remove && remove.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {remove.map((r) => (
            <Button key={r.label} size="touch" onClick={r.run}>
              {r.label}
            </Button>
          ))}
        </div>
      )}
      {next && (
        <Link {...next.go} className={cn(buttonVariants({ size: 'touch' }), 'mt-3')}>
          {next.label}
        </Link>
      )}
    </Card>
  )
}
