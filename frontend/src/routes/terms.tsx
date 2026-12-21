import { createFileRoute } from '@tanstack/react-router'
import { PageHead } from '@/components/page-head/page-head'
import { Card } from '@/components/ui/card'
import { useDataCut } from '@/hooks/use-data-cut'
import { AUTHORS, CREDIT, LICENCE, riotNotice, TEAM_MARKS } from '@/lib/text/notices'

export const Route = createFileRoute('/terms')({ component: Terms })

function Terms() {
  const cut = useDataCut()
  return (
    <>
      <PageHead title="Terms of service" />
      <Card className="mt-6 max-w-[70ch] space-y-3 p-6 text-body text-muted-foreground shadow-1">
        <p>{riotNotice('Vantage')}</p>
        <p>
          {CREDIT} {LICENCE} {TEAM_MARKS}
        </p>
        <p>
          {AUTHORS} {cut}
        </p>
      </Card>
    </>
  )
}
