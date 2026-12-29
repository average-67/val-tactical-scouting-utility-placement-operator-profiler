import { useQueryClient } from '@tanstack/react-query'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useSyncExternalStore } from 'react'
import { getTeamsQueryKey } from '@/api/generated'
import { TeamListFailed } from '@/lib/query/load-teams'
import { API_DOWN_TEXT, API_DOWN_TITLE } from './error-copy'
import { RouteError } from './not-found'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

export function TeamLayoutError(props: ErrorComponentProps) {
  return props.error instanceof TeamListFailed ? <TeamListDown /> : <RouteError {...props} />
}

function TeamListDown() {
  const queryClient = useQueryClient()
  const router = useRouter()
  useEffect(() => {
    cover(true)
    return () => cover(false)
  }, [])
  return (
    <Card role="alert" className="mt-(--g) p-(--g)">
      <h1 className="text-lg leading-6 font-bold">{API_DOWN_TITLE}</h1>
      <p className="mt-1 text-muted-foreground">{API_DOWN_TEXT}</p>
      <Button
        size="touch"
        className="mt-3"
        onClick={() =>
          queryClient
            .invalidateQueries({ queryKey: getTeamsQueryKey() })
            .then(() => router.invalidate())
        }
      >
        Try again
      </Button>
    </Card>
  )
}

let down = false
let covered = false
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())
function cover(value: boolean) {
  covered = value
  tell()
}
export function setApiDown(value: boolean) {
  if (down === value) return
  down = value
  tell()
}

export function ApiDownBanner() {
  const isDown = useSyncExternalStore(
    (cb) => (listeners.add(cb), () => void listeners.delete(cb)),
    () => down && !covered,
  )
  const queryClient = useQueryClient()
  if (!isDown) return null
  return (
    <Card role="alert" className="mt-(--g) p-(--g)">
      <h2 className="text-lg leading-6 font-bold">{API_DOWN_TITLE}</h2>
      <p className="mt-1 text-muted-foreground">{API_DOWN_TEXT}</p>
      <Button
        size="touch"
        className="mt-3"
        onClick={() => queryClient.refetchQueries({ type: 'active' })}
      >
        Try again
      </Button>
    </Card>
  )
}
