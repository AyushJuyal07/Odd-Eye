# Odd Eye

A party game for 3 to 8 friends. Everyone sees the same room, except one of you, and nobody knows who.

## Play

Needs [Node.js](https://nodejs.org) 18 or newer.

```
npm install
npm start
```

Open http://localhost:3210, start a table, and share the invite link.

- **Same Wi-Fi:** the invite link works on phones and laptops. If it does not load, allow Node.js through Windows Firewall for private networks.
- **Friends elsewhere:** the game must be hosted online first. It is one Node process that needs WebSocket support. Set `PORT` if the host requires it.
- **Alone:** add two or more bots in the lobby.

Talk on a call or in the same room. Typing also works.

## Rules

1. Study the room for a few seconds. One player has three details wrong and is not told.
2. Take turns saying one thing you see. Tap an object to tell the truth, lie, or stay vague.
3. Argue. Tap a face to stare at someone; everyone sees who is staring.
4. Vote for a player, or for "Nobody".

| Points | For |
|---|---|
| 1 | Voting for the odd eye, or for "Nobody" when nobody is odd |
| 2 | Being the odd eye and not getting the most votes (a tie counts as escaping) |
| 1 | Being the odd eye and naming a detail you had wrong |

**Twists**, from round 2: nobody is odd · two odd eyes (5+ players) · lights out · the room changes for everyone mid-argument. Players are not told which is active, though the last two are obvious.

## Code

| File | Job |
|---|---|
| `game.js` | All rules, scoring, timers and bots |
| `server.js` | Web server, tables, connections, reconnecting |
| `public/js/rooms.js` | The rooms: details, spoken lines and artwork |
| `public/js/masks.js` | The eight characters and the big eye |
| `public/js/intro.js` | Opening film |
| `public/js/audio.js` | Music and effects, generated in code |
| `public/js/main.js` | All screens |

The server sends each player only their own view, so the answer cannot be found in browser tools.

**Adding a room:** add an entry to `ROOMS` in `rooms.js` with `details` and a `draw` function. `npm test` checks that every option is drawn, unique and clickable.

Tables live in memory, so restarting the server ends all games.

Fonts: Titan One and Baloo 2, both under the SIL Open Font License.
