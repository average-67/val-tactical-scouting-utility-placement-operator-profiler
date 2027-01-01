import { createFileRoute } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { ThemeToggle } from '@/components/app/theme-toggle'
import { Answers } from '@/components/design/samples/answers'
import { GameKit } from '@/components/design/game-kit'
import { Cards, Controls, Marks, States } from '@/components/design/kit'
import { type SampleState, SampleStates, STATES } from '@/components/design/spec'
import { Tables } from '@/components/design/samples/table-samples'
import { Tokens } from '@/components/design/samples/tokens'
import { Tooltips } from '@/components/design/samples/tooltips'
import { WidgetSamples } from '@/components/design/samples/widget-samples'
import { Seg } from '@/components/shared/layout/block'
import { Button } from '@/components/ui/button'
import { writeStored } from '@/lib/app/kept/storage'
import { APP } from '@/lib/game/app'

export const Route = createFileRoute('/design')({ component: Design })

const PARTS = [
  ['answers', 'Answers', Answers],
  ['plots', 'Widgets and graphs', WidgetSamples],
  ['tables', 'Tables', Tables],
  ['game', 'The game', GameKit],
  ['cards', 'Cards', Cards],
  ['controls', 'Controls', Controls],
  ['states', 'States', States],
  ['marks', 'Marks', Marks],
  ['tooltips', 'Tooltips', Tooltips],
  ['basics', 'Basics', Tokens],
] as const satisfies readonly (readonly [string, string, () => ReactNode])[]

function replayIntro() {
  writeStored('intro-seen', null, true)
  location.reload()
}

function Design() {
  const [state, setState] = useState<SampleState>('ready')
  return (
    <SampleStates value={state}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-page font-bold">Design system</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="touch" onClick={replayIntro}>
            Play loading screen
          </Button>
          <ThemeToggle />
        </div>
      </div>
      <p className="mt-2 max-w-[70ch] text-muted-foreground">
        Every part {APP.name} is built from, live. Point at, press, move and resize them. The
        numbers are examples.
      </p>
      <nav
        aria-label="Parts of the design system"
        className="sticky top-3 z-20 mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2 shadow-1 max-md:static"
      >
        <Seg label="State" value={state} options={STATES} onChange={setState} />
        <ul className="flex flex-wrap gap-1">
          {PARTS.map(([id, name]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="block rounded-md px-2.5 py-1.5 text-label max-md:content-center max-md:min-h-11 text-muted-foreground hover:bg-accent-tint hover:text-foreground"
              >
                {name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {PARTS.map(([id, name, Part]) => (
        <section key={id} id={id} aria-label={name} className="scroll-mt-20 pt-8">
          <h2 className="text-kpi font-bold">{name}</h2>
          <Part />
        </section>
      ))}
    </SampleStates>
  )
}
