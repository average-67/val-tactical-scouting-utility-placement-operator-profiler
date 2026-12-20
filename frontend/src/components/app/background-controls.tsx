import { type LucideIcon, Snowflake, Waves } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { LEVEL, useBackgroundEffects } from '@/lib/app/theme'

type EffectControlProps = {
  icon: LucideIcon
  name: string
  sliderLabel: string
  on: boolean
  level: number
  onToggle: () => void
  onLevel: (level: number) => void
  inline?: boolean
}

function EffectControl({
  icon: Icon,
  name,
  sliderLabel,
  on,
  level,
  onToggle,
  onLevel,
  inline,
}: EffectControlProps) {
  const slider = (
    <Slider
      label={sliderLabel}
      orientation="vertical"
      min={LEVEL.min}
      max={LEVEL.max}
      step={LEVEL.step}
      value={[level]}
      onValueChange={([next]) => onLevel(next)}
    />
  )
  const toggle = (
    <Button
      aria-label={`Turn ${on ? 'off' : 'on'} ${name}`}
      aria-pressed={on}
      variant="ghost"
      size="icon"
      className="text-muted-foreground hover:text-foreground aria-pressed:text-foreground"
      onClick={onToggle}
    >
      <Icon className={on ? 'size-4' : 'size-4 opacity-50'} />
    </Button>
  )
  return inline ? (
    <div className="flex flex-col items-center gap-2">
      <div className="h-16">{slider}</div>
      {toggle}
    </div>
  ) : (
    <div className="group relative">
      {toggle}
      <div className="invisible absolute bottom-full left-1/2 z-20 -translate-x-1/2 pb-1.5 opacity-0 transition-[opacity,translate,visibility] duration-200 ease-out group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 motion-safe:translate-y-1 motion-reduce:transition-none">
        <div className="h-20 rounded-lg border border-border bg-popover px-1.5 py-2.5 shadow-(--shadow-float)">
          {slider}
        </div>
      </div>
    </div>
  )
}

export function BackgroundControls({ inline }: { inline?: boolean }) {
  const { waves, wavesLevel, snow, snowLevel, setEffects } = useBackgroundEffects()
  return (
    <>
      <EffectControl
        icon={Waves}
        name="waves"
        sliderLabel="Wave speed"
        on={waves}
        level={wavesLevel}
        onToggle={() => setEffects({ waves: !waves })}
        onLevel={(next) => setEffects({ wavesLevel: next })}
        inline={inline}
      />
      <EffectControl
        icon={Snowflake}
        name="snow"
        sliderLabel="Snow speed"
        on={snow}
        level={snowLevel}
        onToggle={() => setEffects({ snow: !snow })}
        onLevel={(next) => setEffects({ snowLevel: next })}
        inline={inline}
      />
    </>
  )
}
