import {
  type HistorySeries,
  type ReplayStep,
  type Share,
  VetoAction,
  VetoWho,
} from '@/api/generated'
import { mapTitle } from '@/lib/text/format'

const DID = {
  [VetoAction.ban]: 'had banned',
  [VetoAction.pick]: 'had picked',
  [VetoAction.decider]: 'was the decider',
} as const

const mapsOf = ({ veto }: HistorySeries, kind: VetoAction) => {
  const same = veto.filter((v) => v.kind === kind)
  if (kind === VetoAction.decider) return same.map((v) => v.map)
  const own = same.filter((v) => v.who === VetoWho.team).map((v) => v.map)
  return kind === VetoAction.ban ? own.slice(0, 1) : own
}

type Taken = Pick<ReplayStep, 'kind' | 'played'>

export function timesBefore(
  matches: HistorySeries[],
  key: string,
  { kind, played }: Taken,
  map = played[0],
): Share | undefined {
  const at = matches.findIndex((m) => m.key === key)
  const before = at < 0 ? [] : matches.slice(at + 1).filter((m) => m.veto.length > 0)
  if (!before.length) return undefined
  return {
    count: before.filter((m) => mapsOf(m, kind).includes(map)).length,
    total: before.length,
  }
}

export function earlier(
  matches: HistorySeries[],
  key: string,
  step: Taken & Pick<ReplayStep, 'shown'>,
  team: string,
): string | undefined {
  const { kind, played, shown } = step
  const times = (map: string) => {
    const share = timesBefore(matches, key, step, map)
    return share && `${share.count}/${share.total}`
  }
  const [took] = played
  if (!timesBefore(matches, key, step, took)?.count) return undefined
  const first = kind === VetoAction.ban ? ' first' : ''
  const line =
    kind === VetoAction.decider
      ? `${mapTitle(took)} ${DID[kind]} in ${times(took)} of their earlier series`
      : `${team} ${DID[kind]} ${mapTitle(took)}${first} in ${times(took)} earlier series`
  return shown[0] && !played.includes(shown[0])
    ? `${line}, ${mapTitle(shown[0])} in ${times(shown[0])}.`
    : `${line}.`
}
