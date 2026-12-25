# Cough It Up: Progress

**Last updated:** 2026-12-26
**Branch:** `prototype/cough-it-up`, on GitHub
**Status:** one-room prototype, playable with bots. Not yet played by a group of real people
**Next action:** play three rounds with real friends and answer the questions below

## Done

- [x] Searching, swallowing, grabbing, shaking, wriggling, shoving, throwing, spitting
- [x] Jingling key, decoy bell, fake coughs, a lock that remembers progress
- [x] Door in three possible places, dive for the exit, scoring, three-round matches
- [x] Lobby you can brawl in, invite links, bots, reconnecting
- [x] One furnished 3D room, eight characters, sounds and music
- [x] Keyboard, mouse and touch controls
- [x] Own movement predicted, tested with 120 ms of added delay
- [x] 10 automated tests, including 135 full bot rounds
- [x] About 73 fps with 5 characters and 48 with 8, on the development laptop

## Questions for the playtest

- [ ] Are people laughing by round three? If not, change the idea before adding anything
- [ ] Does grabbing feel fair to the person being shaken?
- [ ] Do people bluff, or just grab everyone in sight?
- [ ] Is a round (about a minute with bots) too short?
- [ ] Does it still feel good over the internet, not just Wi-Fi?

## Remaining

- [ ] Put it online so friends outside your Wi-Fi can join
- [ ] Check on real phones (only emulated so far)
- [ ] Listen to the sounds (never checked by ear)
- [ ] Check that nobody else uses the name
- [ ] Decide: stay in the browser, or move to a game engine and an installable PC version

## What the bots taught us

| Problem | Change |
|---|---|
| With 5 or more players nobody ever got the door open | The lock now keeps its progress between coughs |
| The key was found within 5 seconds | It now turns up in the 5th to 11th place searched |
| A key dropped by the door could not be picked up | Picking up the key now beats coughing |

## Work log

| Date | What was done |
|---|---|
| 2026-12-26 | Prototype built on branch `prototype/cough-it-up` and played through with bots. |
| 2026-12-26 | Branch pushed to GitHub. Design notes and troubleshooting written, and a front page added for the whole repository. |
