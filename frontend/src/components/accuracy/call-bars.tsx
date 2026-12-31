import type { Share } from '@/api/generated'
import { ShareBar } from '@/components/shared/charts/bars'
import { tipOn } from '@/lib/app/tips/tips'
import { pct, percentText } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'

export function percentsOf(ours: Share, guess: Share) {
  const both = [ours, guess]
  const whole = both.map(percentText)
  return whole[0] === whole[1] && ours.count / ours.total !== guess.count / guess.total
    ? both.map((s) => `${pct(s).toFixed(1)}%`)
    : whole
}

type CallBarsProps = { ours: Share; guess: Share; unit: string }

export function CallBars({ ours, guess, unit }: CallBarsProps) {
  const texts = percentsOf(ours, guess)
  return (
    <dl className="grid gap-1 text-label">
      {[
        { name: 'We', share: ours, fill: 'bg-chart-1' },
        { name: 'Plain guess', share: guess, fill: 'bg-chart-2' },
      ].map(({ name, share, fill }, i) => (
        <div
          key={name}
          className="grid grid-cols-[1fr_3rem] items-center gap-3"
          {...tipOn(shareCard(name, share, { unit }))}
        >
          <dt className="sr-only">{name}</dt>
          <ShareBar share={share} fill={fill} />
          <dd className="text-right tabular-nums">{texts[i]}</dd>
        </div>
      ))}
    </dl>
  )
}
