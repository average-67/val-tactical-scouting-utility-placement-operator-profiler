import { ChartKind } from '@/lib/stats/tip'
import { TipFrame } from './tip-samples'

export const TipCharts = () => (
  <div className="mt-5 grid gap-5">
    <TipFrame
      name="Chart"
      tip={{
        title: 'Plants on A',
        value: '62%',
        count: '31/50 rounds',
        chart: { kind: ChartKind.bars, bars: [{ part: 62 }] },
      }}
    />
  </div>
)
