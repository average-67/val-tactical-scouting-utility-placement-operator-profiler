import { beforeEach, expect, it, vi } from 'vitest'

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
})

const load = async () => (await import('@/lib/app/theme')).useBackgroundEffects.getState()

it('starts with waves and snow on at the normal level', async () => {
  expect(await load()).toMatchObject({ waves: true, wavesLevel: 100, snow: true, snowLevel: 100 })
})

it('keeps saved levels between 0 and 200 and ignores junk', async () => {
  localStorage.setItem(
    'background',
    JSON.stringify({ waves: false, wavesLevel: 900, snowLevel: 'x' }),
  )
  expect(await load()).toMatchObject({ waves: false, wavesLevel: 200, snow: true, snowLevel: 100 })
  vi.resetModules()
  localStorage.setItem('background', 'not json')
  expect(await load()).toMatchObject({ waves: true, wavesLevel: 100 })
})

it('saves each change', async () => {
  ;(await load()).setEffects({ snow: false, snowLevel: 30 })
  expect(JSON.parse(localStorage.getItem('background')!)).toEqual({
    waves: true,
    wavesLevel: 100,
    snow: false,
    snowLevel: 30,
  })
})
