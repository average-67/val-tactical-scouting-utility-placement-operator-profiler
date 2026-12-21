import { createFileRoute } from '@tanstack/react-router'
import { Ext, LegalPage } from '@/components/legal/legal-page'
import { REPO } from '@/lib/text/notices'

export const Route = createFileRoute('/privacy')({ component: Privacy })

function Privacy() {
  return (
    <LegalPage
      title="Privacy"
      updated="21 December 2026"
      sections={[
        {
          title: 'In short',
          body: (
            <p>
              No accounts, no cookies, no analytics, no ads. We don't know who you are and we don't
              track what you look at.
            </p>
          ),
        },
        {
          title: 'In your browser',
          body: (
            <p>
              Your browser keeps your settings on your device: theme, background effects, text size
              and the other accessibility choices, your team, the last team you opened and your
              report drafts. They are never sent to us. Clear this site's data in your browser to
              remove them.
            </p>
          ),
        },
        {
          title: 'On our server',
          body: (
            <p>
              The server sees your IP address when it answers a request. It holds it in memory for
              60 seconds to stop one client from flooding the site, then forgets it. The site is
              hosted on <Ext href="https://railway.com">Railway</Ext> in Europe, which keeps short
              technical logs. Every image and font comes from our own server.
            </p>
          ),
        },
        {
          title: 'Players',
          body: (
            <p>
              We show professional players' in-game names, teams, countries and match statistics,
              from GRID match data, vlr.gg and Liquipedia. If you are a player and want something
              corrected or removed, tell us.
            </p>
          ),
        },
        {
          title: 'Contact',
          body: (
            <p>
              Write to us through <Ext href={`${REPO}/issues`}>our GitHub issues</Ext>.
            </p>
          ),
        },
      ]}
    />
  )
}
