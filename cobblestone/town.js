/* The 40 spaces of the Cobblestone board. Checked data: change names freely, change numbers only on purpose.
   rents: base, with 1, 2, 3, 4 houses, with a hotel. */
(function (root) {
  'use strict';
  const street = (name, group, price, house, ...rents) => ({ type: 'street', name, group, price, house, rents });
  const tram = (name) => ({ type: 'tram', name, group: 'tram', price: 200, rents: [25, 50, 100, 200] });
  const works = (name) => ({ type: 'works', name, group: 'works', price: 150, times: [4, 10] });
  const telegram = { type: 'telegram', name: 'Telegram' }, fund = { type: 'fund', name: 'Town Fund' };
  const SPACES = [
    { type: 'gate', name: 'Town Gate', pay: 200 },
    street('Mudlark Lane', 'brown', 60, 50, 2, 10, 30, 90, 160, 250), fund,
    street("Cooper's Yard", 'brown', 60, 50, 4, 20, 60, 180, 320, 450), { type: 'tax', name: 'Town Tax', amount: 200 },
    tram('Harbour Tram'),
    street('Duckpond Walk', 'sky', 100, 50, 6, 30, 90, 270, 400, 550), telegram,
    street('Willow Row', 'sky', 100, 50, 6, 30, 90, 270, 400, 550), street('Ferry Steps', 'sky', 120, 50, 8, 40, 100, 300, 450, 600),
    { type: 'lockup', name: 'The Lock-up' },
    street('Ribbon Street', 'pink', 140, 100, 10, 50, 150, 450, 625, 750), works('The Lamp Works'),
    street("Toymaker's Alley", 'pink', 140, 100, 10, 50, 150, 450, 625, 750), street('Carousel Court', 'pink', 160, 100, 12, 60, 180, 500, 700, 900),
    tram('Market Tram'),
    street("Baker's Row", 'orange', 180, 100, 14, 70, 200, 550, 750, 950), fund,
    street('Cinnamon Street', 'orange', 180, 100, 14, 70, 200, 550, 750, 950), street('Market Cross', 'orange', 200, 100, 16, 80, 220, 600, 800, 1000),
    { type: 'green', name: 'Village Green' },
    street("Fiddler's Rest", 'red', 220, 150, 18, 90, 250, 700, 875, 1050), telegram,
    street('Theatre Row', 'red', 220, 150, 18, 90, 250, 700, 875, 1050), street('Lantern Street', 'red', 240, 150, 20, 100, 300, 750, 925, 1100),
    tram('Hillside Tram'),
    street('Goldsmith Way', 'yellow', 260, 150, 22, 110, 330, 800, 975, 1150), street('Orchard Terrace', 'yellow', 260, 150, 22, 110, 330, 800, 975, 1150),
    works('The Water Mill'), street('Honey Hill', 'yellow', 280, 150, 24, 120, 360, 850, 1025, 1200),
    { type: 'caught', name: 'Caught!' },
    street('Abbey Gardens', 'green', 300, 200, 26, 130, 390, 900, 1100, 1275), street('Observatory Road', 'green', 300, 200, 26, 130, 390, 900, 1100, 1275), fund,
    street('Cathedral Close', 'green', 320, 200, 28, 150, 450, 1000, 1200, 1400),
    tram('Castle Tram'), telegram,
    street('Castle Walk', 'royal', 350, 200, 35, 175, 500, 1100, 1300, 1500), { type: 'tax', name: 'Jewel Tax', amount: 100 },
    street('Crown Square', 'royal', 400, 200, 50, 200, 600, 1400, 1700, 2000),
  ];
  const Town = { SPACES, HOUSES: 32, HOTELS: 12, CASH: 1500, LOCKUP: 10 };
  if (typeof module !== 'undefined') module.exports = Town; else root.Town = Town;
})(typeof window === 'undefined' ? globalThis : window);
