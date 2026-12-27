import { getRouteApi, Outlet, useLocation } from '@tanstack/react-router'
import { useEffect } from 'react'
import { NoDetail } from '@/components/teams/no-detail'
import { useDetail } from '@/hooks/use-teams'
import { saveTeam } from '@/lib/nav/carry'
import { needsDetail } from '@/lib/nav/nav'

const route = getRouteApi('/teams/$team')

export function TeamLayout() {
  const { team } = route.useParams()
  const inside = useLocation({ select: (l) => needsDetail(l.pathname) })
  const detail = useDetail(team)
  useEffect(() => saveTeam(team), [team])
  return inside && !detail ? <NoDetail team={team} /> : <Outlet />
}
