import type { ReactNode } from 'react'
import { LineBar } from '@/components/shared/charts/bars'
import { GoPicture } from '@/components/shared/layout/go'
import { tipOn } from '@/lib/app/tips/tips'
import type { Go } from '@/lib/nav/go'
import type { TipData } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

type SignaturePick = { name: string; icon: ReactNode; go?: Go; tip?: TipData }

type SignatureProps = { label: string; picks: SignaturePick[] }

export const Signature = ({ label, picks }: SignatureProps) => (
  <span className="mt-1 inline-flex flex-wrap items-center gap-2 align-middle">
    {label}
    {picks.map(({ name, icon, go, tip }) => (
      <span key={name} className="flex" {...tipOn(tip)}>
        <GoPicture
          go={go}
          label={name}
          className="lift rounded-sm shadow-none! ring-1 ring-brand/70 hover:shadow-(--shadow-2)!"
        >
          {icon}
        </GoPicture>
      </span>
    ))}
  </span>
)

type AheadBarProps = {
  label: ReactNode
  part: number
  line: number
  note: ReactNode
  value: ReactNode
  behind?: boolean
}

export const AheadBar = ({ label, part, line, note, value, behind }: AheadBarProps) => (
  <div className="mb-3 grid w-full max-w-80 gap-1.5 text-label font-medium">
    {label}
    <LineBar part={part} line={line} />
    <span className="flex items-baseline justify-between gap-3 text-caption text-muted-foreground">
      <span>{note}</span>
      <span
        className={cn('text-label whitespace-nowrap', behind ? 'text-negative' : 'text-positive')}
      >
        {value}
      </span>
    </span>
  </div>
)
