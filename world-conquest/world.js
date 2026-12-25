/* 42 regions, 6 continents and every border. Checked data: links are listed once and work both ways.
   A link marked ~ crosses water and is drawn as a dashed line. */
(function (root) {
  'use strict';
  const CONTINENTS = {
    northAmerica: { name: 'North America', bonus: 5, regions: { alaska: 'Alaska', arctic: 'Arctic Canada', greenland: 'Greenland', rockies: 'The Rockies', greatLakes: 'Great Lakes', quebec: 'Eastern Canada', west: 'American West', east: 'American East', mexico: 'Mexico' } },
    southAmerica: { name: 'South America', bonus: 2, regions: { caribbean: 'Caribbean Coast', andes: 'The Andes', amazon: 'Amazonia', patagonia: 'Patagonia' } },
    europe: { name: 'Europe', bonus: 5, regions: { iceland: 'Iceland', britain: 'British Isles', nordics: 'The Nordics', centralEurope: 'Central Europe', atlantic: 'Atlantic Europe', mediterranean: 'Mediterranean', steppe: 'Eastern Europe' } },
    africa: { name: 'Africa', bonus: 3, regions: { sahara: 'The Sahara', nile: 'The Nile', horn: 'Horn of Africa', congo: 'Congo Basin', cape: 'The Cape', madagascar: 'Madagascar' } },
    asia: { name: 'Asia', bonus: 7, regions: { arabia: 'Arabia', centralAsia: 'Central Asia', urals: 'The Urals', siberia: 'Siberia', yakutia: 'Yakutia', kamchatka: 'Kamchatka', baikal: 'Baikal', mongolia: 'Mongolia', japan: 'Japan', china: 'China', india: 'India', indochina: 'Indochina' } },
    oceania: { name: 'Oceania', bonus: 2, regions: { indonesia: 'Indonesia', newGuinea: 'New Guinea', outback: 'Western Australia', reef: 'Eastern Australia' } },
  };
  const LINKS = `
    alaska: arctic rockies ~kamchatka          arctic: rockies greatLakes ~greenland      greenland: ~greatLakes ~quebec ~iceland
    rockies: greatLakes west                   greatLakes: quebec east west               quebec: east
    west: east mexico                          east: mexico                               mexico: caribbean
    caribbean: andes amazon                    andes: amazon patagonia                    amazon: patagonia ~sahara
    iceland: ~britain ~nordics                 britain: ~nordics ~centralEurope ~atlantic nordics: ~centralEurope steppe
    centralEurope: steppe mediterranean atlantic                                          atlantic: mediterranean ~sahara
    mediterranean: steppe ~sahara ~nile ~arabia                                           steppe: urals centralAsia arabia
    sahara: nile horn congo                    nile: horn arabia                          horn: congo cape ~madagascar ~arabia
    congo: cape                                cape: ~madagascar                          arabia: centralAsia india
    centralAsia: urals china india             urals: siberia china                       siberia: yakutia baikal mongolia china
    yakutia: baikal kamchatka                  kamchatka: baikal mongolia ~japan          baikal: mongolia
    mongolia: ~japan china                     china: india indochina                     india: indochina
    indochina: ~indonesia                      indonesia: ~newGuinea ~outback             newGuinea: ~outback ~reef
    outback: reef`;
  const REGIONS = {}, SEA = [];
  for (const [continent, c] of Object.entries(CONTINENTS)) for (const [id, name] of Object.entries(c.regions)) REGIONS[id] = { name, continent, links: [] };
  let from;
  for (const word of LINKS.trim().split(/\s+/)) {
    if (word.endsWith(':')) { from = word.slice(0, -1); continue; }
    const to = word.replace('~', '');
    REGIONS[from].links.push(to); REGIONS[to].links.push(from);
    if (word !== to) SEA.push([from, to]);
  }
  const World = { CONTINENTS, REGIONS, SEA };
  if (typeof module !== 'undefined') module.exports = World; else root.World = World;
})(typeof window === 'undefined' ? globalThis : window);
