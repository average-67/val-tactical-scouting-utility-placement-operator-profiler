import { createFileRoute } from '@tanstack/react-router'
import { Contacts, Ext, LegalPage } from '@/components/legal/legal-page'
import { APP } from '@/lib/game/app'
import { REPO } from '@/lib/text/notices'

export const Route = createFileRoute('/privacy')({ component: Privacy })

function Privacy() {
  return (
    <LegalPage
      title="Privacy"
      updated="26 December 2026"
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
              hosted by <Ext href="https://railway.com">Railway</Ext>, a US company, in Europe. It
              keeps short technical logs. Every image and font comes from our own server.
            </p>
          ),
        },
        {
          title: 'Players',
          body: (
            <p>
              We show professional players' in-game names, teams, countries and match statistics,
              from GRID match data and public sources, for as long as this site is online. We do so
              because teams have a fair interest in preparing for a match (legitimate interest under
              the GDPR). We never sell this data.
            </p>
          ),
        },
        {
          title: 'If you are a player',
          body: (
            <p>
              Write to us to see what we show about you, to have it corrected or removed, or to
              object to it. You don't need an account or a reason. You can also complain to the data
              protection authority of your country.
            </p>
          ),
        },
        {
          title: 'Who runs this site',
          body: (
            <>
              <p>{APP.name} is run by two people. Write to either of us:</p>
              <Contacts />
              <p>
                <Ext href={`${REPO}/issues`}>Our GitHub issues</Ext> are public, so leave out
                private details there.
              </p>
            </>
          ),
        },
      ]}
    />
  )
}
