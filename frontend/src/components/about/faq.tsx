import { Link } from '@tanstack/react-router'
import { Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { useDataCut } from '@/hooks/data/use-data-cut'
import { APP } from '@/lib/game/app'
import { REPO } from '@/lib/text/notices'
import { SECTION } from './product'

const link = (to: '/accuracy' | '/privacy' | '/terms', text: string) => (
  <Link to={to} className="go">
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
      q: 'What does “12/21” mean?',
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
      a: 'Yes. An AI assistant in your editor can read the same pages and give the same numbers, with the same games behind them.',
    },
    {
      q: `Is ${APP.name} made by Riot Games or Cloud9?`,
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
      q: 'How do I report a problem or suggest an idea?',
      a: (
        <>
          Open an issue on{' '}
          <a href={`${REPO}/issues/new`} target="_blank" rel="noreferrer" className="go">
            GitHub
          </a>{' '}
          and choose a form: bug, data problem, player request or idea. Labels such as data,
          accessibility or design sort them for us.
        </>
      ),
    },
    {
      q: 'Is there one for League of Legends?',
      a: (
        <>
          Yes. {APP.sibling.about} Open{' '}
          <a href={APP.sibling.site} target="_blank" rel="noreferrer" className="go">
            {APP.sibling.name}
          </a>{' '}
          or see its{' '}
          <a href={APP.sibling.repo} target="_blank" rel="noreferrer" className="go">
            code on GitHub
          </a>
          .
        </>
      ),
    },
  ]
}

export function AboutFaq() {
  const questions = useQuestions()
  return (
    <section id="faq" data-tip-theme="neutral" className="mt-(--g) scroll-mt-20 lg:scroll-mt-6">
      <h2 className={SECTION}>Questions</h2>
      <div className="border-t border-dashed border-border">
        {questions.map(({ q, a }) => (
          <details key={q} className="group border-b border-dashed border-border">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-section text-accent-text hover:text-foreground [&::-webkit-details-marker]:hidden">
              {q}
              <Plus aria-hidden className="size-4 shrink-0 text-faint group-open:hidden" />
              <Minus aria-hidden className="hidden size-4 shrink-0 text-faint group-open:block" />
            </summary>
            <p className="max-w-[68ch] pb-6 text-body text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
