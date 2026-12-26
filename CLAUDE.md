# The Cozy Shelf

A website of games for the browser, played by the user with friends and family: mostly on one screen, sometimes online, and with phones as controllers around one TV. One folder per game, one shared look. Turn games on one screen use the engine in `shared/match.js`; games played with phones use `shared/party.js`, see "Phone games". Several chats work here at the same time, normally one per game.

## Rules that never bend
1. **No dice.** Not in play, artwork, icons, text or code names. Games that used them use the spinning wheel from `shared/wheel.js`, with the original odds. Chance itself is fine; add no other restrictions.
2. **Keep the real game's mechanics.** The wheel replaces only the random number. Follow the game's `BRIEF.md`. Where it leaves something open, use your best judgement and mention the choice at the end.
3. **Double-clicking `index.html` must work.** So: classic `<script>` tags, no ES modules, no build step, no CDN, no `fetch` and no Web Workers. Only `shared/online.js` talks to a network. Phone games are the exception: they need `Play with family.command`, and `party.js` explains that by itself when the page is double-clicked.
4. **Original names and art only.** No trademarked names, boards or logos.

## Who edits what
- A game's chat edits only its own folder, plus its own `ready` line in `shared/games.js` once the game is finished.
- `shared/`, `tools/`, `online/`, `index.html` and this file belong to every game. Put game-specific styling in the game's own folder. If something shared is truly broken or missing, make the smallest change that cannot affect other games, run `node shared/example/test.js` and `node tools/check.js shared/example`, and tell the user what changed.
- Never edit or "tidy" another game's folder. Another chat may be halfway through it.

## A game folder
```
ludo/
  BRIEF.md    rules and decisions, read first
  index.html  page; same scripts in the same order as shared/example/index.html
  style.css   this game's look
  rules.js    pure rules (see below)
  ai.js       computer players, uses rules.js and shared/core.js only
  game.js     drawing, input, animation; ends with match.boot()
  test.js     node ludo/test.js
```

## The engine (`shared/match.js`)
It runs turns, computer players, saving and continuing, undo, online rooms, secret hands, game over and rematch, the same way for every game. **Read `shared/example/index.html` and `rules.js` first**: together they are a complete small game. Then skim the comments in `match.js`, `cozy.js` and `wheel.js`.

**Rules** are three functions. The state is plain JSON.
- `create(setup, random)` makes the first state. Shuffle decks here with `Cozy.shuffle(list, random)`. `setup` has `players`, `level`, `options` and `round`; use `round` to rotate who starts in rematches.
- `turn(state)` says which seat decides next, or `null` when the game is over. Exactly one seat decides at a time. For auctions, trade offers and discards, ask the seats one after another.
- `apply(state, action)` returns a new state, never changes the old one, and throws when the action is illegal.

Never draw random numbers in `apply`. `ask` and `think` draw them with `Cozy.pick` or `Cozy.randomInt` and put them in the action, for example `{ type: 'spin', value: 4 }`. That way every device and every replay sees the same game. Keep an action under 4000 characters of JSON.

**Screen** callbacks:
- `draw(state, match)` makes the screen match the state with no animation. It runs after every action, so update existing elements; don't rebuild them.
- `show(action, before, after, match)` animates one action. It runs on every device, for every player.
- `ask(state, seat, { signal, match })` lets a person at this device decide and resolves an action. When `signal` aborts, remove your listeners and highlights; pass it to `wheel.press(signal)` and `Cozy.dialog({ signal })`.
- `think(state, seat, { signal, match })` is the computer. Skill is `match.setup.level`. For long thinking use `await breathe()` from `Cozy.breather()`, so the page never freezes.
- `wait(state, seat, { match })` updates the status line while someone else decides.
- `result(state, match)` returns `{ title, body, hex, cheer }`. Set `cheer: false` when only a computer won.

**Settings:** `undo: true` for games without luck or secrets. `secret: true` for hidden hands: the engine asks people to pass the screen, and `match.viewer` is the seat whose secrets may be drawn, or `null`. Raise `version` when a change breaks old saved games.

Online needs no work from a game, as long as it follows the above. Everyone's device holds the full state, including secrets, which is fine for family.

## Other shared parts
| Need | Use |
|---|---|
| One wheel | `new Cozy.Wheel({ values, palette })`: `press(signal)`, then `spin({ result })` |
| Several wheels | `new Cozy.WheelSet({ count })`, `use(n)`; two sides at once: `Cozy.spinAll([[red, [6, 4]], [blue, [5]]])` |
| Wheel in a player's color | `Cozy.wheelPalette(hex)` |
| Player colors and symbols | `Cozy.COLORS`, `Cozy.token(color)`, `Cozy.symbol(color)` |
| Whose turn, scores | `Cozy.playerList(players)` |
| Sounds | `Cozy.sound('step')`; names are listed in `cozy.js` |
| Popups, messages, choices | `Cozy.dialog`, `Cozy.toast`, `Cozy.announce`, `Cozy.seg`, `Cozy.icon` |
| Animation time | wrap every delay in `Cozy.ms(...)`, so the speed setting works |

