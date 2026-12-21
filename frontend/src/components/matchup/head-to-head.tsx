import type { WinEstimate } from '@/api/generated'
import { HistoryList } from '@/components/history/history-list'
import { DuelsBlock } from './duels'
import { WinChance } from './win-chance'

type HeadToHeadProps = {
  team: string
  opponent?: string
  window?: string
  win?: WinEstimate | null
}

export function HeadToHead({ team, opponent, window, win }: HeadToHeadProps) {
  if (!opponent || opponent === team) return null
  return (
    <>
      {win && <WinChance w={win} team={team} opponent={opponent} />}
      <div className="mt-(--g)">
        <DuelsBlock team={team} opponent={opponent} window={window} />
      </div>
      <HistoryList
        team={team}
        opponent={opponent}
        window={window}
        title="Past meetings"
        filters={false}
      />
    </>
  )
}
