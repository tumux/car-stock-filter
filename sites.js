// Per-site scrapers. Each returns cars in one common raw format:
// { id, model, title, desc, img, price (number|null), priceOld?, fu, tr, pw, gb, yr, col, int, vin, dealer, avail,
//   opts: [], std?: [], fail? }
// `priceOld` is the list price when a lower campaign/special price is shown; `std` lists the opts
// the site marks as standard equipment (only BMW and Škoda publish that).
// `fail: true` means the car's equipment page could not be read even after a retry pass.
// storeKey values keep their original "vwsf_" prefix (the project was first called vw-stock-filter):
// renaming them would orphan every user's saved stock data and change history.
(function (root) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const parse = (html) => new DOMParser().parseFromString(html || '', 'text/html');
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const abs = (base, src) => (!src ? '' : /^https?:/.test(src) ? src : base + (src.startsWith('/') ? '' : '/') + src);

  // Fetches url with retries and backoff. read(response) turns the response into a value;
  // ok(value) says whether it is usable. stock.audi.lt rate-limits bursts: it then answers
  // HTTP 403 with an empty result, so we back off and retry.
  async function getWithRetry(url, read, ok, init) {
    let lastErr;
    for (let a = 0; a < 6; a++) {
      try {
        const r = await fetch(url, Object.assign({ credentials: 'include' }, init));
        const v = await read(r);
        // With a predicate the body decides (the sites sometimes send a full body with a
        // non-200 status, and a 200 with an empty body when throttling); otherwise the status does.
        if (ok ? ok(v) : r.ok) return v;
        throw new Error('HTTP ' + r.status);
      } catch (e) { lastErr = e; await sleep(a < 2 ? 1000 * (a + 1) : 4000 * a); }
    }
    throw lastErr;
  }
  const readJSON = async (r) => {
    const t = await r.text();
    try { return JSON.parse(t); } catch (e) { throw new Error('HTTP ' + r.status + ' (ne JSON)'); }
  };
  const getJSON = (url, ok) => getWithRetry(url, readJSON, ok, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  const postJSON = (url, body, ok) => getWithRetry(url, readJSON, ok, { method: 'POST', body });
  const getHTML = (url, ok) => getWithRetry(url, async (r) => parse(await r.text()), ok);

  // Runs fn over items with a few parallel workers, reporting progress. Returns failed items.
  async function pool(items, fn, onStep, workers, gap) {
    let i = 0, done = 0;
    const failed = [];
    const worker = async () => {
      while (i < items.length) {
        const it = items[i++];
        try { await fn(it); } catch (e) { failed.push(it); }
        done++;
        onStep && onStep(done);
        await sleep(gap);
      }
    };
    await Promise.all(Array.from({ length: workers }, worker));
    return failed;
  }

  // Equipment pass over all cars, then one slow single-worker retry of the failures.
  // Cars that still fail are marked fail:true (shown as such in the UI), never silently empty.
  async function detailPass(cars, fn, onProgress, workers, gap) {
    const failed = await pool(cars, fn, (n) => onProgress('Įranga: ' + n + ' / ' + cars.length, 0.15 + n / cars.length * 0.8), workers, gap);
    let still = [];
    if (failed.length) {
      await sleep(5000);
      still = await pool(failed, fn, (n) => onProgress('Kartojama nepavykusių: ' + n + ' / ' + failed.length, 0.95 + n / failed.length * 0.05), 1, gap * 3);
    }
    still.forEach((c) => { c.opts = []; c.fail = true; });
    return still.length;
  }

  const lines = (html) => {
    const d = parse(html);
    d.querySelectorAll('script,style,svg').forEach((e) => e.remove());
    return { d, L: d.body.textContent.split('\n').map((s) => s.trim()).filter(Boolean) };
  };
  const after = (L, label) => { const i = L.indexOf(label); return i >= 0 && L[i + 1] ? L[i + 1] : ''; };
  const num = (s) => +String(s || '').replace(/[^\d]/g, '') || null;

  // ---------------- Volkswagen ----------------
  const VW_BASE = 'https://stock.volkswagenbaltic.eu';
  // Engine size from the list text the site writes for every car:
  // "Tiguan, 1.5l benzinas, 150AG, automatinė DSG" -> "1.5 l"; "2l" -> "2.0 l" (so 2l and 2.0l are one value).
  // Electric cars have no engine size ("ID.7, elektra, 286AG"): they get their own value instead of none.
  // Derived when data is shown, so it also works on already saved data.
  const vwEngine = (desc, fuel) => {
    const m = /,\s*(\d+(?:[.,]\d)?)\s?l\s/i.exec(String(desc || ''));
    if (m) return (+m[1].replace(',', '.')).toFixed(1) + ' l';
    return /^elektra$/i.test(String(fuel || '').trim()) ? 'Elektromobilis' : '';
  };
  const vw = {
    id: 'vw',
    name: 'Volkswagen',
    base: VW_BASE,
    storeKey: 'vwsf_db',
    engine: vwEngine,
    carUrl: (id) => VW_BASE + '/lt?car_id=' + encodeURIComponent(id),
    async scrape(onProgress) {
      const cars = [], seen = new Set();
      let off = 0, cc = Infinity, guard = 0;
      while (off < cc && guard++ < 200) {
        const j = await getJSON(VW_BASE + '/lt/actions/loadcars?offset=' + off, (x) => typeof x.body_html === 'string');
        cc = j.cc;
        const d = parse(j.body_html);
        const ws = [...d.querySelectorAll('.car-wrapper')];
        if (!ws.length) break;
        for (const w of ws) {
          const t = w.querySelector('[data-url*="overlay"]');
          if (!t) continue;
          const id = t.getAttribute('data-url').split('/').pop().split('?')[0];
          if (seen.has(id)) continue;
          seen.add(id);
          const h3 = w.querySelector('h3');
          const oc = (h3 || t).getAttribute('onclick') || '';
          const img = w.querySelector('img');
          const pr = w.querySelector('[data-price]');
          const det = [...w.querySelectorAll('.details .row div div')].map((e) => clean(e.textContent)).filter(Boolean);
          cars.push({
            id, model: h3 ? clean(h3.textContent) : '', title: h3 ? clean(h3.textContent) : '',
            desc: (oc.match(/Stock>Car \| ([^']*)'/) || [])[1] || '',
            img: abs(VW_BASE, img && img.getAttribute('src')),
            price: pr ? num(pr.getAttribute('data-price')) : null,
            fu: det[0] || '', tr: det[1] || '', pw: det[2] || ''
          });
        }
        off = j.offset > off ? j.offset : off + ws.length;
        onProgress('Automobilių sąrašas: ' + cars.length + ' / ' + cc, cars.length / cc * 0.15);
      }
      const errors = await detailPass(cars, async (c) => {
        const j = await getJSON(VW_BASE + '/lt/actions/overlay/' + c.id, (x) => typeof x.info_tab_html === 'string');
        const { d, L } = lines(j.info_tab_html);
        const eq = d.querySelector('.car-equipment__value');
        c.opts = eq ? [...eq.querySelectorAll('.li')].map((e) => clean(e.textContent)).filter(Boolean) : [];
        const dd = d.querySelector('.js-dealer-details');
        if (dd) {
          const h5 = dd.querySelector('h5');
          c.dealer = h5 ? clean(h5.textContent) : '';
          c.avail = ([...dd.querySelectorAll('p')].map((p) => clean(p.textContent))[1]) || '';
        }
        const si = L.indexOf('Santrauka');
        if (si >= 2) c.title = L[si - 2];
        if (si >= 0) {
          const S = L.slice(si, si + 20);
          c.col = after(S, 'Spalva'); c.int = after(S, 'Interjeras'); c.yr = after(S, 'Metai');
          c.gb = after(S, 'Pavarų dėžė'); c.vin = after(S, 'VIN kodas');
        }
      }, onProgress, 5, 60);
      return { cars, errors };
    }
  };

  // ---------------- Audi ----------------
  const AUDI_BASE = 'https://stock.audi.lt';
  const AUDI_Q = '&dealer_id=&classification_id=&fuel=&price_min=0&price_max=1000000&order=price_asc';
  const AUDI_GAP = 700; // ms between requests – the site blocks fast bursts
  // "Audi Q5 SUV e-hybrid quattro" -> "Audi Q5": the site lists each body/engine variant as
  // its own model, so "Q5" is spread over four model entries.
  const audiFamily = (name) => {
    const m = String(name || '').match(/^Audi\s+(RS\s?\d+|S\d+|[AQ]\d+|e-tron GT|TT)\b/i);
    return m ? 'Audi ' + m[1] : String(name || '');
  };
  const audi = {
    id: 'audi',
    name: 'Audi',
    base: AUDI_BASE,
    storeKey: 'vwsf_db_audi',
    family: audiFamily, // derived when data is shown, so it also works on already saved data
    carUrl: (id) => AUDI_BASE + '/lt?car_id=' + encodeURIComponent(id),
    async scrape(onProgress) {
      onProgress('Kraunamas modelių sąrašas…', 0);
      const home = await getHTML(AUDI_BASE + '/lt', (d) => !!d.querySelector('.js-load-model[data-id]'))
        .catch((e) => { throw new Error('nepavyko gauti Audi modelių sąrašo (' + e.message + ')'); });
      const models = [...home.querySelectorAll('.js-load-model[data-id]')].map((e) => ({
        id: e.getAttribute('data-id'),
        name: clean(e.getAttribute('data-name') || '').replace(/^Audi\s+Audi\b/i, 'Audi'),
        n: +((clean(e.textContent).match(/\((\d+)\)/) || [])[1] || 0)
      }));
      const total = models.reduce((s, m) => s + m.n, 0) || 1;
      const cars = [], seen = new Set();
      for (const m of models) {
        let off = 0, guard = 0;
        while (guard++ < 50) {
          const j = await getJSON(AUDI_BASE + '/lt/actions/loadcars?offset=' + off + '&model_id=' + m.id + AUDI_Q,
            (x) => /model-filtered/.test(x.body_html || '') || m.n === 0);
          await sleep(AUDI_GAP);
          const d = parse(j.body_html);
          const cards = [...d.querySelectorAll('.model-filtered')];
          if (!cards.length) break;
          for (const w of cards) {
            const t = w.querySelector('[data-win]');
            if (!t) continue;
            const id = t.getAttribute('data-win');
            if (seen.has(id)) continue;
            seen.add(id);
            const h5 = w.querySelector('.car-title h5');
            const desc = clean((w.querySelector('.car-title p') || {}).textContent);
            const parts = desc.split(',').map((s) => s.trim());
            const camp = w.querySelector('.campaign-price span');
            const reg = w.querySelector('.regular-price:not(.leasing-price) span');
            const img = w.querySelector('.js-list-gallery img, img');
            cars.push({
              id, vin: id, model: m.name, title: h5 ? clean(h5.textContent) : m.name, desc,
              img: abs(AUDI_BASE, img && (img.getAttribute('src') || img.getAttribute('data-src'))),
              price: num(camp ? camp.textContent : reg ? reg.textContent : ''),
              priceOld: camp && reg ? num(reg.textContent) : null,
              fu: (parts[0] || '').replace(/^[\d.,]+\s*l\s*/i, '').replace(/^./, (c) => c.toUpperCase()),
              pw: parts.find((p) => /AG|kW/i.test(p)) || '',
              gb: parts.find((p) => /tronic|automat|mechan|dsg/i.test(p)) || '',
              avail: clean((w.querySelector('.car-title div') || {}).textContent).replace(/\s*\(.*\)\s*$/, '')
            });
          }
          onProgress('Automobilių sąrašas: ' + cars.length + ' / ' + total, Math.min(cars.length / total, 1) * 0.15);
          if (!j.load_more) break;
          off = +j.offset > off ? +j.offset : off + cards.length;
        }
      }
      // The home page states how many cars each model has; never save a silently incomplete list.
      const short = models.filter((m) => cars.filter((c) => c.model === m.name).length !== m.n);
      if (short.length) {
        throw new Error('sąrašas nepilnas: ' + short.map((m) => m.name + ' ' + cars.filter((c) => c.model === m.name).length + '/' + m.n).join(', ') +
          ' – bandykite dar kartą');
      }
      const errors = await detailPass(cars, async (c) => {
        const j = await getJSON(AUDI_BASE + '/lt/actions/overlay/' + encodeURIComponent(c.id), (x) => !!x.info_tab_html);
        const { d, L } = lines(j.info_tab_html);
        const vi = L.findIndex((s) => /^VIN numeris/i.test(s));
        if (vi >= 0) { c.dealer = L[vi + 1] || ''; c.avail = clean(L[vi + 2] || c.avail).replace(/\s*\(.*\)\s*$/, ''); }
        c.col = after(L, 'Spalva:'); c.int = after(L, 'Interjeras:');
        c.opts = [...d.querySelectorAll('ul li')].map((li) => clean(li.textContent)).filter(Boolean);
      }, onProgress, 2, AUDI_GAP);
      return { cars, errors };
    }
  };

  // ---------------- BMW ----------------
  // bmw.lt only embeds the store in an iframe; the store itself (Quadratura) has a JSON API
  // that returns every car with its full equipment list, so no per-car requests are needed.
  // Unlike VW/Audi it also marks which items are standard equipment (pivot.standard).
  const BMW_API = 'https://bmwstore-lt.quadratura.se';
  const BMW_SKIP_TYPES = ['COLOR', 'UPHOLSTERY']; // shown as the car's colour / interior instead

  // Maps one API car to the common raw format. `lang` is the store's own label file
  // (/api/resources/lang/lt); like the store, an untranslated code is shown as-is.
  function bmwCar(c, lang) {
    const t = (key, code) => (code == null || code === '' ? '' : lang[key + code] || String(code));
    const opts = (c.options || []).filter((o) => BMW_SKIP_TYPES.indexOf(o.type) < 0);
    const special = c.custom_fields && +c.custom_fields.special_price;
    const small = (c.images || []).find((i) => i.type === 'small'); // list thumbnail; every car has one
    const hp = +c.power || 0;
    return {
      id: c.uid, vin: c.vin || '',
      model: (c.model && c.model.series_name) || 'BMW',
      title: 'BMW ' + ((c.model && c.model.name) || ''),
      desc: [t('vehicle_specs_drive_', c.drive), c.consumption ? c.consumption + ' l/100 km' : ''].filter(Boolean).join(' · '),
      img: small ? small.url : '',
      price: special > 0 ? special : (+c.price_total || null),
      priceOld: special > 0 && +c.price_total > special ? +c.price_total : null,
      fu: t('vehicle_specs_fuel_type_', c.fuel),
      gb: t('vehicle_specs_transmission_', c.transmission && String(c.transmission).toLowerCase()),
      pw: hp ? hp + ' AG (' + Math.round(hp * 0.7355) + ' kW)' : '',
      yr: c.year ? String(c.year) : '',
      col: (c.color && c.color.name) || '', int: (c.upholstery && c.upholstery.name) || '',
      dealer: (c.location && c.location.name) || '',
      opts: opts.map((o) => clean(o.name)).filter(Boolean),
      std: opts.filter((o) => o.pivot && +o.pivot.standard === 1).map((o) => clean(o.name)).filter(Boolean)
    };
  }

  const bmw = {
    id: 'bmw',
    name: 'BMW',
    base: BMW_API,
    storeKey: 'vwsf_db_bmw',
    hasStandard: true,
    carUrl: (id) => BMW_API + '/offers/' + encodeURIComponent(id),
    async scrape(onProgress) {
      onProgress('Kraunami BMW nustatymai…', 0);
      const filter = await getJSON(BMW_API + '/api/resources/filter-defaults', (x) => x && Array.isArray(x.price_total));
      const lang = await getJSON(BMW_API + '/api/resources/lang/lt', (x) => x && typeof x === 'object' && !Array.isArray(x));
      const cars = [], seen = new Set();
      let off = 0, total = Infinity, guard = 0;
      while (off < total && guard++ < 100) {
        const fd = new FormData();
        fd.append('filter', JSON.stringify(filter));
        fd.append('sort', '{}');
        fd.append('offset', String(off));
        fd.append('limit', '30');
        const j = await postJSON(BMW_API + '/api/resources/cars', fd, (x) => x && Array.isArray(x.cars) && typeof x.total === 'number');
        total = j.total;
        if (!j.cars.length) break;
        for (const c of j.cars) {
          if (!c.uid || seen.has(c.uid)) continue;
          seen.add(c.uid);
          cars.push(bmwCar(c, lang));
        }
        off += j.cars.length;
        onProgress('Automobiliai: ' + cars.length + ' / ' + total, Math.min(cars.length / total, 1));
        await sleep(300);
      }
      // Paging without a stable sort could skip cars; never save a silently incomplete list.
      if (cars.length !== total) throw new Error('gauta ' + cars.length + ' iš ' + total + ' BMW automobilių – bandykite dar kartą');
      return { cars, errors: 0 };
    }
  };

  // ---------------- Škoda ----------------
  // sandelis.skoda.lt is a React app over a JSON API shared with the Estonian/Latvian stores, so the
  // raw field names and some values are Estonian (staatus "Laos" = in stock, broneeritud "Jah" = yes).
  //   api.php?modelCount=true      -> { modelGroup: [count] }  (what the site reports in total)
  //   api.php?search=1&bld=kamplt  -> { komnr: car }           (all cars, no equipment)
  //   api.php?komnrs=a,b,c         -> { komnr: car }           (with lisavarustus / standardvarustus)
  const SKODA_BASE = 'https://sandelis.skoda.lt';
  const SKODA_FUEL = { bensiin: 'Benzinas', diisel: 'Dyzelinas', 'hübriid': 'Hibridas', elekter: 'Elektra' };
  // Dealer codes as the site itself names them (its getCarLocation); other codes are shown as-is.
  const SKODA_DEALERS = {
    BALTIEVA: 'UAB Baltieva, Kaunas', KLAIP: 'UAB Hokla, Klaipėda', PANE: 'UAB Atra, Panevėžys',
    'ŠIAU': 'UAB Igtisos prekyba, Šiauliai', ALYT: 'UAB Autodeta ir Ko, Alytus',
    ARX1: 'UAB Arx Auto, Vilnius, Geležinio vilko g.', ARX2: 'UAB Arx Auto, Vilnius, Dubliškių g.'
  };
  const SKODA_BATCH = 20; // cars per komnrs= request

  // Availability in the site's own words (see availability() in scraper.js):
  // a week number means the car is still coming ("Automobilis atvyks į sandėlį"), "Laos" means it is in stock;
  // reserved cars carry "Rezervuota" next to that.
  function skodaAvail(c) {
    const coming = /^\d+$/.test(String(c.staatus).trim());
    const reserved = String(c.broneeritud || '').toLowerCase() === 'jah';
    if (coming) return 'Automobilis atvyks į sandėlį' + (reserved ? ' · Rezervuota' : '');
    return 'Yra sandėlyje' + (reserved ? ' · Rezervuota' : '');
  }

  // Maps one API car (search or komnrs record) to the common raw format.
  function skodaCar(c) {
    const lt = (o) => clean(o && o.lt);
    const strip = (s) => clean(String(s).replace(/^[A-Z0-9]{2,6}\s+-\s+/, '')); // "PLD - Šildomas vairas" -> text
    // The colour comes as its own "1Z1Z - Black Magic" line; it is the car's colour, not an option.
    const extra = (c.lisavarustus || []).filter((s) => !c.varvi_kood || String(s).indexOf(c.varvi_kood + ' ') !== 0).map(strip);
    const std = [].concat(...Object.values(c.standardvarustus || {})).map(clean);
    const kw = +c.Power_kw || 0;
    const my = /\bMY(\d{2})\b/.exec(c.mudelikoodi_lisavarustuse_grupp || '');
    const loc = clean(c.asukoht);
    const price = +c.soodushind || +c.tavahind || null;
    return {
      id: c.filters && c.filters.komnr, vin: '',
      model: clean(c.mudel).replace(/\s+universaal$/i, ' Combi').replace(/\s+luukpära$/i, ''),
      title: 'Škoda ' + lt(c.setname),
      desc: lt(c.setdescription),
      img: (c.images || [])[0] || '',
      price,
      priceOld: +c.tavahind > price ? +c.tavahind : null,
      fu: SKODA_FUEL[c.kutus] || clean(c.kutus),
      tr: clean(c.varustusaste),
      gb: clean(c.kaigukast) === 'automaat' ? 'AUT' : clean(c.kaigukast),
      pw: kw ? Math.round(kw / 0.7355) + ' AG (' + kw + ' kW)' : '',
      yr: my ? '20' + my[1] : '',
      col: clean(c.varvi_kirjeldus), int: clean(c.sisu_kirjeldus),
      dealer: loc ? SKODA_DEALERS[loc] || loc : '',
      avail: skodaAvail(c),
      opts: extra.concat(std).filter(Boolean),
      std: std.filter(Boolean)
    };
  }

  const skoda = {
    id: 'skoda',
    name: 'Škoda',
    base: SKODA_BASE,
    storeKey: 'vwsf_db_skoda',
    hasStandard: true,
    carUrl: (id) => SKODA_BASE + '/lt/' + encodeURIComponent(id) + '/',
    async scrape(onProgress) {
      onProgress('Kraunamas Škoda sandėlio sąrašas…', 0);
      const counts = await getJSON(SKODA_BASE + '/api.php?modelCount=true', (x) => x && typeof x === 'object' && !Array.isArray(x));
      const expected = Object.values(counts).reduce((s, v) => s + (+(Array.isArray(v) ? v[0] : v) || 0), 0);
      const list = await getJSON(SKODA_BASE + '/api.php?search=1&bld=kamplt&v3&orderby=', (x) => x && typeof x === 'object' && !Array.isArray(x));
      const ids = Object.keys(list);
      if (ids.length !== expected) throw new Error('gauta ' + ids.length + ' iš ' + expected + ' Škoda automobilių – bandykite dar kartą');
      const cars = ids.map((k) => ({ komnr: k }));
      const fetchBatch = async (batch) => {
        const j = await getJSON(SKODA_BASE + '/api.php?komnrs=' + batch.map((b) => encodeURIComponent(b.komnr)).join(',') + '&orderby=',
          (x) => x && typeof x === 'object' && batch.every((b) => x[b.komnr] && Array.isArray(x[b.komnr].lisavarustus)));
        batch.forEach((b) => { b.car = skodaCar(j[b.komnr]); });
      };
      const batches = [];
      for (let i = 0; i < cars.length; i += SKODA_BATCH) batches.push(cars.slice(i, i + SKODA_BATCH));
      let n = 0;
      const failed = await pool(batches, async (b) => { await fetchBatch(b); }, () => {
        n++; onProgress('Įranga: ' + Math.min(n * SKODA_BATCH, cars.length) + ' / ' + cars.length, 0.1 + n / batches.length * 0.85);
      }, 2, 300);
      // Cars of failed batches: one by one, slowly; those still failing are marked fail (never silently empty).
      const left = [].concat(...failed);
      await detailPass(left, (b) => fetchBatch([b]), onProgress, 1, 600);
      const out = cars.map((b) => b.car || Object.assign(skodaCar(list[b.komnr]), { opts: [], std: [], fail: true }));
      return { cars: out, errors: out.filter((c) => c.fail).length };
    }
  };

  // ---------------- Toyota (Tokvila) ----------------
  // tokvila.lt is one Toyota dealer (not every Toyota in Lithuania). Plain HTML (CMS Made Simple):
  //   /produktai/nauji-automobiliai/?cntnt01page=N  -> 20 cars a page (.catalog-list-item)
  //   /produktas/nauji-automobiliai/<slug>/         -> colour, VIN and the full equipment list
  // The site states no total, so the list ends at the first page that is not full; it shows no
  // availability (every car is "salone") and no standard/optional split: the list is the car's whole equipment.
  const TOK_BASE = 'https://www.tokvila.lt';
  const TOK_LIST = TOK_BASE + '/produktai/nauji-automobiliai/';
  const TOK_CAR = TOK_BASE + '/produktas/nauji-automobiliai/';
  const TOK_PAGE = 20;
  // Body words the site puts between model and engine ("Toyota RAV4 Visureigis 2.5 …").
  const TOK_BODY = /\s+(Visureigis|Crossover|sedanas|Touring Sports|Double Cab|hečbekas.*|ilgas .*|kompaktinis .*|Furgonas .*)$/i;

  // "Toyota RAV4 Visureigis 2.5 Plug-in Hybrid e-CVT Active"
  //   -> { model: 'RAV4', engine: '2.5 Plug-in Hybrid e-CVT', trim: 'Active' }
  // Electric cars carry engine size 0 ("BZ4X Visureigis 0 Electric EV Executive"); it is not shown.
  // A name that does not follow the pattern is kept whole as the model, never guessed apart.
  function toyotaName(name) {
    const n = clean(name).replace(/^Toyota\s+/i, '');
    const m = /^(.+?)\s(\d\.\d|0)\s((?:Hybrid|Plug-in|Electric|Turbo|D-4D)\b.*?\b(?:e-CVT|A\/T|M\/T|EV))(?:\s+(.+))?$/.exec(n);
    if (!m) return { model: n, engine: '', trim: '' };
    return { model: m[1].replace(TOK_BODY, ''), engine: (m[2] === '0' ? '' : m[2] + ' ') + m[3], trim: m[4] || '' };
  }
  // Engine size for the filter: "1.8 Hybrid 140 e-CVT" -> "1.8 l"; electric -> "Elektromobilis".
  const toyotaEngine = (desc, fuel) => {
    const m = /^(\d\.\d)\s/.exec(String(desc || ''));
    if (m) return m[1] + ' l';
    return /^elektra$/i.test(String(fuel || '').trim()) || /\bElectric\b/.test(desc) ? 'Elektromobilis' : '';
  };
  // "72 kW / 97 AG" -> "97 AG (72 kW)", the way the other sites show power.
  const toyotaPower = (s) => { const m = /(\d+)\s*kW\s*\/\s*(\d+)\s*AG/i.exec(s || ''); return m ? m[2] + ' AG (' + m[1] + ' kW)' : clean(s); };
  // Price block: with a discount the site shows <.discount>current</> <.price>list price</>.
  function toyotaPrice(pc) {
    const v = (sel) => { const e = pc && pc.querySelector(sel); return e ? num(e.textContent) : null; };
    const now = v('.discount'), list = v('.price');
    return now ? { price: now, priceOld: list && list > now ? list : null } : { price: list, priceOld: null };
  }
  // Equipment table rows: <td>section</td><td><ul><li>…</li></ul></td>. Sections are categories
  // ("IŠORĖ", "SĖDYNĖS") except names ending in ":", which are packages ("Toyota Safety Sense:");
  // a package becomes an option of its own whose text lists what it contains, plus every item as usual.
  function toyotaEquipment(d) {
    const box = d.querySelector('.car-inner-right-car-add-info');
    const table = box && box.querySelector('table'); // the page has the same table twice (desktop, mobile)
    if (!table) return null;
    const opts = [];
    [...table.querySelectorAll('tr')].forEach((tr) => {
      const td = [...tr.children].filter((e) => e.tagName === 'TD');
      if (td.length < 2) return;
      const items = [...td[1].querySelectorAll('li')].map((li) => clean(li.textContent)).filter(Boolean);
      const sec = clean(td[0].textContent);
      if (/:$/.test(sec) && items.length) opts.push(sec.replace(/:$/, '') + ' – ' + items.join('; '));
      opts.push(...items);
    });
    return opts;
  }

  const toyota = {
    id: 'toyota',
    name: 'Toyota',
    base: TOK_BASE,
    storeKey: 'vwsf_db_toyota',
    fullList: true, // whole equipment, but not marked standard/optional
    engine: toyotaEngine,
    carUrl: (id) => TOK_CAR + encodeURIComponent(id) + '/',
    async scrape(onProgress) {
      const cars = [], seen = new Set();
      for (let page = 1; page <= 100; page++) {
        const d = await getHTML(TOK_LIST + '?cntnt01page=' + page, (x) => !!x.querySelector('.cars-selector-menu, .catalog-list-item'));
        const items = [...d.querySelectorAll('.catalog-list-item')];
        for (const it of items) {
          const a = it.querySelector('a.catalog-list-photo');
          const slug = a && (a.getAttribute('href').split('/produktas/nauji-automobiliai/')[1] || '').replace(/\/$/, '');
          if (!slug || seen.has(slug)) continue;
          seen.add(slug);
          const full = clean(it.getAttribute('data-product-list-name'));
          const nm = toyotaName(full);
          const stat = {};
          it.querySelectorAll('.innerProduc-stats > div').forEach((e) => {
            const sp = e.querySelectorAll('span');
            if (sp.length >= 2) stat[clean(sp[sp.length - 1].textContent)] = clean(sp[0].textContent);
          });
          const img = it.querySelector('img');
          cars.push(Object.assign({
            id: slug, model: nm.model, title: full, desc: nm.engine, tr: nm.trim,
            img: abs(TOK_BASE, img && img.getAttribute('src')),
            fu: stat['Degalų tipas'] || '', gb: stat['Pavarų dėžė'] || '', pw: toyotaPower(stat['Variklio galia']),
            dealer: 'Tokvila'
          }, toyotaPrice(it.querySelector('.price-container'))));
        }
        onProgress('Automobilių sąrašas: ' + cars.length, Math.min(page / 12, 1) * 0.1);
        if (items.length < TOK_PAGE) break;
        await sleep(300);
      }
      const errors = await detailPass(cars, async (c) => {
        const d = await getHTML(TOK_CAR + c.id + '/', (x) => !!x.querySelector('.car-inner-right-car-add-info table'));
        c.opts = toyotaEquipment(d);
        const data = {};
        d.querySelectorAll('.car-inner-right-car-table-container table tr').forEach((tr) => {
          const td = tr.querySelectorAll('td');
          if (td.length === 2) data[clean(td[0].textContent)] = clean(td[1].textContent);
        });
        c.col = data['Spalva'] || ''; c.vin = data['VIN'] || '';
        const p = toyotaPrice(d.querySelector('.car-inner-right-price-amount .price-container'));
        if (p.price) Object.assign(c, p); // the car's own page is the latest word on its price
      }, onProgress, 2, 300);
      return { cars, errors };
    }
  };

  root.CSF_SITES = { vw, audi, skoda, bmw, toyota };
  if (typeof module !== 'undefined' && module.exports) module.exports = { bmwCar, audiFamily, skodaCar, vwEngine, toyotaName, toyotaEngine, toyotaPower };
})(typeof self !== 'undefined' ? self : globalThis);
