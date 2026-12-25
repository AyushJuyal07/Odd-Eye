# THE OTHER SIDE: Progress

> This is the plan for the horror game only. No code has been written for it, and work has moved to smaller games first. The current one is **Cough It Up**: see its [PROGRESS.md](cough-it-up/PROGRESS.md), or the [README](README.md) for all three.

The single source of truth for what is done and what remains on this game.
Design: [docs/DESIGN.md](docs/DESIGN.md) · Tech: [docs/TECH.md](docs/TECH.md)

**Last updated:** 2026-12-26
**Current phase:** Phase 0, Foundation (not started)
**Next action:** none for now. To pick it up again, start with Phase 0
**Blocked by:** nothing

| Phase | Goal | Status |
|---|---|---|
| Planning | Reviewed concept, stack, plan | ✅ Done |
| 0. Foundation | Prove the technology works on this hardware | ⬜ Next |
| 1. Fun prototype | Prove that differing realities are fun | ⬜ |
| 2. Core systems | One complete, plain-looking match | ⬜ |
| 3. Vertical slice | One area at final quality | ⬜ |
| 4. Content complete | Everything in 1.0 scope is in the game | ⬜ |
| 5. Beta and store | Strangers can play it, store page live | ⬜ |
| 6. Launch | Released on Steam | ⬜ |
| 7. After launch | Stable and supported | ⬜ |

**How to use this file**
- `[ ]` remaining · `[~]` in progress · `[x]` done *and checked*
- When a task is finished: tick it, update the header above, add a line to the Work log.
- A phase ends only when its **Gate** passes. If it fails, change the plan; do not skip ahead.
- There are no dates, because weekly hours and team size are not known yet. Order and gates matter more.

---

## Planning ✅

- [x] Review the concept and list its flaws
- [x] Check competing games and the name
- [x] Check development hardware
- [x] Choose engine and tech stack
- [x] Write revised design, architecture and roadmap
- [ ] Owner confirms the open decisions at the bottom of this file

## Phase 0. Foundation

*Question: can this machine and these tools make this game?*

- [ ] Set up Git LFS (the repository already exists), `.gitignore`, `CREDITS.md`
- [ ] Install Godot 4.8 and Blender
- [ ] Create the Godot project with the layout from TECH.md
- [ ] Benchmark: dark corridor, 4 flashlights, 720p Low on this laptop
- [ ] Two local instances connect over ENet and see each other move
- [ ] Install GodotSteam and join a lobby from a second PC (App ID 480)
- [ ] TwoVoIP: positional voice between two PCs
- [ ] GodotSteam and TwoVoIP run together in an *exported* build
- [ ] GUT tests run locally and in GitHub Actions

**Gate:** 40+ FPS at 720p Low, and two PCs can walk around and talk through Steam. Otherwise use the fallbacks in TECH.md section 7.

## Phase 1. Fun prototype (grey boxes only)

*Question: do friends argue about what they saw? This is the most important gate in the project.*

- [ ] First-person controller, flashlight, interaction
- [ ] Grey-box map: 5 rooms, 2 corridors
- [ ] Perception layer and directives, with the isolation test
- [ ] `Perception.read` used by every readable object
- [ ] Distorter: one room and one gauge that differ per player
- [ ] Mimic: replay of real teammate movement
- [ ] Whisperer: directional footsteps and whispers
- [ ] Generator objective (Conflicting gauges) with a grounded instrument
- [ ] Debug panel to trigger any event on any player
- [ ] Rough Debrief: a text timeline
- [ ] Recruit at least 3 groups of testers
- [ ] Playtest with 2, 3 and 4 players, some groups on Discord

**Gate:** in at least 3 of 5 sessions, players genuinely disagree about reality 3+ times, someone acts on something false, and the group asks to play again. **If this fails, redesign here. Do not make art.**

## Phase 2. Core systems

*Question: does a whole match hold together?*

- [ ] Match flow: Wake, Shift, Collapse, Debrief
- [ ] Stability: drains, restores, bands, no death spiral
- [ ] Lost state: transformed voice, true sight, knocks, recovery (including with one living player)
- [ ] Director: pacing cycle, Subject selection, fairness check
- [ ] Inventory and all 5 items
- [ ] Ventilation objective (Blind guide)
- [ ] Communications objective (Matching signal)
- [ ] Elevator finale
- [ ] Seed generator and solver, tested over 10,000 seeds in CI
- [ ] Radio channel with static and dropouts
- [ ] Lobby, ready-up, invites, reconnect, host-leaves handling
- [ ] Scaling for 2, 3 and 4 players
- [ ] Playtest: 10 full matches

**Gate:** 10 matches in a row finish without a blocking bug, most last 15–18 minutes, and testers find the Lost state worth playing.

## Phase 3. Vertical slice

*Question: does it look and sound frightening, and what does one finished room cost?*

