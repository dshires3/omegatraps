# OmegaTraps (working name)

Private. A top-down trap defense game for OmegaQuests (original game, art drawn in code, no images).
`web/` deploys to the Cloudflare Worker `omegatraps` on every push to `main` (once the repo is connected in Cloudflare).
No sign-in and no database: progress saves only in the browser (`omegatraps-save-v1`, settings in `omegatraps-settings-v1`).

## Phase 0 preview (build 0.1)
- **Map**: 23 x 15 grid, the **Keep** in the middle, gates on all four sides. The next wave's gates flash red.
- **Walls** change the path. Monsters follow the cheapest way to the Keep; a wall costs 1000 steps to go through,
  so if ANY open way exists they take it, however long. If every way is closed, they walk up to a wall and **bash** it down.
  In build mode a dotted line shows each path, with its step count, and turns red with 💥 where they will bash.
- **Traps**: Spikes (stab everything on the square), Tar (slow), Fire (burn over time, double on tar-soaked monsters),
  Arrow Wall (built on top of a wall, shoots nearby monsters). Fire unlocks at wave 2, Arrow Wall at wave 3.
- **Bonk**: tap or click a monster during a wave to hit it.
- **Damage numbers** float up; **critical hits** (double damage) use the big Bangers font in yellow-orange with "CRIT".
- **Materials** 🪨 drop from defeated monsters and fly to the counter; a bonus comes with each cleared wave.
- **Monsters**: Mudling, Scuttler (fast, wave 3), Boulderback (tough, smashes walls, wave 5), Rockjaw boss (wave 10).
- **Waves**: 10 in the preview (gates: W, W, W+E, W+E, +N, +N, all four), then endless mode.
- **Guide**: step-by-step coach for the first wave (skippable), then short tips when things unlock. ☰ menu has the rules.
- Keys: 1-6 tools, Space start wave, F speed, Esc menu, right-click removes.

## Files
- `web/index.html`, `web/style.css`, `web/config.js` (name + build number), `web/game.js` (everything else)
- `web/fonts/Bangers-Regular.ttf` (SIL Open Font License, `web/fonts/OFL.txt`), used for crits and banners.
