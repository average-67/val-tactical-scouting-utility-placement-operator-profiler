import { useState } from 'react'
import {
  type Draft,
  type Template,
  loadTemplates,
  saveTemplates,
  withoutBadges,
} from '@/lib/report/report-store'

type Params = {
  game: string
  draft: Draft
  update: (f: (d: Draft) => Draft) => void
  say: (s: string) => void
  keep: (ok: boolean) => void
  order: (g: 'cover' | 'later') => string[]
}

export function useTemplates({ game, draft, update, say, keep, order }: Params) {
  const [templates, setTemplates] = useState(() => loadTemplates(game))
  const [name, setName] = useState('')
  const [undo, setUndo] = useState<{ name: string; before: Draft; after: Draft }>()
  const keepTemplates = (next: Template[]) => {
    setTemplates(next)
    keep(saveTemplates(game, next))
  }
  const apply = (t: Template) => {
    let after = draft
    update((d) => (after = { ...d, ...withoutBadges(t.layout) }))
    setUndo({ name: t.name, before: draft, after })
    say(`Template ${t.name} applied. Undo puts your report back.`)
  }
  const save = () => {
    const n = name.trim() || `Template ${templates.length + 1}`
    const layout = withoutBadges({
      cover: order('cover'),
      later: order('later'),
      hidden: draft.hidden,
      off: draft.off,
      own: draft.own,
      order: draft.order,
    })
    keepTemplates([...templates.filter((t) => t.name !== n), { name: n, layout }])
    setName('')
  }
  const remove = (t: Template) => keepTemplates(templates.filter((x) => x.name !== t.name))
  const undoApply = () => {
    if (!undo) return
    update(() => undo.before)
    say(`Template ${undo.name} undone.`)
    setUndo(undefined)
  }
  return {
    templates,
    name,
    setName,
    save,
    apply,
    remove,
    undoApply,
    applied: undo && undo.after === draft ? undo.name : undefined,
  }
}
