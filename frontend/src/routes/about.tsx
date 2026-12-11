import { createFileRoute } from '@tanstack/react-router'
import { AboutTeam } from '@/components/scout/about'
import { PageHead } from '@/components/scout/shell'

export const Route = createFileRoute('/about')({ component: () => (
  <>
    <PageHead />
    <AboutTeam app="Tactical scout" sibling="Draft prep, for League of Legends" />
  </>
) })
