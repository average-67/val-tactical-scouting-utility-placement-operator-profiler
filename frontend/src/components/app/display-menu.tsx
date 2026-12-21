import { type LucideIcon, Moon, SlidersHorizontal, Snowflake, Sun, Waves } from 'lucide-react'
import { Popover } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { LEVEL, useBackgroundEffects, useTheme } from '@/lib/app/theme'
import { cn } from '@/lib/utils'

type EffectProps = {
  icon: LucideIcon
  name: string
  on: boolean
  level: number
  onToggle: () => void
  onLevel: (level: number) => void
}

function Effect({ icon: Icon, name, on, level, onToggle, onLevel }: EffectProps) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-label">
          <Icon aria-hidden className="size-4 text-muted-foreground" />
          {name}
        </span>
        <Button
          aria-label={`${name}: ${on ? 'on' : 'off'}`}
          aria-pressed={on}
          variant="ghost"
          size="touch"
          className={cn('min-h-8 w-12 justify-center', PRESSED)}
          onClick={onToggle}
        >
          {on ? 'On' : 'Off'}
        </Button>
      </div>
      <Slider
        label={`${name} speed`}
        min={LEVEL.min}
        max={LEVEL.max}
        step={LEVEL.step}
        value={[level]}
        disabled={!on}
        onValueChange={([next]) => onLevel(next)}
      />
    </div>
  )
}

const PRESSED = 'text-muted-foreground aria-pressed:bg-accent-tint aria-pressed:text-foreground'

const THEMES = [
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'light', label: 'Light', icon: Sun },
] as const

export function DisplayMenu({ compact }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme()
  const { waves, wavesLevel, snow, snowLevel, setEffects } = useBackgroundEffects()
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button
          aria-label={compact ? 'Display settings' : undefined}
          variant="ghost"
          size={compact ? 'icon' : 'touch'}
          className={cn(
            'text-muted-foreground hover:text-foreground',
            compact ? 'size-11' : 'min-h-9 gap-2 px-2',
          )}
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          {!compact && 'Display'}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side={compact ? 'bottom' : 'top'}
          align={compact ? 'end' : 'start'}
          sideOffset={8}
          className="z-50 grid w-64 gap-4 rounded-lg border border-border bg-popover p-4 text-popover-foreground shadow-(--shadow-float)"
        >
          <div role="group" aria-label="Theme" className="grid grid-cols-2 gap-1">
            {THEMES.map(({ value, label, icon: Icon }) => (
              <Button
                key={value}
                aria-pressed={theme === value}
                variant="ghost"
                size="touch"
                className={cn('min-h-9 justify-center gap-2', PRESSED)}
                onClick={() => setTheme(value)}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Button>
            ))}
          </div>
          <Effect
            icon={Waves}
            name="Waves"
            on={waves}
            level={wavesLevel}
            onToggle={() => setEffects({ waves: !waves })}
            onLevel={(next) => setEffects({ wavesLevel: next })}
          />
          <Effect
            icon={Snowflake}
            name="Snow"
            on={snow}
            level={snowLevel}
            onToggle={() => setEffects({ snow: !snow })}
            onLevel={(next) => setEffects({ snowLevel: next })}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
