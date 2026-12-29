import type { LinkProps } from '@tanstack/react-router'
import type { MouseEvent } from 'react'

export type Go = LinkProps & { onClick?: (e: MouseEvent) => void }

export const staysInTab = (e: MouseEvent) => !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)
