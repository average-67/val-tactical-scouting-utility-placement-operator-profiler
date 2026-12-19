import type { ErrorComponentProps } from '@tanstack/react-router'
import { Link, useLocation } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { teamFromPath } from '@/lib/nav/nav'
import { getSavedTeam } from '@/lib/teams/saved-team'
import { useRouteTeam } from '@/hooks/use-teams'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

type PanelProps = { title: string; children: ReactNode }

export function Panel({ title, children }: PanelProps) {
  return (
    <Card className="mx-auto mt-16 max-w-xl shadow-1 p-6">
      <h1 className="text-page leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
      {children}
    </Card>
  )
}

type StartLinkProps = { className: string; children: ReactNode }

export function StartLink({ className, children }: StartLinkProps) {
  const team = useRouteTeam()
  return team ? (
    <Link to="/teams/$team" params={{ team }} className={className}>
      {children}
    </Link>
  ) : (
    <Link to="/" className={className}>
      {children}
    </Link>
  )
}

type NotFoundTool = { to: string; label: string }

type NotFoundProps = { tools: readonly NotFoundTool[] }

export function NotFound({ tools }: NotFoundProps) {
  const inPath = useLocation({ select: (l) => teamFromPath(l.pathname) })
  const team = useRouteTeam() ?? inPath ?? getSavedTeam()
  return (
    <Panel title="Page not found">
      <p className="mt-2 text-muted-foreground">
        There is no page at this address. Go to Start or open one of the tools.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/" className={buttonVariants({ size: 'touch' })}>
          Start
        </Link>
        {team &&
          tools.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              params={{ team }}
              className={buttonVariants({ variant: 'outline', size: 'touch' })}
            >
              {t.label}
            </Link>
          ))}
      </div>
    </Panel>
  )
}

export function TeamNotFound() {
  return (
    <Panel title="Team not found">
      <p className="mt-2 text-muted-foreground">
        That team isn't in the data. Choose another team.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/teams" className={buttonVariants({ size: 'touch' })}>
          Choose team
        </Link>
      </div>
    </Panel>
  )
}

export function RouteError({ error, reset }: ErrorComponentProps) {
  const [copied, setCopied] = useState(false)
  const details = `${error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ''}` : String(error)}\n${location.pathname}${location.search}`
  return (
    <Panel title="Something went wrong on this page">
      <p className="mt-2 text-muted-foreground">
        The rest of the app still works. Try again, or go back to Start.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="touch" onClick={reset}>
          Try again
        </Button>
        <Button
          variant="outline"
          size="touch"
          onClick={() => navigator.clipboard.writeText(details).then(() => setCopied(true))}
        >
          {copied ? 'Copied' : 'Copy details'}
        </Button>
        <StartLink className={buttonVariants({ variant: 'outline', size: 'touch' })}>
          Go to Start
        </StartLink>
      </div>
    </Panel>
  )
}
