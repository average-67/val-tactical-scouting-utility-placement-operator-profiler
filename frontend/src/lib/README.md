# lib

Pure functions and small stores. No component, no hook of the router or the API, so each file is tested without a browser in `frontend/tests/lib/`.

| Folder | What is in it |
| -- | -- |
| `game/` | what belongs to VALORANT: names, pictures, marks and tones, and the name of the app |
| `nav/` | the pages, the keys each one reads from the address, windows, and what goes along to the next page |
| `query/` | the API client and its cache |
| `stats/` | shares, scales, number formats, and what a tooltip says |
| `text/` | wording: units, dates, notices |
| `teams/` | tags, regions and the search for a team |
| `map/` | places on the map |
| `veto/` | the steps of a map veto |
| `forecast/` | the score in Beat the forecast |
| `report/` | the match report: its layouts, lines, saved drafts and the spreadsheet |
| `app/` | theme, sizes that grow with a big screen, `kept/` (what the browser remembers), `motion/`, `tips/` (where a tooltip opens), `winter/` |

`utils.ts` stays here for shadcn/ui. A file at the same path in Lookout is the same file where the game allows it: change both.
