import { ArrowRight } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useMapsOperator, Weapon } from '@/api/generated'
import type { OperatorOut, Side } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { HoldsUp } from '@/components/shared/holds-up'
import { Block, Note } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { MapImage } from '@/components/shared/map-image'
import { MapView } from '@/components/map/map-view'
import { Seg } from '@/components/shared/layout'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { mapTitle, capitalise, SIDE_LABEL } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { ok } from '@/lib/query/api'
import { TIER_LABEL, holderOrder, topTicked, windowLayers } from './operator-data'
import { AgentMapsCount, HolderChain, MapMaps, TierImage } from './operator-visuals'

export function TiersBlock({ o }: { o: OperatorOut }) {
  const tiers = o.tiers ?? []
  if (tiers.length === 0) return null
  return (
    <Block
      title="What do they buy?"
      sub="Rounds where at least one player had a primary weapon of the tier at the end of the buy phase; the tick marks the league. Then the rounds won with it."
    >
      <BarList
        items={tiers.map((t) => ({
          key: t.tier,
          label: TIER_LABEL[t.tier] ?? capitalise(t.tier),
          icon: <TierImage tier={t.tier} />,
          share: t.held,
          ref: t.league_held,
        }))}
      />
      {(['attacker', 'defender'] as Side[]).map((sd) => (
        <div key={sd}>
          <div className="mt-4 mb-2 text-label text-muted-foreground">
            Bought on {SIDE_LABEL[sd].toLowerCase()}: share of the team's rounds on that side
          </div>
          <BarList
            refName="none"
            items={tiers.map((t) => ({
              key: t.tier,
              label: TIER_LABEL[t.tier] ?? capitalise(t.tier),
              icon: <TierImage tier={t.tier} />,
              share: t.by_side[sd],
            }))}
          />
        </div>
      ))}
      <div className="mt-4 mb-2 text-label text-muted-foreground">Rounds won when bought</div>
      <BarList
        refName="none"
        items={tiers.map((t) => ({
          key: t.tier,
          label: TIER_LABEL[t.tier] ?? capitalise(t.tier),
          icon: <TierImage tier={t.tier} />,
          share: t.won,
        }))}
      />
    </Block>
  )
}

export function GunBuysBlock({ o, gun }: { o: OperatorOut; gun: string }) {
  const { gun_buys: g, league_gun_buys: l, by_map_number: n } = o
  if (!g && !n) return null
  return (
    <Block
      title={`When do they buy the ${gun}?`}
      sub="Rounds with the weapon held in a half or full buy, by side, and in full buys on early maps (1 and 2) against map 3 and later. The tick marks the league."
    >
      {g && (
        <BarList
          items={(['attacker', 'defender'] as Side[]).map((s) => ({
            key: s,
            label: `${SIDE_LABEL[s]}, half or full buy`,
            share: g[s],
            ref: l[s],
          }))}
        />
      )}
      {n && (
        <BarList
          refName="none"
          items={[
            { key: 'early', label: 'Maps 1 and 2, full buys', share: n.early },
            { key: 'late', label: 'Map 3 and later, full buys', share: n.late },
          ]}
        />
      )}
    </Block>
  )
}

export function ChangesHandsBlock({ o, gun }: { o: OperatorOut; gun: string }) {
  const rows = o.by_map.filter((m) => m.changes_hands.total > 0)
  if (rows.length === 0) return null
  return (
    <Block
      title="Does the holder change on a map?"
      sub={`Maps where more than one player held the ${gun}, of the maps where anyone did. A record.`}
    >
      <BarList
        refName="none"
        unit="maps"
        items={rows.map((m) => ({
          key: m.map,
          label: <MapMaps map={m.map} />,
          icon: <MapImage map={m.map} width={44} height={20} />,
          share: m.changes_hands,
        }))}
      />
    </Block>
  )
}

