// Run: npm test
// Option names below are real ones from stock.volkswagenbaltic.eu (Nov 2026).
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
    ['Progressive steering', 'Kita įranga'],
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
  assert.equal(classify('Juodos spalvos lubos'), cat('Kita įranga'));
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
