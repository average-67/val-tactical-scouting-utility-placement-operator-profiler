import { DEFAULT, type Outfit } from '@/lib/app/winter/hats'
import { forPick } from '@/lib/game/outfit'
import { useHeadPick } from '@/hooks/address/use-head-pick'

export const useOutfit = (): Outfit => forPick(useHeadPick()) ?? DEFAULT
