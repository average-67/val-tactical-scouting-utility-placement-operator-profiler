import { useParams, useSearch } from '@tanstack/react-router'
import { WindowKind } from '@/api/generated'

export const useStart = () => {
  const { team } = useParams({ from: '/teams/$team/' })
  const s = useSearch({ from: '/teams/$team/' })
  return { ...s, team, window: s.window ?? WindowKind.all }
}
