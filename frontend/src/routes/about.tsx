import { createFileRoute } from '@tanstack/react-router'
import { AboutTeam } from '@/components/about/about'
import { AboutFaq } from '@/components/about/faq'
import { AboutProduct } from '@/components/about/product'
import { PageHead } from '@/components/page-head/page-head'

export const Route = createFileRoute('/about')({
  component: () => (
    <>
      <PageHead title="About Vantage" sub="VALORANT scouting for esports coaches." />
      <AboutProduct />
      <AboutFaq />
      <AboutTeam />
    </>
  ),
})
