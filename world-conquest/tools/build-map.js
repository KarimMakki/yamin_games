// Bakes map.js from real geography. Only needed to change the map; the game itself never runs this.
//   mkdir work && cd work && npm install mapshaper topojson-client
//   download ne_50m_admin_0_countries, ne_50m_admin_1_states_provinces and ne_50m_lakes (.geojson, Natural Earth, public domain) into work/
//   node world-conquest/tools/build-map.js <path to work>
const fs = require('fs'), path = require('path'), work = path.resolve(process.argv[2] || '.');
const { createRequire } = require('module'), need = createRequire(work + '/x.js');
const mapshaper = need('mapshaper'), topojson = need('topojson-client'), World = require('../world.js');
const read = (f) => JSON.parse(fs.readFileSync(path.join(work, f + '.geojson'), 'utf8')).features;
const W = 1600, H = 1000;

/* ----- 1. which country or state belongs to which region ----- */
const list = (o) => Object.fromEntries(Object.entries(o).flatMap(([region, codes]) => codes.split(/[ ,]*[ ,]\s*/).filter(Boolean).map((c) => [c.replace(/_/g, ' '), region])));
const COUNTRY = list({
  greenland: 'GRL', mexico: 'MEX GTM BLZ SLV HND NIC CRI PAN CUB JAM HTI DOM PRI BHS', caribbean: 'COL VEN GUY SUR TTO', andes: 'ECU PER BOL', amazon: 'BRA', patagonia: 'ARG CHL URY PRY FLK',
  iceland: 'ISL', britain: 'GBR IRL IMN', nordics: 'NOR SWE FIN ALD', centralEurope: 'DEU POL NLD DNK CZE SVK AUT CHE HUN LIE', atlantic: 'FRA ESP PRT BEL LUX AND MCO', mediterranean: 'ITA SVN HRV BIH SRB MNE KOS ALB MKD GRC BGR ROU SMR VAT MLT', steppe: 'UKR BLR MDA EST LVA LTU GEO ARM AZE',
  sahara: 'MAR SAH DZA TUN MRT MLI NER TCD NGA BEN TGO GHA CIV BFA LBR SLE GIN GNB GMB SEN', nile: 'LBY EGY', horn: 'SDN SDS ETH ERI DJI SOM SOL KEN UGA TZA RWA BDI', congo: 'COD COG GAB GNQ CMR CAF AGO', cape: 'ZAF NAM BWA ZWE MOZ ZMB MWI LSO SWZ', madagascar: 'MDG',
  arabia: 'TUR SYR IRQ IRN LBN ISR PSX JOR SAU YEM OMN ARE QAT KWT BHR CYP CYN', centralAsia: 'KAZ KAS UZB TKM TJK KGZ AFG', mongolia: 'MNG PRK KOR', japan: 'JPN', china: 'TWN HKG MAC', india: 'IND PAK BGD NPL BTN LKA', indochina: 'MMR THA LAO VNM KHM MYS SGP',
  indonesia: 'IDN PHL BRN TLS', newGuinea: 'PNG', reef: 'NZL',
});
const STATE = {
  USA: (n) => (n === 'Alaska' ? 'alaska' : n === 'Hawaii' ? null : /^(Washington|Oregon|California|Nevada|Idaho|Montana|Wyoming|Utah|Colorado|Arizona|New Mexico|North Dakota|South Dakota|Nebraska)$/.test(n) ? 'west' : 'east'),
  CAN: (n) => (/Yukon|Northwest|Nunavut/.test(n) ? 'arctic' : /Columbia|Alberta/.test(n) ? 'rockies' : /Saskatchewan|Manitoba|Ontario/.test(n) ? 'greatLakes' : 'quebec'),
  CHN: (n) => (/Inner|Heilong|Jilin|Liaoning/.test(n) ? 'mongolia' : 'china'),
  AUS: (n) => (/Western|Northern/.test(n) ? 'outback' : 'reef'),
  RUS: (n) => (/^(Yamal|Khanty|Sverdlovsk|Chelyabinsk|Kurgan|Tyumen|Omsk|Tomsk|Novosibirsk|Altay)/.test(n) ? 'urals' : /^(Krasnoyarsk|Kemerovo|Khakass|Tuva|Gorno)/.test(n) ? 'siberia' : /^Sakha \(/.test(n) ? 'yakutia' : /^(Irkutsk|Buryat|Chita)/.test(n) ? 'baikal'
    : /^(Amur|Khabarovsk|Primor|Yevrey|Maga|Chukchi|Kamchatka|Sakhalin)/.test(n) ? 'kamchatka' : 'steppe'),
};
// Two borders that are shorter on earth than the game needs: Russia and China touch for 50 km near the Altai mountains.
const CUTS = [
  ['altaiWest', [[81, 46.5], [80.6, 48.6], [81.6, 49.6], [81.4, 50.6], [82.5, 53], [87.9, 53], [87.4, 51.6], [88, 50.6], [87.6, 49.8], [87.75, 49.1], [87.6, 47]]],
  ['altaiEast', [[87.75, 45], [87.75, 49.1], [87.6, 49.8], [88, 50.95], [93.2, 50.95], [92.5, 50.1], [93.1, 49.2], [92.1, 48.3], [92.6, 47.2], [91.6, 46.2], [91.9, 45]]],
].map(([cut, ring]) => ({ type: 'Feature', properties: { cut }, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] } }));
const regionOf = ({ iso, name, cut }, [lon, lat]) => {
  if (cut === 'altaiWest' && (iso === 'KAZ' || /^Gorno/.test(name))) return 'urals';
  if (cut === 'altaiEast' && iso === 'MNG') return 'siberia';
  if (iso === 'TUR' && lon < 29.1 && lat > 40.05) return 'mediterranean'; // the European side of the Bosporus
  if (iso === 'IDN' && lon > 131.5 && lat < 1) return 'newGuinea';
  if (iso === 'MYS' && lon > 108) return 'indonesia';
  if (iso === 'FRA' && lon < -40) return lat < 8 ? 'caribbean' : null;
  if (iso === 'FRA' && (lon > 20 || lat < 30)) return null;
  if (iso === 'NLD' && lon < 0) return null;
  if (iso === 'NOR' && lat > 72) return null;
  if (iso === 'ECU' && lon < -85) return null;
  if (iso === 'CHL' && lon < -80) return null;
  if (iso === 'ESP' && lat < 30) return null;
  if (iso === 'PRT' && lon < -12) return null;
  if (STATE[iso]) return STATE[iso](name);
  return COUNTRY[iso] || null;
};

