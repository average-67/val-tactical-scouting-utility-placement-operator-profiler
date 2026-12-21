import {
  Contrast,
  Eye,
  type LucideIcon,
  Monitor,
  Moon,
  Pause,
  SlidersHorizontal,
  Snowflake,
  Sun,
  Waves,
} from 'lucide-react'
import { Popover } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import {
  LEVEL,
  type TextSize,
  type ThemeMode,
  useAccess,
  useBackgroundEffects,
  useTheme,
} from '@/lib/app/theme'
import { cn } from '@/lib/utils'

type Option<T> = { value: T; name: string; icon?: LucideIcon; text?: string; size?: string }

function Segment<T extends string>(props: {
  label: string
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
}) {
  return (
    <div
      role="group"
      aria-label={props.label}
      className="flex items-center justify-between gap-3 text-label"
    >
      <span>{props.label}</span>
      <span className="flex gap-0.5 rounded-md bg-raised p-0.5">
        {props.options.map(({ value, name, icon: Icon, text, size }) => (
          <button
            key={value}
            type="button"
            aria-pressed={props.value === value}
            aria-label={name}
            title={name}
            onClick={() => props.onChange(value)}
            className={cn(
              'grid h-7 min-w-8 place-items-center rounded px-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent-tint aria-pressed:text-foreground',
              size,
            )}
          >
            {Icon ? <Icon aria-hidden className="size-4" /> : text}
          </button>
        ))}
      </span>
    </div>
  )
}

function Switch(props: { icon: LucideIcon; label: string; on: boolean; onToggle: () => void }) {
  const { icon: Icon, label, on, onToggle } = props
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className="group flex w-full items-center gap-2 rounded-md py-1.5 text-left text-label text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-checked:text-foreground"
    >
      <Icon aria-hidden className="size-4" />
      <span className="flex-1">{label}</span>
      <span className="relative h-4 w-7 rounded-full bg-track transition-colors group-aria-checked:bg-brand">
        <span className="absolute top-0.5 left-0.5 size-3 rounded-full bg-foreground transition-[translate] group-aria-checked:translate-x-3 group-aria-checked:bg-primary-foreground" />
      </span>
    </button>
  )
}

const THEMES: readonly Option<ThemeMode>[] = [
  { value: 'system', name: 'Like my system', icon: Monitor },
  { value: 'dark', name: 'Dark', icon: Moon },
  { value: 'light', name: 'Light', icon: Sun },
]

const SIZES: readonly Option<TextSize>[] = [
  { value: 'normal', name: 'Normal text', text: 'A', size: 'text-[length:calc(12px*var(--fs,1))]' },
  { value: 'large', name: 'Large text', text: 'A', size: 'text-[length:calc(15px*var(--fs,1))]' },
  { value: 'larger', name: 'Larger text', text: 'A', size: 'text-[length:calc(18px*var(--fs,1))]' },
]

export function DisplayMenu({ compact }: { compact?: boolean }) {
  const { mode, setTheme } = useTheme()
  const { waves, wavesLevel, snow, setEffects } = useBackgroundEffects()
  const { still, size, contrast, safe, setAccess } = useAccess()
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
          sideOffset={compact ? 8 : 28}
          collisionPadding={12}
          className="z-50 grid w-60 gap-2 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-(--shadow-float)"
        >
          <Segment label="Theme" value={mode} options={THEMES} onChange={setTheme} />
          <Segment
            label="Text size"
            value={size}
            options={SIZES}
            onChange={(next) => setAccess({ size: next })}
          />
          <div className="my-1 border-t border-dashed border-border" />
          <Switch
            icon={Waves}
            label="Waves"
            on={waves && !still}
            onToggle={() => (still ? setAccess({ still: false }) : setEffects({ waves: !waves }))}
          />
          <Switch
            icon={Snowflake}
            label="Snow"
            on={snow && !still}
            onToggle={() => (still ? setAccess({ still: false }) : setEffects({ snow: !snow }))}
          />
          <Slider
            label="Animation speed"
            min={LEVEL.min}
            max={LEVEL.max}
            step={LEVEL.step}
            value={[wavesLevel]}
            disabled={still || (!waves && !snow)}
            onValueChange={([next]) => setEffects({ wavesLevel: next, snowLevel: next })}
          />
          <div className="my-1 border-t border-dashed border-border" />
          <Switch
            icon={Pause}
            label="Reduce motion"
            on={still}
            onToggle={() => setAccess({ still: !still })}
          />
          <Switch
            icon={Contrast}
            label="More contrast"
            on={contrast}
            onToggle={() => setAccess({ contrast: !contrast })}
          />
          <Switch
            icon={Eye}
            label="Colour-blind colours"
            on={safe}
            onToggle={() => setAccess({ safe: !safe })}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
