# Senja Orbit

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/dikafebrianyanto-a11y/best-arcade-game-01/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/dikafebrianyanto-a11y/best-arcade-game-01/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original arcade game for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000): defend the last green planet at dusk. Foes drift in from the dark and you hold the orbit — a cannon riding a ring around the planet, aimed with the mouse, fired with click or Space.

## Play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request: `game/` is plain static files.

| Control | What it does |
| --- | --- |
| Mouse | Aim the cannon |
| Click / Space (hold) | Fire |
| Arrow keys / A / D | Swing the cannon |
| P / Esc | Pause |
| R | Restart after game over |
| M | Mute |

## The game

- **One rule, ten seconds to learn:** shoot everything drifting toward the planet before it touches it. The planet has three shields; lose all three and the run ends.
- **Four foes, four behaviours:** embers drift straight in, darts streak fast, splitters break into two embers when shot, bulwarks take four hits.
- **Scoring that pays for risk:** kills chain a combo (up to double points), and a kill close to the planet pays a 50% close-call bonus. Clearing a wave pays 100 points per wave number.
- **Power-ups:** kills sometimes drop a capsule — shoot it to claim spread shot, rapid fire, or a shield that absorbs one hit.
- **Escalation:** each wave spawns more foes, faster, with new kinds unlocking on waves 2, 3 and 4.
- **Feel:** screen shake and a red flash on every planet hit, explosion particles and shockwave rings, floating score text, synthesised WebAudio sound (laser, explosion, power-up chime, wave fanfare) with no audio files.

## Screenshots

The four shots in `screenshots/` are real renders of this code, staged by `game/src/shots.js` and captured in a browser:

| Shot | Scene |
| --- | --- |
| `1-play.jpg` | Mid-game, wave 3 — score, shields and wave on the HUD, combo running |
| `2-surge.jpg` | Wave 4 surge — spread shot active, a power-up capsule drifting in |
| `3-title.jpg` | The title screen over the drifting attract mode |
| `4-end.jpg` | Game over — final score, wave reached, foes down, best combo |

Reproduce any of them with `?shot=play|surge|title|end&seed=N` (see `shots.json` for the exact queries used).

## Structure

- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` (the kit's starter, unchanged).
- `game/index.html` — the page: one full-screen canvas.
- `game/src/config.js` — every tuning number, colour and label.
- `game/src/random.js` — the seeded generator behind `?seed=N`.
- `game/src/input.js` — mouse and keyboard, read fresh every frame.
- `game/src/audio.js` — all sound, synthesised with WebAudio.
- `game/src/world.js` — the rules: spawning, waves, collisions, combos, power-ups, particles.
- `game/src/render.js` — the canvas painter: space, planet, cannon, foes, HUD and screens.
- `game/src/shots.js` — the staged screenshot scenes and their autopilots.
- `game/src/main.js` — boot and the fixed-step game loop.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see `LICENSE`.
