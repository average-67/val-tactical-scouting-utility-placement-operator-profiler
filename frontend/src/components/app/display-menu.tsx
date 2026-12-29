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
import { Seg } from '@/components/shared/layout'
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

const choice = (name: string, look: ReactNode) => (
  <span data-tip={name} className="grid min-w-5 place-items-center">
    <span aria-hidden>{look}</span>
    <span className="sr-only">{name}</span>
  </span>
)

const themeIcon = (Icon: LucideIcon) => <Icon className="size-4" />

const THEMES: [ThemeMode, ReactNode][] = [
  ['system', choice('Like my system', themeIcon(Monitor))],
  ['dark', choice('Dark', themeIcon(Moon))],
  ['light', choice('Light', themeIcon(Sun))],
]

const SIZES: [TextSize, ReactNode][] = [
  ['normal', choice('Normal text', <span className="text-caption">A</span>)],
  ['large', choice('Large text', <span className="text-section">A</span>)],
  ['larger', choice('Larger text', <span className="text-lg">A</span>)],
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
            className={`nav-item flex w-full items-center gap-2 overflow-hidden rounded-md px-3 py-[9px] max-lg:min-h-11 font-label font-medium text-muted-foreground hover:text-foreground data-[state=open]:bg-accent-tint data-[state=open]:text-foreground`}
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
          className="z-50 grid w-60 gap-2 max-md:gap-3 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-(--shadow-float)"
        >
          <Seg
            label="Theme"
            value={mode}
            options={THEMES}
            onChange={(next) => fade(() => setTheme(next))}
          />
          <Seg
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
          {!still && (waves || snow) && (
            <div className="grid gap-1 px-1 text-label text-muted-foreground">
              <span aria-hidden>Animation speed</span>
              <Slider
                label="Animation speed"
                className="max-md:data-[orientation=horizontal]:h-11"
                min={LEVEL.min}
                max={LEVEL.max}
                step={LEVEL.step}
                value={[wavesLevel]}
                onValueChange={([next]) => setEffects({ wavesLevel: next, snowLevel: next })}
              />
            </div>
          )}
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
