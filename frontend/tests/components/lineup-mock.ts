import { useLinks } from '@/hooks/use-links'

export const everyone = {
  useLineup: (of?: string) => ({ lineup: [], player: useLinks(of).player }),
}
