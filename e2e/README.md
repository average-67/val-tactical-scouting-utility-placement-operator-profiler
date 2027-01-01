# Browser tests

A real browser opens the running app and does what a coach does. They find what unit tests cannot: a page that does not fit, a filter that forgets, a link that leads nowhere. Playwright drives the browser.

```sh
docker compose up                       # in the repository root, with data loaded
npm ci && npm test                      # here, in a second terminal
```

| Folder | What is in it |
| -- | -- |
| `tests/pages/` | every page at 1440 and 390 px: it is complete, it does not scroll sideways, each percentage has its sample, and [axe](https://github.com/dequelabs/axe-core) finds no serious accessibility fault. Unknown addresses get a helpful page |
| `tests/journeys/` | what a coach does over several steps: a map veto, the filters, Beat the forecast, moving between pages |
| `support/app.ts` | what is different in this app: its address, its pages, its journeys |
| `support/test.ts` | the shared test: it fails when the browser logs an error or the API answers with one |

The tests are the same files in Vantage and Lookout; only `support/app.ts` differs.

| Variable | Default | Meaning |
| -- | -- | -- |
| `E2E_BASE_URL` | `http://localhost:8200` | the app to test |
| `CHROME` | `/usr/bin/google-chrome-stable` | the browser to use |

They need real data, which may not leave our own computers and servers, so they run on a laptop and not in CI.
