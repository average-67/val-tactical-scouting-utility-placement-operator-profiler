import { useHistory } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { SeriesCards } from '@/components/history/series-cards'
import { Block, Note } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { ok } from '@/lib/query/api'

type ReplayProps = { team: string; window?: string }

export function Replay({ team, window }: ReplayProps) {
  const index = useHistory(team, { window })
  const matches = ok(index.data)
  const list = matches?.matches.filter((m) => m.replay) ?? []
  return (
    <Block
      mark="pin"
      title="Would their history have called a past veto?"
      lead="Open a match to see our call for each step of its veto."
      sub="The series in this window with a recorded veto."
      busy={index.isPlaceholderData}
    >
      {index.isPending && <Skeleton role="status" className="h-40" aria-label="Loading" />}
      {index.data && !matches && <FailedNote res={index.data} />}
      {matches && list.length === 0 && <Note>No series with a recorded veto to replay.</Note>}
      {list.length > 0 && <SeriesCards matches={list} />}
    </Block>
  )
}
