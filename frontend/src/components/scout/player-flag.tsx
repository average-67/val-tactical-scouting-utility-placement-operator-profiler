import { countryName, playerCountry } from '@/lib/flags'

/** The flag of a player's country before their handle; nothing when unknown or hidden. */
export function PlayerFlag({ handle, className = '' }: { handle?: string | null; className?: string }) {
  const code = playerCountry(handle)
  if (!code) return null
  const name = countryName(code)
  return <img src={`/flags/${code}.svg`} alt={name} title={name} width={16} height={12} className={`mr-1.5 inline-block h-3 w-4 rounded-[2px] align-baseline ${className}`} />
}
