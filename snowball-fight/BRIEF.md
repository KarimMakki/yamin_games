# Snowball Fight

A live phone game for 2 to 8. Penguins in bobble hats throw snowballs in a snowy yard until only one is still warm. Quick to learn, silly to watch, and nobody is ever hurt: a penguin that loses is a snowman.

## Rules
- Stick to walk. **Throw** sends a snowball the way the penguin looks. A throw bends a little (about 14 degrees at most) towards whoever stands nearest to that line, and leads a moving target a little. Standing still turns the penguin to the nearest other one, so "stop, then throw" always works.
- Three snowballs in hand; a new one takes a second to scoop. A press just before the hand is free still counts.
- **Slide** shoots the penguin forward on its belly for a third of a second, then needs two seconds of rest. Snowballs fly over a sliding penguin, so a slide is how you dodge.
- **Warmth:** three hearts. A hit costs one and pushes you back; for a second after a hit nothing else can hit you. At no hearts you turn into a snowman, which stays in the yard and stops snowballs.
- **Snow heaps** stop snowballs and crumble on the third hit. Trees stop them forever.
- Last penguin still warm wins the round. Points: last one warm 3, second 2 (with 3 or more players), third 1 (with 4 or more). Every penguin you turn into a snowman is 1 more. Going out at the very same moment shares the better place.
- Most points after 3, 5 or 7 rounds wins.

## Parcels
One floats down on a little parachute every few seconds, somewhere in the calm. Walk into it. All six come equally often; cocoa only comes when somebody has lost a heart.

| Parcel | What it does |
|---|---|
| Triple throw | The next four throws are a fan of three |
| Giant snowball | One slow, huge snowball: two hearts, and it rolls straight through snow heaps |
| Quick mittens | Six seconds of throwing as fast as you can press, without scooping |
| Bouncy snowballs | Nine seconds of snowballs that fly further and come back off the fence, heaps and trees, twice |
| Snow globe | Stops the next hit, for up to twelve seconds |
| Hot cocoa | One heart back, and five seconds of walking faster |

A new throwing parcel replaces the old one. The snow globe and cocoa go together with anything.

## The blizzard
- After 10 to 16 seconds (more players, later) a blizzard closes in from all sides, announced three seconds before. What is left is a calm oval that shrinks for 34 seconds, drifts a little off the middle, rests, and then closes completely.
- Standing in the blizzard costs a heart every 2.4 seconds. Whoever hit you last, within 4 seconds, gets the credit.
- So every round ends by itself, after 80 seconds at the latest. Usually a round takes 10 to 30 seconds with 2 to 4 penguins and 25 to 45 with 8.
- When only computers are left, the blizzard hurries up.

## After going out
You float on as a little cloud with the same controls. Throw drops a lump of snow, which lands after three quarters of a second where its shadow is. It never costs a heart: it slows whoever it lands on for a moment, and nobody can be slowed twice in a row. Cloud hits are counted over the whole game and only break a tie in the final score, so going out early is never an advantage.

## Yards, one per round
| Yard | What is different |
|---|---|
| Back Garden | Snow heaps here and there. Always first in the first game, to learn on |
| Frozen Pond | Slippery ice in the middle |
| Pine Wood | Trees that never crumble |
| Fort Day | Little walls of three heaps |

None repeats until all were played. Fewer players get a smaller yard, shown larger.

## Computers
Easy, medium and hard differ in reaction time, aim, seeing a snowball coming, noticing what is in the way, walking out of the blizzard in time, going for parcels and picking a target. They move the same stick and the same two buttons as people and get no other help. They also play for lost phones.

## Open choices that were made
- A shooting game for the cozy shelf: snowballs, penguins and snowmen, so there is nothing to be afraid of for small children.
- One stick only, so aiming is "look where you walk" plus a small bend to the target, and auto-turn when standing still. A second stick would not work without looking down.
- Parcels show what is inside, so going for one is a choice and not a gamble.
- Those who are out can meddle but never decide: snow from a cloud slows and nothing more.

## Testing
`node snowball-fight/test.js` checks rules and skill without a browser. `two`, `eight` and `lost` play in real Chrome with real touches; run them one after another, with no other browser test running, because `lost` also measures drawing time.

## Files
`rules.js` is the whole game without a screen (also used by `test.js`), `ai.js` the computers, `art.js` the drawing of penguins, snowmen, parcels and the yard, `sound.js` the sounds, `game.js` puts it together on the TV and phones.
