[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/h2tran/mf-turn-based-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/h2tran/mf-turn-based-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

# Emberfall Tactics

Chapter I — Hold the Ford of the Ashen River. A turn-based tactics game:
your five-strong company (knight, archer, pyromancer, cleric, lancer) holds
the only ford against Warlord Vex and his raiding band. Initiative turn
order, movement and attack-range overlays, damage forecasts that explain
themselves (cover, high ground, shieldwall, charge), terrain that changes
the plan — forest, hills, villages, a watchtower ruin — and an enemy AI
that weighs expected damage, kills, cover, and the counterattack it would eat.

An entry for the make.fun [best turn-based tactics game bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
Original idea, art, sounds and names; no libraries, no assets, no network —
hand-written HTML5 canvas and WebAudio synth, split into one-job modules
under `game/src/` (config, state, pathing, combat, ai, render, main).

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically).

- Fastest unit acts first; the **Turn Order** panel shows who is still to act.
- Click your active unit's blue tiles to move; red tiles are its threat range.
- Hover an enemy in reach for the **damage forecast** — damage, hit chance,
  crit, counterattack, and exactly why. Click to strike.
- Forest and ruins grant cover; hills extend a bow's reach; villages heal.
- Knight shields adjacent allies, cleric mends, pyromancer splashes,
  lancer charges and rides clear after striking. Level up by fighting.
- Win by breaking Vex; lose if the company falls.
- Keyboard: arrows/WASD cursor, Enter confirm, Space/E end turn, Esc cancel.
