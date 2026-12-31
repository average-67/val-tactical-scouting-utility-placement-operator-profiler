# hooks

React hooks that several components share. They read the outside world; the arithmetic is in `lib/`.

| Folder | What is in it |
| -- | -- |
| `address/` | what the address says: the team, the opponent, the filters, what is chosen, and the links to other pages |
| `data/` | answers of the API that several places need, joined and named |
| `screen/` | the window and the pointer: its size, what is in view, what was open, when figures settle |

A hook may import `lib` and the generated client, never a component. How the parts fit together is in [docs/frontend.md](../../../docs/frontend.md).
