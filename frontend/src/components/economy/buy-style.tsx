import type { BuyStyle, Share } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { BUYS, STYLE_ROWS, styleVerdict } from './economy-data'

type BuyStyleBlockProps = { style: BuyStyle[] }

const bar = (s: Share, cls: string) => (
  <span className="relative block h-2 rounded-full bg-track">
    {live(s) && (
      <span
        className={`absolute inset-y-0 left-0 block rounded-full ${cls}`}
        style={{ width: `${percentOf(s)}%`, opacity: isSmall(s) ? 0.5 : 1 }}
      />
    )}
  </span>
)

type RowProps = { label: string; unit: string; mine: Share; league: Share; buy: string }

function Row({ label, unit, mine, league, buy }: RowProps) {
  const tip = live(mine)
    ? `${buy}, ${label.toLowerCase()}: ${mine.count} of ${mine.total} ${unit} (${percentOf(mine)}%)${
        live(league)
          ? `, the league ${league.count} of ${league.total} (${percentOf(league)}%)`
          : ''
      }${isSmall(mine) ? '. Too few rounds to read.' : ''}`
    : `${buy}, ${label.toLowerCase()}: no rounds`
  return (
    <Tip tip={tip}>
      <li tabIndex={0} className="rounded-sm focus-visible:outline-2 focus-visible:outline-ring">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-label text-muted-foreground">{label}</span>
          <span
            className={`tabular-nums ${isSmall(mine) ? 'text-muted-foreground' : 'font-medium'}`}
          >
            {live(mine) ? `${percentOf(mine)}%` : '—'}
          </span>
        </div>
        <div className="mt-1 space-y-1">
          {bar(mine, 'bg-chart-1')}
          {bar(league, 'bg-chart-2')}
        </div>
        <div className="mt-1 flex justify-between gap-2 text-caption text-faint tabular-nums">
          <span>{live(mine) ? `${mine.count} of ${mine.total}` : ''}</span>
          <span>{live(league) ? `league ${percentOf(league)}%` : ''}</span>
        </div>
      </li>
    </Tip>
  )
}

export function BuyStyleBlock({ style }: BuyStyleBlockProps) {
  if (style.length === 0) return null
  const verdict = styleVerdict(style)
  return (
    <Block
      title="How do they play each buy?"
      sub="Per buy: rounds won, rounds with the first kill, attack rounds planted in the first 40 s, rounds with an Operator. Red bar: this team. Blue bar: every other team."
    >
      {verdict && <p className="mb-4 max-w-[65ch] font-medium">{verdict}</p>}
      <div className="grid gap-x-6 gap-y-6 md:grid-cols-3">
        {BUYS.map((b) => {
          const s = style.find((x) => x.buy === b)
          return (
            <section key={b} aria-label={BUY[b]}>
              <h3 className="mb-3 border-b pb-1 text-label font-semibold">{BUY[b]}</h3>
              {s ? (
                <ul className="space-y-3">
                  {STYLE_ROWS.map((r) => (
                    <Row
                      key={r.key}
                      label={r.label}
                      unit={r.unit}
                      buy={BUY[b]}
                      mine={s[r.key]}
                      league={s[`league_${r.key}`]}
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">No rounds with this buy.</p>
              )}
            </section>
          )
        })}
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-3 text-caption text-faint">
        <span>
          <span aria-hidden className="mr-1 inline-block size-2 bg-chart-1" />
          This team
        </span>
        <span>
          <span aria-hidden className="mr-1 inline-block size-2 bg-chart-2" />
          League
        </span>
        <span>Plant: attack rounds only. Dimmed: fewer than 8.</span>
      </p>
    </Block>
  )
}