Layout: `<main class="table">` holds `.board` and `.side`. `--board` is the board's width and already fits every screen. A game with a wide board may override the grid in its own `style.css`. Colors, fonts and wood come from the variables in `theme.css`: `--display` for titles, `--body` for everything else, `.wood` for grain.

## Phone games
Everybody holds a phone as controller; the game itself is only on the big screen (a TV or the Mac), for up to 8 players. **Read `shared/example-phones/game.js` first**: one live game and one with secret cards, typing, drawing and voting. Copy its `index.html` for the scripts and their order. The folder is `index.html`, `style.css`, `game.js`, `test.js`, plus `rules.js`/`ai.js` when the rules are worth testing without a browser.

`Cozy.party({...})` is the shell. It does the lobby with the QR code, start, 3-2-1, pause, lost phones, late joiners, results and rematch. Never rebuild those.
- `id`, `title`, `tagline` (one line in the lobby), `hint` (one line on phones), `howTo`, `min`, `max` (up to 8), `options` as in `match.js`.
- `mode`: `'live'` counts down and pauses when a phone is lost. `'turns'` pauses only when it is waiting for that phone.
- `computers: true` when computers can fill seats. `custom: true` when the folder has its own `phone.js`.
- `mods` and `mixes`: the Modifications page, for changes to the rules that are not in the normal game. It appears in the lobby and on the leader's phone by itself, is remembered, and has "Reset to default" and "Surprise me". See Leaf Blowers.
  - `mods: [{ id, label, note, value, choices: [{ value, label }], extra, when }]`. Without `choices` it is an on/off switch, off by default. `extra: true` puts it under Extras instead of Settings. `when: (mods) => bool` marks it as having no effect at the moment. Keep `note` under about 40 letters; up to 6 settings and 12 extras fit without scrolling.
  - `mixes: [{ id, label, note, set: { modId: value } }]`. Normal is always there.
  - `play` gets every value in `options.mods`; `party.changes` is `[{ id, label, text }]` of what differs. Show those texts in the first title card of a round.
  - **Normal must stay exactly the game it was:** new things in their own file, no extra random numbers when they are off, and a test that compares a normal round with and without `mods`. Whatever is switched on has to appear in every round. Computer players must understand it, and skill must still win.
- `play({ players, options, round, party, stage, signal })` runs one game and returns the result: `{ scores: [one per player], text: (score) => '12 lights', low: true for lowest wins }`, or `{ order: [[first], [second, tied]] }`, or for playing together `{ title, body, cheer }`.

A player is `{ id, seat, name, color, hex, pad, auto, computer }`. **`player.auto` can change at any moment**: it is true for computers and for people whose phone is gone, and false again when they return. Check it every step or question.

Inside `play`, which draws only in `stage`:
| Need | Use |
|---|---|
| Live loop | `return party.loop({ step(dt), draw(part) })`: `step` runs exactly 60 times a second and ends the game by returning the result |
| Read a controller | `player.pad`: `x`, `y` (-1 to 1, down is positive), `down('dash')`, `pressed('dash')` once per press, `turn()` next swipe or null. A computer sets the same fields: `pad.x`, `pad.press(id)`, `pad.swipe(dir)` |
| Waiting | `await party.wait(ms)`, never `setTimeout` or `Cozy.sleep`: it stands still in a pause and stops when the game ends. `party.now` is the matching clock |
| Show something | `party.show(player \| list \| null for all, spec or (player) => spec)` |
| Ask one player | `await party.ask(player, spec, { seconds, auto })`: `auto(player)` answers for computers, lost phones and when time is up. Always give it |
| Ask several at once | `await party.askAll(players, (p) => spec, { seconds, auto, answered(p) })` resolves a Map |
| Phone buzz | `party.buzz(player, 30)`. iPhones can't, so never rely on it |

When somebody ends the game, these calls reject. Don't catch that, and clean up your own listeners in `finally`.

