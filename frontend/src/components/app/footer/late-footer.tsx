import { lazy, Suspense } from 'react'
import { FooterWinter } from '../winter/scenes'

const SiteFooter = lazy(() => import('./site-footer').then((m) => ({ default: m.SiteFooter })))

export function LateFooter() {
  return (
    <Suspense fallback={<div aria-hidden className="h-px" />}>
      <div className="page-in relative">
        <FooterWinter />
        <SiteFooter />
      </div>
    </Suspense>
  )
}
