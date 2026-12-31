import { getRouteApi, Outlet, useLocation } from '@tanstack/react-router'
import { useEffect } from 'react'
import { NoDetail } from '@/components/teams/no-detail'
import { Unknown } from '@/components/teams/unknown'
import { useDetail } from '@/hooks/data/use-teams'
import { useUnknown } from '@/hooks/address/use-unknown'
import { saveTeam } from '@/lib/nav/carry'
import { needsDetail } from '@/lib/nav/nav'

const route = getRouteApi('/teams/$team')

export function TeamLayout() {
  const { team } = route.useParams()
  const inside = useLocation({ select: (l) => needsDetail(l.pathname) })
  const detail = useDetail(team)
  const unknown = useUnknown()
  useEffect(() => saveTeam(team), [team])
  if (inside && !detail) return <NoDetail team={team} />
  return unknown ? <Unknown {...unknown} /> : <Outlet />
}
