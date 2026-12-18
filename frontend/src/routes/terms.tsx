import { createFileRoute } from '@tanstack/react-router'
import { useHealth } from '@/api/generated'
import { PageHead } from '@/components/page-head/page-head'
import { Card } from '@/components/ui/card'
import { ok } from '@/lib/query/api'
import { AUTHORS, CREDIT, LICENCE, riotNotice, TEAM_MARKS } from '@/lib/text/notices'

export const Route = createFileRoute('/terms')({ component: Terms })

function Terms() {
  const cut = ok(useHealth({ query: { staleTime: Infinity } }).data)
  return (
    <>
      <PageHead title="Terms of service" />
      <Card className="mt-6 max-w-[70ch] space-y-3 p-6 text-body text-muted-foreground shadow-1">
        <p>{riotNotice('Roundbook')}</p>
        <p>
          {CREDIT} {LICENCE} {TEAM_MARKS}
        </p>
        <p>
          {AUTHORS}{' '}
          {cut && cut.status === 'ok'
            ? `Data up to ${cut.data_cut.replace(' - ', ' ')}: ${cut.played.toLocaleString('en-US')} maps, ${cut.teams.toLocaleString('en-US')} teams.`
            : cut
              ? 'No data loaded.'
              : null}
        </p>
      </Card>
    </>
  )
}
