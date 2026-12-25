# Cough It Up (prototype)

Someone swallowed the key. Shake it out of them. For 2 to 8 friends, best with 4 or more.

This is a one-room prototype to answer one question: **are people laughing by round three?** It is separate from Odd Eye and shares no files with it.

## Play

Needs [Node.js](https://nodejs.org) 18 or newer.

```
npm install
npm start
```

Open http://localhost:3220, start a room, and share the invite link. Friends must be on the same Wi-Fi unless you host it online. If the link does not load for them, allow Node.js through Windows Firewall. Add bots to try it alone. Play on a voice call; accusing people is half the game.

| Key | Does |
|---|---|
| WASD or arrows | Run |
| Shift | Tiptoe, which keeps your belly quiet |
| E (hold) | Search, swallow, or cough at the door |
| F | Grab somebody and shake them |
| Space | Shove. While shaking: throw. While being shaken: wriggle free |
| Q | Spit something, which knocks people over |

Phones get a joystick and buttons. Landscape works best.

## A round

1. Ransack the 15 pieces of furniture. Whatever you find, you swallow. Only you are told what it was.
2. The key jingles when its owner runs. So does the jingle bell.
3. Grab people and shake them until everything falls out.
4. A door appears in one of three places. The key holder coughs there to open it. The lock remembers earlier coughs, so anyone who steals the key can finish the job. Anyone may fake a cough.
5. After a while the key holder glows, so nobody can hide it forever.
6. First out scores 3. Everyone who dives through in the next 6 seconds scores 1. Anyone left is locked in.

Three rounds make a match.

## Tuning

Every speed, time and distance is in `TUNE` at the top of `public/js/shared.js`. Restart the server after changing it.

## Code

| File | Job |
|---|---|
| `public/js/shared.js` | Room layout, tuning numbers and walking, used by both sides |
| `sim.js` | All the rules, 30 steps a second, on the server only |
| `bots.js` | Bots, which press the same buttons as people |
| `server.js` | Web server, rooms and connections |
| `public/js/main.js` | Controls, prediction and screens |
| `public/js/world.js` | 3D drawing and character animation |
| `public/js/room.js` | Furniture, door and items |
| `public/js/kit.js`, `critters.js`, `audio.js` | Copied from Odd Eye, with new sounds added |

The server decides every grab, shake and swallow. It never tells browsers who has the key, except the person who has it, until the key glows.

`npm test` checks the rules and plays 135 full bot rounds.
