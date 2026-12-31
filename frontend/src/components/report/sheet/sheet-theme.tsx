import './sheet-theme.css'
import type { CSSProperties, ReactNode } from 'react'
import { Seg } from '@/components/shared/layout/block'
import { tipOn } from '@/lib/app/tips/tips'
import { APP } from '@/lib/game/app'
import { ACCENTS, SheetTheme, usePaper, useSheetTheme } from '@/lib/report/sheet-theme'

const DARK_PAGE = `@media print { @page {
  background-color: ${APP.darkPage.paper};
${['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((box) => `  @${box} { color: ${APP.darkPage.text}; border-color: ${APP.darkPage.line}; }`).join('\n')}
} html, body { background: transparent !important; } }`

export function SheetThemePicker() {
  const theme = usePaper()
  const set = useSheetTheme((s) => s.set)
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Seg
        label="Paper"
        value={theme}
        options={[
          [SheetTheme.light, 'Light'],
          [SheetTheme.dark, 'Dark'],
        ]}
        onChange={set}
      />
      <AccentPicker />
    </span>
  )
}

function AccentPicker() {
  const { accent, setAccent } = useSheetTheme()
  return (
    <span
      role="group"
      aria-label="Report colour"
      className="inline-flex min-h-8 max-w-full flex-wrap items-center gap-1 rounded-md border border-border bg-card px-2"
    >
      <span aria-hidden className="mr-1 text-label text-faint">
        Colour
      </span>
      {ACCENTS.map((a) => (
        <button
          key={a.id}
          type="button"
          aria-label={a.label}
          aria-pressed={a === accent}
          {...tipOn(a.label)}
          onClick={() => setAccent(a)}
          className="tap grid size-6 max-md:size-11 pointer-coarse:size-11 place-items-center rounded-full border border-transparent hover:border-brand focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-foreground"
        >
          <span
            aria-hidden
            className="size-3.5 rounded-full bg-brand"
            style={'light' in a ? { background: a.light } : undefined}
          />
        </button>
      ))}
    </span>
  )
}

type SheetColoursProps = { children: ReactNode }

export function SheetColours({ children }: SheetColoursProps) {
  const theme = usePaper()
  const accent = useSheetTheme((s) => s.accent)
  const dark = theme === SheetTheme.dark
  const own = 'light' in accent
  return (
    <div
      data-sheet={theme}
      data-accent={own ? accent.id : undefined}
      style={
        own
          ? ({
              '--pick': accent[theme],
              '--on-pick': dark ? '#05080c' : '#fff',
            } as CSSProperties)
          : undefined
      }
    >
      {children}
      {dark && <style>{DARK_PAGE}</style>}
    </div>
  )
}
