# Honeycomb Isle

The classic hexagon island game of settling and trading (what people know as Catan). 3 or 4 players; two people simply add a computer. Two wheels added together. Never use the famous game's name, card art or texts.

## Classic rules
- Island of 19 hexagons: 4 forest (wood), 4 meadow (wool), 4 field (wheat), 3 clay pit (clay), 3 mountain (stone), 1 wasteland. Number discs: one 2 and one 12, two each of 3, 4, 5, 6, 8, 9, 10, 11. Shuffled each game; 6 and 8 are never neighbors.
- 9 harbors around the coast: four 3:1, and one 2:1 for each resource.
- Start: in turn order, then in reverse order, each player places a settlement and a road beside it. The second settlement brings one resource from each hexagon around it. Settlements are always at least two edges apart.
- **Turn:** spin both wheels. Every hexagon with that total gives 1 resource per settlement and 2 per city beside it. Then trade and build in any order. A growth card may be played at any time on the turn, even before the spin.
- The bank has 19 of each resource. If it can't pay everyone, nobody gets that resource, unless only one player is owed: they get what is left.
- **A 7:** everyone with more than 7 cards discards half, rounded down. The spinner moves the Fox (our robber) to another hexagon, which stops producing, and steals one random card from a player beside it.
- **Costs:** road = wood + clay. Settlement = wood + clay + wheat + wool. City, replacing a settlement = 3 stone + 2 wheat. Growth card = stone + wheat + wool. Per player: 15 roads, 5 settlements, 4 cities.
- **Trade** with players, or with the bank at 4:1, 3:1 or 2:1 by harbor.
- **Growth cards** (25): 14 Rangers (move the Fox and steal), 5 victory points, 2 free roads (two each), 2 harvest (any 2 resources), 2 monopoly (everyone hands over one resource). Play at most one per turn, and never one bought this turn. Victory points stay secret until they win.
- **Longest road:** at least 5, 2 points. **Most Rangers:** at least 3, 2 points. Ties keep the current holder; if a road is cut and others tie for longest, nobody holds it.
- Settlement 1 point, city 2. First to 10 points **on their own turn** wins.

## Setup options
- Points to win: 8 (short), 10 (classic), 12.
- Board: random (classic) or balanced (no two same resources touching much, fair harbors).
- Friendly Fox: off by default. When on, he can't rob anyone with only 2 points.

## How it fits the engine
- `secret: true`: resources and growth cards are hidden; card counts are public.
- Trading: the active player makes one offer to everyone. `turn()` then asks each other seat in order to accept or decline, computers instantly, and the active player picks among those who accepted. People on one shared screen should not have to pass it around for every offer: let the active player tick who agreed out loud, since they sit together, and ask separately only online players and computers.
- On a 7, seats that must discard are asked one after another.
- The stolen card is random, so it is drawn when the action is made.

## Worth extra care
- **The island must be gorgeous:** hexagons with little trees, sheep, wheat and rocks, a sandy coast, gently moving water, harbor piers, and wooden houses and roads in player colors with symbols.
- When the wheels land, matching hexagons glow and resources fly from them to each player's hand. This is the best moment in the game, so make it feel generous.
- Build buttons show the cost, light up when affordable, and highlight every legal spot when tapped. If something can't be built, say what is missing.
- Trading in as few taps as possible: tap what I give, tap what I want, send. Suggest bank trades that make something affordable.
- Number discs show how likely each number is with small dots underneath, as is traditional; 6 and 8 in red.
- On a phone, the island fits the width, with the hand and build buttons below. Corners and edges are tiny, so use nearest-target tapping with a confirming second tap for placements.
- Computer players: rate spots by production odds, variety and harbors; plan for a road, city or card strategy; judge trades by what they need and by how close the other player is to winning; place the Fox on the leader. Easy trades generously and builds at random. Test that computer games end.
