import { Link } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { useDataCut } from '@/hooks/use-data-cut'
import { Card } from '@/components/ui/card'
import { SECTION } from './product'

const code = (text: string) => <code className="font-mono text-foreground">{text}</code>

const link = (to: '/accuracy' | '/privacy' | '/terms', text: string) => (
  <Link to={to} className="text-accent-text hover:underline">
    {text}
  </Link>
)

function useQuestions(): { q: string; a: ReactNode }[] {
  const cut = useDataCut()
  return [
    {
      q: 'Where does the data come from?',
      a: <>Official pro matches recorded by GRID for the Cloud9 × JetBrains hackathon. {cut}</>,
    },
    {
      q: 'What does “12 of 21” mean?',
      a: 'It happened in 12 of the 21 games we have. A habit seen in 2 games is a hint; one seen in 15 of 20 is a pattern.',
    },
    {
      q: 'How do I know the lists hold up?',
      a: (
        <>
          We built each list from earlier matches and checked it against the matches that came
          after. The {link('/accuracy', 'Accuracy')} page shows how often it held.
        </>
      ),
    },
    {
      q: 'Can an AI assistant read it?',
      a: (
        <>
          Yes. The MCP server {code('val-scout mcp')} gives an assistant in your editor one tool per
          page, such as {code('get_operator')} or {code('get_utility_map')}, with the same numbers
          and the same games behind them.
        </>
      ),
    },
    {
      q: 'Is Vantage made by Riot Games or Cloud9?',
      a: (
        <>
          No. We built it for a hackathon; it is not endorsed by Riot Games, Cloud9, JetBrains or
          GRID. See the {link('/terms', 'Terms')}.
        </>
      ),
    },
    {
      q: 'Do you keep my data?',
      a: (
        <>
          No accounts, no analytics. Your theme, your team and your report drafts stay in your
          browser. See {link('/privacy', 'Privacy')}.
        </>
      ),
    },
    {
      q: 'Is there one for League of Legends?',
      a: 'Yes, Lookout: draft scouting for League of Legends, built by the same team.',
    },
  ]
}

export function AboutFaq() {
  const questions = useQuestions()
  return (
    <section className="mt-6">
      <h2 className={SECTION}>Questions</h2>
      <Card className="divide-y divide-border shadow-1">
        {questions.map(({ q, a }) => (
          <details key={q} className="group px-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium hover:text-brand-2 [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown
                aria-hidden
                className="size-4 shrink-0 text-faint transition-transform group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <p className="max-w-[68ch] pb-4 text-muted-foreground">{a}</p>
          </details>
        ))}
      </Card>
    </section>
  )
}
