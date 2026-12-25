# Quick Hands

A rush of tiny games for 2 to 8 players. The TV says "Pour the tea!", every phone turns into a teapot, and about five seconds later everybody sees who poured, who spilled and who was best.

## Rules

- **A match** is 20 mini-games, between four and five minutes. Options: 10, 20 or 30.
- **Every mini-game**: the curtain closes, a card shows the two or three words and a phone with a finger doing it, the curtain opens, everybody plays at once, everybody reacts.
- **Faster**: after every five games the speed goes up: 1, 1.12, 1.24, 1.36, 1.46, 1.55.
- **Bosses**: every tenth game is longer, harder and worth triple.
- **Points**: made it 2, the best one 1 more. No extra point when everybody who took part made it equally well. "All together!" gives everybody 3 or nobody anything. The hot potato gives 2 to all but one.
- **Lives** (option): everybody has three; a miss costs a life, a beaten boss gives one back. The last one with lives wins; points break a tie. Whoever is out plays on for fun and still collects points, but can't come back. Games that hang on the others (rope pulling, pies) cost no life; spoiling "All together!" and holding the potato do.
- **Extra time** (per player, on the phone or on the TV before a match): the clock runs a third slower and margins are wider. Where everybody shares one clock, such as the rope, only the margins are wider.
- **Computers**: easy, medium, hard. They play through the same finger as people, with a reaction time, a shaky aim and now and then a silly mistake. They also take over lost phones.

## Decisions

- **The phone is the judge.** It runs its own copy of the mini-game and uses the time stamp of each touch. The TV only hears the outcome, so a slow connection costs nobody anything. All phones know the TV's clock (they ask it a few times and trust the quickest answer), so everybody starts at the same moment. A phone that hears the news late still gets its full time.
- **Old fingers don't count.** A finger that is down when a mini-game starts is ignored until it is lifted, and new presses count only after a quarter of a second.
- **A pause starts the interrupted mini-game again**, with a new puzzle, so nobody loses by a phone that locked.
- **One square for everything.** Every mini-game is drawn in a square of 1000 by 1000, which fits any phone, upright or sideways. No tilting, no vibration needed, sound is never the only clue.
- **No repeats in a match**, neighbors are of different kinds, the first one is easy, and a rematch first picks what wasn't played last time.
- **No flashing.** Reactions move and bounce; brightness doesn't blink.
- Everybody is a knitted **mitten**, known by color, symbol and name.

## The mini-games

| Kind | |
|---|---|
| Timing | Stop at 5! (`clock`, the number changes), Pour the tea! (`tea`), Jump the rope! (`rope`), Stack the pancakes! (`pancakes`) |
| Reacting | Red birds only! (`birds`), Grab the toast! (`toast`), Do the opposite! (`opposite`) |
| Aiming | Catch the apples! (`apples`), Ring the bell! (`bell`) |
| Remembering | Copy the tune! (`tune`), Follow the pea! (`cups`), What's gone? (`magpie`) |
| Counting and finding | Count the sheep! (`count`), Find the odd sheep! (`flock`), Find the pair! (`socks`) |
| Drawing | Trace the shell! (`snail`), Draw a circle! (`circle`) |
| Fast fingers | Run! (`run`), Wind it up! (`wind`), Wipe the window! (`wipe`) |
| Keeping still | Don't touch! (`nothing`), Hold still! (`still`), Tiptoe! (`tiptoe`) |
| Each other | All together! (`together`), Pass the potato! (`potato`), Pull the rope! (`tug`), Pick your own pie! (`pies`) |
| Bosses | Obey the chef! (`chef`), Dodge the acorns! (`storm`), Out of the maze! (`maze`) |

## Adding a mini-game

1. Copy the file in `minis/` that is most like it, for example `tea.js`.
2. Add its name to the list in `minis/list.js`. The TV, the phones and the tests all load from there.
3. Run `node quick-hands/test.js yourgame`, then `node quick-hands/play-test.js minis yourgame` and `... pics yourgame`, and look at the pictures.

```js
QH.mini({
  id: 'tea', kind: 'timing', say: 'Pour the tea!', how: 'Hold. Let go before it spills', seconds: 5.5,
  make: (rnd, { level, n, human }) => ({ ... }),  // the puzzle, the same for everybody. Small, plain data
  start: (d, me) => ({ ... }),                    // one player's state. Plain data: it is sent to the TV
  down(s, d, p, t, me) {}, move(...) {}, up(...) {},  // a finger at p.x, p.y (0 to 1000), t seconds after the start
  step(s, d, t, me, dt) {},                       // 60 times a second
  over: (s, d, me) => QH.miss('Too slow'),        // time is up: how did it go?
  phone(g, s, d, t, me) {},                       // paint the phone, 1000 by 1000
  tv(g, s, d, t, a) {},                           // paint one player's window on the TV, 360 by 300; a.mitt(g, x, y, size, { mood }) draws the player
  bot(b, s, d, t, me) {},                         // the computer's finger: b.after(), b.slip(), b.off(), b.down(), b.to(), b.up(), b.tap(), b.once()
  demo: { d: { ... }, from: 0, to: 2.4, do: [[time, x, y, down], ...] },  // the short picture: a puzzle and what the finger does
});
```

- **It is over** as soon as `s.r` is `QH.win(quality, note)` or `QH.miss(note, { flop, fx })`. Quality from 0 to 1 decides who was best. `flop` is the funny word above the head, `fx` what happens to the mitten: `wet mud pie soot dizzy flat asleep`. `spare: true` never costs a life.
- **Time**: `t` already contains the speed, so don't do anything about it. For wider margins with extra time use `me.ease` (1 or 1.6).
- **Everybody in one picture** instead of windows: `stage(g, t, d, list, o)` with 1600 by 700, instead of `tv`. `aside: true` puts the result words next to the mittens when they stand below each other.
- **Useful marks**: `best: 'Roundest'` (the word for the best one), `easy: true` (may open a match), `boss: true`, `one: true` (only one finger counts), `same: true` (everybody must share one clock), `real: true` (never sped up), `flat: 2` (fixed points), `sheet` (background color), `cues(d)` (sounds at set times).
- **Players who depend on each other**: `settle(list, d, hub)` decides for all at the end. `hub` is for things that travel between phones during play; see `potato.js`.
- One look should be enough to know what to do. If the picture on the card doesn't explain it, change the game, not the text.

## Files

`core.js` rules, computers, the program of a match · `draw.js` mittens and other drawings · `sound.js` · `game.js` the TV · `phone.js` the phone · `minis/` one file each · `test.js` without a browser, about 15 seconds · `play-test.js` in Chrome with real touches; its first lines list what it can do.
