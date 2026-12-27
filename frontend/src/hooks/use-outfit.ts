import { type Outfit, seasonal } from '@/lib/app/hats'
import { forPage, forPick } from '@/lib/game/outfit'
import { useHeadPick } from './use-head-pick'
import { useTab } from './use-teams'

/** The snowman comes as what is picked on the page, else in something for the page. */
export function useOutfit(): Outfit {
  const picked = useHeadPick()
  const page = useTab()
  return forPick(picked) ?? seasonal(forPage(page))
}
