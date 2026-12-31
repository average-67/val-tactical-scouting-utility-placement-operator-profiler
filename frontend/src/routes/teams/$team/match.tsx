import { createFileRoute } from '@tanstack/react-router'
import { MatchBody } from '@/components/match/match-body'
import { PageHead } from '@/components/page-head/page-head'
import { PAGE_KEYS, pageSearch } from '@/lib/nav/page-search'

export const Route = createFileRoute('/teams/$team/match')({
  validateSearch: pageSearch(...PAGE_KEYS.match),
  component: Match,
})

function Match() {
  return (
    <>
      <PageHead scrim title="Match" sub="The result, who did what, and what we had called." />
      <MatchBody />
    </>
  )
}
