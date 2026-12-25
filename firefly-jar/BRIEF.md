# Firefly Jar

A phone game for 2 to 8 players around one TV. An original game, not a version of an existing one.

Gnomes catch fireflies in a meadow at night. Holding your lantern up calls the fireflies to you, but it also shows everybody where you are, and the owl does not like lanterns. Whoever has the most fireflies when the sun comes up wins.

## How it differs from the other phone games on the shelf
- **Ghost in the House** is one ghost against the hunters, with flashlights as weapons. Here everybody plays for themselves and the light is a risk you choose.
- **Magpies** is carrying things home. Here nothing is carried anywhere: the jar is on your back, and it can be emptied.
- **Hide in the Crowd** hides players among computer villagers. Here the hiding place is the dark itself.

## The rules
All numbers are in `rules.js`, in `T`.

**A night** lasts 60 seconds. For the last 8 the sun comes up: the meadow gets bright, and no new owl, mushroom or golden firefly appears. A game is 2, 3 or 5 nights (3 by default), each in another meadow, and the fireflies of all nights are added up.

**Controls:** a joystick and one button. **Hold Lantern** to have it up, let go to have it down.

**The lantern.** While it is up, every firefly within 250 steps flies to you (to the nearest lantern, if there are several). You walk at 80% speed. Walking into a firefly catches it, lantern or not, so a patient gnome can also pick them up in the dark.

**Boo!** A gnome with the lantern down who bumps into a gnome with the lantern up frightens them. Out of the frightened jar get 2 fireflies plus one more for every 5 in it; 2 of them go into the jar of the one who said Boo, the rest fly off and can be caught again by anybody. The frightened gnome stands still for a second, then cannot be frightened again for 4.5 seconds. The one who said Boo needs 4 seconds before the next one. A gnome in the dark can never be frightened, and neither can one with an empty jar.

**The owl** comes every 9 to 14 seconds. It hoots first (a message on the TV, its eyes in the trees, all phones buzz), and 1.7 seconds later it flies in and steers at the nearest lantern that is up. Whoever it reaches loses half the jar, rounded up, and stands still for 1.4 seconds. All lanterns down: it flies across and finds nobody.

**The golden firefly** counts for 3. It flees from every lantern, faster than a gnome with the lantern up can walk, so it has to be caught in the dark. Never more than one at a time.

**Mushrooms** come up every 6 to 10 seconds, at most two at once, and wilt after 15 seconds:
- **Honey:** for 7 seconds fireflies within 330 steps come to you even with the lantern down.
- **Jar lid:** at the next fright (gnome or owl) nothing gets out. Once.
- **Quick boots:** 45% faster for 6 seconds.

**Meadows:** The Meadow (open, four bushes), The Pond (half of the fireflies stay over the water, where nobody can walk, until a lantern calls them out), The Orchard (seven trees). Never the same meadow two nights running.

**Fireflies:** 9 plus 3 for every player, at most 34 in the air, and new ones come out of the grass at a steady rate. A night gives about 25 to 35 for a good jar.

**Result:** most fireflies over all nights. With equal fireflies, the one who said Boo more often is ahead.

## What the TV shows
- The meadow under a layer of dark. Every light cuts a hole in it: a lantern a wide one (exactly as wide as it calls fireflies), every firefly a small one, a jar a larger one the fuller it is. So the leader is easier to find in the dark than a gnome with an empty jar.
- A gnome in the dark is a dim figure with only the small mark of its color and symbol. With the lantern up it has its name and the number in its jar above it. While nobody plays (night title, 3-2-1, sunrise) all names are shown, and holding Lantern makes your gnome light up, to find yourself.
- At the top: the night as a line with a moon walking along it, and for every player name, color, symbol and all fireflies so far.
- At sunrise the jars are opened and the fireflies fly off.

## Computer players
Three skills, in `ai.js`. All of them walk to where the fireflies are thickest with the lantern up.
- **Easy** hears the owl late (0.9 to 1.9 seconds, and not at all three times in ten), looks only a short way, sometimes just wanders.
- **Medium** hides in time nearly always, goes for mushrooms nearby, now and then sneaks up on a full jar, sometimes lowers the lantern when somebody creeps up.
- **Hard** hides at once, looks across the whole meadow, sneaks up often, catches the golden firefly in the dark, and nearly always lowers the lantern when somebody creeps up.

## Decisions made while building
- **Hold, not a switch.** Letting go of the button when the owl hoots is the game's best moment, and a held button needs no look at the phone to know whether the lantern is up.
- **Nobody is out.** Everybody plays every second of every night; a fright costs fireflies and a second, nothing more.
- **Gnomes in the dark are dim, not invisible.** Players have to find themselves on a shared TV. Somebody who watches can see a gnome creeping up, and lowering the lantern in time is the defence.
- **The dark is safe.** Only a lantern that is up can be frightened, by a gnome or by the owl. That makes one rule to remember.
- **The fuller the jar, the more gets out,** so the leader is the best one to creep up on, and also the easiest to see.

## Files
`rules.js` one night, pure, also for Node. `ai.js` the computers. `art.js` every picture, drawn by code. `sound.js` every sound, made by code. `game.js` the TV and the phones. `test.js` see its first lines.
