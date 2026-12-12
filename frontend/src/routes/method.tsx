import { createFileRoute, redirect } from '@tanstack/react-router'

// Old address: kept so saved links still open the page, with team and filters.
export const Route = createFileRoute('/method')({ beforeLoad: ({ search }) => { throw redirect({ to: '/accuracy', search }) } })
