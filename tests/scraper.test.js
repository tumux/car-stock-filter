// Run: npm test
// Option names below are real ones from stock.volkswagenbaltic.eu and the BMW LT store (Nov 2026).
const test = require('node:test');
const assert = require('node:assert/strict');
const { classify, buildDB, diffDB, CATS } = require('../scraper.js');

const cat = (name) => {
  const i = CATS.indexOf(name);
  if (i < 0) throw new Error('unknown category ' + name);
  return i;
};

test('classify: real VW option names', () => {
  const cases = [
    ['Žiemos paketas', 'Šildymas ir žiema'],
    ['Asistavimo vairuotojui sistemų paketas „IQ.DRIVE“', 'Asistentai ir parkavimas'],
    ['Lengvojo lydinio ratlankiai „York“ R20', 'Ratai ir padangos'],
    ['Vietą ir svorį taupantis atsarginis ratas', 'Ratai ir padangos'],
    ['Navigacijos sistema „Discover Pro Max“', 'Multimedija ir ryšys'],
    ['„Harman Kardon“ garso sistema', 'Multimedija ir ryšys'],
    ['Paruošimas „VW Connect“ ir „VW Connect Plus“ paslaugoms', 'Multimedija ir ryšys'],
    ['Panoraminis pakeliamas ir stumdomas stoglangis su panoraminiu stoglangiu gale', 'Stiklai ir stogas'],
    ['Šviesos diodų apšvietimo paketas „plus“', 'Šviesos'],
    ['Dizaino paketas „Style“', 'Eksterjeras ir dizainas'],
    ['R-line black style full pack', 'Eksterjeras ir dizainas'],
    ['Komforto paketas', 'Paketai (kiti)'],
    ['Progressive steering', 'Važiuoklė ir pavarų dėžė'],
    ['Įkrovimo kabelis', 'Įkrovimas (EV / PHEV)'],
    ['Odos apmušalai', 'Sėdynės ir salonas']
  ];
  for (const [label, want] of cases) assert.equal(CATS[classify(label)], want, label);
});

test('classify: administrative markers always win', () => {
  for (const l of ['Pr.gar.iki 5 metu arba 100000km', 'Country package for Estonia', 'Price steering for "Life" version']) {
    assert.equal(classify(l), cat('Garantija, kaina, administracinės žymos'), l);
  }
});

test('classify: earliest keyword (head noun) wins', () => {
  // "sėdynių" comes before "šildymas" -> seats, not heating
  assert.equal(classify('Sėdynių šildymas priekyje'), cat('Sėdynės ir salonas'));
  assert.equal(classify('Šildomos priekinės sėdynės'), cat('Šildymas ir žiema'));
});

test('classify: word-start rules do not match inside words', () => {
  // "juodos" must not match the "odos" (leather) rule
  assert.equal(classify('Juodos spalvos rankenėlės'), cat('Kita įranga'));
  // the adjective "šviesi/šviesios" (light-coloured) is not about lights
  assert.equal(classify('Aluminium Hexacube Pale spalvos šviesi M interjero apdaila'), cat('Sėdynės ir salonas'));
});

test('classify: description used only when the name matches nothing', () => {
  assert.equal(classify('XYZ 123', 'heated mirrors'), cat('Šildymas ir žiema'));
  assert.equal(classify('Komforto paketas', 'heated seats'), cat('Paketai (kiti)'));
});

test('buildDB: merges options that differ only in quotes/case/spacing', () => {
  const db = buildDB([
    { id: 'a', model: 'ID.4', price: 40000, opts: ['„IQ.LIGHT“ paketas', 'Žiemos paketas'] },
    { id: 'b', model: 'ID.4', price: 41000, opts: ['"IQ.LIGHT"  paketas', 'žiemos paketas', '‎', ' '] }
  ]);
  assert.equal(db.O.length, 2);
  assert.deepEqual(db.C[0].o, db.C[1].o);
});

