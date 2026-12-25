# Design: concept review and revised design

Working title: **THE OTHER SIDE** (needs to change before the store page, see F1).
Numbers marked *(tune)* are starting guesses to be changed by playtests.

---

## Part 1. Concept review

### What is strong and stays

- **Per-player reality.** It creates horror through conversation, not monster AI, so it suits a small team.
- **One facility, short matches, 2–4 friends.** A contained scope that suits replay and streaming.
- **"Players never lose control of their character."** Keep this as a hard rule.
- **Quiet periods.** Most horror games over-trigger. Pacing is a system here, not an afterthought.

### Market check (December 2026)

| Game | Overlap | What it means for us |
|---|---|---|
| [The Other Side](https://store.steampowered.com/app/2764750) (Mar 2025) | **Same name, same genre**: co-op psychological ghost hunting, up to 6 players | We cannot use this name on Steam |
| [The Mound: Omen of Cthulhu](https://store.steampowered.com/app/2569760) (Jul 2026, $29.99) | 4-player co-op with [individual sanity and per-player perception](https://www.techtimes.com/articles/320568/20260715/mound-launches-today-co-op-horror-where-sanity-makes-your-squad-enemy.htm) | "Everyone sees something different" is no longer unique |
| [MIMESIS](https://store.steampowered.com/app/2827200) (Oct 2025) | 4-player co-op, monsters copy friends' voices and behaviour | Voice mimicry is no longer unique |

The core idea is proven but not exclusive. We need a hook that these games do not lead with. That is the job of fixes F2, F3 and F4.

### Flaws and fixes

Severity: 🔴 breaks the game · 🟠 weakens it badly · 🟡 needs a decision

| # | Flaw | Fix |
|---|---|---|
| F1 🔴 | **The name is taken** by a game in the same genre. | Use "The Other Side" as the in-fiction name of the place. Pick a new store title before Phase 5. Candidates with no Steam search hits on 25 Dec 2026: *Second Witness* (recommended), *Unreliable Witness*, *Nobody Else Saw It*. A proper trademark check is still needed. |
| F2 🔴 | **Hallucinations have no consequences.** A fake teammate that vanishes when approached is scary twice, then ignored. Nothing forces a player to decide whether to believe it. | **Testimony mechanics**: objectives depend on information that may differ between players, so the team must compare accounts and commit. Being wrong costs time, noise or stability. |
| F3 🔴 | **No threat and no elimination rule.** The loss condition says "everyone is eliminated", but nothing eliminates anyone. | **Crossing over**: at 0 stability a player becomes *Lost*. They are not dead or spectating. They are on the other side (see 2.4). |
| F4 🔴 | **Discord defeats the audio design.** Friends will use it, which bypasses proximity, radio and interference. One "that wasn't me" kills a fake distress call. | Assume Discord. Talking must *help but not settle* things. Weight the Director towards visual and informational divergence, which survives any voice app. Voice tricks are a bonus layer for groups using in-game voice. |
| F5 🟠 | **Stability death spiral.** Low stability causes hallucinations, which lower stability further. | Seeing an anomaly costs little. *Acting on a false one* costs more. Correctly calling one out restores some. Add a drain cooldown and guaranteed quiet time after every major event. |
| F6 🟠 | **Staying together is always optimal.** It restores stability and removes isolation, so the scary part never happens. | Systems need two places at once, and the deadline makes a single group too slow. Also run same-room divergence, so grouping up is safer but never safe. |
| F7 🟠 | **8–12 minutes does not fit the content.** Regrouping (~2) + three systems (~3.5 each) + quiet time (~2) + finale (~2) is about 16–17 minutes. | Target **15–18 minutes** with a 20-minute deadline *(tune)*. A two-system "short shift" mode can serve the original 8–12 minutes. |
| F8 🟠 | **2-player mode is weak.** With one possible teammate, a fake is easy to rule out, and there is no third opinion. | Scale by player count. For 2 players: fewer Mimic events, more Distorter and Watcher, and grounded instruments (F9) as the third opinion. |
| F9 🟠 | **Unfair deception.** If anything can lie, players stop reasoning and guess. | The **Fairness contract** in 2.3. Some things are always true, and every lie has a way to be checked. |
| F10 🟠 | **"Sounds exactly like Player C" suggests voice cloning**, which brings consent, privacy and store-disclosure problems. | Replay short *real* clips from the current match. Opt-in per speaker, kept in memory only, never saved or uploaded. No AI cloning. |
| F11 🟡 | **The tagline does not match the rules.** "One of you is seeing something" but everybody hallucinates at once. | The Director picks one **Subject** at a time for major events. The tagline becomes true, others can act as witnesses, and pacing improves. |
| F12 🟡 | **The anomaly detector could solve the game.** | It reports how disturbed *the holder's own perception* is, never which object is fake. |
| F13 🟡 | **Random placement can create unwinnable matches.** | Generate items from a lock-and-key graph, then run a solver. Reject and reroll any unsolvable seed. |
| F14 🟡 | **"Realistic 3D" is the largest cost**, and the development laptop has integrated graphics. | *Grounded realism through lighting*: real-world materials, darkness, flashlights, film grain, modular rooms. No photoreal faces: characters wear hazmat suits and masks, which also makes Mimics more convincing. |
| F15 🟡 | **Disconnects and players without a microphone** are not covered. | Dropped players' items return to the world and objectives rescale. Pings, gestures and preset radio phrases work without a mic. |

### The revised hook

> **You can't trust what you see. You need your friends to tell you what's real. And when one of them crosses over, their cries for help sound exactly like the haunting.**

---

## Part 2. Revised design

### 2.1 Pillars

Every feature must serve at least one. If it serves none, cut it.

1. **Testimony over reflexes.** The main verb is asking "what do *you* see?"
2. **Fair deception.** After the match, players say "we should have known", not "that was random".
3. **Restraint.** Quiet is content. Fewer events, better placed.
4. **Every player always matters**, including Lost ones.

### 2.2 Match flow

| Phase | Time *(tune)* | What happens |
|---|---|---|
| Wake | 0–2 min | Separate starts. Learn movement and radio. No major anomalies. Regroup. |
| Shift | 2–13 min | Restore three systems in any order. Each one restored raises the intensity ceiling. |
| Collapse | 13–17 min | Elevator unlocks. Strongest events. Regroup, run a two-person activation, hold, leave. |
| Debrief | after | **"What really happened"**: a timeline of each player's reality beside the truth. |

The Debrief is a priority feature. It turns confusion into a punchline, teaches the rules, and gives players something to share. It is cheap, because the Director already logs every event.

**Win:** elevator departs with at least one player aboard. Rating depends on how many escaped.
**Lose:** the deadline expires, or every player is Lost.

### 2.3 Fairness contract

Always true, for everyone, in every match:

- Collision and walkable space. A distorted door still blocks or opens exactly as the real one.
- The player's own hands, inventory and carried items.
- **Grounded instruments**: a few hard-wired analogue devices with a distinct look (amber lamp, brass plate). They are fixed in place, so checking the truth costs a walk.
- The elevator state and the deadline clock.
- Anything that would make a match unwinnable.

Everything else may lie, but only if **at least one** check exists: another player's view, a grounded instrument, or physical contact.

Tells for a Mimic, any two of: no footstep dust, flashlight beam casts no light on walls, does not answer a gesture, a small delay in its motion. Tells grow subtler as stability falls.

### 2.4 Stability and the Lost

Stability runs 0–100 and is per player. There is no numeric bar. It shows through breathing, vignette and hand tremor.

| Band | Range | Experience |
|---|---|---|
| Clear | 100–70 | Peripheral oddities only |
| Uneasy | 69–40 | Distorted rooms, whispers, distant Watcher |
| Fractured | 39–1 | Convincing Mimics, false readings, false calls |
| **Lost** | 0 | Crossed over |

Drains: alone for over 30 s, darkness, acting on something false. Restores: near a *real* teammate, safe rooms, stabilisers, correctly calling out a fake.

**Lost players** keep full control of their character, but:

- Teammates cannot see them, and hear their voice only as whispers, knocks and radio static.
- They see the true facility with no hallucinations, plus where fakes currently are.
- They can knock, flicker a nearby light and push short radio bursts, on a cooldown.

The Lost player is now the most reliable witness in the match, and is indistinguishable from the haunting. The living must decide whether a knock is help or a trick.

**Recovery:** living players use a stabiliser at the spot where the Lost player is standing. They have to work out where that is. It takes two living players, or one if only one is left. The player returns at 40 stability.

**No dead ends:** a Lost player can still operate the second station of any two-person task, slowly. If no stabilisers remain, a safe room supplies one after a delay. A match with one living player is therefore hard but always winnable.

*Discord note:* a Lost player on Discord can still talk. That weakens the effect but does not break it, since recovery still needs the stabiliser and the location. A "house rule" prompt in the lobby suggests in-game voice.

### 2.5 The three systems

Each uses testimony, needs two places at once, and takes about 3.5 minutes.

1. **Generator: Conflicting gauges.** Install fuses, then set breakers from a panel in another room. The panel reads differently for each player. Compare readings, find who is distorted, or walk to the grounded instrument.
2. **Ventilation: Blind guide.** One player on the security monitors guides another through maintenance tunnels. The monitor may show a teammate who is not there.
3. **Communications: Matching signal.** Two players at separate consoles describe symbols and tones. One symbol is altered for the Subject. Agree on the odd one out.

A wrong answer costs time, triggers a loud event and drains stability. It never blocks progress.

### 2.6 Anomalies

| Anomaly | Role | Works over Discord? | Ships in |
|---|---|---|---|
| **Distorter** | Changes room look, signs, gauges, markings for one player | Yes | Prototype |
| **Mimic** | Fake teammate that replays that player's real recorded movement | Yes | Prototype |
| **Whisperer** | Directional whispers, breathing, footsteps, name calls | Mostly | Prototype |
| **Watcher** | Distant figure. Sometimes shown to everyone *except* its target | Yes | Vertical slice |
| **Interference** | Radio static, replayed clips, altered messages | Partly | Vertical slice |

Each match uses three of the five, unannounced.

### 2.7 The Director

A host-side system that decides who experiences what, and when.

- Cycle: **calm → build → peak → relief**. Relief is guaranteed, at least 45 s *(tune)*.
- One Subject at a time for major events. Rotates, weighted towards players who have had less.
- Inputs: stability, isolation, lighting, objective progress, time since last event.
- Never repeats the same anomaly on the same player twice in a row.
- Collapse phase lifts the one-Subject rule.

### 2.8 Equipment

Two hand slots plus one pocket *(tune)*.

| Item | Decision it creates |
|---|---|
| Flashlight | Light now or battery later. Battery is generous; darkness is a mood, not a chore |
| Walkie-talkie | Reach against reliability. Occupies a hand |
| Fuse | Needed, heavy, and stops you holding a light and radio together |
| Stabiliser | Spend on yourself now, or save it to recover a Lost friend |
| Anomaly detector | Tells you *you* are compromised, not what is fake |

### 2.9 Accessibility and safety

- Photosensitivity mode (no strobing), head-bob and distortion sliders, remappable keys.
- Subtitles include false sounds, without marking them as false.
- Mic-free play through pings, gestures and radio phrases.
- Voice replay is off until the *speaker* agrees. Mute and block per player.

### 2.10 Scope

**In 1.0:** one facility (~14 rooms, shuffled locks and routes), 3 systems, 5 anomalies, Lost state, Debrief, 2–4 players, Steam friends and invites, English.

**Not in 1.0:** public matchmaking, monsters that chase, solo mode, consoles, progression, cosmetics, a second map, dedicated servers, AI voice cloning.

**Cut order if behind:** Communications system → Watcher → optional documents → room count down to 10.
**Never cut:** Debrief, Fairness contract, Lost state.
