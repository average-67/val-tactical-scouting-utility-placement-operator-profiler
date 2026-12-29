import { writeStored } from '@/lib/app/storage'
import { createFileRoute } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import { ThemeToggle } from '@/components/app/theme-toggle'
import { TeamBadge } from '@/components/teams/team-badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useTheme } from '@/lib/app/theme'

export const Route = createFileRoute('/design')({ component: Design })

const COLOURS = [
  ['background', 'page'],
  ['card', 'surface: cards, header'],
  ['raised', 'raised: chips, popovers, inputs'],
  ['border', '1 px lines'],
  ['line-strong', 'hovered or strong lines'],
  ['foreground', 'text'],
  ['muted-foreground', 'secondary text'],
  ['faint', 'labels, hints'],
  ['brand', 'accent and attack'],
  ['side-2', 'defence'],
  ['positive', 'win'],
  ['negative', 'loss'],
  ['track', 'empty part of a bar'],
  ['ring', 'focus ring'],
  ['hard', 'pixel shadow'],
  ['snow', 'snow flakes'],
] as const
const KINDS = [
  ['kind-smoke', 'smokes'],
  ['kind-flash', 'flashes'],
  ['kind-stall', 'mollies, slows'],
  ['kind-recon', 'recon'],
  ['kind-placeable', 'placeables'],
  ['kind-wall', 'walls'],
  ['kind-ultimate', 'ultimates'],
  ['kind-other', 'other utility'],
] as const
const CHARTS = ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'] as const
const TYPE = [
  ['text-caption', 'caption 12, labels and x/n', 'font-label'],
  ['text-body', 'body 14, sentences', 'font-sans'],
  ['text-section', 'section 16, card titles', 'font-heading'],
  ['text-kpi', 'KPI 28, one number', 'font-heading'],
  ['text-page', 'page 40, page title', 'font-heading'],
] as const
const SPACE = [1, 2, 3, 4, 6, 8] as const
const SHADOWS = ['shadow-1', 'shadow-2', 'shadow-3'] as const
const MOTION = ['--dur-fast', '--dur', '--dur-slow'] as const

function useToken(name: string) {
  const theme = useTheme((s) => s.theme)
  const [value, setValue] = useState('')
  useEffect(() => {
    setValue(getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim())
  }, [name, theme])
  return value
}

function Swatch({ name, role }: { name: string; role: string }) {
  const value = useToken(name)
  return (
    <li className="overflow-hidden rounded-sm border border-border bg-raised">
      <div className="h-10" style={{ background: `var(--${name})` }} />
      <div className="p-2 text-caption">
        <div className="font-label">{name}</div>
        <div className="text-muted-foreground">{role}</div>
        <div className="font-label text-faint">{value}</div>
      </div>
    </li>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="mt-6 p-6">
      <h2 className="mb-4 text-section font-semibold">{title}</h2>
      {children}
    </Card>
  )
}

function replayIntro() {
  writeStored('intro-seen', null, true)
  location.reload()
}

function Design() {
  const [moved, setMoved] = useState(false)
  return (
    <div className="mx-auto max-w-[1300px]">
      <div className="flex items-center justify-between">
        <h1 className="text-page font-bold">Design tokens</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="px-3 py-1.5" onClick={replayIntro}>
            Play loading screen
          </Button>
          <ThemeToggle />
        </div>
      </div>
      <p className="mt-2 max-w-[70ch] text-muted-foreground">
        Every colour, size, space, corner, shadow and motion the app uses, in the current theme.
        Rules in docs/design.md.
      </p>
      <Section title="Colours">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {COLOURS.map(([name, role]) => (
            <Swatch key={name} name={name} role={role} />
          ))}
        </ul>
        <h3 className="mt-5 mb-3 text-caption font-label text-faint">Chart series, in order</h3>
        <ul className="grid grid-cols-5 gap-3">
          {CHARTS.map((name) => (
            <Swatch key={name} name={name} role="" />
          ))}
        </ul>
        <h3 className="mt-5 mb-3 text-caption font-label text-faint">Kinds of utility, in order</h3>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {KINDS.map(([name, role]) => (
            <Swatch key={name} name={name} role={role} />
          ))}
        </ul>
      </Section>
      <Section title="Type">
        {TYPE.map(([size, role, font]) => (
          <p key={size} className={`${size} ${font} mb-3`}>
            {role}
          </p>
        ))}
        <p className="text-body">
          Cloud9 won <b>51%</b> of pistol rounds <span className="xn">(21/41)</span>.
        </p>
      </Section>
      <Section title="Space (4 px grid), corners, elevation">
        <div className="flex flex-wrap items-end gap-4">
          {SPACE.map((n) => (
            <div key={n} className="text-center text-caption">
              <div className="bg-brand" style={{ width: n * 4, height: n * 4 }} />
              {n * 4}
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-6">
          {SHADOWS.map((s) => (
            <div
              key={s}
              className="grid size-28 place-items-center rounded-md border border-border bg-card text-caption"
              style={{ boxShadow: `var(--${s})` }}
            >
              {s}
            </div>
          ))}
          <div className="grid size-28 place-items-center rounded-xs border border-border bg-raised text-caption">
            corner 4
          </div>
        </div>
      </Section>
      <Section title="Motion">
        <p className="mb-3 text-muted-foreground">
          {MOTION.join(', ')}; one easing, --ease. Still when the system asks for reduced motion.
        </p>
        <Button variant="outline" className="px-3 py-1.5" onClick={() => setMoved(!moved)}>
          Move
        </Button>
        <div className="mt-4 space-y-2">
          {MOTION.map((d) => (
            <div
              key={d}
              className="h-3 w-12 bg-brand"
              style={{
                translate: moved ? '240px 0' : '0 0',
                transition: `translate var(${d}) var(--ease)`,
              }}
            />
          ))}
        </div>
      </Section>
      <Section title="Components">
        <div className="flex flex-wrap items-center gap-3">
          <Button className="px-3 py-1.5">Default</Button>
          <Button variant="outline" className="px-3 py-1.5">
            Outline
          </Button>
          <Button variant="secondary" className="px-3 py-1.5">
            Secondary
          </Button>
          <Button variant="ghost" className="px-3 py-1.5">
            Ghost
          </Button>
          <Button variant="link">Link</Button>
          <TeamBadge slug="cloud9" tag="C9" className="size-10" />
          <TeamBadge slug="design-sample" tag="AT" className="size-10" />
        </div>
        <Card className="lift mt-5 max-w-sm p-4">
          <div className="text-caption font-label text-muted-foreground">Pistol rounds won</div>
          <div className="mt-1 text-kpi font-heading">51%</div>
          <div className="xn">21/41 rounds</div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-track">
            <div className="h-full w-[51%] bg-brand" />
          </div>
        </Card>
      </Section>
    </div>
  )
}
