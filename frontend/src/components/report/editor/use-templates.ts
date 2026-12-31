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
  order: string[]
}

function freeName(templates: Template[]) {
  const taken = new Set(templates.map((t) => t.name))
  let n = 1
  while (taken.has(`Template ${n}`)) n++
  return `Template ${n}`
}

export function useTemplates({ game, draft, update, say, keep, order }: Params) {
  const [templates, setTemplates] = useState(() => loadTemplates(game))
  const [name, setName] = useState('')
  const keepTemplates = (next: Template[]) => {
    setTemplates(next)
    keep(saveTemplates(game, next))
  }
  const apply = (t: Template) => {
    update((d) => ({ ...d, ...withoutBadges(t.layout) }))
    say(`Template ${t.name} applied. Undo puts your report back.`)
  }
  const save = () => {
    const n = name.trim() || freeName(templates)
    const layout = withoutBadges({
      sections: order,
      size: draft.size,
      hidden: draft.hidden,
      off: draft.off,
      own: draft.own,
      order: draft.order,
    })
    keepTemplates([...templates.filter((t) => t.name !== n), { name: n, layout }])
    setName('')
  }
  const remove = (t: Template) => keepTemplates(templates.filter((x) => x.name !== t.name))
  return {
    templates,
    name,
    setName,
    save,
    apply,
    remove,
  }
}
