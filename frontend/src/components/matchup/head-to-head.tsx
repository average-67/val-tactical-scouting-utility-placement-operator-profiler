import { HistoryList } from '@/components/history/history-list'
import { WinChance } from './win-chance'

type HeadToHeadProps = {
  team: string
  opponent?: string
  window?: string
}

export function HeadToHead({ team, opponent, window }: HeadToHeadProps) {
  if (!opponent || opponent === team) return null
  return (
    <>
      <WinChance team={team} opponent={opponent} />
      <HistoryList team={team} opponent={opponent} window={window} title="Past meetings" />
    </>
  )
}
