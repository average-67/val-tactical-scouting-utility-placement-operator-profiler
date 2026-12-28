import type { HistorySeries, ReplayOut, ReplayStep } from '@/api/generated'
import type { Turn } from '@/lib/forecast/score'

export type VetoTurn = Turn & { step: ReplayStep; before: ReplayStep[] }

/** The maps of a series' veto, every one with a step of its own. */
export const poolOf = (series: HistorySeries) =>
  (series.veto ?? []).map((v) => v.map).toSorted((a, b) => a.localeCompare(b))

/** The steps our history named a map for, with the steps that both sides knew before each. */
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
