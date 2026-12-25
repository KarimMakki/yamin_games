# Pillow Fort

A phone game (see "Phone games" in ../CLAUDE.md): a live pillow fight for 2 to 8 players. The TV shows the whole room from above at a slight angle, phones are the controllers.

## Rules
- Everybody is a small child in pajamas with 3 hearts. A pillow that hits you costs a heart. No hearts left: you fall asleep. The last one awake (or the last team) wins the round.
- Most rounds wins the match: first to 2, 3 or 5, with at most 5, 7 or 11 rounds. Hits only decide between equals. Children who fall asleep at the same moment share the round.
- After a hit you tumble, and nothing can hurt you for 3.5 seconds. Throwing does not end that.
- You carry one pillow and pick it up by walking over it. There are always at least as many pillows as children awake, and a fresh one falls near anybody who has had none for a while.

## Controls: one joystick, one button
- Joystick: run. You throw the way you look.
- **With a pillow:** a tap is a quick, short throw, holding makes it faster and further. You walk slowly while holding.
- **With empty hands:** pressing just before a pillow arrives catches it.
- **Throwing just before a pillow arrives** knocks it away.
- **The pillow in your arms** stops a quick throw from the front (and is knocked out of your hands). A strong throw goes through. So a tap is fast but can be stopped, a strong throw is slow to make but can't.
- Aim help: a throw bends at most 14 degrees (quick) or 9 (strong) towards somebody almost in front, never round furniture. Computers get none.
- A press while you can't throw yet is remembered for half a second. A pause or a lost phone lets go without throwing.

## Forts
- Beds, sofas, tables and so on never fall. Cushions, blankets, chairs, boxes and towers wobble, lean and fall after a few hits; a strong throw counts double.
- You throw over whatever you stand right behind, others have to go round it or knock it down. That is what makes a fort useful.
- A fallen cushion or block is propped up by standing still next to it for a moment, twice at most.
- Nothing is so tall that a child disappears behind it, and a pillow behind furniture shines through.

## Special pillows (one, with 4 or more players at most two at a time)
- **The big one** rolls through everything and knocks over every fort. It can't be caught or knocked away.
- **Feather bomb** bursts into a cloud: everybody in it sneezes and walks slowly.
- **Boomerang** flies over forts and comes back. It can be thrown twice.

## Surprises (can be turned off)
Always announced 2 to 3 seconds before, on the TV and with a sound; the parent also on the phones.
- **Somebody's coming:** the door opens. Moving or pressing costs a heart. The first half second is forgiven. The clock and all pillows stand still.
- **The cat** walks through, pushes children aside and bumps into forts.
- **The lamp goes out:** it slowly gets darker and the night lights glow. Children, pillows and names stay lit. No flashing.

## End of a round
From 42 seconds the blanket on the floor is pulled away from the edges in six steps, each announced 4 seconds before. Cold feet cost a heart after more than 2 seconds. The last piece goes after 111 seconds, so a round never takes much more than two minutes. When only computers are awake, the clock runs faster.

## Dreaming
Who is asleep floats round the room on a cloud and rolls in a dream pillow every 7 seconds or slower. It makes somebody stumble and never costs a heart. Measured with 8 computers: less than 1 in 100 hearts is lost right after such a stumble.

## Rooms
Every piece also stands turned half a circle on the other side, so no side is better. Smaller for fewer players. All rooms come by before one returns; the first match starts in the bedroom.
- **Bedroom:** beds and plenty of cushions.
- **Living room:** a robot vacuum eats loose pillows and spits them out elsewhere.
- **Attic:** wobbly boxes that fall quickly, and twice as many special pillows.
- **Playroom:** trampolines to leap over everything.

## Who is who
- **Child = color, hat and pajamas:** striped nightcap, shark, duck, dinosaur, wizard, bunny, panda, propeller cap. Above every child: symbol, name and hearts. In a crowd the names make room for each other. The phone shows your own child, and at the start of a round you can make it hop.
- **Team = cape, ring and sign:** Moons and Stars.

## Teams and extra hearts
- Before a match with teams or extra hearts everybody chooses on their own phone; the TV can change it for small children. A rematch keeps the choices.
- A smaller team gets extra hearts by itself, so that 1 against 2 and 2 against 4 are about even between equal players. 1 against 3 stays hard.

## Computers
Easy, medium and hard differ in reaction, dodging, aim and patience. They see a child where it was a moment ago, prefer somebody they can really hit, spread out over the others, and are not told who is a person. They play for lost phones until those return.

## Measured (node test.js, node test.js balance, node test.js browser)
- Usual round between medium computers: about 40 seconds with 2, 65 with 4, 90 with 8 players. Children who only charge and never dodge finish in 15 to 30 seconds; more hearts make it longer.
- Hiding all the time wins about half a fair share. Taking cover now and then is about as good as always attacking.