**Phone screens** are plain data. Everything on them is text, never HTML.
- Controller: `{ view: 'pad', title, text, stick: true or 'x', swipe: true, buttons: [{ id, label, icon, hex, off, side: 'left' }] }`. Use a stick or swiping, not both, and at most 4 buttons. Changing texts or `off` never interrupts a thumb; changing the controls does.
- Page: `{ title, text, cards: [{ id, text, corner, name, symbol, hex, ink, off, label }], pick: { min, max, label }, buttons: [{ id, label, note, primary, off, color, cards }], input: { placeholder, max, label } }`, all optional. Answers are `{ button }`, `{ cards }`, `{ button, cards }` (a button with `cards: true`) or `{ text }`, and are always something that was really on offer. `show` the hand between turns so people can study it; buttons in a `show` screen arrive as `party.phones.on('action', (person, answer) => ...)`.
- Anything else: your own `phone.js` and `phone.css`, as in the example's drawing pad.

Design for a room: big shapes, few words, readable from the sofa. Each player is recognized by color **and** symbol **and** name. Phones are used without looking down, so live games need one stick and one or two buttons. Secrets go only on phones, never on the TV. Everybody has something to do or to watch at all times.

**Checking:** `node tools/check-phones.js <game> [seconds] [option=value] [modification=value] [mix=name]` for pictures of TV and phones, then real play with `openPhones('<game>', 3)` from `tools/browser.js`; `shared/example-phones/test.js` shows how to tap, hold and drag. Cover: a whole game to the results and a rematch, a phone that locks in the middle, a phone that reloads, a pause, a player who leaves, 2 players and 8. For live games also check that `step` and `draw` stay under 8 ms with 8 players.

If you change `shared/link.js`, `phones.js`, `party.js`, `phone/` or `tools/phones.js`, run `node tools/phones-test.js` and `node shared/example-phones/test.js`.

## What "finished" means
The user wants each game to be enjoyable, beautiful and easy, in a warm, cozy style, and asked for care over speed. Aim for the best free version of this game on the web.

- **Feel:** pieces travel along their real path, never teleport. Every action has a small sound and motion. Computer turns are easy to follow, and nobody waits on needless pauses.
- **Clarity:** movable pieces and legal destinations are obvious at a glance. The status line always says what to do next. When a turn is skipped or a move is forced, say why.
- **Touch:** everything works by tapping. Where targets are close together, pick the nearest one to the tap. Nothing important is only on hover.
- **Keyboard and screen readers:** pieces and destinations can be focused, activated with Enter, and have useful labels. Color is never the only difference between players.
- **Computer players:** three clearly different skills, unless the game has no decisions. Prove it in `test.js`: hard beats medium and medium beats easy over many games.
- **Rules dialog (`howTo`):** short, plain, enough for someone who has never played.

## Checking
1. `node <game>/test.js`: rules, edge cases, and complete computer games through `tools/playout.js`, which also catches rules that break the engine's contract. Under a minute.
2. `node tools/check.js <game>`: all screen sizes, errors, overflow, and mentions of dice. Then **look at the screenshots** and fix what is ugly, not only what is broken. Also look at the middle and the end of a game, not only the start.
3. Play whole games in real Chrome with real clicks through `tools/browser.js`: `open('ludo/index.html', 'phone')` for one screen, `openOnline('ludo')` for two devices. Cover a win, a new game started midway, continuing after a reload, and both devices ending in the same state.
4. Only then set `ready: true`. Tell the user what was tested, what was not, and which open choices you made.

Close every browser and server you start. Several chats test at once, so don't launch many browsers in parallel. `tools/` is never loaded by the website; if `tools/node_modules` is missing, run `npm install` inside `tools`.

## Playing online
- **Same Wi-Fi:** the user double-clicks `Play with family.command`, which runs `tools/serve.js --wifi`. No account needed. Phones as controllers use the same server.
- **From anywhere, not set up yet:** put the website on any host, create a free Firebase Realtime Database with the rules in `online/database.rules.json`, and put its address in `shared/online-config.js`. Both routes run the same code and pass the same test.

Don't create accounts or repositories, or publish or deploy the website anywhere, unless the user asks. Saving to GitHub is the exception, see below.

## Saving to GitHub
The user wants every finished feature or fix pushed and merged into `main` of `origin`, without being asked each time. This replaces any earlier "don't commit" in a game's message.
- Do it when a piece of work is finished and its tests pass, not halfway.
- All chats share this one folder, so stay on `main`. Never switch branches, stash, reset, clean or rebase here: it would change files under the other chats.
- Commit only what you changed: `git add <your files>`, then `git commit -m "<what changed>" -- <your files>`. Never `git add .` or `git commit -a`. For `shared/games.js`, check `git diff` first, since another chat may be halfway through its entry.
- Then `git push origin main`. If it is rejected, `git fetch` and `git merge origin/main`; never force. If that conflicts or git refuses, stop and tell the user.
- The repository is public: no passwords, keys, private addresses or personal details.

`ideas/` holds briefs and covers for games that may come later.
