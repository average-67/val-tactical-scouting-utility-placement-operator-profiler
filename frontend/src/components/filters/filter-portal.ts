import { createContext } from 'react'
import { cn } from '@/lib/utils'

export const Portal = createContext<HTMLElement | undefined>(undefined)

export const chip = (on: boolean, off?: boolean) =>
  cn(
    'dot-in inline-flex min-h-8 min-w-8 items-center justify-center gap-1.5 rounded-chip border px-2 py-1 font-label text-label font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    on
      ? 'border-brand bg-accent-tint font-medium text-foreground'
      : 'border-input text-muted-foreground [--dot-fill:transparent] hover:border-brand hover:bg-accent-tint hover:text-foreground',
    off &&
      'cursor-not-allowed opacity-45 hover:border-input hover:bg-transparent hover:text-muted-foreground',
  )
