import { HistoryList } from '@/components/history/history-list'
import { DuelsBlock } from './duels'

type HeadToHeadProps = {
  team: string
  opponent?: string
  window?: string
}

export function HeadToHead({ team, opponent, window }: HeadToHeadProps) {
  if (!opponent || opponent === team) return null
  return (
    <>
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
