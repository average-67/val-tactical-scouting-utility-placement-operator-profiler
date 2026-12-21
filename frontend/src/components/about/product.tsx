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

// one 12-column grid: four page tiles take 3 columns each, and the steps row puts its label in
// the first 3 columns so each step lines up under a tile
export function AboutProduct() {
  return (
    <section className="mt-6">
      <h2 className={SECTION}>What Vantage is</h2>
      <Card className="grid grid-cols-12 gap-x-3 gap-y-5 shadow-1 p-6">
        <p className="col-span-12 max-w-[68ch] text-body lg:col-span-9">
          Vantage is a scouting tool for VALORANT coaches. It reads official pro matches and shows
          what a team does again and again: where its Operator holds, where its utility lands, how
          it buys and which maps it wins. Every number carries the games behind it, so a coach can
          tell a habit from a coincidence.
        </p>
        <ul className="col-span-12 grid grid-cols-12 gap-3">
          {FEATURED.map(({ to, label, sub, icon: Icon }) => (
            <li
              key={to}
              className="col-span-12 rounded-md bg-raised p-4 sm:col-span-6 lg:col-span-3"
            >
              <Icon aria-hidden className="size-5 text-brand" />
              <p className="mt-2 font-semibold">{label}</p>
              <p className="text-label text-muted-foreground">{sub}</p>
            </li>
          ))}
        </ul>
        <ol className="col-span-12 grid grid-cols-12 gap-3 border-t border-dashed border-border pt-5">
          <li className="col-span-12 font-mono text-caption text-faint uppercase lg:col-span-3">
            How it works
          </li>
          {STEPS.map((s, i) => (
            <li key={s.title} className="col-span-12 px-4 sm:col-span-4 lg:col-span-3">
              <span className="font-mono text-label text-accent-text">0{i + 1}</span>
              <p className="mt-1 font-semibold">{s.title}</p>
              <p className="mt-1 text-label text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </Card>
    </section>
  )
}
