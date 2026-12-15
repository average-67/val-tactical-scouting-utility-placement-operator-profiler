import { getRouteApi, Outlet } from '@tanstack/react-router'
import { useEffect } from 'react'
import { saveTeam } from '@/lib/teams/saved-team'

const route = getRouteApi('/teams/$team')

export function TeamLayout() {
  const { team } = route.useParams()
  useEffect(() => saveTeam(team), [team])
  return <Outlet />
}
