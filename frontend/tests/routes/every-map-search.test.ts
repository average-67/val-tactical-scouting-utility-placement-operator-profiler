import { expect, it } from 'vitest'
import { Route as Economy } from '@/routes/teams/$team/economy'
import { Route as Maps } from '@/routes/teams/$team/maps'
import { Route as Report } from '@/routes/teams/$team/report'

it.each([
  ['Economy', Economy],
  ['Maps', Maps],
  ['Match report', Report],
])('%s counts every map, so its address never holds one', (_, page) => {
  const [clean] = page.options.search!.middlewares!
  const next = () => ({ window: '2025', vs: 'nrg', map: 'lotus' })
  expect(clean({ search: {}, next } as never)).toEqual({ window: '2025', vs: 'nrg' })
})
