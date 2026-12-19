import { Tip } from '@/components/shared/hint'
import { countryName, playerCountry } from '@/lib/game/flags'

export function PlayerFlag({
  handle,
  className = '',
}: {
  handle?: string | null
  className?: string
}) {
  const code = playerCountry(handle)
  return code ? (
    <Flag src={`/flags/${code}.svg`} name={countryName(code)} className={`mr-1.5 ${className}`} />
  ) : null
}

export function Flag({
  src,
  name = '',
  className = '',
}: {
  src: string
  name?: string
  className?: string
}) {
  return (
    <Tip tip={name}>
      <img
        src={src}
        alt={name}
        onError={(e) => {
          e.currentTarget.hidden = true
        }}
        width={16}
        height={12}
        className={`inline-block h-3 w-4 rounded-[2px] object-cover align-baseline ${className}`}
      />
    </Tip>
  )
}
