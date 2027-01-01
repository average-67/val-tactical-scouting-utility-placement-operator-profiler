import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Go } from '@/lib/nav/go'
import { cn } from '@/lib/utils'

const EXACT = { exact: true }

type GoLinkProps = {
  go?: Go
  whole?: boolean
  label?: string
  className?: string
  children: ReactNode
}

export function GoLink({ go, whole, label, className, children }: GoLinkProps) {
  if (!go) return className ? <span className={className}>{children}</span> : children
  return (
    <Link
      {...go}
      activeOptions={EXACT}
      aria-label={label}
      className={cn('go', whole && 'go-whole', className)}
    >
      {children}
    </Link>
  )
}

type GoPictureProps = Omit<GoLinkProps, 'label'> & { label: string }

export function GoPicture({ go, whole, label, className, children }: GoPictureProps) {
  if (!go) return children
  return (
    <Link
      {...go}
      activeOptions={EXACT}
      aria-label={label}
      className={cn('go-picture', whole && 'go-whole', className)}
    >
      {children}
    </Link>
  )
}

export const GoSign = () => (
  <span aria-hidden className="whitespace-nowrap">
    &nbsp;
    <ChevronRight className="inline size-4 align-[-0.1875rem] text-muted-foreground" />
  </span>
)
