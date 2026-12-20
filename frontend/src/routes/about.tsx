import { createFileRoute } from '@tanstack/react-router'
import { AboutAssistant, AboutTeam } from '@/components/about/about'
import { PageHead } from '@/components/page-head/page-head'

export const Route = createFileRoute('/about')({
  component: () => (
    <>
      <PageHead />
      <AboutAssistant />
      <AboutTeam app="Roundbook" sibling="Draftbook, for League of Legends" />
    </>
  ),
})
