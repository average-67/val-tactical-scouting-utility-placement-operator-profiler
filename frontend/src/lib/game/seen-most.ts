import { ABILITIES, AGENTS } from '@/lib/game/val-assets'
import { agentKey } from '@/lib/text/format'

export type SeenSubject =
  | { kind: 'weapon'; name: 'operator' }
  | { kind: 'ability'; name: string }
  | { kind: 'agent'; name: string }

// What a "seen most" label names, by exact catalog name; free text elsewhere gets no icon.
// shortcut: parses the backend's label wording, replace with a `subject` field from the API.
export function seenSubject(label: string): SeenSubject | undefined {
  if (label.startsWith('Operator held on ')) return { kind: 'weapon', name: 'operator' }
  const m = /^Setup: (\S+) (\S+) at /.exec(label)
  if (!m) return undefined
  if (ABILITIES.has(m[2])) return { kind: 'ability', name: m[2] }
  if (AGENTS.has(agentKey(m[1]))) return { kind: 'agent', name: m[1] }
  return undefined
}