test('buildDB: long option texts are grouped by their head, longest text kept as detail', () => {
  const long = 'Asistavimo vairuotojui sistemų paketas „IQ.DRIVE“ - Vairuotojo asistentas „Travel Assist“ - Kritinių situacijų';
  const db = buildDB([
    { id: 'a', price: 1, opts: [long] },
    { id: 'b', price: 1, opts: ['Asistavimo vairuotojui sistemų paketas „IQ.DRIVE“'] }
  ]);
  assert.equal(db.O.length, 1);
  assert.equal(db.O[0].l, 'Asistavimo vairuotojui sistemų paketas „IQ.DRIVE“');
  assert.equal(db.O[0].x, long);
});

test('buildDB: unknown price is null, failed cars are flagged and counted', () => {
  const db = buildDB([
    { id: 'a', price: 0, opts: ['X paketas'] },
    { id: 'b', price: null, opts: [], fail: true },
    { id: 'c', price: 25000, opts: [] }
  ]);
  assert.equal(db.C[0].p, null);
  assert.equal(db.C[1].p, null);
  assert.equal(db.C[2].p, 25000);
  assert.equal(db.C[1].f, 1);
  assert.equal(db.C[0].f, undefined);
  assert.equal(db.errors, 1);
});

const car = (id, p, extra) => Object.assign({ id, t: 'Car ' + id, d: '', p, vin: 'VIN' + id, dl: 'Salonas', o: [] }, extra);

test('diffDB: first scrape marks nothing but the first-seen date', () => {
  const next = { date: '2026-11-29T10:00:00Z', C: [car('a', 100)] };
  diffDB(null, next);
  assert.equal(next.C[0].ch, undefined);
  assert.equal(next.C[0].fs, next.date);
  assert.equal(next.prev, undefined);
});

test('diffDB: new, price down/up, same, gone and first-seen carried over', () => {
  const prev = { date: '2026-11-20T10:00:00Z', C: [car('a', 100), car('b', 200), car('c', 300, { fs: '2026-11-01T00:00:00Z' }), car('d', 400)] };
  const next = { date: '2026-11-29T10:00:00Z', C: [car('a', 90), car('b', 210), car('c', 300), car('e', 500)] };
  diffDB(prev, next);
  const by = Object.fromEntries(next.C.map((c) => [c.id, c]));
  assert.deepEqual([by.a.ch, by.a.pp], ['down', 100]);
  assert.deepEqual([by.b.ch, by.b.pp], ['up', 200]);
  assert.deepEqual([by.c.ch, by.c.pp], ['same', undefined]);
  assert.equal(by.e.ch, 'new');
  assert.equal(by.a.fs, prev.date);              // seen since at least the previous scrape
  assert.equal(by.c.fs, '2026-11-01T00:00:00Z'); // carried across refreshes
  assert.equal(by.e.fs, next.date);
  assert.deepEqual(next.gone.map((g) => g.id), ['d']);
  assert.deepEqual(next.prev, { date: prev.date });
});

test('diffDB: an unknown price on either side is not a price change', () => {
  const prev = { date: '2026-11-20', C: [car('a', 0), car('b', 100)] };
  const next = { date: '2026-11-29', C: [car('a', 100), car('b', null)] };
  diffDB(prev, next);
  assert.equal(next.C[0].ch, 'same');
  assert.equal(next.C[1].ch, 'same');
});

test('classify: real BMW option names', () => {
  const cases = [
    ['17" LAW Y-spoke style 971', 'Ratai ir padangos'],
    ['22" dvisp. M lengv. lyd. dvisp. ratl. V-spoke 747 M / su skirtingo pločio pad.', 'Ratai ir padangos'],
    ['Fineline Black fine-wood with high-gloss metal effect apdaila', 'Sėdynės ir salonas'],
    ['M Alcantara antracito spalvos lubø apdaila', 'Sėdynės ir salonas'],
    ["'Steptronic' sportinė automatinė pavarų dėžė su dviguba sankaba", 'Važiuoklė ir pavarų dėžė'],
    ['Adaptyvioji M serijos 2 ašių pneumatinė pakaba', 'Važiuoklė ir pavarų dėžė'],
    ['M Sport stabdžiai, blizgios raudonos spalvos st. apkabos', 'Važiuoklė ir pavarų dėžė'],
    ['BMW Live Cockpit Professional', 'Multimedija ir ryšys'],
    ['Pagalbos skambutis', 'Multimedija ir ryšys'],
    ['Active Guard Plus apsaugos sistema', 'Asistentai ir parkavimas'],
    ['M Shadowline blizgi apdaila', 'Eksterjeras ir dizainas'],
    ['Galinių šoninių langų užolaidėlės', 'Stiklai ir stogas'],
    ['AC kintamosios srovės įkrovimas Plus', 'Įkrovimas (EV / PHEV)'],
    ['Automatinės durelės', 'Priekaba, durys, krovinys'],
    ['Papildoma informacija ant COC', 'Garantija, kaina, administracinės žymos']
  ];
  for (const [label, want] of cases) assert.equal(CATS[classify(label)], want, label);
});

