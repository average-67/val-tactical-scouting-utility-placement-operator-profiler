import { Section } from './section'

const LINKS = [
  { label: 'Team on GitHub', href: 'https://github.com/average-67', text: 'github.com/average-67' },
  { label: 'bury7 on GitHub', href: 'https://github.com/bury7', text: 'github.com/bury7' },
  { label: 'zdtexus on GitHub', href: 'https://github.com/zdtexus', text: 'github.com/zdtexus' },
  { label: 'Vladyslav Chelyk on LinkedIn', href: 'https://www.linkedin.com/in/vladyslav-chelyk', text: 'in/vladyslav-chelyk' },
  { label: 'bury7 on LinkedIn', href: 'https://www.linkedin.com/in/bury7', text: 'in/bury7' },
]

/** Who built this: the average-67 team, the same in both apps. */
export function AboutTeam({ app, sibling }: { app: string; sibling: string }) {
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="rounded-lg border border-border bg-card p-6">
        <div className="flex items-center gap-4">
          <img src="/favicon.png" alt="average-67 logo" className="size-16 rounded-lg" />
          <div>
            <h2 className="text-page leading-tight font-semibold">average-67</h2>
            <p className="text-muted-foreground">Just an average team with above-average ambitions. Ukraine.</p>
          </div>
        </div>
        <p className="mt-5 max-w-[62ch] text-muted-foreground">
          We built {app} and its sibling, {sibling}, for the Cloud9 × JetBrains “Sky’s the Limit” Hackathon 2026, with JetBrains IDEs, Junie and Air. Every
          number in the app comes with the games behind it, so a coach can tell a habit from a coincidence.
        </p>
      </div>
      <Section title="Links">
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {LINKS.map((l) => (
            <li key={l.href} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="text-muted-foreground">{l.label}</span>
              <a href={l.href} target="_blank" rel="noreferrer" className="text-accent-text hover:underline">
                {l.text}
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}