- [ ] Art guide: materials, lighting, colour, prop scale
- [ ] Modular kit: walls, doors, pipes, vents, cables
- [ ] Finish one lab, one corridor and the generator room
- [ ] Character: hazmat suit and mask, first- and third-person animation
- [ ] Distorted versions of the finished rooms
- [ ] Sound: ambience, footsteps by surface, doors, electrics
- [ ] Watcher and Interference anomalies
- [ ] Visual Debrief: side-by-side timeline
- [ ] Record the time spent per room and re-plan Phase 4 from it
- [ ] Capture footage for a first trailer
- [ ] Check performance targets

**Gate:** new testers call it frightening unprompted, it meets the Low target, and the measured cost per room makes ~14 rooms realistic. If not, use the cut order in DESIGN.md 2.10.

## Phase 4. Content complete

- [ ] All ~14 rooms finished, each with a distorted version
- [ ] Shuffled routes, locks and spawn points
- [ ] All objectives and finale at final quality
- [ ] Full sound and whisper library
- [ ] Optional documents and clues
- [ ] Short tutorial inside the Wake phase
- [ ] Settings: graphics, audio, keys, voice, consent to voice replay
- [ ] Accessibility items from DESIGN.md 2.9
- [ ] Menus and interface
- [ ] Every asset listed in `CREDITS.md` with its licence

**Gate:** feature freeze. A group with no help can install, learn, and finish a match.

## Phase 5. Beta and store page

- [ ] Choose the final name: Steam search, trademark check, domain
- [ ] Register on Steamworks and pay the $100 app fee (owner does this; refunded after $1,000 revenue)
- [ ] Replace App ID 480 with the real one
- [ ] Store page: capsule art, screenshots, trailer, description
- [ ] Content survey, including mature content and any AI-made assets
- [ ] Privacy notice covering voice chat and voice replay
- [ ] Publish Coming Soon page as early as possible to collect wishlists
- [ ] Steam Playtest with strangers
- [ ] Test on varied PCs: Intel, AMD, NVIDIA, Steam Deck
- [ ] Test poor connections: 200 ms delay, 5% loss
- [ ] Demo, and enter one Steam Next Fest
- [ ] Send keys to small co-op horror streamers
- [ ] Fix all blocking and major bugs

**Gate:** crash-free in 99% of sessions, no known blocking bugs, and most playtesters would recommend it.

## Phase 6. Launch

- [ ] Set price. Suggested $6–8: MIMESIS showed $5.99 and The Other Side $11.19 on 25 Dec 2026
- [ ] Submit the store page and build for Valve review, leaving at least 2 weeks of slack
- [ ] Confirm the fee waiting period is over (Valve lists 30 days; check your account)
- [ ] Confirm Coming Soon has been live for at least 2 weeks
- [ ] Release candidate: full test pass, then no changes except critical fixes
- [ ] Rollback build ready on a separate branch
- [ ] Discord server, bug report form, known-issues page
- [ ] Owner presses release
- [ ] First 72 hours: watch crashes and reviews, fix quickly

**Gate:** released.

## Phase 7. After launch

- [ ] Stability patches
- [ ] Review player logs and feedback, and rebalance the Director
- [ ] Decide on one free update: new anomaly, new wing or short-shift mode
- [ ] Localisation, based on where wishlists come from
- [ ] Decide on a second map only if sales justify it
- [ ] Write a retrospective

---

## Decisions made

| Date | Decision | Why |
|---|---|---|
| 2026-12-25 | Godot 4.8 | 8 GB RAM and integrated graphics rule out Unreal and make Unity tight |
| 2026-12-25 | Players host, no servers | No running cost, and it is friends-only |
| 2026-12-25 | World and Perception kept separate | Prevents desync and unwinnable matches |
| 2026-12-25 | No AI voice cloning | Consent and privacy. Real clips, opt-in, memory only |

## Open decisions for the owner

| # | Question | Proposed answer | Needed by |
|---|---|---|---|
| 1 | Accept the Lost state in place of plain elimination? | Yes | Phase 2 |
| 2 | Extend matches from 8–12 to 15–18 minutes? | Yes, confirm by playtest | Phase 2 |
| 3 | New store name? | *Second Witness* | Phase 5 |
| 4 | Solo or team? Hours per week? | Plan assumes one developer | Phase 3 |
| 5 | Is a second Windows PC available for voice and Steam tests? | Required | Phase 0 |
| 6 | Upgrade the laptop to 16 GB RAM? | Recommended, not required | Phase 3 |

## Known issues

None yet.

## Work log

| Date | What was done |
|---|---|
| 2026-12-25 | Planning completed: concept review, market and hardware check, stack, design, roadmap. No game code written yet. |
| 2026-12-25 | Built **Odd Eye**, a smaller 2D party game on the same "who sees it wrong?" idea, in [odd-eye/](odd-eye/). It has its own [PROGRESS.md](odd-eye/PROGRESS.md). No work done on the horror game itself. |
| 2026-12-26 | Built a prototype of **Cough It Up**, a party brawler about stealing a key, in [cough-it-up/](cough-it-up/). No work done on the horror game itself. |
