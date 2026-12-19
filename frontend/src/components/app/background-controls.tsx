import { type LucideIcon, Snowflake, Waves } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { LEVEL, useBackgroundEffects } from '@/lib/app/theme'

type EffectControlProps = {
  icon: LucideIcon
  name: string
  amount: string
  on: boolean
  level: number
  onToggle: () => void
  onLevel: (level: number) => void
  inline?: boolean
}

function EffectControl({
  icon: Icon,
  name,
  amount,
  on,
  level,
  onToggle,
  onLevel,
  inline,
}: EffectControlProps) {
  const button = (
    <Button
      aria-label={`Turn ${on ? 'off' : 'on'} ${name.toLowerCase()}`}
      aria-pressed={on}
      variant="ghost"
      size="icon"
      className="shrink-0 text-muted-foreground hover:text-foreground aria-pressed:text-foreground"
      onClick={onToggle}
    >
      <Icon className={on ? 'size-4' : 'size-4 opacity-50'} />
    </Button>
  )
  const slider = (
    <Slider
      label={amount}
      min={LEVEL.min}
      max={LEVEL.max}
      step={LEVEL.step}
      value={[level]}
      onValueChange={([next]) => onLevel(next)}
    />
  )
  const reading = (
    <div className="flex items-baseline justify-between gap-2 text-label">
      <span>{name}</span>
      <span className="xn text-muted-foreground">{level}%</span>
    </div>
  )
  if (inline) {
    return (
      <div className="flex items-center gap-3">
        {button}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {reading}
          {slider}
        </div>
      </div>
    )
  }
  return (
    <div className="group">
      <div className="invisible absolute inset-x-0 bottom-full z-20 pb-2 opacity-0 transition-[opacity,translate,visibility] duration-200 ease-out group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 motion-safe:translate-y-1 motion-reduce:transition-none">
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-popover p-3 shadow-(--shadow-float)">
          {reading}
          {slider}
        </div>
      </div>
      {button}
    </div>
  )
}

export function BackgroundControls({ inline }: { inline?: boolean }) {
  const { waves, wavesLevel, snow, snowLevel, setEffects } = useBackgroundEffects()
  return (
    <>
      <EffectControl
        icon={Waves}
        name="Waves"
        amount="Wave strength"
        on={waves}
        level={wavesLevel}
        onToggle={() => setEffects({ waves: !waves })}
        onLevel={(next) => setEffects({ wavesLevel: next })}
        inline={inline}
      />
      <EffectControl
        icon={Snowflake}
        name="Snow"
        amount="Snow amount"
        on={snow}
        level={snowLevel}
        onToggle={() => setEffects({ snow: !snow })}
        onLevel={(next) => setEffects({ snowLevel: next })}
        inline={inline}
      />
    </>
  )
}
