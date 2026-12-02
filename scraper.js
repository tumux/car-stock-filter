// Builds the compact filter database from scraped cars (see sites.js), sorts
// equipment options into categories and compares a new scrape with the previous one.
// Pure logic only (no DOM), so it also loads in Node for tests: see tests/.
(function (root) {
  const CATS = ['Šildymas ir žiema', 'Klimatas', 'Sėdynės ir salonas', 'Asistentai ir parkavimas', 'Šviesos',
    'Ratai ir padangos', 'Multimedija ir ryšys', 'Stiklai ir stogas', 'Priekaba, durys, krovinys',
    'Paketai (kiti)', 'Kita įranga', 'Garantija, kaina, administracinės žymos', 'Įkrovimas (EV / PHEV)',
    'Eksterjeras ir dizainas', 'Važiuoklė ir pavarų dėžė'];

  // Administrative/price markers always win.
  const ADMIN = /pr\.gar|garantij|price|discount|country package|approval|control sales|specialus modelis|nv-e control|special price|edition ?20|ag kodas|\bcoc\b|vartotojo instrukcij|remonto darbai|^\W*$/;
  // Word start (so e.g. "juodos" does not match "odos").
  const B = '(^|[\\s„"(])';
  const RULES = [
    [0, /šild|žiemos|šilum|heat|winter|autonomin/],
    [1, /kondicion|climatronic|klimat|ventiliacinės angos|oro gryninimo|nanoe/],
    [2, new RegExp('sėdyn|sėdim|' + B + 'seat|' + B + 'oda\\s|' + B + 'odos|vairas|porank|kilimėl|interior|interjer|vidaus aplinkos|vietų paketas|apmuš|artvelours|leather|staliuk|daiktadėž|grindų danga|grindys|ranktūr|' +
      'fine-?wood|fineline|carbon fibre|vidaus dekor|vidaus apdail|apdailos juostel|lubos|lubų|lubø|alcantara|prietais|puodel|diržai|juosmens|masaž|priekinė panelė|pedal|akin\\S* dėkl|vairo aukšt|dėtuv|pirštinių dėžut|rankenėlės priekyje|slenksčių|svirtelės antgal|^\\d vietos')],
    [3, /asist|assist|iq\.drive|kamer|parkav|atstum|saugum|technologij|signalizac|alarm|keyless|rakt|comfort key|travel|lane|area view|acc\b|pre sense|aktyvioji apsauga|aktyvi apsauga|active guard|pėstiesiems|oro pagalv|apsaugos sistem|automatic lock|kelio ženkl|pagalbos iškviet|pagalbos skambuč|e-call|emergency call|stabilumo kontrol|driver alert|nuovarg|greičio palaikym|eismo juost|traffic alert|imobil|kruiz|cruise|speed limiter|įkalnės|kelių pagalv|neužsegt|lietaus jutikl|saugos pagalv|saugos diržų|saugos kėdu|isofix|priešavarin|pre-collision|važiuojamosios juostos|nematomų zonų|perspėjimo apie|važiavimo įkalne|važiavimo nuokalne|traukos kontrol|avarinio (?:sustojimo pagalb|vairavimo|vairo|signal)|saugaus išlipimo|smart entry|statymo|panoraminio vaizdo|vairuotojo dėmesio|vairavimo pagalbos|stabdymo sistem|greičio ribotuv|greitėjimo slopinim|vagystės|prieblandos jutikl|užvedimo mygtuk|crawl control/],
    [4, /švies(?!i\s|ios\s|aus\s)|žibint|light|apšviet|apšviečia|aplinką sudarančio|ambient|lemput/],
    [5, new RegExp('ratlank|padang|' + B + 'ratas|ratų varžt|wheel|tire|tyre|spoke|ratl\\.')],
    [6, /navig|radij|garso|garsiak|harman|connect|ekran|telefon|sound|discover|composition|carplay|ready 2|skubios pagalbos|informacijos ir pramog|mmi|virtual cockpit|bang & olufsen|b&o|phone box|live cockpit|live professional|vairuotojo erdv|esim|telepaslaug|teleservis|\bdab\b|infotainment|tiuner|vaizdo registrator|digital premium|pagalbos skambut|smartlink|usb|bluetooth|12 v lizd|elektros lizd|balso agent|išmanusis agent|internetinio naujinimo|mytoyota|įvykiai kelyje|orų paslaug|fiksuotieji greičio|automobilio būsena/],
    [7, /stikl|stoglang|langa|lango|langu|tamsin|stogas|privacy|langų|užuolaid|užolaid/],
    [8, /priekab|kabl|krovin|bagaž|trailer|durys|durų|tailgate|easy open|pakoja|purvasaug|dugno|underbody|durel|valytuv|vilkt|frunk|plovimo skysč/],
    [12, /kabel|charg|įkrovimo sistem|kištuk|sieninis laikiklis|wallbox|įkrovimo lizd|dvikryptis įkrov|vehicle-to-load|įkrovimas|kintamosios srovės|įkroviklis|krovimo laid|įkrovimo laid|įkrovimo tvarkaraš|baterijos talpa/],
    [13, /eksterjer|išorinės dalys|išorinių veidrodž|veidrod|dekoratyvin|intarp|stiliaus paketas|black style|dizaino paketas|optikos paketas|nudaž|dažyt|žiedai|stogo bėg|chromuot|buferi|ratų ark|spoiler|suport|kėbulo spalv|(^|[\s„"])advanced|edition|be modelio pavadinimo|shadow ?line|aptakas|grotel|iconic glow|modelio pavadinim|modelio ženkl|stogo laikikl|išorės apdail|bamper|antena|sparnų apsaug|apsauginis lankas|laiptel|dviejų atspalvių kėbul|apsauginė plėvelė/],
    [14, /steptronic|pavarų dėž|pavarų$|transmisij|diferencial|mild hybrid|mhev|išmetimo|degalų bak|pakab|stabdž|vairo mechanizm|vairuojami galiniai|galiniai vairuojami|steering|m drive|vairo stiprint|stovėjimo stabd|autohold|vairavimo režim|važiavimo režim|važiavimo profil|driving mode|drive mode|varantieji|4wd|awd|varomųjų ratų|stabilizatoriaus|bekele|kėbulo svyravim|trail \/ snow|posūkio kampo/],
    [9, /(^|[\s„"])tech(\s|“|"|$)/],
    [9, /paket|package|pack/]
  ];

  // Category = the rule whose keyword appears EARLIEST in the option name
  // (the head noun, e.g. "Lengvojo lydinio ratlankiai ..." -> wheels), judged on the
  // short name first; the long description is used only if the name matches nothing.
  function classify(label, extra) {
    const L = String(label).toLowerCase();
    if (ADMIN.test(L)) return 11;
    for (const t of [L, String(extra || '').toLowerCase()]) {
      let best = null;
      for (const [ci, re] of RULES) {
        const m = t.match(re);
        if (m) {
          const idx = m.index + (m[1] ? m[1].length : 0);
          if (!best || idx < best[1]) best = [ci, idx];
        }
      }
      if (best) return best[0];
    }
    return 10;
  }

  // Long option texts ("Name - detail - detail …") are grouped by their head.
  function head(s) {
    if (s.length > 80) {
      const m = s.split(/\s[-–]\s|:\s|\s=\s/)[0].trim();
      if (m.length >= 8) return m;
    }
    return s;
  }
  // Key that ignores case, quotes and spacing differences between cars.
  const optKey = (s) => s.toLowerCase().replace(/[„“”"'‘’]/g, '').replace(/\s+/g, ' ').trim();

  function buildDB(cars) {
    const omap = new Map(), O = [];
    const C = cars.map((c) => {
      const o = [], s = [];
      const std = new Set(c.std || []); // option texts the site marks as standard equipment
      (c.opts || []).forEach((raw) => {
        if (/^[.‎\s]*$/.test(raw)) return;
        const h = head(raw);
        const k = optKey(h);
        let idx = omap.get(k);
        if (idx === undefined) { idx = O.length; omap.set(k, idx); O.push({ l: h, v: [] }); }
        if (O[idx].v.indexOf(raw) < 0) O[idx].v.push(raw);
        if (o.indexOf(idx) < 0) o.push(idx);
        if (std.has(raw) && s.indexOf(idx) < 0) s.push(idx);
      });
      const nz = (v) => v || 'Nenurodyta';
      const car = {
        id: c.id, m: c.model, t: c.title || c.model, d: c.desc, p: typeof c.price === 'number' && c.price > 0 ? c.price : null,
        img: c.img, fu: nz(c.fu), tr: nz(c.tr), pw: c.pw || '', gb: nz(c.gb), yr: nz(c.yr),
        dl: nz(c.dealer), av: nz(c.avail), col: c.col || '', int: c.int || '', vin: c.vin || '', o
      };
      if (s.length) car.s = s;
      if (typeof c.priceOld === 'number' && car.p != null && c.priceOld > car.p) car.po = c.priceOld;
      if (c.fail) car.f = 1;
      return car;
    });
    O.forEach((o) => {
      o.x = o.v.filter((v) => v !== o.l).sort((a, b) => b.length - a.length)[0] || '';
      o.c = classify(o.l, o.x);
      delete o.v;
    });
    return { date: new Date().toISOString(), cats: CATS, O, C, errors: C.filter((c) => c.f).length };
  }

  // Availability as the stock sites word it -> { k: status key, l: label }.
  //   now  = can be bought right away ("Galite įsigyti jau dabar")
  //   way  = on its way to the dealer ("Pakeliui į saloną")
  //   prod = still being built ("Gamyboje …")
  //   arr  = coming to stock, not split into built / shipped (Škoda: "Automobilis atvyks į sandėlį")
  //   res  = in stock but reserved by someone (Škoda: "Yra sandėlyje · Rezervuota")
  //   ''   = the site does not say (VW cars whose dealer is chosen on the page, BMW)
  // Any other text is kept exactly as the site wrote it (k 'other'), never guessed into a status.
  function availability(text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t || t === 'Nenurodyta') return { k: '', l: 'Nenurodyta' };
    if (/^yra sandėlyje · rezervuota/i.test(t)) return { k: 'res', l: 'Rezervuota (sandėlyje)' };
    if (/įsigyti jau dabar|^yra sandėlyje$/i.test(t)) return { k: 'now', l: 'Galima įsigyti dabar' };
    if (/^automobilis atvyks į sandėlį/i.test(t)) return { k: 'arr', l: 'Atvyksta į sandėlį' };
    if (/pakeliui/i.test(t)) return { k: 'way', l: 'Pakeliui į saloną' };
    if (/^gamyboje/i.test(t)) return { k: 'prod', l: 'Gamyboje' };
    return { k: 'other', l: t };
  }

  // Marks each car of `next` against the previous database (mutates and returns next):
  //   c.ch  'new' | 'down' | 'up' | 'same'   c.pp  previous price when it changed
  //   c.fs  first-seen date (ISO), carried across refreshes
  //   next.prev = { date }   next.gone = cars that were in prev but are no longer listed
  // Without a previous database nothing is marked (every car would be "new").
  function diffDB(prev, next) {
    if (!prev || !Array.isArray(prev.C) || !prev.C.length) {
      next.C.forEach((c) => { c.fs = next.date; });
      return next;
    }
    const before = new Map(prev.C.map((c) => [c.id, c]));
    const now = new Set(next.C.map((c) => c.id));
    next.C.forEach((c) => {
      const p = before.get(c.id);
      if (!p) { c.ch = 'new'; c.fs = next.date; return; }
      c.fs = p.fs || prev.date;
      // Prices <= 0 are "unknown" (older cached databases stored a missing price as 0).
      if (c.p > 0 && p.p > 0 && c.p !== p.p) { c.ch = c.p < p.p ? 'down' : 'up'; c.pp = p.p; }
      else c.ch = 'same';
    });
    next.prev = { date: prev.date };
    next.gone = prev.C.filter((c) => !now.has(c.id)).map((c) => ({ id: c.id, t: c.t, d: c.d, p: c.p, vin: c.vin, dl: c.dl }));
    return next;
  }

  // Equipment of cars from different stock sites, side by side by category.
  // Every maker names its options its own way, so options are not forced into shared rows:
  // in each category every car lists its own options. An option is "shared" when every car whose
  // equipment is known has an option of the same name (ignoring case, quotes and spacing).
  //   items: [{ O, car }]  (car.o = indexes into O, car.s = standard ones, car.f = equipment not read)
  //   onlyDiff: leave out shared options
  //   -> [{ c: category index, cells: per car null (equipment not read) or [{ l, x, std, shared }] }]
  function crossCompare(items, onlyDiff) {
    const known = items.filter((it) => !it.car.f);
    const keysOf = (it) => new Set(it.car.o.map((i) => optKey(it.O[i].l)));
    const sets = known.map(keysOf);
    const shared = (k) => known.length > 1 && sets.every((s) => s.has(k));
    const byCat = new Map();
    items.forEach((it, n) => {
      if (it.car.f) return;
      const std = new Set(it.car.s || []);
      it.car.o.forEach((i) => {
        const o = it.O[i];
        const sh = shared(optKey(o.l));
        if (onlyDiff && sh) return;
        if (!byCat.has(o.c)) byCat.set(o.c, items.map((x) => (x.car.f ? null : [])));
        byCat.get(o.c)[n].push({ l: o.l, x: o.x || '', std: std.has(i), shared: sh });
      });
    });
    return [...byCat.keys()].sort((a, b) => a - b).map((c) => {
      const cells = byCat.get(c);
      cells.forEach((list) => list && list.sort((a, b) => (b.shared - a.shared) || a.l.localeCompare(b.l, 'lt')));
      return { c, cells };
    });
  }

  const api = {
    CATS,
    classify,
    crossCompare,
    buildDB,
    diffDB,
    availability,
    async run(site, onProgress) {
      const { cars } = await site.scrape(onProgress || (() => {}));
      return buildDB(cars); // db.errors = cars marked fail after the retry pass
    }
  };
  root.CSFScraper = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
