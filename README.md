# Party games

Three ideas for games to play with friends, in the order they came up.

| Game | What it is | Status | Folder |
|---|---|---|---|
| **Cough It Up** | Someone swallowed the key. Shake it out of them. | **Current focus.** One-room prototype, playable | [cough-it-up/](cough-it-up/README.md) |
| **Odd Eye** | Everyone sees the same room, except one of you. | Playable | [odd-eye/](odd-eye/README.md) |
| **The Other Side** | Co-op psychological horror. | Planned only, no code | [docs/DESIGN.md](docs/DESIGN.md), [docs/TECH.md](docs/TECH.md), [PROGRESS.md](PROGRESS.md) |

## Run a game

Needs [Node.js](https://nodejs.org) 18 or newer. From this folder:

```
cd cough-it-up
npm install
npm start
```

Then open http://localhost:3220. Odd Eye works the same way from `odd-eye`, at http://localhost:3210.

## Branches

| Branch | Holds |
|---|---|
| `prototype/cough-it-up` | Everything, including Cough It Up |
| `ui/frontend-polish` | Odd Eye with its new look and 3D rooms |
| `main` | The first version of Odd Eye |
