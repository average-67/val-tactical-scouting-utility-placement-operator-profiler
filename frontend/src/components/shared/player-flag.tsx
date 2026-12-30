import { Tip } from '@/components/shared/hint'
import { countryName } from '@/lib/game/flags'
import { usePlace } from '@/hooks/use-place'

type PlayerFlagProps = {
  handle?: string | null
  className?: string
}

export function PlayerFlag({ handle, className = '' }: PlayerFlagProps) {
  const { country: code, region } = usePlace(handle)
  return code ? (
    <Flag
      src={`/flags/${code}.svg`}
      name={
        region && region !== countryName(code)
          ? `${countryName(code)}, ${region}`
          : countryName(code)
      }
      className={`mr-1.5 ${className}`}
    />
  ) : null
}

type FlagProps = {
  src: string
  name?: string
  className?: string
}

export function Flag({ src, name = '', className = '' }: FlagProps) {
  const picture = <img src={src} alt="" className="h-3 w-4 rounded-[2px] object-cover" />
  return (
    <Tip tip={name ? { title: name, picture, quiet: true } : undefined}>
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
