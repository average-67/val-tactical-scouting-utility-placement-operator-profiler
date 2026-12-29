import { expect, it } from 'vitest'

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

const NO_SHARE = ['app/display-menu.tsx', 'map/heat-legend.tsx'] // a switch, and the scale of a heatmap

// one part for each job, all of them live on /design: a page takes them from there
it('draws every table with Table', () => {
  expect(drawnIn(/<table[ >]/)).toEqual([])
})

it('draws every bar with ShareBar, BarList or a part built on them', () => {
  expect(drawnIn(/rounded-full bg-track/).filter((f) => !f.startsWith('shared/'))).toEqual(NO_SHARE)
})
