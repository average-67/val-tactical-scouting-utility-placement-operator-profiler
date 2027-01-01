import type { ReactNode } from 'react'

const LIST = new Intl.ListFormat('en-GB')

export const FormerNote = ({ children = 'former' }: { children?: ReactNode }) => (
  <span className="text-center text-caption font-normal text-muted-foreground">{children}</span>
)

type NoDetailProps = { lineup: { name: string }[]; shown: string[]; former: boolean }

export function NoDetail({ lineup, shown, former }: NoDetailProps) {
  const without = lineup.map((p) => p.name).filter((name) => !shown.includes(name))
  if (!without.length) return null
  return (
    <p className="mt-4 text-label text-muted-foreground">
      GRID gives no round detail for the maps of {LIST.format(without)}
      {former && ', so the players before them are shown'}.
    </p>
  )
}
