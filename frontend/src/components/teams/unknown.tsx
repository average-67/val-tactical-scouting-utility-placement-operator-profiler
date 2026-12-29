import { useLocation } from '@tanstack/react-router'
import { ErrorNotice, type ErrorNoticeProps } from '@/components/errors/error-notice'
import { PageHead } from '@/components/page-head/page-head'
import { TABS, tabOf } from '@/lib/nav/nav'

export function Unknown(props: ErrorNoticeProps) {
  const page = useLocation({ select: (l) => tabOf(l.pathname) })
  return (
    <>
      <PageHead title={TABS.find((t) => tabOf(t.to) === page)?.label} filters={[]} />
      <ErrorNotice {...props} />
    </>
  )
}
