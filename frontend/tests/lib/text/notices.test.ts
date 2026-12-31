import { expect, it } from 'vitest'
import { dataCut } from '@/lib/text/notices'

const cut = (data_cut: string): Parameters<typeof dataCut>[0] => ({
  status: 'ok',
  data_cut,
  played: 1861,
  teams: 15,
})

it('names the event once', () => {
  expect(dataCut(cut('Champions - Champions Shanghai'))).toBe(
    'Data up to Champions Shanghai: 1,861 maps, 15 teams.',
  )
  expect(dataCut(cut('VCT Americas - Stage 2 2026'))).toContain('VCT Americas Stage 2 2026')
})
