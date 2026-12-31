import { Play } from 'lucide-react'
import { Status } from '@/components/page-head/page-head'
import { GoLink } from '@/components/shared/layout/go'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { Block, Note, Seg } from '@/components/shared/layout/block'
import { EmptyState } from '@/components/shared/layout/section'
import { Button } from '@/components/ui/button'
import { useLinks } from '@/hooks/address/use-links'
import { useMatchPage } from '@/hooks/address/use-match-page'
import { stillMotion } from '@/lib/app/motion/motion'
import type { Go } from '@/lib/nav/go'
import { ok } from '@/lib/query/api'
import { OurCalls } from './calls'
import type { MatchParts } from './part'
import { PARTS, tileOf } from './parts'
import { ChooseGame, Result } from './result'

const ORDER: readonly (readonly [keyof MatchParts, string])[] = [
  ['draft', 'Picks and bans'],
  ['timeline', 'Replay'],
  ['players', 'Players'],
]

const TABS = [
  ['match', 'What happened'],
  ['calls', 'What we called'],
] as const

const NoReplay = ({ to }: { to?: Go }) => (
  <Note>
    No replay for this map. {to && <GoLink go={to}>Open the newest match with one</GoLink>}
  </Note>
)

const toReplay = () =>
  document.getElementById('replay')?.scrollIntoView({ behavior: stillMotion() ? 'auto' : 'smooth' })

export function MatchBody() {
  const { team, match, q, s, game, show, tab, open } = useMatchPage()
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
  const newest = ok(q.data)?.matches.find((m) => m.games.some((g) => g.detail))
  return (
    <>
      <Bento page="match-result">
        <Tile id="result" span={8} tall narrow="row">
          <Result s={s} game={game} team={team} />
        </Tile>
        <Tile id="choose" span={4} tall>
          <ChooseGame s={s} game={game} onPick={show} />
        </Tile>
      </Bento>
      {game && (
        <div className="my-(--g) flex flex-wrap items-center gap-2">
          <Seg label="Show" value={tab} options={TABS} onChange={open} />
          {game.detail && tab === 'match' && (
            <Button className="flex h-8 items-center gap-1.5 px-3 text-label" onClick={toReplay}>
              <Play aria-hidden className="size-4" />
              Watch the replay
            </Button>
          )}
        </div>
      )}
      {game && tab === 'calls' && <OurCalls s={s} game={game} team={team} />}
      {game && tab === 'match' && (
        <Bento page="match">
          {ORDER.map(([id, title]) => {
            const { mark, span, lead, sub, ofGame, Body } = PARTS[id]
            return (
              <Tile key={id} id={id} span={span}>
                <Block
                  mark={mark}
                  title={id === 'timeline' && !game.detail ? 'Rounds' : title}
                  lead={lead}
                  sub={sub}
                  aside={ofGame && tileOf(game).name}
                >
                  {id === 'timeline' && !game.detail && (
                    <NoReplay
                      to={
                        newest && links.match(newest.key, newest.games.find((g) => g.detail)?.map)
                      }
                    />
                  )}
                  <div id={id === 'timeline' ? 'replay' : undefined} className="scroll-mt-48">
                    <Body s={s} game={game} team={team} />
                  </div>
                </Block>
              </Tile>
            )
          })}
        </Bento>
      )}
    </>
  )
}
