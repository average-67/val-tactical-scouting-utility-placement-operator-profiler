import { countryName, playerCountry } from '@/lib/game/flags'

export function PlayerFlag({
  handle,
  className = '',
}: {
  handle?: string | null
  className?: string
}) {
  const code = playerCountry(handle)
  return code ? <CountryFlag code={code} className={`mr-1.5 ${className}`} /> : null
}

export function CountryFlag({
  code,
  named = false,
  className = '',
}: {
  code: string
  named?: boolean
  className?: string
}) {
  const name = countryName(code)
  return (
    <img
      src={`/flags/${code}.svg`}
      alt={named ? '' : name}
      title={named ? undefined : name}
      width={16}
      height={12}
      className={`inline-block h-3 w-4 rounded-[2px] align-baseline ${className}`}
    />
  )
}
