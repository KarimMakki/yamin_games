# Cobblestone

The classic property trading game (what people know as Monopoly) in an old lantern-lit town. 2 to 6 players, two wheels (`Cozy.WheelSet`, count 2), pace as lively as possible. Never use the famous game's name, street names, mascot, card texts or board artwork.

`town.js` holds the 40 spaces, prices and rents. It is checked; load it before `rules.js`.

## Classic rules, all on by default
- Start with 1500. Passing or landing on the Town Gate pays 200.
- Spin both wheels, move the total. Equal numbers: another turn. A third pair in a row sends you to the Lock-up instead of moving.
- Unowned property: buy it, or it goes to **auction**. Everyone bids in turn from 10 upward, passing is final, the buyer who declined may bid.
- Rent: streets by houses; a full unbuilt color set doubles the base rent. Trams 25, 50, 100, 200 by number owned. Works 4 times the spin with one, 10 times with both. No rent on mortgaged property. Rent is collected automatically; nobody has to notice it.
- Building: only on full sets with nothing mortgaged, evenly, at most a hotel. The bank has 32 houses and 12 hotels, and shortages are real. Selling back pays half, evenly too.
- Mortgage pays half the price. Lifting it costs that plus 10 percent. A traded mortgaged property costs its new owner 10 percent at once.
- Lock-up: before spinning, pay 50 or use a release card; or spin for equal numbers. After the third failed spin, pay 50 and move that spin. Leaving with equal numbers gives no extra turn. Owners in the Lock-up still collect rent.
- Trading, on your own turn, before or after moving: any mix of properties, money and release cards with one other player. Streets with buildings anywhere in their set can't be traded. The other player accepts, declines, or sends one counter-offer.
- Can't pay: sell buildings, mortgage or trade until you can. Otherwise you are bankrupt: everything goes to the creditor, or to auction if the bank is owed. Last player left wins.

## Cards
Two decks of 16, shuffled in `create`, used in order, then again from the top. Write new, funny, small-town texts for these effects:
- **Telegram:** go to Crown Square; go to the Town Gate; go to Lantern Street; go to Ribbon Street; go to Harbour Tram; nearest tram, pay double rent (two of these); nearest works, pay 10 times a fresh spin; receive 50; receive 150; release card; back 3 spaces; to the Lock-up; repairs 25 per house and 100 per hotel; pay 15; pay every player 50.
- **Town Fund:** go to the Town Gate; receive 200; receive 100 (three of these); receive 50; receive 25; receive 20; receive 10; receive 10 from every player; release card; to the Lock-up; pay 100; pay 50 (two of these); repairs 40 per house and 115 per hotel.

## Setup options
- **Length:** Classic (last one standing), Evening (30 rounds) or Quick (15 rounds, and two properties dealt to everyone, already paid for). In timed games the richest wins: cash, property at price, buildings at cost, mortgaged property at half.
- **House rules:** off by default. Village Green pays out all taxes and fines; landing exactly on the Gate pays double; no auctions.
- **Town events:** off by default. Every fifth round a festival, storm or market day changes one simple thing for a round, announced clearly.

## Worth extra care
- **Trading is the heart of the game.** One clear screen: my things, your things, what each side gains, and which sets it completes. Tapping adds or removes. Works on a phone.
- The board must be readable on a phone: a 40-space ring shows only color, icon, owner and buildings; tapping a space opens its card. The space you are on, and what it means for you, appears large in the center.
- Buildings pop up out of the ground, coins fly between players, the token hops space by space. At night the windows of owned streets glow.
- Turns against computers must be quick: rent, taxes and passing the Gate need no confirming.
- Manage button: build, sell and mortgage for all my property on one screen, with amounts shown before confirming.
- Computer players value sets, near-sets, cash safety and what a trade gives the other side. They offer sensible trades but at most one per turn, never repeat a refused offer soon, and never gang up. Easy skips trading, overspends or hoards. Prevent endless games: test that games of computers finish within a sane number of rounds.
- State size is small, but a long game has thousands of actions: keep each action short.
