import { useEffect, useState } from 'react'
import { Bento, Tile } from '@/components/shared/bento'
import { Block, Part } from '@/components/shared/layout'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/lib/app/theme'
import { TONES } from '@/lib/game/tones'
import { MARKS } from './sample'

const COLOURS = [
  ['background', 'page'],
  ['card', 'cards, header'],
  ['raised', 'chips, inputs'],
  ['border', '1 px lines'],
  ['line-strong', 'strong lines'],
  ['foreground', 'text'],
  ['muted-foreground', 'second text'],
  ['faint', 'labels, hints'],
  ['brand', 'accent, chosen'],
  ['gold', 'second accent'],
  ['side-1', 'side one, named'],
  ['side-2', 'side two, named'],
  ['positive', 'win'],
  ['negative', 'loss'],
  ['track', 'empty bar'],
  ['ring', 'keyboard focus'],
  ['hard', 'pixel shadow'],
  ['snow', 'snow'],
] as const
const CHARTS = ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'] as const
const KINDS = [
  ['kind-smoke', 'smokes'],
  ['kind-flash', 'flashes'],
  ['kind-stall', 'mollies and slows'],
  ['kind-recon', 'recon'],
  ['kind-placeable', 'placeables'],
  ['kind-wall', 'walls'],
  ['kind-ultimate', 'ultimates'],
  ['kind-other', 'other'],
] as const
const TYPE = [
  ['text-answer', 'font-heading font-bold', 'Answer 44'],
  ['text-page', 'font-heading font-bold', 'Page title 35'],
  ['text-kpi', 'font-label font-bold', 'Number 28'],
  ['text-kpi-sm', 'font-label font-bold', 'Small number, few cases 20'],
  ['text-lg leading-6', 'font-heading font-bold', 'Card title 18'],
  ['text-section', 'font-heading font-semibold', 'Tile title 16'],
  ['text-section', 'font-heading font-bold', 'Score in a match row 16'],
  ['text-section leading-6', 'font-sans font-medium', 'Sentence of a hero 16'],
  ['text-body leading-5', 'font-heading font-semibold', 'Picture tile and call card title 14'],
  ['text-body', 'font-sans', 'Sentence and row label 14'],
  ['text-body', 'font-sans font-semibold', 'Table head 14'],
  ['text-caption', 'font-sans', 'Label and count 13'],
  ['text-mark', 'font-sans', 'On a map 12'],
] as const
const SPACE = [1, 2, 3, 4, 6, 8] as const
const CORNERS = ['rounded-xs', 'rounded-sm', 'rounded-md', 'rounded-lg'] as const
const SHADOWS = ['shadow-1', 'shadow-2', 'shadow-3'] as const
const MOTION = [
  ['--dur-fast', 'hover'],
  ['--dur', 'chips, bars'],
  ['--dur-slow', 'entrances'],
] as const

function useToken(name: string) {
  const theme = useTheme((s) => s.theme)
  const [value, setValue] = useState('')
  useEffect(() => {
    setValue(getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim())
  }, [name, theme])
  return value
}

type SwatchProps = {
  name: string
  role?: string
  copied: boolean
  onCopy: () => void
}

function Swatch({ name, role, copied, onCopy }: SwatchProps) {
  const value = useToken(name)
  return (
    <li>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(`var(--${name})`)
          onCopy()
        }}
        className="press block w-full overflow-hidden rounded-md bg-raised text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span
          className="block h-12 border-b border-border"
          style={{ background: `var(--${name})` }}
        />
        <span className="block p-2 text-caption">
          <span className="block font-label break-words">{copied ? 'Copied' : name}</span>
          {role && <span className="block text-muted-foreground">{role}</span>}
          <span className="block font-label break-words text-faint">{value}</span>
        </span>
      </button>
    </li>
  )
}

