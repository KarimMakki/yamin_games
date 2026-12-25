# Magpies

A live phone game for 2 to 8. Everybody is a magpie over a village and carries shiny things to their own nest. Lovely flying, small mean tricks and funny endings come first.

## Rules
- The stick flies the bird. One button: **tap** to grab what is near (or to drop what you grabbed last), **hold and let go** to swoop. A longer hold swoops further, full after half a second.
- Pressing grabs at once, without waiting to see whether it becomes a hold. A tap a moment too early or too late (up to a fifth of a second) still grabs, which helps on slow Wi-Fi. A tap that just misses something shiny drops nothing, and neither does a tap above somebody else's nest.
- Only what is in a nest counts. Above your own nest everything hops in by itself.
- The most valuable nest wins the round. Points add up over 1, 3 or 5 rounds.

| Treasure | Worth | Weight |
|---|---|---|
| Button | 1 | 1 |
| Coin | 2 | 1.2 |
| Key | 3 | 1.8 |
| Spoon | 4 | 2.4 |
| Teapot | 10 | 5.6 |
| Crown | 14 | 7 |
| Golden egg | 15 | 5.6 |

A magpie lifts 8.6 at most. Even with a full load it keeps a bit under half its speed: heavy, but never a crawl.

**Swooping** into a loaded magpie makes it drop half of what it carries, at least one thing. It then can't be hit for 4.5 seconds. Two that swoop into each other both tumble.

**Raiding:** stop above another nest to pull out the newest things, one at a time, three at most. The nest shakes, a sign shows who the thief is, and the owner's phone says so. If the owner comes home, the thief flees and drops half of the loot. After a raid the nest is covered and safe for 9 to 20 seconds, longest for the poorest nest. So a rich nest is a bit more tempting, but nobody is emptied. Flying past is no raid.

## The village
Everything shows a mark first, and only costs the load and about a second. A nest is never touched.
- **Cat:** a paw circle follows a bird that is low and slow, stands still for the last 0.7 seconds, and then the cat jumps. Fast birds and birds above a nest are safe.
- **Gardener, street sweeper or window cleaner with a hose:** a wedge on the ground shows where the water will go.
- **Scarecrow:** has treasure at its feet. Sometimes it twitches for nothing, sometimes it shouts and blows everybody away, sometimes it tiptoes to another post.

## Surprises
A duck parade carrying shiny things, wind that pushes everybody (two seconds of warning), a dropped jar of buttons, and in every round a golden egg just before the last 30 seconds. In those last seconds more treasure appears, the light turns golden and a beat speeds up.

## Places
The Old Garden, Market Day (a cart with treasure drives through) and The Rooftops (warm chimneys lift heavy birds). Rounds 4 and 5 are evening versions with lamps lit.

## Fairness
- Nests stand mirrored left and right. Treasures are placed so that every nest gets a fair share within easy reach. Some places are still a little better by nature, so `EVEN` in `rules.js` corrects the share per place, measured with thousands of rounds. **After changing rules, places or computers, check this again** (`node magpies/test.js`).
- New treasure leans a little towards poorer nests. It is mild on purpose: playing well must not be punished.
- Sitting in your nest scores nothing, because treasure never comes to you.

## Finding your bird
Eight colors, each with its own hat: bobble hat, straw hat, feather cap, sailor cap, wizard hat, top hat, big bow, flying goggles. Every bird also has its name with a symbol, a cream edge and a colored ring on the ground. Names move apart when birds crowd together. Before each round the phone names your hat, and pressing the button makes your bird hop and call.

## Options
Rounds (1, 3, 5), round length (2, 3, 4 minutes), nests (everyone, pairs, two teams), computer skill, surprises, and mischief: **Gentle** means nests can't be raided, less is dropped and warnings are longer. A team that is short gets a computer bird.

## Computers
They hold the same stick and button as people and see only what the TV shows.
- **Easy** dreams, plans badly, often misses a warning.
- **Medium** is a busy collector that defends itself now and then.
- **Hard** fills its beak, reacts fast and picks its moment.

Each also gets a taste per game: collector, treasure hunter, raider or guard. These win about equally often (about 17 to 34 % each, where 25 is even). Medium beats easy in about 3 of 4 duels, hard beats medium in more than 8 of 10. Computers also fly for lost phones.

## Testing
- `node magpies/test.js` checks the rules and then the balance: starting places, ways to win, skill, catching up. About a minute, without a browser.
- `node magpies/test.js browser` plays real matches in Chrome with real touches: `two`, `four`, `eight`, `teams`, `lost`, `slow`. Name some to run only those. One after another, never together with another browser.
- Pictures land in the temporary folder `cozy-check/magpies-play`.

## Files
`rules.js` is the whole game without a screen, `ai.js` the computers, `art.js` birds, treasures and villagers, `places.js` the three places, `sound.js` the sounds, `game.js` puts it together on the TV and phones. `phone.css` keeps the phone's heading at one height, so the stick never jumps.
