import type { HistorySeries, ReplayOut, ReplayStep } from '@/api/generated'
import type { Turn } from '@/lib/forecast/score'

export type VetoTurn = Turn & { step: ReplayStep; before: ReplayStep[] }

export const poolOf = (series: HistorySeries) =>
  (series.veto ?? []).map((v) => v.map).toSorted((a, b) => a.localeCompare(b))

export const vetoTurns = (r: ReplayOut): VetoTurn[] =>
  r.steps.flatMap((step, i) =>
    step.hit === null
      ? []
      : [
          {
            id: String(step.step),
            taken: step.played,
            list: step.shown,
            step,
            before: r.steps.slice(0, i),
          },
        ],
  )
