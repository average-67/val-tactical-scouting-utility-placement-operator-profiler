import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { NOT_DRAWN } from '@/components/design/game-lists'

const FILES = import.meta.glob<string>('../src/{components,routes}/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const drawnIn = (what: RegExp) =>
  Object.keys(FILES)
    .filter((f) => what.test(FILES[f]))
    .map((f) => f.replace('../src/components/', ''))
    .filter((f) => !f.startsWith('design/') && !f.startsWith('ui/'))

const NO_SHARE: string[] = []

it('draws every table with Table', () => {
  expect(drawnIn(/<table[ >]/)).toEqual([])
})

it('draws every bar with ShareBar, BarList or a part built on them', () => {
  expect(
    drawnIn(/\bh-bar(?:-sm)?\b[^'"]*\b(?:bg-track|bar-track)\b|\bbar-track\b[^'"]*\bh-bar/).filter(
      (f) => !f.startsWith('shared/'),
    ),
  ).toEqual(NO_SHARE)
})

it('writes no tooltip by hand: tipOn, Tip and Share do it', () => {
  expect(drawnIn(/\bdata-tip=|<[a-z]+\b(?:[^>]|=>)*\stitle=/)).toEqual([])
})

it('writes nothing in a tooltip larger than its title', () => {
  const large = drawnIn(/\btext-(?:base|section|lg|xl|kpi|page|answer|\[)/)
  expect(large.filter((f) => /\/(?:tip-[a-z]+|map-tip|hint)\.tsx$/.test(f))).toEqual([])
})

const PICTURE = [16, 20, 24, 32, 40, 48, 64, 72, 96]

it('draws every picture in one of the sizes of the scale', () => {
  const sizes = Object.entries(FILES).flatMap(([file, code]) =>
    [...code.matchAll(/\bsize=\{(\d+)\}/g)].map(([, size]) => `${size} ${file}`),
  )
  expect(sizes.filter((s) => !PICTURE.includes(parseInt(s)))).toEqual([])
})

it('writes every text in a size with a name', () => {
  expect(drawnIn(/\btext-(?:xs|sm|base|xl|\dxl|\[\d)/)).toEqual([])
})

const CODE = import.meta.glob<string>('../src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const STYLES = Object.keys(import.meta.glob('../src/**/*.css')).map((f) => f.replace('../', ''))
const PX = /(?<![\d.])(?:[3-9]|\d{2,})(?:\.\d+)?px/
const STAYS = /^(?:--shadow-\d|--tip-from|box-shadow|clip-path|filter|transform|translate)$/

it('writes sizes in rem, so they grow with a big screen', () => {
  const classes = Object.entries(CODE).flatMap(([file, code]) =>
    code
      .replace(/(?<!@)\bm(?:in|ax)-\[\d+px\]:/g, '')
      .split(/[\s'"`]+/)
      .filter((word) => /\[.*\]/.test(word) && PX.test(word) && !word.includes('shadow'))
      .map((word) => `${word} ${file}`),
  )
  const styles = STYLES.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/(?<![\w(-])([\w-]+):([^;{}]*)/g)]
      .filter(([, name, value]) => PX.test(value) && !STAYS.test(name))
      .map(([rule]) => `${rule} ${file}`),
  )
  expect([...classes, ...styles]).toEqual([])
})

const NO_PICTURE = ['faces', 'marks', 'names', 'pair-counts', 'tip-chart', 'tip-layer']

const sharedIn = (keep: (file: string) => boolean) =>
  new Set(
    Object.entries(FILES)
      .filter(([file]) => keep(file))
      .flatMap(([, code]) => [...code.matchAll(/'@\/components\/shared\/(?:[\w-]+\/)?([\w-]+)'/g)])
      .map(([, part]) => part),
  )

it('leaves out of /design the parts no page of this app draws', () => {
  const pages = Object.entries(FILES).filter(([file]) => !file.includes('/components/design/'))
  const undrawn = ['Columns', 'GapList', 'Mirror', 'PartsBar', 'TimeDots'].filter(
    (part) => !pages.some(([, code]) => new RegExp(`<${part}[\\s/>]`).test(code)),
  )
  expect(undrawn).toEqual([...NOT_DRAWN].sort())
})

it('shows on /design every shared part that a page imports', () => {
  const inDesign = (file: string) => file.includes('/components/design/')
  const shown = sharedIn(inDesign)
  const used = sharedIn((file) => !inDesign(file) && !file.includes('/components/shared/'))
  expect([...used].filter((p) => !shown.has(p) && !NO_PICTURE.includes(p))).toEqual([])
})
