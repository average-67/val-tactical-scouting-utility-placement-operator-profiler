import {
  Check,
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
import type { ReactNode } from 'react'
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
import { stillMotion } from '@/lib/app/motion'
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
              'grid h-7 min-w-8 place-items-center rounded px-1.5 text-muted-foreground max-md:h-11 max-md:min-w-11 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent-tint aria-pressed:text-foreground',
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

type SwitchProps = {
  icon: LucideIcon
  label: string
  on: boolean
  onToggle: () => void
  children?: ReactNode
}

function Switch({ icon: Icon, label, on, onToggle, children }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className="group flex w-full items-center gap-2 rounded-md px-1 py-1.5 max-md:min-h-11 text-left text-label text-muted-foreground hover:bg-accent-tint hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-checked:text-foreground"
    >
      <Icon
        aria-hidden
        className="size-4 transition-[color,scale] duration-200 group-active:scale-90 group-aria-checked:text-brand"
      />
      <span className="flex-1">{label}</span>
      {children}
      <span className="relative h-[18px] w-8 shrink-0 rounded-full bg-track transition-colors duration-200 group-aria-checked:bg-brand">
        <span className="absolute top-0.5 left-0.5 grid size-3.5 place-items-center rounded-full bg-foreground shadow-sm transition-[translate,width] duration-300 ease-[cubic-bezier(.3,1.5,.5,1)] group-active:w-[18px] group-aria-checked:translate-x-3.5 group-aria-checked:group-active:-translate-x-0 group-aria-checked:bg-primary-foreground">
          <Check
            aria-hidden
            strokeWidth={3.5}
            className="size-2.5 scale-0 text-brand transition-transform duration-200 group-aria-checked:scale-100"
          />
        </span>
      </span>
    </button>
  )
}

const fade = (change: () => void) =>
  'startViewTransition' in document && !stillMotion()
    ? document.startViewTransition(change)
    : change()

const resize = (change: () => void) =>
  'ViewTransitionTypeSet' in window && !stillMotion()
    ? document.startViewTransition({ update: change, types: ['text-size'] })
    : change()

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

export function DisplayMenu({ compact, rail }: { compact?: boolean; rail?: boolean }) {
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
            aria-label={rail ? 'Display settings' : undefined}
            className={`nav-item flex w-full items-center gap-2 overflow-hidden rounded-md px-3 py-[9px] font-label font-medium text-muted-foreground hover:text-foreground data-[state=open]:bg-accent-tint data-[state=open]:text-foreground`}
          >
            <SlidersHorizontal aria-hidden className="size-4 shrink-0" />
            <span className="rail-fade whitespace-nowrap">Display</span>
          </button>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="Display settings"
          side={compact ? 'bottom' : 'right'}
          align="end"
          sideOffset={compact ? 8 : rail ? 22 : 28}
          collisionPadding={12}
          className="z-50 grid w-60 gap-2 max-md:gap-1 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-(--shadow-float)"
        >
          <Segment
            label="Theme"
            value={mode}
            options={THEMES}
            onChange={(next) => fade(() => setTheme(next))}
          />
          <Segment
            label="Text size"
            value={size}
            options={SIZES}
            onChange={(next) => resize(() => setAccess({ size: next }))}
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
            className="max-md:data-[orientation=horizontal]:h-11"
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
            onToggle={() => fade(() => setAccess({ contrast: !contrast }))}
          />
          <Switch
            icon={Eye}
            label="Colour-blind colours"
            on={safe}
            onToggle={() => fade(() => setAccess({ safe: !safe }))}
          >
            <span aria-hidden className="flex gap-0.5">
              <span className="size-2.5 rounded-sm bg-side-1 transition-colors" />
              <span className="size-2.5 rounded-sm bg-side-2 transition-colors" />
            </span>
          </Switch>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
