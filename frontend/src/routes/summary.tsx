import { createFileRoute, redirect } from '@tanstack/react-router'

// Old address: kept so saved links still open the page, with team and filters.
export const Route = createFileRoute('/summary')({ beforeLoad: ({ search }) => { throw redirect({ to: '/', search }) } })
