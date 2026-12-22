import { createFileRoute } from '@tanstack/react-router'
import { AboutTeam } from '@/components/about/about'
import { AboutFaq } from '@/components/about/faq'
import { AboutProduct } from '@/components/about/product'
import { PageHead } from '@/components/page-head/page-head'
import { APP } from '@/lib/game/app'

export const Route = createFileRoute('/about')({
  component: () => (
    <>
      <PageHead title={`About ${APP.name}`} sub={APP.tagline} />
      <AboutProduct />
      <AboutFaq />
      <AboutTeam />
    </>
  ),
})
