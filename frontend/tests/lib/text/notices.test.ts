import { expect, it } from 'vitest'
import type { HealthOut } from '@/api/generated'
import { dataCut } from '@/lib/text/notices'

const cut = (data_cut: string): HealthOut => ({
  status: 'ok',
  data_cut,
  played: 1861,
  teams: 15,
  export_version: 'v1',
})

it('names the event once', () => {
  expect(dataCut(cut('Champions - Champions Shanghai'))).toBe(
    'Data up to Champions Shanghai: 1,861 maps, 15 teams.',
  )
  expect(dataCut(cut('VCT Americas - Stage 2 2026'))).toContain('VCT Americas Stage 2 2026')
})
