import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import type { Go } from '@/lib/nav/go'
import { isSmall, pct } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { Plot } from './plot'

type ShareColumn = {
  key: string
  name: string
  label?: ReactNode
  note?: ReactNode
  picture?: ReactNode
  shares: ShareValue[]
  go?: Go
}

type ShareColumnsProps = {
  label: string
  bars: { name: string; look: string }[]
  items: ShareColumn[]
  unit: string
  chosen?: string
}

export const ShareColumns = ({ label, bars, items, unit, chosen }: ShareColumnsProps) => (
  <Plot
    percent
    label={label}
    bars={bars}
    chosen={chosen}
    items={items.map(({ key, name, label: shown = name, note, picture, shares, go }) => ({
      key,
      name: shown,
      note: note ?? shares.map((s) => `${s.count}/${s.total}`).join(' · '),
      picture,
      go,
      values: shares.map(pct),
      few: shares.map(isSmall),
      tip: { title: name },
      barTips: shares.map((share, i) => shareCard(bars[i]!.name, share, { unit })),
    }))}
  />
)
