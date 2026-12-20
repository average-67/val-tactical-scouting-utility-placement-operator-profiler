import { ArrowUpRight } from 'lucide-react'
import { Card } from '@/components/ui/card'

const LINKS = [
  {
    group: 'GitHub',
    items: [
      {
        name: 'average-67',
        note: 'team',
        href: 'https://github.com/average-67',
        text: 'github.com/average-67',
      },
      { name: 'bury7', href: 'https://github.com/bury7', text: 'github.com/bury7' },
      { name: 'zdtexus', href: 'https://github.com/zdtexus', text: 'github.com/zdtexus' },
    ],
  },
  {
    group: 'LinkedIn',
    items: [
      {
        name: 'Vladyslav Chelyk',
        href: 'https://www.linkedin.com/in/vladyslav-chelyk',
        text: 'linkedin.com/in/vladyslav-chelyk',
      },
      {
        name: 'Artem Nizhyvenko',
        href: 'https://www.linkedin.com/in/bury7',
        text: 'linkedin.com/in/bury7',
      },
    ],
  },
] as const

type AboutTeamProps = { app: string; sibling: string }

export function AboutTeam({ app, sibling }: AboutTeamProps) {
  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <h2 className="mb-1.5 font-sans tracking-normal text-label text-faint">Team</h2>
        <Card className="shadow-1 p-6">
          <div className="flex items-center gap-4">
            <img
              src="/logo-val.png"
              alt="average-67 logo"
              className="logo-dark size-16 object-contain"
            />
            <img
              src="/logo-val-light.png"
              alt="average-67 logo"
              className="logo-light size-16 object-contain"
            />
            <div>
              <h3 className="text-page leading-tight font-semibold">average-67</h3>
              <p className="text-muted-foreground">
                Just an average team with above-average ambitions. Ukraine.
              </p>
            </div>
          </div>
          <p className="mt-5 max-w-[62ch] text-muted-foreground">
            We built {app} and its sibling, {sibling}, for the Cloud9 × JetBrains “Sky’s the Limit”
            Hackathon 2026, with JetBrains IDEs, Junie and Air. Every number in the app comes with
            the games behind it, so a coach can tell a habit from a coincidence.
          </p>
        </Card>
      </div>
      <div className="space-y-4">
        {LINKS.map((g) => (
          <div key={g.group}>
            <h2 className="mb-1.5 font-sans tracking-normal text-label text-faint">{g.group}</h2>
            <Card asChild className="divide-y divide-border overflow-hidden shadow-1">
              <ul>
                {g.items.map((l) => (
                  <li key={l.href}>
                    <a
                      href={l.href}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-foreground">
                          {l.name}
                          {'note' in l && (
                            <span className="ml-1.5 text-label font-normal text-faint">
                              {l.note}
                            </span>
                          )}
                        </span>
                        <span className="block truncate font-mono text-label text-muted-foreground">
                          {l.text}
                        </span>
                      </span>
                      <ArrowUpRight
                        className="size-4 shrink-0 text-faint group-hover:text-accent-text"
                        aria-hidden
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        ))}
      </div>
    </div>
  )
}

const TOOLS = [
  'get_flags',
  'get_habits',
  'get_operator',
  'get_utility_map',
  'get_spots',
  'get_accuracy',
]

export function AboutAssistant() {
  return (
    <section className="mt-6 max-w-[62ch]">
      <h2 className="mb-1.5 font-sans tracking-normal text-label text-faint">
        Ask the same answers from an assistant
      </h2>
      <Card className="shadow-1 p-6">
        <p className="text-muted-foreground">
          An assistant in your editor can read the same answers through the MCP server{' '}
          <code className="font-mono">val-scout mcp</code>, one tool per page, for example{' '}
          {TOOLS.map((t, i) => (
            <span key={t}>
              {i > 0 && ', '}
              <code className="font-mono">{t}</code>
            </span>
          ))}
          . It gives the same numbers with the same games behind them.
        </p>
      </Card>
    </section>
  )
}
