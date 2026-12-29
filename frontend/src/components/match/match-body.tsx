import { Status } from '@/components/page-head/page-head'
import { GoLink } from '@/components/shared/go'
import { Bento, Tile } from '@/components/shared/bento'
import { Block } from '@/components/shared/layout'
import { EmptyState } from '@/components/shared/section'
import { useLinks } from '@/hooks/use-links'
import { useMatchPage } from '@/hooks/use-match-page'
import type { MatchParts } from './part'
import { PARTS, RESULT, tileOf } from './parts'
import { Result } from './result'

const ORDER: readonly (readonly [keyof MatchParts, string])[] = [
  ['draft', 'Picks and bans'],
  ['players', 'Players'],
  ['timeline', 'Timeline'],
  ['calls', 'Our calls'],
]

export function MatchBody() {
  const { team, match, q, s, game, show } = useMatchPage()
  const links = useLinks()
  if (match && !s && (q.isPending || q.data?.status !== 200))
    return <Status pending={q.isPending} res={q.data} />
  if (!s)
    return (
      <EmptyState
        what={match ? 'This match is not in the data' : 'No match chosen'}
        why={
          <>
            Open one from the recent matches on <GoLink go={links.team(team)}>Start</GoLink>.
          </>
        }
      />
    )
  return (
    <Bento page="match">
      <Tile id="result" span={RESULT.span} narrow="row">
        <Result s={s} game={game} team={team} onShow={show} />
      </Tile>
      {game &&
        ORDER.map(([id, title]) => {
          const { mark, span, lead, sub, ofGame, Body } = PARTS[id]
          return (
            <Tile key={id} id={id} span={span}>
              <Block
                mark={mark}
                title={title}
                lead={lead}
                sub={sub}
                aside={ofGame && <span className="xn ml-auto">{tileOf(game).name}</span>}
              >
                <Body s={s} game={game} team={team} />
              </Block>
            </Tile>
          )
        })}
    </Bento>
  )
}
