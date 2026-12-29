import { Check } from 'lucide-react'
import { useState } from 'react'
import { Tip } from '@/components/shared/hint'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { type Choice, type Field, FieldChip } from './filter-panel'

const count = (c: Choice) =>
  c.note ? (
    <span className={cn('xn', c.wait && 'invisible')}>{c.note}</span>
  ) : c.count === undefined ? null : (
    <span className="xn">{c.count}</span>
  )
type ChipStyle = (on: boolean, off?: boolean) => string
type PickProps = {
  c: Choice
  on: boolean
  onPick: () => void
  describedBy?: string
  solo?: boolean
}
type SelectOption = Pick<Choice, 'value' | 'label' | 'note'>

type ReasonsProps = { id: string; choices: Choice[] }

function Reasons({ id, choices }: ReasonsProps) {
  const why = new Map<string, string[]>()
  choices
    .filter((c) => c.off)
    .forEach((c) => why.set(c.off!, [...(why.get(c.off!) ?? []), c.label]))
  if (why.size === 0) return null
  return (
    <p id={id} className="sr-only">
      {[...why]
        .map(([text, labels]) =>
          why.size === 1 && labels.length === choices.length
            ? text
            : `${labels.join(', ')}: ${text}`,
        )
        .join('. ')}
    </p>
  )
}

function Pick({
  c,
  on,
  onPick,
  describedBy,
  solo,
  chipStyle,
}: PickProps & { chipStyle: ChipStyle }) {
  const chip = {
    'aria-disabled': !!c.off,
    ...(c.off && describedBy ? { 'aria-describedby': describedBy } : {}),
    onClick: () => !c.off && onPick(),
    className: cn(chipStyle(on, !!c.off), on && 'chip-in'),
    children: (
      <>
        {c.icon}
        {c.label}
        {count(c)}
      </>
    ),
  }
  return (
    <Tip tip={c.off ?? c.hint}>
      {solo ? <Toggle pressed={on} {...chip} /> : <ToggleGroupItem value={c.value} {...chip} />}
    </Tip>
  )
}

type SegmentedProps = {
  f: Field
  id: string
  labelledBy?: string
  chipStyle: ChipStyle
}

export function Segmented({ f, id, labelledBy, chipStyle }: SegmentedProps) {
  return (
    <ToggleGroup
      value={f.values.length === 0 ? [''] : f.values}
      aria-label={labelledBy ? undefined : f.label}
      aria-labelledby={labelledBy}
      className="flex flex-wrap items-center gap-2"
    >
      {!f.required && !f.multi && (
        <Pick
          c={{ value: '', label: f.any }}
          on={f.values.length === 0}
          onPick={() => f.onChange([])}
          chipStyle={chipStyle}
        />
      )}
      {f.choices.map((c) => (
        <Pick
          key={c.value}
          c={c.count === undefined ? c : { ...c, note: undefined }}
          on={f.values.includes(c.value)}
          describedBy={`${id}-why`}
          onPick={() => f.onChange(toggled(f, c.value))}
          chipStyle={chipStyle}
        />
      ))}
      {!f.choices.some((c) => c.wait) && <Reasons id={`${id}-why`} choices={f.choices} />}
    </ToggleGroup>
  )
}

const toggled = (f: Field, v: string) => {
  const has = f.values.includes(v)
  if (f.multi) return has ? f.values.filter((x) => x !== v) : [...f.values, v]
  return has && !f.required ? [] : [v]
}

const SHORT = 6 // choices a list shows without a search field
type OptionsProps = { f: Field; done: () => void }

export function Options({ f, done }: OptionsProps) {
  const [q, setQ] = useState('')
  const shown = f.choices.filter((c) => c.label.toLowerCase().includes(q.trim().toLowerCase()))
  const toggle = (c: Choice) => {
    if (c.off) return
    f.onChange(toggled(f, c.value))
    if (!f.multi) done()
  }
  const any = () => {
    f.onChange([])
    if (!f.multi) done()
  }
  const search = `Search ${f.label.toLowerCase()}`
  const long = f.choices.length > SHORT
  return (
    <Command
      shouldFilter={false}
      label={long ? search : f.label}
      // without the search field the list itself takes the arrow keys
      ref={(el) => void (!long && el?.focus())}
      className="outline-none"
    >
      {long && (
        <CommandInput
          autoFocus
          spellCheck={false}
          value={q}
          onValueChange={setQ}
          placeholder={search}
        />
      )}
      <CommandList
        label={f.label}
        aria-multiselectable={f.multi}
        className={cn(long && 'mt-2 pr-2')}
      >
        {!f.required && !q.trim() && (
          <CommandItem
            aria-checked={f.values.length === 0}
            onSelect={any}
            className="text-muted-foreground"
          >
            <span className="w-4">{f.values.length === 0 && <Check className="size-3.5" />}</span>
            {f.any}
          </CommandItem>
        )}
        {shown.map((c) => (
          <CommandItem
            key={c.value}
            value={c.value}
            disabled={!!c.off}
            aria-checked={f.values.includes(c.value)}
            onSelect={() => toggle(c)}
          >
            <span className="w-4 shrink-0">
              {f.values.includes(c.value) && <Check className="size-3.5 text-brand" />}
            </span>
            {c.icon}
            <span className="min-w-0 flex-1">
              <span className="block truncate">{c.label}</span>
              {c.off && <span className="block text-caption text-faint">{c.off}</span>}
            </span>
            {count(c)}
          </CommandItem>
        ))}
        <CommandEmpty>Nothing matches "{q}".</CommandEmpty>
      </CommandList>
    </Command>
  )
}

export type SelectProps = {
  label: string
  value: string
  options: SelectOption[]
  onChange: (v: string) => void
  required?: boolean
  disabled?: boolean
  /** the text of the button while nothing is picked */
  idle?: string
}

/** The filter button for a choice inside a block. */
export const Select = ({
  label,
  value,
  options,
  onChange,
  required,
  disabled,
  idle,
}: SelectProps) => (
  <FieldChip
    f={{
      key: label,
      label,
      any: idle ?? 'All',
      required,
      disabled,
      choices: options,
      values: value ? [value] : [],
      onChange: (v) => onChange(v[0] ?? ''),
    }}
    idle={idle}
  />
)
