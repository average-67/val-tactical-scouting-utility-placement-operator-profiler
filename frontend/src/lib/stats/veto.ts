import { VetoAction } from '@/api/generated'

export function stepLabel(action: VetoAction, who: string): string {
  if (action === VetoAction.decider) return 'Decider'
  return `${who} ${action}`
}
