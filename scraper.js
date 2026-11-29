// Builds the compact filter database from scraped cars (see sites.js) and
// sorts equipment options into categories.
(function () {
  const CATS = ['Šildymas ir žiema', 'Klimatas', 'Sėdynės ir salonas', 'Asistentai ir parkavimas', 'Šviesos',
    'Ratai ir padangos', 'Multimedija ir ryšys', 'Stiklai ir stogas', 'Priekaba, durys, krovinys',
    'Paketai (kiti)', 'Kita įranga', 'Garantija, kaina, administracinės žymos', 'Įkrovimas (EV / PHEV)',
    'Eksterjeras ir dizainas'];

  // Administrative/price markers always win.
  const ADMIN = /pr\.gar|garantij|price|discount|country package|approval|control sales|specialus modelis|nv-e control|special price|edition ?20|^\W*$/;
  // Word start (so e.g. "juodos" does not match "odos").
  const B = '(^|[\\s„"(])';
  const RULES = [
    [0, /šild|žiemos|šilum|heat|winter|autonomin/],
    [1, /kondicion|climatronic|klimat/],
    [2, new RegExp('sėdyn|sėdim|' + B + 'seat|' + B + 'oda\\s|' + B + 'odos|vairas|porank|kilimėl|interior|interjer|vidaus aplinkos|vietų paketas|apmuš|artvelours|leather|staliuk|daiktadėž|grindų danga|grindys|ranktūr')],
    [3, /asist|assist|iq\.drive|kamer|parkav|atstum|saugum|technologij|signalizac|alarm|keyless|rakt|comfort key|travel|lane|area view|acc\b|pre sense/],
    [4, /švies|žibint|light|apšviet|apšviečia|aplinką sudarančio|ambient/],
    [5, new RegExp('ratlank|padang|' + B + 'ratas|ratų varžt|wheel|tire|tyre')],
    [6, /navig|radij|garso|garsiak|harman|connect|ekran|telefon|sound|discover|composition|carplay|ready 2|skubios pagalbos|informacijos ir pramog|mmi|virtual cockpit|bang & olufsen|b&o|phone box/],
    [7, /stikl|stoglang|langa|lango|tamsin|stogas|privacy/],
    [8, /priekab|kabl|krovin|bagaž|trailer|durys|durų|tailgate|easy open|pakoja|purvasaug|dugno|underbody/],
    [12, /kabel|charg|įkrovimo sistem|kištuk|sieninis laikiklis|wallbox|įkrovimo lizd|dvikryptis įkrov|vehicle-to-load/],
    [13, /eksterjer|išorinės dalys|išorinių veidrodž|veidrod|dekoratyvin|intarp|stiliaus paketas|black style|dizaino paketas|optikos paketas|nudaž|dažyt|žiedai|stogo bėgel|suport|kėbulo spalv|(^|[\s„"])advanced|edition|be modelio pavadinimo/],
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

  function buildDB(cars) {
    const head = (s) => {
      if (s.length > 80) {
        const m = s.split(/\s[-–]\s|:\s|\s=\s/)[0].trim();
        if (m.length >= 8) return m;
      }
      return s;
    };
    const omap = new Map(), O = [];
    const C = cars.map((c) => {
      const o = [];
      (c.opts || []).forEach((raw) => {
        if (/^[.\u200e\s]*$/.test(raw)) return;
        const h = head(raw);
        const k = h.toLowerCase().replace(/[„“”"'‘’]/g, '').replace(/\s+/g, ' ').trim();
        let idx = omap.get(k);
        if (idx === undefined) { idx = O.length; omap.set(k, idx); O.push({ l: h, v: [] }); }
        if (O[idx].v.indexOf(raw) < 0) O[idx].v.push(raw);
        if (o.indexOf(idx) < 0) o.push(idx);
      });
      const nz = (v) => v || 'Nenurodyta';
      return {
        id: c.id, m: c.model, t: c.title || c.model, d: c.desc, p: c.price, img: c.img,
        fu: nz(c.fu), tr: nz(c.tr), pw: c.pw || '', gb: nz(c.gb), yr: nz(c.yr),
        dl: nz(c.dealer), av: nz(c.avail), col: c.col || '', int: c.int || '', vin: c.vin || '', o
      };
    });
    O.forEach((o) => {
      o.x = o.v.filter((v) => v !== o.l).sort((a, b) => b.length - a.length)[0] || '';
      o.c = classify(o.l, o.x);
      delete o.v;
    });
    return { date: new Date().toISOString(), cats: CATS, O, C };
  }

  window.VWScraper = {
    CATS,
    classify,
    buildDB,
    async run(site, onProgress) {
      const { cars, errors } = await site.scrape(onProgress || (() => {}));
      const db = buildDB(cars);
      db.errors = errors.length;
      return db;
    }
  };
})();
