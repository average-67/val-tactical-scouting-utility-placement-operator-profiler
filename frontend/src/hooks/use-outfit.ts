import { DEFAULT, type Outfit } from '@/lib/app/hats'
import { forPick } from '@/lib/game/outfit'
import { useHeadPick } from './use-head-pick'
import { useNotice } from './use-notice'

/** The snowman comes as what was last hovered, else as what is picked on the page, else in one look for the whole visit. */
export function useOutfit(): Outfit {
  const picked = forPick(useHeadPick())
  return useNotice((s) => s.wear) ?? picked ?? DEFAULT
}
