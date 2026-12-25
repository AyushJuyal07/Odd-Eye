# Tech stack and architecture

## 1. The constraint that decides the engine

Development machine, checked 25 Dec 2026: Ryzen 5 5500U, integrated Radeon graphics, **8 GB RAM** (7 usable), 72 GB free on C: and 43 GB on D:. Multiplayer testing means running 2–4 copies of the game at once on it.

| Engine | Fit | Verdict |
|---|---|---|
| **Godot 4** | Small install, light editor, free with no royalties, built-in multiplayer, can run headless test clients | **Chosen** |
| Unity 6 | [At least 8 GB RAM](https://docs.unity.com/en-us/engine/6000.0/manual/get-started/install-and-upgrade/getting-started-installing-unity/system-requirements) just for the editor. Better asset store and voice services, but little room for multi-client tests | Fallback if RAM is upgraded and Godot fails the Phase 0 gate |
| Unreal 5 | Best visuals, but [32 GB RAM and 8 GB VRAM recommended](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine) | Not workable on this machine |
| Three.js / browser | Familiar if you know JavaScript, but weak for lighting, Steam and voice | Rejected |

**What we give up:** fewer ready-made realistic assets, and we assemble voice chat ourselves. Owning the voice pipeline is also an advantage, because Mimics and Lost players need to alter it.

A RAM upgrade to 16 GB, if the laptop allows it, is the best-value purchase for this project.

## 2. Stack

Versions checked 25 Dec 2026. Pin them, and upgrade only between phases.

| Area | Choice | Notes |
|---|---|---|
| Engine | Godot **4.8** | Released 10 Dec 2026. If a plugin misbehaves, fall back to 4.7.2 |
| Language | GDScript, static types required | No .NET install, fast iteration |
| Renderer | Forward+ with quality tiers | Phase 0 benchmark decides; Mobile renderer is the fallback |
| Networking | Godot high-level multiplayer, host-authoritative | ENet locally, Steam peer online |
| Steam | GodotSteam GDExtension **4.24** (lists Godot 4.4+) | Lobbies, invites, relay. App ID 480 for early testing |
| Voice | [TwoVoIP](https://github.com/goatchurchprime/two-voip-godot-4) **7.0.2** | Opus and noise suppression. 6.6.2 fixed loading on 4.8 |
| Tests | GUT 9.7.1 | Confirm on 4.8 in Phase 0 |
| 3D | Blender, Poly Haven and ambientCG materials, Mixamo animations | Check the licence of every asset |
| Audio | Freesound (CC0 only), Sonniss GDC packs, own recordings, ffmpeg | Record sources in `CREDITS.md` |
| Source control | Git + Git LFS (both installed) | LFS for models, textures and audio |
| CI | GitHub Actions | Tests, seed solver and Windows export |
| Playtest builds | itch.io (private), then Steam Playtest | |
| Crash and balance data | Local log files, opt-in upload later | No personal data, no voice |

There is no backend, database or server bill. Friends host, and Steam relays the traffic.

## 3. Core architecture: World and Perception are separate

This is the rule that makes the game possible. Everything else follows from it.

```
HOST                                          EACH CLIENT
┌────────────────────┐   replicated to all   ┌──────────────────────┐
│ WORLD STATE        │ ────────────────────► │ World view (truth)   │
│ doors, items,      │                       └──────────┬───────────┘
│ puzzles, stability │                                  ▼
└─────────┬──────────┘                       ┌──────────────────────┐
          ▼                                  │ PERCEPTION LAYER     │
┌────────────────────┐   sent to ONE player  │ local overlay only:  │
│ DIRECTOR           │ ────────────────────► │ ghosts, sounds,      │
│ picks Subject,     │   "directive"         │ materials, readings  │
│ event, timing      │                       └──────────┬───────────┘
└─────────┬──────────┘                                  ▼
          ▼                                     What the player sees
┌────────────────────┐
│ EVENT LOG          │ ───► Debrief screen, balance data
└────────────────────┘
```

**Rules**

1. Perception never writes to World state. It cannot open a door, move an item or change collision.
2. A directive is small data: `{id, type, target_player, anchor, seed, start, duration, intensity}`. The client renders it locally.
3. Every perceived value goes through one function, `Perception.read(object, property)`. UI and puzzles never read the world directly for display.
4. Every directive must name its `counter_check` (Fairness contract). The Director refuses one without it.
5. All directives and player reactions are logged, which gives us the Debrief.
   The one exception to "sent to one player": Lost players receive a read-only marker for active fakes, because they can see them.
6. Puzzle answers are validated on the host against World state.

### Networking

- Player movement: owned by each client, interpolated by others. Fine for co-op among friends; no rollback.
- Items, doors, puzzles, stability, Director: host only. Clients send requests, the host confirms.
- If the host leaves, the match ends cleanly with a Debrief. No host migration in 1.0.
- Clients can reconnect to a running match within 60 s.
- Because it is a friends-only game, we do not build anti-cheat. The host's machine knows every directive, but the host player's UI never shows it.

### Voice

```
mic → noise suppression → Opus → host relay → per-listener filter → 3D playback
                                               ├ proximity: distance and walls
                                               ├ radio: band-pass, static, dropouts
                                               └ Lost: whisper/knock transform
```

The per-listener filter is applied on the receiving client. Mimic clips come from a rolling memory buffer (last ~60 s of speech per consenting speaker), already on the receiving client. Nothing is written to disk, and the buffer is wiped at match end.

### Mimic movement

Each client already receives teammates' positions. Keep a rolling buffer of them, then replay a segment through the same character scene. It moves like the real person because it *is* the real person's movement.

### Match generation

`seed → place locks → place keys in reachable rooms → place items → solver check → accept or reroll`

The solver runs in CI over thousands of seeds for 2, 3 and 4 players. One failure fails the build.

## 4. Project layout

```
game/                 Godot project
  core/               match state, seed generator, solver, event log
  net/                transport (ENet/Steam), lobby, session, reconnect
  player/             controller, inventory, interaction, stability
  perception/         directives, overlay, Perception.read, anomalies/
  director/           pacing, Subject selection, event catalogue
  objectives/         generator, ventilation, communications, elevator
  voice/              capture, routing, filters, clip buffer
  world/              rooms/, props/, lighting
  ui/                 menus, lobby, settings, debrief
  assets/             models, textures, audio (LFS)
  tests/              unit, seed solver, headless clients
docs/                 DESIGN.md, TECH.md
PROGRESS.md           what is done and what remains
CREDITS.md            source and licence of every asset
```

Rooms, anomalies and pacing values live in Godot resource files, so tuning needs no code change.

## 5. Performance targets

| | Low (this laptop) | Recommended (GTX 1060 class) |
|---|---|---|
| Resolution / FPS | 720p, 40+ | 1080p, 60 |
| Lights affecting a room | 4 | 8 |
| Shadows | Flashlight only | Flashlights + 2 |
| Volumetric fog, reflections | Off | On |
| Draw calls | under 800 | under 1500 |
| Memory | under 1.5 GB | under 3 GB |
| Network per client | under 15 KB/s each way with voice | same |

These are targets, not measurements. Phase 0 checks them.

## 6. Testing

| Layer | How |
|---|---|
| Rules (stability, Director, solver) | GUT unit tests |
| Multiplayer | Host + 3 headless clients on one PC, with simulated lag and packet loss |
| Isolation | Test that a directive for A never alters the World and never reaches living players B or C |
| Voice and Steam | Two real PCs with two Steam accounts. Cannot be tested alone |
| Fun and fear | Recorded playtests with the scorecard below |

**Playtest scorecard:** times players disagreed about reality · times someone acted on something false · longest unbroken quiet spell · "that was unfair" moments · asked to play again?

## 7. Technical risks

| Risk | Early check | Fallback |
|---|---|---|
| Godot 4.8 too slow on this GPU | Phase 0 benchmark | Mobile renderer, then fewer lights |
| Plugins fail together on 4.8 | Phase 0 spike | Godot 4.7.2 |
| Voice echo or delay | Phase 0 two-PC call | Push-to-talk default, headset notice |
| Mimic looks fake | Phase 1 test | Greater distance, darker placement |
| Not enough testers | Recruit in Phase 1 | Discord horror and Godot communities |
