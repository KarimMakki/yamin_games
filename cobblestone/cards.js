/* The two card decks. `text` is what the player reads, `do` is what rules.js does.
   go: walk forward to a space. tram, works: walk to the nearest one. each: from every player (or to, when negative).
   fix: pay per house and per hotel. keep: release card. */
(function (root) {
  'use strict';
  const card = (title, text, ...what) => ({ title, text, do: what });
  const TownCards = {
    telegram: [
      card('Portrait of a cat', "Your painting of the mayor's cat has won first prize. Collect it at Crown Square.", 'go', 39),
      card('One umbrella, found', 'The gatekeeper has your umbrella. Walk to the Town Gate and collect your 200 on the way in.', 'go', 0),
      card('Ladder duty', 'Somebody has to hold the ladder on Lantern Street. It is you. Go there now.', 'go', 24),
      card('A serious matter', 'You promised to judge the ribbon parade. Go to Ribbon Street.', 'go', 11),
      card('The 8:15', 'The tram is leaving, and your hat is on it. Run to Harbour Tram.', 'go', 5),
      card('Asleep on the tram', 'You missed your stop. Ride to the nearest tram. If someone owns it, pay double rent.', 'tram'),
      card('Aunt Odile insists', 'She wants the window seat. Go to the nearest tram. If someone owns it, pay double rent.', 'tram'),
      card('Did you leave it on?', 'Hurry to the nearest works. If someone owns it, spin again and pay 10 times the total.', 'works'),
      card('Racing pigeon', 'Your pigeon came third in a race of three. Receive 50.', 'get', 50),
      card('Suddenly in fashion', 'Everyone wants the jumper you knitted by mistake. Receive 150.', 'get', 150),
      card('A favor owed', "The constable never forgets who found the whistle. Keep this card. It opens the Lock-up once.", 'keep'),
      card('The door', 'Did you lock it? Go back 3 spaces and check.', 'back', 3),
      card('The painted duck', 'They found your brush next to the statue. Go straight to the Lock-up.', 'lock'),
      card('Woodpeckers', 'They like your roofs. Pay 25 for each house and 100 for each hotel.', 'fix', 25, 100),
      card('Off the grass', 'You read the sign while standing on the lawn. Pay 15.', 'pay', 15),
      card('Pie contest', 'You lost the contest, and then the bet. Pay every player 50.', 'each', -50),
    ],
    fund: [
      card('Triangle wanted', 'The brass band is one triangle short. Walk to the Town Gate and collect your 200.', 'go', 0),
      card('Counted twice', 'The bank counted again and found more. Receive 200.', 'get', 200),
      card('Great-uncle Bertil', 'He left you his button collection. A museum wants it. Receive 100.', 'get', 100),
      card('Giant pumpkin', 'It won the fair, and flattened the table. Receive 100.', 'get', 100),
      card('The choir thanks you', 'They have asked you to stop singing. Receive 100.', 'get', 100),
      card('Lost spectacles', "You found the mayor's glasses, on the mayor. Receive 50.", 'get', 50),
      card('A polite parrot', 'You taught it better words. Receive 25.', 'get', 25),
      card('An apology', 'The tax office is sorry about the tax. Receive 20.', 'get', 20),
      card('Second-best beard', 'There were two beards. Receive 10.', 'get', 10),
      card('Your birthday', 'Nobody can prove that it is not. Receive 10 from every player.', 'each', 10),
      card('Cake for the constable', 'It was very good cake. Keep this card. It opens the Lock-up once.', 'keep'),
      card('The town bell', 'It cannot be borrowed. Go straight to the Lock-up.', 'lock'),
      card("Doctor's orders", 'You need soup. Expensive soup. Pay 100.', 'pay', 100),
      card('A gifted goat', 'It got into the good school. Pay 50.', 'pay', 50),
      card('Chimney sweep', 'Something up there was nesting. Pay 50.', 'pay', 50),
      card('New lamp posts', 'The street committee has had an idea. Pay 40 for each house and 115 for each hotel.', 'fix', 40, 115),
    ],
  };
  if (typeof module !== 'undefined') module.exports = TownCards; else root.TownCards = TownCards;
})(typeof window === 'undefined' ? globalThis : window);
