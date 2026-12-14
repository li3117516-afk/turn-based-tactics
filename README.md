# 烬原棋局 · Ashen Banner Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/li3117516-afk/turn-based-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/li3117516-afk/turn-based-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

An original, fully offline turn-based tactics game. Lead Eileen's
volunteer company across three chapters of grid battlefields — a
forest ambush, a river-fortress assault, and the Ashen King's
throne — moving each unit over painted terrain, checking the combat
forecast, and trading blows with an enemy AI that hunts your wounded
and your healer. If Eileen falls, the battle is lost.

## How to play

Open `game/index.html` in any desktop browser. No build step, no
server, no network: markup, styles, logic, Canvas art and synthesized
WebAudio sound are all in the files under `game/`.

- **Turn order** — your whole company acts, then the enemy does. The
  portrait roster across the top shows both armies; greyed portraits
  have already acted, and clicking one selects that unit.
- **Move & attack** — select a unit: blue tiles are its movement
  range (terrain costs apply, paths preview on hover), red-marked
  enemies are attackable. Move, then attack, heal, wait, or undo the
  move. Attacking first shows a **combat forecast**: damage, hit,
  crit, double attacks and the counterattack you would eat.
- **Weapon triangle** — sword beats axe, axe beats lance, lance
  beats sword (+15 hit, +1 damage). Bows strike at range 2–3 and
  cannot counter adjacent foes; tomes hit resistance; the cleric's
  staff mends allies at range 1–2.
- **Terrain** — forests grant +20 avoid and +1 defence, forts +2/+10
  and heal 20% each turn, villages shelter, mountains and rivers
  block everyone except the pegasus knight, who flies over both.
- **Growth** — hits, kills and heals earn XP; level-ups raise stats
  and fully restore HP. Fallen allies leave the chapter. Clear a
  chapter fast with nobody down for three stars.
- Keys: `D` enemy threat range, `Tab` next ready unit, `Enter`
  confirm attack / end turn, `Esc` cancel or undo, `M` mute, `?` help.
  Campaign progress and stars persist in `localStorage`.

## Content

- **Three chapters**: 林道伏击 (rout the brigands in the woods),
  河湾要塞 (cross the bridges and fell the river-fortress boss), and
  烬原王座 (storm the throne while reinforcements close in on turns
  3 and 5). Each map is hand-laid with forests, forts, villages,
  rivers, bridges and mountain passes that actually matter.
- **Seven heroes**, each with a passive skill: Eileen the lord
  (adjacent allies +10 hit), Bram the armoured knight (iron wall),
  Gordon the axe fighter (rage at low HP), Syl the archer (eagle
  eye), Mia the fire mage (ember crits), Luna the cleric (holy
  light heals), and Fio the pegasus knight (flight, move 7).
- **An enemy AI** that scores every destination and target by
  expected damage, kill value, counter risk and defensive ground —
  it finishes wounded units, snipes your mage and cleric, gangs up
  on the lord, and bosses hold their forts until you are in reach.
- **Presentation**: hand-painted Canvas battlefield with animated
  rivers, chibi unit tokens with drawn weapons, HP bars and level
  badges, movement/attack/danger overlays, damage numbers, crit
  bursts, projectiles, phase banners and a battle log — plus fully
  synthesized sound (swords, bows, tomes, heals, fanfares).

## Repository structure

- `game/index.html` — page, styles and panels (roster, objective,
  log, unit card, forecast, title/result/help overlays).
- `game/src/data.js` — terrain, weapons, classes and the three
  chapters with every unit spawn.
- `game/src/engine.js` — Dijkstra movement ranges, combat forecast
  (triangle, terrain, skills, doubles, counters), threat tiles and
  the enemy AI planner.
- `game/src/art.js` — Canvas painting: terrain, unit tokens,
  overlays, paths and combat effects.
- `game/src/audio.js` — WebAudio synthesis for effects and stings.
- `game/src/game.js` — input, combat resolution, phases,
  reinforcements, XP/level-ups, campaign save and DOM panels.
- `screenshots/` — four real 1280×720 captures: mid-battle movement
  and attack ranges with the forecast, the enemy threat overlay, a
  chapter victory with level-ups, and the chapter-select title.
- `main.ts` — Node 22 hand-in program (standard library only):
  copies `game/` and `screenshots/` to `/output` (or
  `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the vendored
  make.fun library. Deterministic output.
- `vendor/makefun-game.ts` — the competition kit's library, copied
  unchanged.
- `LICENSE` — MIT.

## Run the hand-in program

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
