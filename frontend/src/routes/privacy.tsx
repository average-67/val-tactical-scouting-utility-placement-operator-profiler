import { createFileRoute } from '@tanstack/react-router'
import { Ext, LegalPage } from '@/components/legal/legal-page'
import { REPO } from '@/lib/text/notices'

export const Route = createFileRoute('/privacy')({ component: Privacy })

const STORED = [
  ['Theme', 'dark or light'],
  ['Background', 'waves and snow on or off, and their speed'],
  ['Your team', 'the team you mark as yours'],
  ['Scouted team', 'the last team you opened'],
  ['Report drafts', 'notes you write in a match report'],
  ['Intro shown', 'skips the loading screen for the rest of the visit'],
]

function Privacy() {
  return (
    <LegalPage
      title="Privacy"
      updated="21 December 2026"
      intro={
        <p>
          <strong className="text-foreground">The short version:</strong> Vantage has no accounts,
          no cookies, no analytics and no ads. Your settings stay in your browser. Our server sees
          your IP address only to answer and protect requests, and forgets it within a minute.
        </p>
      }
      sections={[
        {
          id: 'controller',
          title: 'Who is responsible',
          body: (
            <p>
              The team average-67 (Artem Nizhyvenko and Vladyslav Chelyk) runs Vantage and is the
              controller under the EU General Data Protection Regulation (GDPR). Contact us through{' '}
              <Ext href={`${REPO}/issues`}>our GitHub issues</Ext>.
            </p>
          ),
        },
        {
          id: 'browser',
          title: 'What stays in your browser',
          body: (
            <>
              <p>
                Your browser keeps these settings in its local storage. They never leave your
                device, and we cannot read them:
              </p>
              <ul className="space-y-1">
                {STORED.map(([name, what]) => (
                  <li key={name}>
                    <strong>{name}</strong>: {what}
                  </li>
                ))}
              </ul>
              <p>
                They are needed for the features you use, so no consent banner is needed. Clear this
                site's data in your browser to remove them.
              </p>
            </>
          ),
        },
        {
          id: 'server',
          title: 'What our server sees',
          body: (
            <>
              <p>
                Like any website, the server receives your IP address and the page or data you ask
                for. We keep the IP address in memory for 60 seconds to stop one client from
                flooding the service, then drop it. We keep no record of who looked at which team.
              </p>
              <p>
                Legal basis: our legitimate interest in running a working, secure site (GDPR Article
                6(1)(f)).
              </p>
            </>
          ),
        },
        {
          id: 'hosting',
          title: 'Hosting',
          body: (
            <p>
              Vantage runs on <Ext href={'https://railway.com'}>Railway</Ext>, in its European
              region (Amsterdam). Railway processes requests on our behalf and keeps short technical
              logs under its own{' '}
              <Ext href={'https://railway.com/legal/privacy'}>privacy policy</Ext>. Every image and
              font is served from our own server; no other third party is contacted while you
              browse.
            </p>
          ),
        },
        {
          id: 'players',
          title: 'Professional players',
          body: (
            <>
              <p>
                Vantage shows the in-game names, teams, countries and match statistics of
                professional players. These come from official match data by GRID and from public
                sources (vlr.gg and Liquipedia). We use them for sports statistics, which is our
                legitimate interest (GDPR Article 6(1)(f)), and keep them while the project runs.
              </p>
              <p>
                If you are a player and want something corrected or removed, or object to its use,
                contact us and we will act on it.
              </p>
            </>
          ),
        },
        {
          id: 'rights',
          title: 'Your rights',
          body: (
            <>
              <p>
                You can ask us for access to, correction or deletion of data about you, restrict or
                object to its use, and complain to a data protection authority in your country. We
                answer within one month.
              </p>
              <p>We do not sell data, profile you or make automated decisions about you.</p>
            </>
          ),
        },
        {
          id: 'changes',
          title: 'Changes',
          body: (
            <p>
              If we add anything that collects more, such as analytics, we will update this page
              first and ask for consent where the law requires it. The date at the top shows the
              last change.
            </p>
          ),
        },
      ]}
    />
  )
}
