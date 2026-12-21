import { FEATURED } from '@/lib/nav/nav'
import { Card } from '@/components/ui/card'

const STEPS = [
  {
    title: 'Pick the opponent',
    text: 'Choose the team you play next. Your own team is one click away.',
  },
  {
    title: 'Read what they repeat',
    text: 'Operator holds, utility, buys, players and habits, each with the games behind it.',
  },
  {
    title: 'Take it to the desk',
    text: 'The match report puts the key findings on one to three printable pages.',
  },
]

export const SECTION = 'mb-1.5 font-sans tracking-normal text-label text-faint'

export function AboutProduct() {
  return (
    <section className="mt-6">
      <h2 className={SECTION}>What Vantage is</h2>
      <Card className="shadow-1 p-6">
        <p className="max-w-[68ch] text-body">
          Vantage is a scouting tool for VALORANT coaches. It reads official pro matches and shows
          what a team does again and again: where its Operator holds, where its utility lands, how
          it buys and which maps it wins. Every number carries the games behind it, so a coach can
          tell a habit from a coincidence.
        </p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {FEATURED.map(({ to, label, sub, icon: Icon }) => (
            <li key={to} className="rounded-md bg-raised p-4">
              <Icon aria-hidden className="size-5 text-brand" />
              <p className="mt-2 font-semibold">{label}</p>
              <p className="text-label text-muted-foreground">{sub}</p>
            </li>
          ))}
        </ul>
      </Card>
      <ol className="mt-4 grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <Card className="h-full shadow-1 p-5">
              <span className="font-mono text-label text-accent-text">0{i + 1}</span>
              <p className="mt-1 font-semibold">{s.title}</p>
              <p className="mt-1 text-label text-muted-foreground">{s.text}</p>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  )
}