/* ----- 2. from the globe to the sheet of paper ----- */
const lerp = (a, b, t) => a + (b - a) * t;
const curve = (pts) => (v) => { let i = 1; while (i < pts.length - 1 && v > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]]; return lerp(a[1], b[1], (v - a[0]) / (b[0] - a[0])); };
const integral = (density, lo, hi, step = 0.25) => { const f = curve(density), t = [0]; for (let v = lo; v < hi; v += step) t.push(t[t.length - 1] + f(v + step / 2) * step); return (v) => { const k = Math.min(Math.max((v - lo) / step, 0), t.length - 1.001), i = Math.floor(k); return lerp(t[i], t[i + 1], k - i); }; };
// how many pixels one degree gets: less for the poles and open ocean
const south = integral([[-60, 4.6], [-35, 5.4], [0, 5.3], [30, 5.6], [50, 6.6], [62, 6.4], [70, 5.2], [76, 4], [84, 2.4]], -60, 84);
const east = integral([[-175, 3.6], [-130, 4.1], [-60, 4.4], [-48, 3.6], [-32, 2.2], [-20, 3], [-8, 4.4], [60, 4.4], [150, 4.4], [175, 3.6], [195, 3]], -175, 195);
const flat = ([lon, lat]) => [east(lon), south(84) - south(lat)];
// soft magnifying glasses: center, strength, radius. Everything nearby moves aside smoothly, so borders stay whole.
const LENSES = [
  [[13, 50], 2.05, 150, 125], [[-42, 72], 0.86, 90, 90], [[-19, 65], 1.9, 42, 42], [[87.5, 49], 1.75, 52, 40], [[34, 30.5], 1.5, 40, 36], [[-90, 16], 1.25, 90, 60], [[138, 37], 1.3, 60, 60], [[122, 0], 1.12, 120, 70],
].map(([at, k, rx, ry]) => ({ at: flat(at), k, rx, ry }));
const bend = (p) => LENSES.reduce(([x, y], l) => { const dx = x - l.at[0], dy = y - l.at[1], g = (l.k - 1) * Math.exp(-((dx / l.rx) ** 2) - (dy / l.ry) ** 2); return [x + dx * g, y + dy * g]; }, flat(p));
const FRAME = { x: 0, y: 0, k: 1 };
const project = (p) => { const [x, y] = bend(p); return [(x - FRAME.x) * FRAME.k, (y - FRAME.y) * (FRAME.ky || FRAME.k)]; };

