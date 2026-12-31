# Frontend

React and TypeScript, built with Vite. TanStack Router and Query, Tailwind, a few parts of shadcn/ui. The code is in [frontend/](../frontend), the look is in [design.md](design.md).

```mermaid
flowchart LR
  address(["Address<br/>team, page, filters"])
  route["route<br/>one per page"]
  hooks["hooks<br/>read address and API"]
  client["generated client<br/>typed, with cache"]
  api(["/api"])
  components["components<br/>blocks and graphs"]
  lib["lib<br/>pure functions"]
  address --> route --> components
  route --> hooks --> client --> api
  components --> lib
  hooks --> lib
```

## The address is the state

A team page is `/teams/$team/<page>`. The chosen team, opponent, filters, map, agent, player and match are in the address and nowhere else. So a reload, Back and a link sent to a colleague show the same view.

- Each page reads only its own keys. They are listed once, in [page-search.ts](../frontend/src/lib/nav/page-search.ts).
- Filters stay on their page. Only the opponent goes along to the next one.
- A link on a number keeps the filters that number was counted with.
- `/` opens on Cloud9 and the opponent it met most. Any other team is one click away.
- What only matters on this device, such as the theme or a report in progress, is in the browser's storage.

## Pages

| Group | Pages |
| -- | -- |
| Team | Start, Players, Economy, Habits, Maps |
| On the map | Weapons, Utility |
| Next opponent | Head to head, Match report, Beat the forecast |
| One match | its veto, score, buys and each round to play back |
| Without a team | the list of teams, Accuracy, About, Terms, Privacy, and `/design` with every building part |

What each page answers is in [features.md](features.md).

## Folders

| Folder | What is in it |
| -- | -- |
| `src/routes/` | one file per address. A team page is `teams/$team/<page>.tsx` |
| [src/components/](../frontend/src/components/README.md) | what is drawn: a folder per page, and `shared/` for parts that several pages use |
| [src/hooks/](../frontend/src/hooks/README.md) | what reads the address, the API or the screen |
| [src/lib/](../frontend/src/lib/README.md) | pure functions and small stores, tested without a browser |
| `src/api/generated.ts` | the client and all types, made from the [contract](api.md#the-contract) |
| `src/styles/` | colours, sizes and motion as tokens |

Imports point one way, `lib` ← `hooks` ← `components`, and lint fails when one does not. So the arithmetic of a page can be tested without drawing it.

## How a page is built

1. The route reads its keys from the address and asks the API through the generated hooks. An answer is kept, so going back is instant.
1. A page opens with its answer: one name, one sentence, up to three numbers. The details follow as tiles that a coach can move.
1. Every tile holds one `Block` with one question. The blocks and graphs come from the kit on `/design`, which shows each with full, few and no data, and while loading. A test fails when a page draws a table or a bar of its own.
1. The page writes the sentences. The API sends codes and values, so all wording is in one place.

**Numbers.** Every percentage has the count behind it, on the page or in its tooltip. Under 8 cases it is grey, with no verdict. A call that was tested carries a mark that leads to its row on the Accuracy page.

**Errors.** Every error code has one message that says what to do next, in [error-copy.ts](../frontend/src/components/errors/error-copy.ts).

## Caddy in front

The built app is plain files. [Caddy](../frontend/Caddyfile) serves them compressed, sends unknown addresses to the app, and passes `/api` on. So the browser talks to one address, and the API needs none of its own. Files with a hash in their name are kept for a year; the page itself is always asked for again, so a release shows at once.

## Tests

Unit tests are in `frontend/tests/`, in the same folders as `src/`. They test logic: counts, filters, the address, empty and failed states. What needs a browser is in [e2e/](../e2e/README.md).