test('buildDB: standard equipment and list price before discount', () => {
  const db = buildDB([
    { id: 'a', price: 32700, priceOld: 46920, opts: ['Pagalbos skambutis', 'Inovacijų paketas'], std: ['Pagalbos skambutis'] },
    { id: 'b', price: 50000, priceOld: 50000, opts: ['Inovacijų paketas'] },
    { id: 'c', price: null, priceOld: 40000, opts: [] }
  ]);
  const std = db.O.findIndex((o) => o.l === 'Pagalbos skambutis');
  assert.deepEqual(db.C[0].s, [std]);
  assert.equal(db.C[1].s, undefined);
  assert.equal(db.C[0].po, 46920);
  assert.equal(db.C[1].po, undefined); // not higher than the price -> no strike-through
  assert.equal(db.C[2].po, undefined); // no price to compare with
});

test('bmwCar: maps a real store API car (trimmed) to the common format', () => {
  const { bmwCar } = require('../sites.js');
  const { car, lang } = require('./fixtures/bmw-car.json');
  const c = bmwCar(car, lang);
  assert.equal(c.id, '1b31a4f23c784d5b162a3066fa9aaf4f');
  assert.equal(c.vin, 'WBA81GE0X07W42604');
  assert.equal(c.model, 'BMW 1 serija');
  assert.equal(c.title, 'BMW 120');
  assert.equal(c.price, 32700);       // special price
  assert.equal(c.priceOld, 46920);    // list price
  assert.equal(c.fu, 'Benzinas');
  assert.equal(c.gb, 'Automatinė');
  assert.equal(c.pw, '170 AG (125 kW)');
  assert.equal(c.desc, 'sDrive · 5.4 l/100 km');
  assert.equal(c.col, 'Alpine White balta');
  assert.equal(c.int, 'Econeer dvispalivis Blue');
  assert.equal(c.dealer, 'Inchcape Auto');
  assert.match(c.img, /^https:\/\/cosy\.bmwgroup\.com\//); // the "small" thumbnail, not the exterior shot
  // colour and upholstery are not equipment options
  assert.ok(!c.opts.includes('Alpine White balta') && !c.opts.includes('Econeer dvispalivis Blue'));
  assert.equal(c.opts.length, 6);
  assert.deepEqual(c.std, ['Pagalbos skambutis', "'Steptronic' sportinė automatinė pavarų dėžė su dviguba sankaba", '17" LAW Y-spoke style 971']);
});

test('bmwCar: no special price -> list price, nothing struck through', () => {
  const { bmwCar } = require('../sites.js');
  const { car, lang } = require('./fixtures/bmw-car.json');
  const c = bmwCar(Object.assign({}, car, { custom_fields: {} }), lang);
  assert.equal(c.price, 46920);
  assert.equal(c.priceOld, null);
});

test('availability: site texts map to clear statuses (texts seen on VW/Audi, Nov 2026)', () => {
  const { availability } = require('../scraper.js');
  assert.deepEqual(availability('Galite įsigyti jau dabar'), { k: 'now', l: 'Galima įsigyti dabar' });
  assert.deepEqual(availability('Gamyboje'), { k: 'prod', l: 'Gamyboje' });
  assert.deepEqual(availability('Gamyboje (susisiekti su pardavimo vadybininku)'), { k: 'prod', l: 'Gamyboje' });
  assert.deepEqual(availability('Pakeliui į saloną'), { k: 'way', l: 'Pakeliui į saloną' });
  assert.deepEqual(availability('Nenurodyta'), { k: '', l: 'Nenurodyta' });
  assert.deepEqual(availability(''), { k: '', l: 'Nenurodyta' });
  // a text we have never seen is shown as the site wrote it, not guessed into a status
  assert.deepEqual(availability('Rezervuotas'), { k: 'other', l: 'Rezervuotas' });
});

test('audiFamily: groups Audi body/engine variants into one model family', () => {
  const { audiFamily } = require('../sites.js');
  assert.equal(audiFamily('Audi Q5 SUV'), 'Audi Q5');
  assert.equal(audiFamily('Audi Q5 SUV e-hybrid quattro'), 'Audi Q5');
  assert.equal(audiFamily('Audi Q5 Sportback e-hybrid quattro'), 'Audi Q5');
  assert.equal(audiFamily('Audi Q4 SUV e-tron'), 'Audi Q4');
  assert.equal(audiFamily('Audi RS 5 Sedan'), 'Audi RS 5');
  assert.equal(audiFamily('Audi A6 Sportback e-tron'), 'Audi A6');
  assert.equal(audiFamily('Audi A2 e-tron'), 'Audi A2');
});

test('availability: Škoda in stock / reserved / arriving', () => {
  const { availability } = require('../scraper.js');
  assert.deepEqual(availability('Yra sandėlyje'), { k: 'now', l: 'Galima įsigyti dabar' });
  assert.deepEqual(availability('Yra sandėlyje · Rezervuota'), { k: 'res', l: 'Rezervuota (sandėlyje)' });
  assert.deepEqual(availability('Automobilis atvyks į sandėlį'), { k: 'arr', l: 'Atvyksta į sandėlį' });
  assert.deepEqual(availability('Automobilis atvyks į sandėlį · Rezervuota'), { k: 'arr', l: 'Atvyksta į sandėlį' });
});

test('skodaCar: maps the stock API record (fixture from sandelis.skoda.lt, Nov 2026)', () => {
  const { skodaCar } = require('../sites.js');
  const raw = require('./fixtures/skoda-car.json');
  const c = skodaCar(raw);
  assert.equal(c.id, 'T120733');
  assert.equal(c.model, 'Fabia');
  assert.equal(c.title, 'Škoda Fabia Selection');
  assert.equal(c.price, 19390);
  assert.equal(c.priceOld, 22660);
  assert.equal(c.fu, 'Benzinas');
  assert.equal(c.pw, '116 AG (85 kW)');
  assert.equal(c.yr, '2027');
  assert.equal(c.avail, 'Yra sandėlyje · Rezervuota');
  assert.equal(c.dealer, 'VIEVI'); // a code the site itself does not name is kept as-is
  // option codes are stripped and the colour line is not an option
  assert.ok(c.opts.includes('Plieninis atsarginis ratas 185/65 R15, įrankių rinkinys ir keltuvas'));
  assert.ok(!c.opts.some((o) => /Black Magic/.test(o)));
  // standard equipment is listed as options too and marked as standard
  assert.ok(c.std.length > 0 && c.std.every((s) => c.opts.includes(s)));
  assert.ok(!c.std.some((s) => /Plieninis atsarginis/.test(s)));
});

test('skodaCar: arriving car, Estonian model words, known dealer code', () => {
  const { skodaCar } = require('../sites.js');
  const raw = require('./fixtures/skoda-car.json');
  const c = skodaCar(Object.assign({}, raw, { staatus: '51', broneeritud: 'Ei', asukoht: 'ARX2', mudel: 'Octavia universaal', soodushind: 0 }));
  assert.equal(c.avail, 'Automobilis atvyks į sandėlį');
  assert.equal(c.model, 'Octavia Combi');
  assert.equal(c.dealer, 'UAB Arx Auto, Vilnius, Dubliškių g.');
  assert.equal(c.price, 22660);
  assert.equal(c.priceOld, null);
});

test('classify: Škoda standard-equipment vocabulary', () => {
  const cat = (s) => CATS[classify(s)];
  assert.equal(cat('Kelio ženklų atpažinimas'), 'Asistentai ir parkavimas');
  assert.equal(cat('Elektromechaninis stovėjimo stabdys su „Autohold“ funkcija'), 'Važiuoklė ir pavarų dėžė');
  assert.equal(cat('Juodos spalvos stogo bėgiai'), 'Eksterjeras ir dizainas');
  assert.equal(cat('Galinis valytuvas su plovimo funkcija'), 'Priekaba, durys, krovinys');
  assert.equal(cat('Akinių dėklas'), 'Sėdynės ir salonas');
  assert.equal(cat('„Wireless SmartLink“'), 'Multimedija ir ryšys');
  assert.equal(cat('2-stipinų multifunkcinis šildomas odinis vairas'), 'Šildymas ir žiema');
});

test('crossCompare: cars from different sites, grouped by category', () => {
  const { crossCompare } = require('../scraper.js');
  const audi = buildDB([{ id: 'a1', model: 'Q5', opts: ['Panoraminis stoglangis', 'Autonominis šildytuvas', 'Odos apmušalai'] }]);
  const bmw = buildDB([{ id: 'b1', model: 'X3', opts: ['panoraminis  „stoglangis“', 'Šildomas vairas', 'Harman Kardon garso sistema'], std: ['Šildomas vairas'] }]);
  const items = [{ O: audi.O, car: audi.C[0] }, { O: bmw.O, car: bmw.C[0] }];

  const all = crossCompare(items, false);
  const roof = all.find((g) => g.c === cat('Stiklai ir stogas'));
  assert.deepEqual(roof.cells.map((l) => l.map((o) => o.shared)), [[true], [true]], 'same name on both = shared');
  const media = all.find((g) => g.c === cat('Multimedija ir ryšys'));
  assert.deepEqual(media.cells.map((l) => l.map((o) => o.l)), [[], ['Harman Kardon garso sistema']], 'empty list for a car without any');
  const heat = all.find((g) => g.c === cat('Šildymas ir žiema'));
  assert.equal(heat.cells[1][0].std, true, 'standard marker kept');
  assert.deepEqual(all.map((g) => g.c), [...all.map((g) => g.c)].sort((a, b) => a - b), 'categories in CATS order');

  const diff = crossCompare(items, true);
  assert.ok(!diff.some((g) => g.c === cat('Stiklai ir stogas')), 'shared options left out with onlyDiff');
});

test('crossCompare: car with unread equipment is null and does not block "shared"', () => {
  const { crossCompare } = require('../scraper.js');
  const a = buildDB([{ id: 'a', model: 'A', opts: ['Kablys'] }, { id: 'b', model: 'B', opts: ['Kablys'] }, { id: 'c', model: 'C', opts: [], fail: true }]);
  const res = crossCompare(a.C.map((car) => ({ O: a.O, car })), false);
  assert.equal(res.length, 1);
  assert.equal(res[0].cells[2], null);
  assert.equal(res[0].cells[0][0].shared, true);
});

test('vwEngine: engine size from the VW list text', () => {
  const { vwEngine } = require('../sites.js');
  assert.equal(vwEngine('Tiguan, 1.5l benzinas, 150AG, automatinė DSG', 'Benzinas'), '1.5 l');
  assert.equal(vwEngine('Tiguan, 2l benzinas, 204AG, automatinė DSG, 4Motion', 'Benzinas'), '2.0 l');
  assert.equal(vwEngine('Naujasis Tayron, 1.5l plug-in hibridas, 272AG, automatinė DSG', 'Plug-in Hibridas'), '1.5 l');
  assert.equal(vwEngine('ID.7, elektra, 286AG, automatinė', 'Elektra'), 'Elektromobilis');
  assert.equal(vwEngine('', 'Benzinas'), '', 'no text, no guess');
});

test('toyotaName: model, engine and trim from real tokvila.lt names (Dec 2026)', () => {
  const { toyotaName } = require('../sites.js');
  const cases = [
    ['Toyota Corolla Touring Sports Touring Sports 1.8 Hybrid e-CVT Active', 'Corolla Touring Sports', '1.8 Hybrid e-CVT', 'Active'],
    ['Toyota BZ4X Touring Visureigis 0 Electric EV Active Tech', 'BZ4X Touring', 'Electric EV', 'Active Tech'],
    ['Toyota C-HR+ Visureigis 0 Electric EV Executive', 'C-HR+', 'Electric EV', 'Executive'],
    ['Toyota Camry sedanas 2.5 Hybrid 230 e-CVT Premium', 'Camry', '2.5 Hybrid 230 e-CVT', 'Premium'],
    ['Toyota Corolla Cross Visureigis 2.0 Hybrid Dynamic Force e-CVT Style Edition', 'Corolla Cross', '2.0 Hybrid Dynamic Force e-CVT', 'Style Edition'],
    ['Toyota Corolla Sedan sedanas 1.8 Hybrid e-CVT 60th Anniversary Edition', 'Corolla Sedan', '1.8 Hybrid e-CVT', '60th Anniversary Edition'],
    ['Toyota Hilux Double Cab 2.8 Hybrid 48V A/T Invincible', 'Hilux', '2.8 Hybrid 48V A/T', 'Invincible'],
    ['Toyota Land Cruiser Visureigis 2.8 Hybrid 48V A/T Prestige', 'Land Cruiser', '2.8 Hybrid 48V A/T', 'Prestige'],
    ['Toyota Proace City Verso ilgas vienatūris, 5 durelės 1.2 Turbo M/T Family', 'Proace City Verso', '1.2 Turbo M/T', 'Family'],
    ['Toyota Proace City kompaktinis furgonas, 4 durelės 0 Electric 50kWh EV Professional Plus Nord', 'Proace City', 'Electric 50kWh EV', 'Professional Plus Nord'],
    ['Toyota Proace Max Furgonas L3H2 4.25T HD N2, 5 durelės 0 Electric 110kWh EV Professional Comfort', 'Proace Max', 'Electric 110kWh EV', 'Professional Comfort'],
    ['Toyota Proace Max Furgonas L2H1 3.5T, 4 durelės 2.2 D-4D M/T Professional', 'Proace Max', '2.2 D-4D M/T', 'Professional'],
    ['Toyota RAV4 Visureigis 2.5 Plug-in Hybrid e-CVT Active', 'RAV4', '2.5 Plug-in Hybrid e-CVT', 'Active'],
    ['Toyota Yaris Cross Crossover 1.5 Hybrid 130 e-CVT Executive Bi-tone', 'Yaris Cross', '1.5 Hybrid 130 e-CVT', 'Executive Bi-tone'],
    ['Toyota Yaris hečbekas, 5 durelių 1.5 Hybrid 115 e-CVT Active Plus', 'Yaris', '1.5 Hybrid 115 e-CVT', 'Active Plus'],
    ['Toyota Aygo X Crossover 1.5 Hybrid 115 e-CVT Play', 'Aygo X', '1.5 Hybrid 115 e-CVT', 'Play']
  ];
  for (const [name, model, engine, trim] of cases) assert.deepEqual(toyotaName(name), { model, engine, trim }, name);
  assert.deepEqual(toyotaName('Toyota Kažkas naujo'), { model: 'Kažkas naujo', engine: '', trim: '' }, 'unknown shape kept whole');
});

test('toyotaEngine and toyotaPower', () => {
  const { toyotaEngine, toyotaPower } = require('../sites.js');
  assert.equal(toyotaEngine('1.8 Hybrid e-CVT', 'Benzinas / Elektra'), '1.8 l');
  assert.equal(toyotaEngine('Electric EV', 'Elektra'), 'Elektromobilis');
  assert.equal(toyotaEngine('Electric 50kWh EV', ''), 'Elektromobilis');
  assert.equal(toyotaPower('72 kW / 97 AG'), '97 AG (72 kW)');
});
