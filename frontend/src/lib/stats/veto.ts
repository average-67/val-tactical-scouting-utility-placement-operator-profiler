import { VetoAction, VetoWho } from '@/api/generated'

export function stepLabel(action: VetoAction, who: VetoWho): string {
  if (action === VetoAction.decider) return 'Decider'
  return `${who === VetoWho.team ? 'Your' : 'Their'} ${action}`
}
