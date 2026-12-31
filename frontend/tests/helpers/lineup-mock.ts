import { useLinks } from '@/hooks/address/use-links'

export const everyone = {
  useLineup: (of?: string) => ({ lineup: [], player: useLinks(of).player }),
}
