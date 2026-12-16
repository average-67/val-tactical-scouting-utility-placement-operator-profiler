import { HistoryList } from '@/components/history/history-list'
import { WinChance } from './win-chance'

export function HeadToHead({
  team,
  opponent,
  window,
}: {
  team: string
  opponent?: string
  window?: string
}) {
  if (!opponent || opponent === team) return null
  return (
    <>
      <WinChance team={team} opponent={opponent} />
      <HistoryList team={team} opponent={opponent} window={window} title="Past meetings" />
    </>
  )
}
