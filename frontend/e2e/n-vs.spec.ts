import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

const team = APP.team
const vs = APP.opponent
const draft = {
  cover: [],
  later: [],
  hidden: [],
  off: {},
  own: {},
  text: { 'cover/title': 'Draft saved under the old key' },
}
const saved = (key: string) => [key, JSON.stringify(draft)] as const

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

for (const name of ['matchup', 'veto', 'report']) {
  test(`/teams/${team}/${name}?opponent= lands on ?vs= with its other filters`, async ({
    page,
  }) => {
    await page.goto('/about')
    await page.goto(`/teams/${team}/${name}?window=all&opponent=${vs}`)
    await expect(page).toHaveURL(
      (u) =>
        u.pathname === `/teams/${team}/${name}` &&
        u.searchParams.get('vs') === vs &&
        u.searchParams.get('window') === 'all' &&
        !u.searchParams.has('opponent'),
    )
    await page.goBack()
    await expect(page).toHaveURL((u) => u.pathname === '/about')
  })

  test(`the pre-path link /${name}?team=&opponent= lands on ?vs=`, async ({ page }) => {
    await page.goto(`/${name}?team=${team}&window=all&opponent=${vs}`)
    await expect(page).toHaveURL(
      (u) =>
        u.pathname === `/teams/${team}/${name}` &&
        u.searchParams.get('vs') === vs &&
        u.searchParams.get('window') === 'all' &&
        !u.searchParams.has('opponent') &&
        !u.searchParams.has('team'),
    )
  })
}

test('an old link with opponent= on Start keeps it as vs', async ({ page }) => {
  await page.goto(`/teams/${team}?window=all&opponent=${vs}`)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === `/teams/${team}` &&
      u.searchParams.get('vs') === vs &&
      !u.searchParams.has('opponent'),
  )
})

test('on other pages opponent= is dropped and never becomes vs', async ({ page }) => {
  await page.goto(`/teams/${team}/operator?window=all&opponent=${vs}`)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === `/teams/${team}/operator` &&
      u.searchParams.get('window') === 'all' &&
      !u.searchParams.has('opponent') &&
      !u.searchParams.has('vs'),
  )
  await page.goto(`/operator?team=${team}&window=all&opponent=${vs}`)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === `/teams/${team}/operator` &&
      !u.searchParams.has('opponent') &&
      !u.searchParams.has('vs'),
  )
})

test('the API still gets opponent= for a vs= link', async ({ page }) => {
  const asked = page.waitForRequest(
    (r) => new URL(r.url()).pathname === `/api/teams/${team}/matchup`,
  )
  await page.goto(`/teams/${team}/matchup?window=all&vs=${vs}`)
  expect(new URL((await asked).url()).searchParams.get('opponent')).toBe(vs)
})

for (const link of [
  `/report?team=${team}&opponent=${vs}&window=all`,
  `/teams/${team}/report?opponent=${vs}&window=all`,
  `/teams/${team}/report?vs=${vs}&window=all`,
]) {
  test(`a report draft saved under the key of today opens through ${link.replace(team, '<team>').replace(vs, '<vs>')}`, async ({
    page,
  }) => {
    await page.addInitScript(
      ([key, value]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, value)
      },
      saved(`report-draft:val:${team}:${vs}:all`),
    )
    await page.goto(link)
    await expect(page).toHaveURL(
      (u) => u.pathname === `/teams/${team}/report` && u.searchParams.get('vs') === vs,
    )
    await expect(page.getByText('Draft saved under the old key').first()).toBeVisible({
      timeout: 20_000,
    })
  })
}

test('a draft saved for a report without your team opens under the not-in-data key', async ({
  page,
}) => {
  await page.addInitScript(
    ([key, value, mine]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, value)
      localStorage.setItem('my-team', mine)
    },
    [...saved(`report-draft:val:${team}:none:all`), 'none'] as [string, string, string],
  )
  await page.goto(`/teams/${team}/report?window=all`)
  await expect(page.getByText('Draft saved under the old key').first()).toBeVisible({
    timeout: 20_000,
  })
})

test('a remembered team refills vs after the team changes and my-team keeps its key', async ({
  page,
}) => {
  await page.addInitScript((t) => localStorage.setItem('my-team', t), vs)
  await open(page, `/teams/${team}/matchup?window=all`)
  await expect(page).toHaveURL((u) => u.searchParams.get('vs') === vs)
  expect(await page.evaluate(() => localStorage.getItem('my-team'))).toBe(vs)
  expect(await page.evaluate(() => localStorage.getItem('team'))).toBe(team)
})
