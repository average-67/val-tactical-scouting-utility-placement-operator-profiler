import { lazy, Suspense } from 'react'

const SiteFooter = lazy(() => import('./site-footer').then((m) => ({ default: m.SiteFooter })))

export function LateFooter() {
  return (
    <Suspense fallback={<div aria-hidden className="h-px" />}>
      <div className="page-in">
        <SiteFooter />
      </div>
    </Suspense>
  )
}
