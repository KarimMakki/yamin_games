# World Conquest

The classic world domination game (what people know as Risk). 2 to 6 players, on a beautiful paper map on a wooden table. Attacker up to 3 wheels, defender up to 2. Never use the famous game's name, logo or map artwork.

`world.js` holds the 42 regions, 6 continents, bonuses and 83 borders. It is checked, and has the same structure as the classic map; load it before `rules.js`.

## Classic rules
- Armies at the start, by players: 2: 40, 3: 35, 4: 30, 5: 25, 6: 20. Regions are dealt out at random, one army each; the rest are placed in turns, in groups of up to 5 to save time. One button places all of mine sensibly.
- 2 players: a neutral army holds a third of the map, defends, and never attacks.
- **Reinforce:** regions divided by 3, rounded down, at least 3, plus continent bonuses, plus cards.
- **Attack** as often as you like, from a region with 2 or more armies into a neighbor. Attacker spins 1 to 3 wheels, always fewer than the armies there. Defender spins 2 with 2 or more armies, otherwise 1. Both use the most allowed. Highest against highest, second against second; **the defender wins ties**. Each lost comparison costs one army.
- Taking a region: move in at least as many armies as wheels in the last spin, leaving at least one behind.
- **Fortify** once at the end: move armies between two of your regions connected through your own land. (Option: neighbors only.)
- **Cards:** one at the end of a turn in which you took at least one region. 42 region cards with one of three symbols, plus 2 wild. Three alike or one of each make a set: worth 4, 6, 8, 10, 12, 15, then 5 more each time, counted across all players. If you hold a region shown on the set, 2 extra armies go there, once per turn. With 5 or more cards you must trade a set in.
- Knocking out a player gives you their cards. With 6 or more, trade sets in at once until you hold 4 or fewer.
- Whoever owns the world wins.

## Fighting
- One action holds one round, or a whole "fight to the end" battle, with all its numbers drawn up front as short strings, such as `"641-52"`. A long battle must stay under the engine's size limit; split it if needed.
- Buttons: **Fight once**, **Fight to the end**, **Stop**. Fighting to the end spins visibly for the first round, then plays the rest as a fast rattle with army counts ticking down, a few seconds in all. Let people choose how many armies to risk.
- Show the honest chance of winning before attacking, computed exactly, as an option that is on by default.

## Setup options
- **Goal:** World (classic), Short (24 regions), or Secret missions: conquer two named continents, hold 24 regions, hold 18 with 2 armies each, or defeat a certain color. Missions are classic too, and make games shorter.
- **Rounds:** no limit, or 15 rounds, then most regions wins, armies break ties.
- **Card sets:** rising (classic) or fixed at 4, 6, 8, 10.
- `secret: true` is needed because of cards and missions. Passing the screen every turn is tiring, so with several people on one device use a tap-and-hold "show my cards" instead whenever nothing secret must be shown: see whether that can be done inside the game, with `secret: false` and the hand hidden until held.

## Worth extra care
- **The map makes or breaks this game.** Build it from real geography, not by hand: Natural Earth data is public domain (`ne_50m_admin_0_countries` plus `ne_50m_admin_1_states_provinces` for the USA, Canada, Russia, China, Brazil and Australia). Merge countries and states into the 42 regions, simplify the borders, and bake them into `map.js` with a script kept in the folder. Download only while building; the game itself loads nothing. Enlarge Europe, thin out empty ocean, and make sure shared borders match exactly. Soft paper colors per continent, dashed sea routes, little drawings in the oceans.
- Check in a test that regions that touch on the map are exactly the land links in `world.js`.
- Army counts sit in large, tappable badges with the owner's color and symbol. On a phone the whole world must fit in landscape, and in portrait the map can be dragged and pinched with badges staying readable.
- Picking an attacker dims everything that can't be attacked. The last fight stays visible as an arrow.
- When a continent is completed, celebrate it briefly.
- Computer players: easy attacks at random when stronger; medium goes for continents and keeps borders; hard weighs exact battle odds, continent progress, choke points, breaking others' continents, card timing and finishing off weak players. None may stall: test that computer games end.