function Colours() {
  const [copied, setCopied] = useState<string>()
  const swatch = (name: string, role?: string) => (
    <Swatch
      key={name}
      name={name}
      role={role}
      copied={copied === name}
      onCopy={() => setCopied(name)}
    />
  )
  return (
    <Block mark={MARKS[0]} title="Colours" lead="Press one to copy its name.">
      <ul className="grid grid-cols-2 gap-3 @md:grid-cols-4 @3xl:grid-cols-6 @5xl:grid-cols-9">
        {COLOURS.map(([name, role]) => swatch(name, role))}
      </ul>
      <Part title="Series of a chart, in this order" className="mt-5">
        <ul className="grid grid-cols-2 gap-3 @md:grid-cols-5">{CHARTS.map((c) => swatch(c))}</ul>
      </Part>
      <Part title="Colours of the kinds, in this order" className="mt-5">
        <ul className="grid grid-cols-2 gap-3 @md:grid-cols-4 @3xl:grid-cols-8">
          {KINDS.map(([name, role]) => swatch(name, role))}
        </ul>
      </Part>
      <Part title="Tones: one for each subject, set by its mark" className="mt-5">
        <ul className="grid grid-cols-2 gap-3 @md:grid-cols-4 @3xl:grid-cols-7">
          {TONES.map((t) => (
            <li
              key={t}
              data-tone={t}
              className="rounded-md bg-raised p-2 font-label text-caption text-tone"
            >
              <span aria-hidden className="mb-1 block h-bar rounded-full bg-tone" />
              {t}
            </li>
          ))}
        </ul>
      </Part>
    </Block>
  )
}

function Motion() {
  const [moved, setMoved] = useState(false)
  return (
    <Block
      mark={MARKS[1]}
      title="Motion"
      lead="Three lengths and one curve. Still when the system asks for it."
    >
      <Button variant="outline" size="touch" onClick={() => setMoved(!moved)}>
        Move
      </Button>
      <ul className="mt-4 grid gap-3">
        {MOTION.map(([d, use]) => (
          <li key={d}>
            <span className="text-caption text-muted-foreground">
              <span className="font-label">{d}</span>, {use}
            </span>
            <span
              className="mt-1 flex rounded-full bg-track"
              style={{ containerType: 'size', height: 8 }}
            >
              <span
                className="h-2 w-12 rounded-full bg-brand"
                style={{
                  translate: moved ? 'calc(100cqw - 3rem) 0' : '0 0',
                  transition: `translate var(${d}) var(--ease)`,
                }}
              />
            </span>
          </li>
        ))}
      </ul>
    </Block>
  )
}

/** Colours, type, space, corners, shadows and motion, as the current theme has them. */
export const Tokens = () => (
  <Bento page="design-tokens">
    <Tile id="colours" span={12}>
      <Colours />
    </Tile>
    <Tile id="type" span={5}>
      <Block
        mark={MARKS[2]}
        title="Type"
        lead="JetBrains Mono for titles and numbers, Inter for sentences."
      >
        <ul className="grid gap-2">
          {TYPE.map(([size, font, text]) => (
            <li key={text} className={`${size} ${font}`}>
              {text}
            </li>
          ))}
        </ul>
        <p className="mt-3">
          Cloud9 won <b>51%</b> <span className="xn">(21/41)</span>
        </p>
      </Block>
    </Tile>
    <Tile id="space" span={4}>
      <Block mark={MARKS[3]} title="Space, corners, shadows" lead="All on a grid of 4 px.">
        <ul className="flex items-end gap-3">
          {SPACE.map((n) => (
            <li key={n} className="grid justify-items-center gap-1 text-caption">
              <span className="bg-brand" style={{ width: n * 4, height: n * 4 }} />
              {n * 4}
            </li>
          ))}
        </ul>
        <ul className="mt-5 grid grid-cols-4 gap-3 text-caption">
          {CORNERS.map((c) => (
            <li key={c} className={`${c} grid h-14 place-items-center bg-raised`}>
              {c.replace('rounded-', '')}
            </li>
          ))}
        </ul>
        <ul className="mt-5 grid grid-cols-3 gap-4 text-caption">
          {SHADOWS.map((s) => (
            <li
              key={s}
              className="grid h-14 place-items-center rounded-md bg-card"
              style={{ boxShadow: `var(--${s})` }}
            >
              {s}
            </li>
          ))}
        </ul>
      </Block>
    </Tile>
    <Tile id="motion" span={3}>
      <Motion />
    </Tile>
  </Bento>
)