const rings = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
const mapPoints = (g, f) => ({ type: 'MultiPolygon', coordinates: rings(g).map((poly) => poly.map((ring) => ring.map(f))) });
const middle = (poly) => { let x = 0, y = 0; for (const p of poly[0]) { x += p[0]; y += p[1]; } return [x / poly[0].length, y / poly[0].length]; };
const run = async (cmd, files) => { const out = await mapshaper.applyCommands(cmd, files); return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, JSON.parse(v)])); };
const fc = (features) => JSON.stringify({ type: 'FeatureCollection', features });

(async () => {
  const wrap = ([x, y]) => [x < -100 ? x + 360 : x, y]; // the far east of Russia lies beyond the date line
  const units = [
    ...read('ne_50m_admin_0_countries').filter((f) => !STATE[f.properties.ADM0_A3]).map((f) => ({ iso: f.properties.ADM0_A3, name: f.properties.NAME, geometry: f.geometry })),
    ...read('ne_50m_admin_1_states_provinces').filter((f) => STATE[f.properties.adm0_a3]).map((f) => ({ iso: f.properties.adm0_a3, name: f.properties.name, geometry: f.properties.adm0_a3 === 'RUS' ? mapPoints(f.geometry, wrap) : f.geometry })),
  ].filter((u) => u.iso !== 'ATA').map(({ geometry, ...properties }) => ({ type: 'Feature', properties, geometry }));
  let { 'out.json': pieces } = await run('-i units.json cuts.json combine-files snap snap-interval=0.02 -clean target=units gap-fill-area=0.04 -union target=units,cuts name=all -filter target=all "!!iso" -explode -o out.json format=geojson target=all', { 'units.json': fc(units), 'cuts.json': fc(CUTS) });
  for (const f of pieces.features) f.properties = { region: regionOf(f.properties, middle(rings(f.geometry)[0])) };
  pieces.features = pieces.features.filter((f) => f.properties.region);
  // fit to the sheet, then simplify in paper units
  const all = pieces.features.flatMap((f) => rings(f.geometry).flat(2)).map(bend), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const pad = { l: 34, r: 34, t: 30, b: 44 }, least = (l) => l.reduce((a, b) => Math.min(a, b)), most = (l) => l.reduce((a, b) => Math.max(a, b)), lo = [least(xs), least(ys)], hi = [most(xs), most(ys)];
  FRAME.k = (W - pad.l - pad.r) / (hi[0] - lo[0]); FRAME.ky = (H - pad.t - pad.b) / (hi[1] - lo[1]); FRAME.x = lo[0] - pad.l / FRAME.k; FRAME.y = lo[1] - pad.t / FRAME.ky;
  console.log('scale', FRAME.k.toFixed(3), FRAME.ky.toFixed(3));
  // Iceland stands alone between two lenses, so it is drawn straight at its own spot
  const iceland = ([lon, lat]) => [640 + (lon + 18.8) * 5, 106 - (lat - 65) * 11.5];
  for (const f of pieces.features) f.geometry = mapPoints(f.geometry, f.properties.region === 'iceland' ? iceland : project);
  const { 'topo.json': topo } = await run('-i in.json snap snap-interval=0.02 -dissolve region -clean gap-fill-area=6 -filter-islands min-area=14 -simplify weighted interval=1.5 keep-shapes -clean -o topo.json format=topojson no-quantization', { 'in.json': JSON.stringify(pieces) });

  // round the corners a little, arc by arc, so neighbors keep exactly the same border
  const ends = new Set(topo.arcs.flatMap((a) => [a[0], a[a.length - 1]]).map(String));
  topo.arcs = topo.arcs.map((a) => {
    const closed = String(a[0]) === String(a[a.length - 1]); let out = [a[0]];
    if (a.length < 4) return a;
    for (let i = 0; i < a.length - 1; i++) { const [p, q] = [a[i], a[i + 1]]; if (i || closed) out.push([lerp(p[0], q[0], 0.25), lerp(p[1], q[1], 0.25)]); if (i < a.length - 2 || closed) out.push([lerp(p[0], q[0], 0.75), lerp(p[1], q[1], 0.75)]); }
    if (closed && [...ends].length) { out.shift(); out.push(out[0]); } else out.push(a[a.length - 1]);
    return out;
  }).map((a) => a.map(([x, y]) => [Math.round(x * 2) / 2, Math.round(y * 2) / 2]).filter((p, i, l) => !i || String(p) !== String(l[i - 1]))).map((a) => (a.length < 2 ? [a[0], a[0]] : a));
  const object = Object.values(topo.objects)[0], shape = Object.fromEntries(object.geometries.map((g) => [g.properties.region, g]));
  const num = (v) => String(+v.toFixed(1)).replace(/^(-?)0\./, '$1.');
  const line = (pts, close) => { let [x, y] = pts[0], d = `M${num(x)} ${num(y)}`, first = true; for (const [a, b] of pts.slice(1, close ? -1 : undefined)) { const u = num(a - x), v = num(b - y); d += (first ? 'l' : u[0] === '-' ? '' : ' ') + u + (v[0] === '-' ? '' : ' ') + v; first = false; [x, y] = [a, b]; } return d + (close ? 'z' : ''); };
  const REGIONS = {};
  for (const id of Object.keys(World.REGIONS)) {
    const g = shape[id]; if (!g) throw new Error('nothing on the map for ' + id);
    REGIONS[id] = { d: rings(topojson.feature(topo, g).geometry).flat().filter((r) => r.length > 3).map((r) => line(r, true)).join('') };
  }
  const mesh = (test) => topojson.mesh(topo, object, test).coordinates.map((l) => line(l, String(l[0]) === String(l[l.length - 1]))).join(''), cont = (g) => World.REGIONS[g.properties.region].continent;
  const LAKE = /^(Lake (Superior|Michigan|Huron|Erie|Ontario|Winnipeg|Victoria|Tanganyika|Malawi|Ladoga|Onega|Baikal|Balkhash|Chad)|Great (Bear|Slave) Lake|Lago Titicaca|Lake Vaner|Vänern|Ozero (Baykal|Baikal))/;
  const lakes = read('ne_50m_lakes').filter((f) => LAKE.test(f.properties.name || '')); console.log('lakes', lakes.map((f) => f.properties.name).join(', '));
  const { 'l.json': wet } = await run('-i in.json -simplify weighted interval=1.4 keep-shapes -o l.json format=geojson', { 'in.json': fc(lakes.map((f) => ({ type: 'Feature', properties: {}, geometry: mapPoints(f.geometry, project) }))) });
  const round = (r) => r.map(([x, y]) => [Math.round(x * 2) / 2, Math.round(y * 2) / 2]).filter((p, i, l) => !i || String(p) !== String(l[i - 1]));
  const MAP = {
    width: W, height: H, regions: REGIONS, coast: mesh((a, b) => a === b), inner: mesh((a, b) => a !== b && cont(a) === cont(b)), outer: mesh((a, b) => a !== b && cont(a) !== cont(b)),
    lakes: (wet.features || wet.geometries.map((geometry) => ({ geometry }))).flatMap((f) => rings(f.geometry)).map((p) => round(p[0])).filter((r) => r.length > 3).map((r) => line(r, true)).join(''),
  };
  fs.writeFileSync(path.join(__dirname, '..', 'map.js'), `/* Made by tools/build-map.js from Natural Earth (public domain). Don't edit by hand. */\n(function (root) {\n  const WorldMap = ${JSON.stringify(MAP)};\n  if (typeof module !== 'undefined') module.exports = WorldMap; else root.WorldMap = WorldMap;\n})(typeof window === 'undefined' ? globalThis : window);\n`);
  console.log('map.js', (fs.statSync(path.join(__dirname, '..', 'map.js')).size / 1024).toFixed(0), 'KB');
  fs.writeFileSync(path.join(work, 'grid.json'), JSON.stringify({ project: Object.fromEntries([[0, 0], [-90, 0], [90, 0], [180, 0], [0, 80], [0, -50]].map((p) => [p, project(p)])) }));
})().catch((e) => { console.error(e); process.exit(1); });
