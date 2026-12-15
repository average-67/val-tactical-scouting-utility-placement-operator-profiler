import { useQueryClient } from '@tanstack/react-query'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useSyncExternalStore } from 'react'
import { getTeamsQueryKey } from '@/api/generated'
import { TeamListFailed } from '@/lib/query/load-teams'
import { API_DOWN_TEXT, API_DOWN_TITLE, primary } from './error-copy'
import { RouteError } from './not-found'

export function TeamLayoutError(props: ErrorComponentProps) {
  return props.error instanceof TeamListFailed ? <TeamListDown /> : <RouteError {...props} />
}

function TeamListDown() {
  const queryClient = useQueryClient()
  const router = useRouter()
  useEffect(() => setApiDown(false), [])
  return (
    <div role="alert" className="mt-6 rounded-lg border border-border bg-card p-5">
      <h1 className="text-section font-semibold">{API_DOWN_TITLE}</h1>
      <p className="mt-1 text-muted-foreground">{API_DOWN_TEXT}</p>
      <button
        type="button"
        className={`${primary} mt-3`}
        onClick={() =>
          queryClient
            .invalidateQueries({ queryKey: getTeamsQueryKey() })
            .then(() => router.invalidate())
        }
      >
        Try again
      </button>
    </div>
  )
}

let down = false
const listeners = new Set<() => void>()
export function setApiDown(value: boolean) {
  if (down === value) return
  down = value
  listeners.forEach((l) => l())
}

export function ApiDownBanner() {
  const isDown = useSyncExternalStore(
    (cb) => (listeners.add(cb), () => void listeners.delete(cb)),
    () => down,
  )
  const queryClient = useQueryClient()
  if (!isDown) return null
  return (
    <div role="alert" className="mt-6 rounded-lg border border-border bg-card shadow-1 p-5">
      <h2 className="text-section font-semibold">{API_DOWN_TITLE}</h2>
      <p className="mt-1 text-muted-foreground">{API_DOWN_TEXT}</p>
      <button
        type="button"
        className={`${primary} mt-3`}
        onClick={() => queryClient.refetchQueries({ type: 'active' })}
      >
        Try again
      </button>
    </div>
  )
}
