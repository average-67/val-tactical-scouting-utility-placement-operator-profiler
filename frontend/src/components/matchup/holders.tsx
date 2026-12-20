import type { MatchupOut } from '@/api/generated'
import { Share } from '@/components/shared/share'
import { live } from '@/lib/stats/shapes'

type HoldersProps = { m: MatchupOut; names: [string, string] }

export function Holders({ m, names }: HoldersProps) {
  const sides = [m.team.operator, m.opponent.operator]
    .map((o, i) => ({ who: o?.main_holder, team: names[i], hold: o?.hold }))
    .filter((x) => x.who)
  const shown = sides.filter((x) => x.hold && live(x.hold))
  return (
    <p className="mt-4 border-t border-border pt-3 text-muted-foreground">
      Operator holders: {sides.map((x) => `${x.who} (${x.team})`).join(' and ')}.{' '}
      {shown.map((x, i) => (
        <span key={x.team}>
          {i > 0 && '; '}
          {x.who} holds it in {x.hold && <Share share={x.hold} unit="rounds" percent />}
        </span>
      ))}
      {shown.length > 0 && '. '}
      {shown.length < sides.length &&
        'Too few rounds to give a share' +
          (shown.length
            ? ` for ${sides
                .filter((x) => !shown.includes(x))
                .map((x) => x.who)
                .join(' and ')}`
            : '') +
          '.'}
    </p>
  )
}
