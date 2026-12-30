import { ChartKind } from '@/lib/stats/tip'
import { UNIT } from './sample'
import { TipFrame } from './tip-samples'

export const TipCharts = () => (
  <div className="mt-5 grid gap-5">
    <TipFrame
      name="Chart"
      tip={{
        title: 'Won after the first kill',
        value: '62%',
        count: `31/50 ${UNIT}`,
        chart: { kind: ChartKind.bars, bars: [{ part: 62 }] },
      }}
    />
  </div>
)
