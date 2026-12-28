import { DEFAULT, type Outfit } from '@/lib/app/hats'
import { forPick } from '@/lib/game/outfit'
import { useHeadPick } from './use-head-pick'

/** The snowman comes as what is picked on the page, else in one look for the whole visit. */
export const useOutfit = (): Outfit => forPick(useHeadPick()) ?? DEFAULT
