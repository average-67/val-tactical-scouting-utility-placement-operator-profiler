import { DEFAULT, type Outfit } from '@/lib/app/hats'
import { forPick } from '@/lib/game/outfit'
import { useHeadPick } from './use-head-pick'

export const useOutfit = (): Outfit => forPick(useHeadPick()) ?? DEFAULT
