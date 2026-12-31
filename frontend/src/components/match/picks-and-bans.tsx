import { Note } from '@/components/shared/layout/block'
import { VetoSteps } from '@/components/veto/veto-steps'
import type { MatchPartProps } from './part'

export const PicksAndBans = ({ s, team }: MatchPartProps) =>
  s.veto.length === 0 ? (
    <Note>The picks and bans of this match are not in the data.</Note>
  ) : (
    <VetoSteps
      turns={s.veto.map(({ kind, ...step }) => ({ ...step, action: kind }))}
      team={team}
      opponent={s.opponent}
      links
    />
  )
