import { createFileRoute } from '@tanstack/react-router'
import { AboutTeam } from '@/components/scout/about'
import { PageHead } from '@/components/scout/page-head'

export const Route = createFileRoute('/about')({ component: () => (
  <>
    <PageHead />
    <AboutTeam app="Roundbook" sibling="Draftbook, for League of Legends" />
  </>
) })
