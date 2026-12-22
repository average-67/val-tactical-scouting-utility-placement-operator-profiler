import type { QueryClient } from '@tanstack/react-query'
import { getTeamsQueryOptions, teams } from '@/api/generated'

export class TeamListFailed extends Error {
  status: number
  constructor(status: number) {
    super(status ? `The team list answered ${status}` : 'The team list did not answer')
    this.status = status
  }
}

export async function loadTeams(queryClient: QueryClient) {
  const options = { ...getTeamsQueryOptions(), queryFn: () => teams() }
  const cached = queryClient.getQueryData(options.queryKey)
  const answer = await (
    !cached || cached.status === 200
      ? queryClient.ensureQueryData(options)
      : queryClient.fetchQuery({ ...options, staleTime: 0 })
  ).catch(() => {
    throw new TeamListFailed(0)
  })
  if (answer.status !== 200) throw new TeamListFailed(answer.status)
  return answer.data
}
