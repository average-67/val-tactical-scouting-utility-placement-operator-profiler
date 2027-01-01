import type { FiltersOut, WindowGames } from '@/api/generated'
import { APP } from '@/lib/game/app'
import { windowLabel } from '@/lib/nav/window'

const choices = (rows: WindowGames[] = [], name = (v: string) => v) =>
  rows.map((x) => ({
    value: x.value,
    label: name(x.value),
    count: x.games,
    hint: x.detail === 0 ? APP.resultsOnly : undefined,
  }))

export const windowChoices = (every?: FiltersOut, chosen = every) => ({
  seasons: choices(every?.seasons),
  events: choices(every?.events, windowLabel),
  patches: choices(chosen?.patches),
})
