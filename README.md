# OmegaTraps (working name)

Private. A top-down trap defense game for OmegaQuests (original game, art drawn in code, no images).
`web/` deploys to the Cloudflare Worker `omegatraps` on every push to `main` (once the repo is connected in Cloudflare).
No sign-in and no database: progress saves only in the browser (`omegatraps-save-v1`, settings in `omegatraps-settings-v1`).

## Phase 0 preview (build 0.9)
- **Map**: 23 x 15 grid, the **Keep** in the middle, gates on all four sides. The next wave's gates flash red.
- **Walls** change the path. Monsters follow the cheapest way to the Keep; a wall costs 1000 steps to go through,
  so if ANY open way exists they take it, however long. If every way is closed, they walk up to a wall and **bash** it down.
  In build mode a dotted line shows each path, with its step count, and turns red with 💥 where they will bash.
- **Starting walls** (0.6, were unbreakable rocks in 0.2-0.5): the `ROCKS` squares start each game with free walls. Remove one and it goes to Keep storage.
- **Floor traps**: Spikes (stab everything on the square), Tar (slow), Fire (wave 2; burn over time, double on tar-soaked monsters).
- **Side traps** (0.2): go on one SIDE of a wall or rock (tap near that side) and work straight out from it. Bounce (wave 3) knocks a monster in front 2 squares straight out from that side, stopping at walls (Boulderback 1, boss never), so players can build "break rooms" (recyclers), Darts (wave 4) shoot monsters up to 2 squares out. Data: `side[cell*4+dir]`.
- **Zapper** (0.3, wave 5, side trap): zaps a monster in front, chains to 3 more within 1.4 squares, brief slow.
- **Gas** (0.3, wave 6, floor): poison cloud (radius 1.5, 3 s). A cloud touching a Fire trap explodes (BOOM, 25 dmg).
- **Upgrade** (0.2): Mk II and Mk III for any trap: +50% damage and -25% reset time per level (tar slows more). Cost = trap cost x1, then x2. Blue ring = reset timer.
- **Armory** (0.6): a tap/click during a wave uses your weapon. Club (start), Sword (cleave), Mace (stun, even boss), Bow (fast arrows from the Keep), Wizard Staff (fireball circle). Each has Mk levels (stone) and rarity (iron, crystals). `WEAPONS` in game.js. Rockjaw's arrival toast reminds players to tap him.
- **Hero mode** (0.7): H or the Hero view button. Close-up camera follows your hero (2D top-down). Pick Warrior (Whirlwind, Ground Slam), Archer (Volley, Sticky Arrow) or Wizard (Fireball, Frost Nova). WASD/arrows or tap-to-walk (BFS path), auto-attack nearest monster in range, spells on Q/E. Monsters touching the hero hurt it; knocked out = back at the Keep in 5 s. Hero damage x Armory weapon power. Picking a build tool returns to sky view. `HEROES` in game.js; class saved in settings.
- **Damage numbers** float up; **critical hits** (double damage) use the big Bangers font in yellow-orange with "CRIT".
- **Loot** (0.5): stone from everyone (walls, traps, Mk levels); iron (Scuttlers 35%, Boulderbacks) and crystals (Boulderbacks 35%, boss) for **rarity** upgrades Common > Uncommon > Rare > Epic > Legendary > Mythic (+30% damage each; Epic+ Bounce pushes 3). Since 0.9 rarity belongs to a trap TYPE and lasts for all future games (`settings.rarity`, Workshop section of the Armory, two-tap confirm). Only traps placed afterwards get it, and each step adds +50% build cost (`buildCost`). Later idea (D): an upgrade that lowers upgrade costs. Wave bonus in stone. Tables: `DROPS`, `RAR_COST`.
- **Keep storage** (0.5): free starting items each new game (`STORAGE`: 12 walls, 2 spikes, 2 tar, 1 bounce). Removing a free item puts it back in storage.
- **Trap panel** (0.8): tapping any existing trap (or using the Upgrade tool) opens a panel with its stats (damage per hit, reset, crit chance, hits, total damage, kills, crits; tar: slowed count; bounce: bounces) and the Mk and rarity buttons. Stats live in `S.stats` (saved).
- School-version idea (D): rarity paid with class coins or food truck topic gems.
- **Monsters**: Mudling, Scuttler (fast, wave 3), Boulderback (tough, smashes walls, wave 5), Rockjaw boss (wave 10).
- **Waves**: 10 in the preview (gates: W only for waves 1-5, W+E 6-8, +N 9, all four on 10), then endless mode. `allTraps: true` in config.js opens every trap from wave 1 (preview).
- **Guide**: step-by-step coach for the first wave (skippable), then short tips when things unlock. ☰ menu has the rules.
- Keys: 1-9, 0 tools, H hero view, Q/E spells, WASD/arrows walk, Space start wave, F speed, Esc menu, right-click removes.

## Files
- `web/index.html`, `web/style.css`, `web/config.js` (name + build number), `web/game.js` (everything else)
- `web/fonts/Bangers-Regular.ttf` (SIL Open Font License, `web/fonts/OFL.txt`), used for crits and banners.
