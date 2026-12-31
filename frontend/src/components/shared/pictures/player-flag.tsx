import { Tip } from '@/components/shared/tips/hint'
import { countryName, flagOf } from '@/lib/game/flags'
import { useCountry } from '@/hooks/address/use-place'

type PlayerFlagProps = {
  handle?: string | null
  className?: string
}

export function PlayerFlag({ handle, className = '' }: PlayerFlagProps) {
  const code = useCountry(handle)
  return code ? (
    <Flag src={flagOf(code)} name={countryName(code)} className={`mr-1.5 ${className}`} />
  ) : null
}

type FlagProps = {
  src: string
  name?: string
  className?: string
}

export function Flag({ src, name = '', className = '' }: FlagProps) {
  return (
    <Tip tip={name ? { title: name, quiet: true } : undefined}>
      <img
        src={src}
        alt={name}
        onError={(e) => {
          e.currentTarget.hidden = true
        }}
        width={16}
        height={12}
        className={`inline-block h-3 w-4 max-w-none rounded-[2px] object-cover align-baseline ${className}`}
      />
    </Tip>
  )
}
