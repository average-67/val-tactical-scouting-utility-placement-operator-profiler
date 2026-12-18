import { createFileRoute } from '@tanstack/react-router'
import { PageHead } from '@/components/page-head/page-head'
import { Card } from '@/components/ui/card'

export const Route = createFileRoute('/privacy')({ component: Privacy })

function Privacy() {
  return (
    <>
      <PageHead title="Privacy" />
      <Card className="mt-6 max-w-[70ch] space-y-3 p-6 text-body text-muted-foreground shadow-1">
        <p>Roundbook has no accounts and runs no analytics.</p>
        <p>
          Your browser keeps your theme, the team you scout, your own team and your report drafts on
          your device. Clear this site's data in your browser to remove them.
        </p>
        <p>Pages load match data only from Roundbook's own server.</p>
      </Card>
    </>
  )
}
