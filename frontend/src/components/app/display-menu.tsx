import { type LucideIcon, Moon, SlidersHorizontal, Snowflake, Sun, Waves } from 'lucide-react'
import { Popover } from 'radix-ui'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { LEVEL, type TextSize, useAccess, useBackgroundEffects, useTheme } from '@/lib/app/theme'
import { cn } from '@/lib/utils'

const PRESSED = 'text-muted-foreground aria-pressed:bg-accent-tint aria-pressed:text-foreground'

type SwitchProps = { label: string; on: boolean; onToggle: () => void; icon?: LucideIcon }

function SwitchRow({ label, on, onToggle, icon: Icon }: SwitchProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-label">
        {Icon && <Icon aria-hidden className="size-4 text-muted-foreground" />}
        {label}
      </span>
      <Button
        role="switch"
        aria-checked={on}
        aria-label={label}
        variant="ghost"
        size="touch"
        className={cn('min-h-8 w-14 justify-center', on && 'bg-accent-tint text-foreground')}
        onClick={onToggle}
      >
        {on ? 'On' : 'Off'}
      </Button>
    </div>
  )
}

type SegmentProps<T extends string> = {
  label: string
  value: T
  options: readonly { value: T; label: string; icon?: LucideIcon }[]
  onChange: (value: T) => void
}

function Segment<T extends string>({ label, value, options, onChange }: SegmentProps<T>) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1">
      {options.map(({ value: v, label: text, icon: Icon }) => (
        <Button
          key={v}
          aria-pressed={value === v}
          variant="ghost"
          size="touch"
          className={cn('min-h-9 justify-center gap-2', PRESSED)}
          onClick={() => onChange(v)}
        >
          {Icon && <Icon aria-hidden className="size-4" />}
          {text}
        </Button>
      ))}
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3 border-t border-dashed border-border pt-4 first:border-0 first:pt-0">
      <h3 className="font-mono text-caption text-faint uppercase">{title}</h3>
      {children}
    </section>
  )
}

const THEMES = [
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'light', label: 'Light', icon: Sun },
] as const

const SIZES: readonly { value: TextSize; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
  { value: 'larger', label: 'Larger' },
]

type EffectProps = {
  icon: LucideIcon
  name: string
  on: boolean
  level: number
  still: boolean
  onToggle: () => void
  onLevel: (level: number) => void
}

function Effect({ icon, name, on, level, still, onToggle, onLevel }: EffectProps) {
  return (
    <div className="grid gap-2">
      <SwitchRow label={name} icon={icon} on={on && !still} onToggle={onToggle} />
      <Slider
        label={`${name} speed`}
        min={LEVEL.min}
        max={LEVEL.max}
        step={LEVEL.step}
        value={[level]}
        disabled={!on || still}
        onValueChange={([next]) => onLevel(next)}
      />
    </div>
  )
}

export function DisplayMenu({ compact }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme()
  const { waves, wavesLevel, snow, snowLevel, setEffects } = useBackgroundEffects()
  const { still, size, underline, setAccess } = useAccess()
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        {compact ? (
          <Button
            aria-label="Display settings"
            variant="ghost"
            size="icon"
            className="size-11 text-muted-foreground hover:text-foreground"
          >
            <SlidersHorizontal aria-hidden className="size-4" />
          </Button>
        ) : (
          <button
            type="button"
            className="nav-item flex w-full items-center gap-2 rounded-md px-2.5 py-[9px] font-label font-medium text-muted-foreground hover:text-foreground data-[state=open]:bg-accent-tint data-[state=open]:text-foreground"
          >
            <SlidersHorizontal aria-hidden className="size-4" />
            Display
          </button>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="Display settings"
          side={compact ? 'bottom' : 'right'}
          align="end"
          sideOffset={12}
          collisionPadding={12}
          className="z-50 grid max-h-[var(--radix-popover-content-available-height)] w-80 gap-4 overflow-y-auto rounded-lg border border-border bg-popover p-4 text-popover-foreground shadow-(--shadow-float)"
        >
          <Group title="Theme">
            <Segment label="Theme" value={theme} options={THEMES} onChange={setTheme} />
          </Group>
          <Group title="Background">
            <Effect
              icon={Waves}
              name="Waves"
              on={waves}
              level={wavesLevel}
              still={still}
              onToggle={() => setEffects({ waves: !waves })}
              onLevel={(next) => setEffects({ wavesLevel: next })}
            />
            <Effect
              icon={Snowflake}
              name="Snow"
              on={snow}
              level={snowLevel}
              still={still}
              onToggle={() => setEffects({ snow: !snow })}
              onLevel={(next) => setEffects({ snowLevel: next })}
            />
          </Group>
          <Group title="Accessibility">
            <div className="grid gap-2">
              <span className="text-label">Text size</span>
              <Segment
                label="Text size"
                value={size}
                options={SIZES}
                onChange={(next) => setAccess({ size: next })}
              />
            </div>
            <SwitchRow
              label="Reduce motion"
              on={still}
              onToggle={() => setAccess({ still: !still })}
            />
            <SwitchRow
              label="Underline links"
              on={underline}
              onToggle={() => setAccess({ underline: !underline })}
            />
          </Group>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
