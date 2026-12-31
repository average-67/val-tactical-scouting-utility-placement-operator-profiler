import { RoundEnd, Side } from '@/api/generated'
import type { RoundEnding, Share as ShareValue } from '@/api/generated'
import { Block, Seg } from '@/components/shared/layout/block'
import { SplitRing } from '@/components/shared/charts/ring'
import { Share } from '@/components/shared/charts/share'
import { live } from '@/lib/stats/shapes'
import { SIDE_LABEL } from '@/lib/text/format'
import { useChoice } from '@/hooks/address/use-pick'

const RESULTS = [
  ['won', 'Rounds won'],
  ['lost', 'Rounds lost'],
] as const

const END_NAME: Record<RoundEnd, string> = {
  [RoundEnd.elimination]: 'All killed',
  [RoundEnd.spike]: 'Exploded',
  [RoundEnd.defuse]: 'Defused',
  [RoundEnd.time]: 'Time out',
}

const END_LOOK: Record<RoundEnd, string> = {
  [RoundEnd.elimination]: 'text-chart-1',
  [RoundEnd.spike]: 'text-(--kind-flash)',
  [RoundEnd.defuse]: 'text-chart-2',
  [RoundEnd.time]: 'text-chart-3',
}

type RoundEndsBlockProps = { endings: RoundEnding[]; overtime: ShareValue }

export function RoundEndsBlock({ endings, overtime }: RoundEndsBlockProps) {
  const [result, setResult] = useChoice('ends', RESULTS)
  const shown = Object.values(Side).flatMap((side) => {
    const parts = endings.filter((e) => e.side === side && e.won === (result === 'won'))
    return parts.some((e) => live(e.rounds)) ? [{ side, parts }] : []
  })
  if (!endings.some((e) => live(e.rounds))) return null
  return (
    <Block
      mark="spike"
      title="How rounds end"
      lead="With the spike, or by killing everyone?"
      sub="Every map of the window. A round the spike decides ends when it explodes or is defused."
      few="rounds"
      controls={<Seg label="Result" value={result} options={RESULTS} onChange={setResult} />}
    >
      <div className="grid gap-8 @2xl:grid-cols-2">
        {shown.map(({ side, parts }) => (
          <SplitRing
            key={side}
            label={SIDE_LABEL[side]}
            unit="rounds"
            parts={parts.map(({ ended, rounds, league }) => ({
              key: ended,
              name: END_NAME[ended],
              share: rounds,
              league,
              look: END_LOOK[ended],
            }))}
          />
        ))}
      </div>
      {live(overtime) && (
        <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
          Maps won in overtime <Share share={overtime} unit="maps" percent compact />
        </p>
      )}
    </Block>
  )
}
