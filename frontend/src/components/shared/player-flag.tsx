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
        className={`inline-block h-3 w-4 max-w-none rounded-[2px] object-cover align-baseline ${className}`}
      />
    </Tip>
  )
}

export function PlayerRegion({ handle }: { handle?: string | null }) {
  const { region } = usePlace(handle)
  return region ? (
    <span className="ml-1.5 font-sans text-label font-normal tracking-normal text-muted-foreground">
      {region}
    </span>
  ) : null
}