export function AgentSelectBlock({ o, gun }: { o: OperatorOut; gun: string }) {
  const { row } = useAccuracyRows()
  const [ticked, setTicked] = useState<string[]>([])
  const ranks = o.holder_agents ?? []
  const last = o.last_holder ?? []
  if (ranks.length === 0 && last.length === 0) return null
  const pick = topTicked(ranks, ticked)
  const toggle = (a: string) =>
    setTicked((t) => (t.includes(a) ? t.filter((x) => x !== a) : t.length < 5 ? [...t, a] : t))
  return (
    <Block
      title={`Who will hold the ${gun}?`}
      sub="Tick the 5 agents in the lineup. At agent select, the player on the highest listed agent holds it most, by the league's rounds per map. The list under it is a record: who held it on each agent last."
    >
      <div role="group" aria-label="Lineup agents" className="flex flex-wrap gap-1">
        {ranks.map((r) => (
          <button
            key={r.agent}
            type="button"
            aria-pressed={ticked.includes(r.agent)}
            onClick={() => toggle(r.agent)}
            className={cn(
              'flex items-center gap-1 rounded-md border px-2 py-1 text-label',
              ticked.includes(r.agent) ? 'bg-raised text-foreground' : 'text-muted-foreground',
            )}
          >
            <AgentIcon name={capitalise(r.agent)} size={18} /> {capitalise(r.agent)}
          </button>
        ))}
      </div>
      {pick ? (
        <p className="mt-3">
          The player on {capitalise(pick.agent)} holds it most ({pick.rounds} league rounds in{' '}
          {pick.maps} maps).
        </p>
      ) : (
        <Note>Tick the agents of the lineup ({ticked.length} of 5).</Note>
      )}
      {pick && <HolderChain agents={holderOrder(ranks, ticked)} />}
      <HoldsUp row={row('operator_holder_at_agent_select')} unit="maps" className="mt-1 block" />
      {last.length > 0 && (
        <ul className="mt-4 space-y-1">
          {last.map((h) => (
            <li key={h.agent} className="flex flex-wrap items-center gap-x-2">
              <AgentIcon name={capitalise(h.agent)} size={18} />
              <ArrowRight aria-hidden className="size-3.5 text-faint" />
              <span>
                {h.player ?? 'no handle'} held it on {capitalise(h.agent)} in{' '}
                <AgentMapsCount agent={h.agent}>
                  <Share share={h.maps} unit="maps" />
                </AgentMapsCount>
                {h.last_map_holder ? ', on the latest map too' : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}

type WindowsProps = {
  team: string
  window?: string
  map?: string
  weapon: Weapon
  against?: string
}

function WindowMap({ map, windows }: { map: string; windows: ReturnType<typeof windowLayers> }) {
  const [i, setI] = useState(0)
  const w = windows[i] ?? windows[0]
  return (
    <div className="space-y-3">
      {windows.length > 1 && (
        <Seg
          label="Time window"
          value={w.label}
          options={windows.map((x) => [x.label, x.label] as const)}
          onChange={(l) =>
            setI(
              Math.max(
                0,
                windows.findIndex((x) => x.label === l),
              ),
            )
          }
        />
      )}
      <MapView map={map} points={w.cells} unit="rounds" limit={5} className="max-w-[520px]" />
    </div>
  )
}

export function WindowsBlock({ team, window, map, weapon, against }: WindowsProps) {
  const q = useMapsOperator(
    team,
    { map: map ?? '', window, weapon, opponent: against },
    { query: { enabled: !!team && !!map && weapon === Weapon.operator } },
  )
  const t = ok(q.data)
  if (!map || !t || weapon !== Weapon.operator) return null
  const windows = windowLayers(t)
  if (windows.every((w) => w.cells.length === 0)) return null
  return (
    <Block
      title={`Where does the Operator stand on defence on ${mapTitle(map)}?`}
      sub="The five cells the holder stood in most often in each time window after the buy phase, with the rounds. Pick a window above the map. A record."
      className="mt-4"
    >
      <WindowMap map={map} windows={windows} />
      <ul className="mt-3 text-muted-foreground">
        {t.windows.map((w) => (
          <li key={w.start_s}>
            {w.start_s}–{w.end_s} s, no Operator alive:{' '}
            <Share share={w.no_operator_alive} unit="rounds" />
          </li>
        ))}
      </ul>
    </Block>
  )
}

export function ByPlayerBlock({ o, gun }: { o: OperatorOut; gun: string }) {
  const navigate = useNavigate()
  const rows = o.by_player ?? []
  if (rows.length === 0) return null
  return (
    <Block
      title={`Who holds the ${gun}, player by player`}
      sub="Rounds each player held it at the end of the buy phase, of the rounds the team held one. Click a player to show only theirs"
    >
      <BarList
        refName="none"
        onPick={(p) =>
          navigate({ to: '.', search: (s) => ({ ...s, player: s.player === p ? undefined : p }) })
        }
        items={rows.map((r) => ({
          key: r.player,
          label: r.player,
          share: r.held,
          hint: `Won with it ${r.won_with.count} of ${r.won_with.total} rounds, without ${r.won_without.count} of ${r.won_without.total}. First kills ${r.opening_duels.count} of ${r.opening_duels.total}. `,
        }))}
      />
    </Block>
  )
}
