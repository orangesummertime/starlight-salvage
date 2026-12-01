# starlight-salvage

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/orangesummertime/starlight-salvage/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/orangesummertime/starlight-salvage/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original single-screen arcade game for the make.fun "Make the best arcade game" bounty. You fly a salvage drone over a derelict scrapyard, blasting the scrap raining down before it hits the deck.

- **Fly** with Arrow keys / WASD or the mouse; **fire** with Space or click.
- **Blast the scrap**: mites (fast triangles), spinners (weaving diamonds) and hulks (armoured hexagons, 3 hits, split into mites when they break).
- **Chain kills into a combo**: every 4 chained kills raises the score multiplier, up to x5. But a bolt that flies off the top of the screen unspent breaks the combo — so fire deliberately, not wildly.
- **Close kills pay double**: scrap blasted near the drone scores a POINT-BLANK bonus.
- **Gold surge cells** drift down: blast or catch one for bonus points and 5 seconds of rapid fire.
- **Three lives.** Scrap that hits the deck or rams the drone costs a life; the game-over screen always names the last blow. Clearing a wave pays a bonus and the next wave comes faster and heavier.
- **P** pauses, **R** restarts instantly, **M** mutes. All sound and music is synthesised live with WebAudio — no audio files, no network.

## Run it

```sh
node serve.ts
```

then open http://localhost:8080. The game needs no network request: every script, image and sound is a file under `game/` or synthesised in code.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `game/index.html` — the page; `game/src/` holds the game, one job per file: `config.js` (tuning and palette), `random.js` (seeded RNG), `audio.js` (synthesised sounds and music), `input.js` (keyboard and mouse), `world.js` (rules, waves, scoring, lives), `render.js` (all drawing and screens), `shots.js` (screenshot staging), `main.js` (boot and game loop).
- `screenshots/` — 4 real renders of the game in a browser (cover first).

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=j6ctznzy&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
