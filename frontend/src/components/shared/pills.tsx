import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

type PillsProps<T extends string> = {
  value: T
  options: readonly (readonly [T, string])[]
  onPick: (value: T) => void
}

export const Pills = <T extends string>({ value, options, onPick }: PillsProps<T>) => (
  <ToggleGroup
    value={[value]}
    aria-label="Show"
    className="flex flex-wrap gap-2 max-sm:mt-4 sm:ml-auto"
  >
    {options.map(([key, label]) => (
      <ToggleGroupItem
        key={key}
        value={key}
        onClick={() => onPick(key)}
        className={cn(
          'relative h-7 rounded-full px-2.5 text-label font-semibold after:absolute after:-inset-1 max-sm:after:-inset-y-2 focus-visible:outline-2 focus-visible:outline-ring',
          value === key
            ? 'bg-accent-tint text-accent-text'
            : 'bg-foreground/5 text-muted-foreground hover:bg-accent-tint hover:text-foreground',
        )}
      >
        {label}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
)
