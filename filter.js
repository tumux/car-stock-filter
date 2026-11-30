(function () {
  const $ = (i) => document.getElementById(i);
  const SITES = self.CSF_SITES;
  const siteId = new URLSearchParams(location.search).get('site');
  const SITE = SITES[siteId] || SITES.vw;
  const STORE_KEY = SITE.storeKey;
  const host = SITE.base.replace(/^https?:\/\//, '');
  const STALE_DAYS = 3;   // warn when the saved copy is older than this
  const CMP_MAX = 4;      // cars in the comparison table
  const PAGE = 60;

  document.title = SITE.name + ' sandėlis – detalus įrangos filtras';
  $('eqnote').innerHTML = SITE.hasStandard
    ? 'Rodoma <b>visa</b> įranga, kaip ją skelbia ' + SITE.name + ': ir papildoma, ir standartinė (pažymėta „std.“).'
    : 'Rodoma tik <b>papildoma</b> (užsakyta) įranga – standartinės komplektacijos įrangos puslapis neskelbia.';
  $('title').textContent = SITE.name + ' sandėlis – detalus įrangos filtras';
  $('sites').innerHTML = Object.values(SITES).map((s) =>
    '<a href="filter.html?site=' + s.id + '"' + (s.id === SITE.id ? ' class="on" aria-current="page"' : '') + '>' + s.name + '</a>').join('');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function fmt(n) { return n == null ? 'Kaina nenurodyta' : String(n).replace(/\B(?=(\d{3})+$)/g, ' ') + ' €'; }
  function fmtDate(iso, withTime = true) {
    const d = new Date(iso);
    const o = { year: 'numeric', month: '2-digit', day: '2-digit' };
    if (withTime) Object.assign(o, { hour: '2-digit', minute: '2-digit' });
    return isNaN(d) ? String(iso || '') : d.toLocaleString('lt-LT', o);
  }
  function debounce(fn, ms) {
    let t;
    return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); };
  }

  // ---------- data loading ----------
  let cached = null, uiStarted = false;

  async function refresh() {
    $('refresh').disabled = true;
    $('app').hidden = true;
    $('back').hidden = true;
    $('loading').hidden = false;
    $('pfill').style.width = '0';
    $('info').textContent = 'Nuskaitoma iš ' + host + '…';
    try {
      const db = await self.CSFScraper.run(SITE, (text, frac) => {
        $('ltext').textContent = text;
        $('pfill').style.width = Math.round(frac * 100) + '%';
      });
      if (!db.C.length) throw new Error('Negauta nė vieno automobilio');
      self.CSFScraper.diffDB(cached, db);
      await chrome.storage.local.set({ [STORE_KEY]: db });
      location.reload(); // filters survive: they live in the URL #hash
    } catch (e) {
      $('ltext').textContent = 'Nepavyko nuskaityti: ' + e.message + '. Patikrinkite, ar ' + host +
        ' atsidaro, ir bandykite dar kartą.' + (uiStarted ? ' Išsaugoti duomenys nepakeisti.' : '');
      $('refresh').disabled = false;
      $('back').hidden = !uiStarted;
    }
  }

  $('refresh').onclick = refresh;
  $('back').onclick = () => {
    $('loading').hidden = true;
    $('app').hidden = false;
    $('info').textContent = infoText;
  };

  let infoText = '';
  chrome.storage.local.get([STORE_KEY, 'vwsf_hide_btn']).then((r) => {
    cached = r[STORE_KEY] || null;
    $('btnnote').hidden = !r.vwsf_hide_btn;
    if (cached && cached.C && cached.C.length) startUI(cached);
    else refresh();
  });
  $('showbtn').onclick = async () => {
    await chrome.storage.local.remove('vwsf_hide_btn');
    $('btnnote').hidden = true;
  };

  // ---------- URL #hash state (survives reloads and refreshes, can be bookmarked) ----------
  function readHash() {
    if (location.hash.length < 2) return null;
    try { return JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch (e) {
      console.warn('[csf] ignoring malformed #hash state', e);
      return null;
    }
  }

  // ---------- UI ----------
  function startUI(DB) {
    uiStarted = true;
    $('loading').hidden = true;
    $('app').hidden = false;
    const O = DB.O, C = DB.C, CATS = self.CSFScraper.CATS;
    const CHG = { new: '🆕 Nauji', down: '⬇ Kaina sumažėjo', up: '⬆ Kaina padidėjo', same: 'Be pokyčių' };
    // Re-classify on every load so category fixes apply to cached data too.
    const byLabel = new Map();
    O.forEach((o, i) => {
      o.i = i; o.c = self.CSFScraper.classify(o.l, o.x); o.n = norm(o.l + ' ' + o.x);
      byLabel.set(norm(o.l), i);
    });
    const byId = new Map();
    C.forEach((c) => {
      if (!(c.p > 0)) c.p = null; // older cached databases stored a missing price as 0
      c._o = {};
      c.o.forEach((i) => { c._o[i] = 1; });
      c._s = {};
      (c.s || []).forEach((i) => { c._s[i] = 1; }); // standard equipment (BMW, Škoda)
      c._n = norm([c.t, c.m, c.d, c.tr, c.col, c.vin, c.dl, c.pw].join(' '));
      c.chg = DB.prev ? CHG[c.ch] || '' : '';
      const A = self.CSFScraper.availability(c.av); // re-derived on load, like categories
      c.avk = A.k; c.avl = A.l;
      c.fam = SITE.family ? SITE.family(c.m) : ''; // only Audi spreads one model over several entries
      byId.set(String(c.id), c);
    });
    const nFailed = C.filter((c) => c.f).length;
    // Does this site say whether a car can be bought now or is still being built? (VW, Audi, Škoda: yes; BMW: no)
    const hasAvail = C.some((c) => c.avk);
    const AV = { now: ['✓', 'galima įsigyti dabar'], res: ['🔒', 'rezervuota'], way: ['🚚', 'pakeliui į saloną'], arr: ['⏳', 'atvyksta į sandėlį'], prod: ['🏭', 'gamyboje'], other: ['•', 'kita būsena'], '': ['?', 'nenurodyta'] };

    const FAC = [['avl', 'Prieinamumas'], ['fam', 'Modelio šeima'], ['m', 'Modelis'], ['tr', 'Komplektacija'], ['fu', 'Degalai'],
      ['gb', 'Pavarų dėžė'], ['dl', 'Salonas'], ['yr', 'Metai']];
    if (DB.prev) FAC.unshift(['chg', 'Pokyčiai nuo ' + fmtDate(DB.prev.date)]);
    let sel = {}, missing = [], mode = 'all', limit = PAGE, cmp = [], lastRes = [], selIds = [];
    const open = { 0: true }, fopen = { avl: true };
    const st = { q: '', oq: '', min: 0, max: 0, sort: 'p1', f: {} };
    FAC.forEach((f) => { st.f[f[0]] = {}; });

    // Restore state from #hash. Selected options are stored by label, because option
    // numbers change between refreshes; labels no longer in stock are kept as "missing".
    const H = readHash();
    if (H) {
      mode = H.m === 'any' ? 'any' : 'all';
      $('q').value = H.q || ''; st.q = norm($('q').value.trim());
      $('oq').value = H.oq || ''; st.oq = norm($('oq').value.trim());
      st.min = +H.min || 0; $('pmin').value = st.min || '';
      st.max = +H.max || 0; $('pmax').value = st.max || '';
      if ([...$('sort').options].some((o) => o.value === H.sort)) st.sort = $('sort').value = H.sort;
      for (const k in H.f || {}) if (st.f[k]) (H.f[k] || []).forEach((v) => { st.f[k][v] = 1; });
      (H.s || []).forEach((l) => {
        const i = byLabel.get(norm(l));
        if (i === undefined) missing.push(l); else sel[i] = 1;
      });
      cmp = (H.c || []).map(String).filter((id) => byId.has(id)).slice(0, CMP_MAX);
    }
    function saveHash() {
      const f = {};
      for (const k in st.f) { const v = Object.keys(st.f[k]); if (v.length) f[k] = v; }
      const s = { m: mode, q: $('q').value.trim(), oq: $('oq').value.trim(), min: st.min, max: st.max, sort: st.sort, f,
        s: Object.keys(sel).map((i) => O[i].l).concat(missing), c: cmp };
      Object.keys(s).forEach((k) => {
        const v = s[k];
        if (!v || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Object.keys(v).length)) delete s[k];
      });
      if (s.m === 'all') delete s.m;
      if (s.sort === 'p1') delete s.sort;
      const h = Object.keys(s).length ? '#' + encodeURIComponent(JSON.stringify(s)) : '';
      history.replaceState(null, '', location.pathname + location.search + h);
    }

    const has = (o) => { for (const k in o) return true; return false; };
    const FACVALS = {};
    FAC.forEach(([k]) => { FACVALS[k] = new Set(C.map((c) => c[k])).size; });

    function passBase(c, skip) {
      for (const k in st.f) {
        if (k === skip) continue;
        const s = st.f[k];
        if (has(s) && !s[c[k]]) return false;
      }
      // A price filter is a statement about price: cars with an unknown price do not pass it.
      if (st.min && !(c.p >= st.min)) return false;
      if (st.max && !(c.p <= st.max)) return false;
      if (st.q && c._n.indexOf(st.q) < 0) return false;
      return true;
    }
    function passOpt(c) {
      if (!selIds.length && !missing.length) return true;
      if (mode === 'all') {
        if (missing.length) return false; // nobody has an option that is no longer in stock
        for (const id of selIds) if (!c._o[id]) return false;
        return true;
      }
      for (const id of selIds) if (c._o[id]) return true;
      return false;
    }
    function matchO() {
      if (!st.oq) return O;
      const words = st.oq.split(/\s+/);
      return O.filter((o) => words.every((w) => o.n.indexOf(w) >= 0));
    }
    const byPrice = (a, b, dir) => (a.p == null ? (b.p == null ? 0 : 1) : b.p == null ? -1 : dir * (a.p - b.p));

    function drawFacets() {
      let h = '';
      FAC.forEach(([k, name]) => {
        if (FACVALS[k] < 2 && !has(st.f[k])) return; // nothing to choose between on this site
        const cnt = {};
        for (const v in st.f[k]) cnt[v] = 0;
        C.forEach((c) => { if (passBase(c, k) && passOpt(c)) cnt[c[k]] = (cnt[c[k]] || 0) + 1; });
        const vals = Object.keys(cnt).filter((v) => v !== '').sort((a, b) => a.localeCompare(b, 'lt'));
        h += '<details class="f" data-k="' + k + '"' + ((fopen[k] || has(st.f[k])) ? ' open' : '') + '><summary>' + esc(name) + '</summary>';
        vals.forEach((v) => {
          h += '<label class="o"><input type="checkbox" data-f="' + k + '" value="' + esc(v) + '"' + (st.f[k][v] ? ' checked' : '') +
            '><span class="n">' + esc(v) + '</span><span class="k">' + cnt[v] + '</span></label>';
        });
        h += '</details>';
      });
      $('facets').innerHTML = h;
    }

    function carCard(c) {
      const hit = c.o.filter((i) => sel[i]), rest = c.o.filter((i) => !sel[i]);
      const badges = [];
      if (c.ch === 'new' && DB.prev) badges.push('<span class="badge new">🆕 Naujas</span>');
      if (c.ch === 'down') badges.push('<span class="badge down">⬇ buvo ' + esc(fmt(c.pp)) + '</span>');
      if (c.ch === 'up') badges.push('<span class="badge up">⬆ buvo ' + esc(fmt(c.pp)) + '</span>');
      if (c.avk) badges.push('<span class="badge av-' + c.avk + '">' + AV[c.avk][0] + ' ' + esc(c.avl) + '</span>');
      if (c.f) badges.push('<span class="badge warn" title="Įrangos puslapio nepavyko nuskaityti net pakartojus. Atnaujinkite duomenis.">⚠ Įranga nenuskaityta</span>');
      const inCmp = cmp.indexOf(String(c.id)) >= 0;
      return '<div class="car' + (inCmp ? ' incmp' : '') + '">' + (c.img ? '<img loading="lazy" src="' + esc(c.img) + '" alt="">' : '') +
        '<div class="b">' + (badges.length ? '<div class="badges">' + badges.join('') + '</div>' : '') +
        '<h3>' + esc(c.t) + '</h3><div class="d">' + esc(c.d) + (c.pw ? ' · ' + esc(c.pw) : '') + '</div>' +
        '<div class="p' + (c.p == null ? ' none' : '') + '">' + fmt(c.p) + (c.po ? ' <s class="po" title="Kaina be nuolaidos">' + fmt(c.po) + '</s>' : '') + '</div>' +
        '<div class="meta">' + esc([c.col, c.yr, c.dl].filter((v) => v && v !== 'Nenurodyta').join(' · ')) + '</div>' +
        (hit.length ? '<div class="chips">' + hit.map((i) => '<span class="chip plain">✓ ' + esc(O[i].l) + '</span>').join('') + '</div>' : '') +
        (c.f ? '' : '<details><summary>' + (SITE.hasStandard ? 'Visa įranga (' + c.o.length + ', iš jų standartinė ' + (c.s || []).length + ')'
          : 'Visa papildoma įranga (' + c.o.length + ')') + '</summary><ul>' +
          hit.concat(rest).map((i) => '<li' + (sel[i] ? ' class="h"' : '') + ' title="' + esc(O[i].x) + '">' + esc(O[i].l) + (c._s[i] ? ' <span class="std">std.</span>' : '') + '</li>').join('') +
          '</ul></details>') +
        '<div class="meta" style="margin-top:auto;padding-top:6px">' + (c.vin ? 'VIN ' + esc(c.vin) + ' · ' : '') +
        (c.fs && DB.prev ? 'matomas nuo ' + esc(fmtDate(c.fs, false)) + ' · ' : '') +
        '<a target="_blank" rel="noopener" href="' + esc(SITE.carUrl(c.id)) + '">Atidaryti ' + SITE.name + ' puslapyje ↗</a></div>' +
        '<label class="cmp"><input type="checkbox" data-cmp="' + esc(c.id) + '"' + (inCmp ? ' checked' : '') + '> Palyginti</label>' +
        '</div></div>';
    }

    function render() {
      selIds = Object.keys(sel);
      const base = C.filter((c) => passBase(c));
      const res = base.filter(passOpt);
      // Option counts: AND mode -> among the cars shown now; ANY mode -> among cars passing the main filters.
      const cnt = {}, now = {};
      (mode === 'all' ? res : base).forEach((c) => c.o.forEach((i) => {
        cnt[i] = (cnt[i] || 0) + 1;
        if (c.avk === 'now') now[i] = (now[i] || 0) + 1;
      }));
      $('cntmode').textContent = (mode === 'all'
        ? 'Skaičius prie opcijos – kiek iš dabar rodomų automobilių ją turi.'
        : 'Skaičius prie opcijos – kiek automobilių (pagal pagrindinius filtrus) ją turi.') +
        (hasAvail ? ' ✓ – kiek iš jų galima įsigyti dabar.' : '');

      const mo = matchO();
      let h = '';
      CATS.forEach((cn, ci) => {
        const list = mo.filter((o) => o.c === ci && (cnt[o.i] || sel[o.i]));
        if (!list.length) return;
        list.sort((a, b) => (cnt[b.i] || 0) - (cnt[a.i] || 0));
        const ns = list.filter((o) => sel[o.i]).length;
        const op = !!(st.oq || open[ci]);
        h += '<div class="cat"><button type="button" class="cath" data-cat="' + ci + '" aria-expanded="' + op + '"><span>' +
          (op ? '▾ ' : '▸ ') + esc(cn) + (ns ? ' (' + ns + ' ✓)' : '') + '</span><span>' + list.length + '</span></button>';
        if (op) list.forEach((o) => {
          h += '<label class="o' + (sel[o.i] ? ' sel' : '') + '" title="' + esc(o.x || o.l) + '"><input type="checkbox" data-o="' + o.i + '"' +
            (sel[o.i] ? ' checked' : '') + '><span class="n">' + esc(o.l) + '</span><span class="k">' + (cnt[o.i] || 0) +
            (hasAvail ? ' <span class="now" title="Iš jų galima įsigyti dabar">✓' + (now[o.i] || 0) + '</span>' : '') + '</span></label>';
        });
        h += '</div>';
      });
      $('olist').innerHTML = h || '<div class="empty">Tokios įrangos nerasta</div>';
      $('selchips').innerHTML =
        selIds.map((i) => '<button type="button" class="chip" data-x="' + i + '" title="Pašalinti">' + esc(O[i].l) + ' ✕</button>').join('') +
        missing.map((l, j) => '<button type="button" class="chip gone" data-m="' + j + '" title="Šios opcijos nebeturi nė vienas automobilis. Pašalinti">' +
          esc(l) + ' (nebeliko) ✕</button>').join('');

      const s = st.sort;
      res.sort((a, b) => s === 'p1' ? byPrice(a, b, 1) : s === 'p2' ? byPrice(a, b, -1)
        : s === 'o2' ? (b.o.length - a.o.length || byPrice(a, b, 1))
        : s === 'fs' ? (String(b.fs || '').localeCompare(String(a.fs || '')) || byPrice(a, b, 1))
        : (a.t.localeCompare(b.t, 'lt') || byPrice(a, b, 1)));
      lastRes = res;
      $('cnt').textContent = res.length + ' iš ' + C.length + ' automobilių';
      if (hasAvail) {
        const by = {};
        res.forEach((c) => { by[c.avk] = (by[c.avk] || 0) + 1; });
        $('avsum').innerHTML = ['now', 'res', 'way', 'arr', 'prod', 'other', ''].filter((k) => by[k])
          .map((k) => '<span class="avs av-' + (k || 'none') + '">' + AV[k][0] + ' ' + by[k] + ' ' + AV[k][1] + '</span>').join('');
      }
      $('cntnote').textContent = nFailed && (selIds.length || missing.length)
        ? nFailed + ' automobilių įrangos nepavyko nuskaityti – jie į įrangos paiešką neįtraukti' : '';

      $('grid').innerHTML = res.slice(0, limit).map(carCard).join('') ||
        '<div class="empty">Pagal šiuos filtrus automobilių nėra.' + (mode === 'all' && selIds.length > 1 ? ' Pabandykite režimą „Bent viena (ARBA)“.' : '') + '</div>';
      $('more').hidden = res.length <= limit;
      $('more').textContent = 'Rodyti daugiau (' + (res.length - limit) + ')';
      drawFacets();
      drawCmpBar();
      $('mAll').className = mode === 'all' ? 'on' : '';
      $('mAny').className = mode === 'any' ? 'on' : '';
      saveHash();
    }
    const go = () => { limit = PAGE; render(); };

    // ---------- comparison ----------
    function drawCmpBar() {
      $('cmpbar').hidden = !cmp.length;
      $('cmptext').textContent = 'Palyginimui pažymėta: ' + cmp.length + ' / ' + CMP_MAX;
      $('cmpopen').disabled = cmp.length < 2;
    }
    function drawCompare() {
      const cars = cmp.map((id) => byId.get(id)).filter(Boolean);
      const onlyDiff = $('cmpdiff').checked;
      const known = cars.filter((c) => !c.f);
      const all = new Set();
      cars.forEach((c) => c.o.forEach((i) => all.add(i)));
      const rows = [...all].map((i) => O[i])
        .filter((o) => !onlyDiff || !known.every((c) => c._o[o.i]))
        .sort((a, b) => a.c - b.c || a.l.localeCompare(b.l, 'lt'));
      const cell = (c, o) => (c.f ? '<td class="q" title="Įranga nenuskaityta">?</td>' : c._o[o.i] ? '<td class="y">✓' + (c._s[o.i] ? ' <span class="std">std.</span>' : '') + '</td>' : '<td class="n">–</td>');
      const facts = [['Kaina', (c) => fmt(c.p) + (c.po ? ' (be nuolaidos ' + fmt(c.po) + ')' : '')], ['Variklis', (c) => [c.d, c.pw].filter(Boolean).join(' · ')], ['Komplektacija', (c) => c.tr],
        ['Pavarų dėžė', (c) => c.gb], ['Spalva', (c) => c.col], ['Interjeras', (c) => c.int], ['Metai', (c) => c.yr],
        ['Salonas', (c) => c.dl], ['Prieinamumas', (c) => c.avl], ['Papildomos įrangos', (c) => (c.f ? '?' : c.o.length)]];
      let h = '<thead><tr><th></th>' + cars.map((c) => '<th><div class="ct">' + esc(c.t) + '</div>' +
        '<a target="_blank" rel="noopener" href="' + esc(SITE.carUrl(c.id)) + '">Atidaryti ↗</a> ' +
        '<button type="button" class="rm" data-rm="' + esc(c.id) + '" title="Išimti iš palyginimo">✕</button></th>').join('') + '</tr></thead><tbody>';
      facts.forEach(([n, f]) => { h += '<tr class="fact"><th>' + n + '</th>' + cars.map((c) => '<td>' + esc(f(c)) + '</td>').join('') + '</tr>'; });
      let lastCat = -1;
      rows.forEach((o) => {
        if (o.c !== lastCat) { lastCat = o.c; h += '<tr class="grp"><th colspan="' + (cars.length + 1) + '">' + esc(CATS[o.c]) + '</th></tr>'; }
        h += '<tr><th title="' + esc(o.x) + '">' + esc(o.l) + '</th>' + cars.map((c) => cell(c, o)).join('') + '</tr>';
      });
      if (!rows.length) h += '<tr><td colspan="' + (cars.length + 1) + '" class="empty">' + (onlyDiff ? 'Papildomos įrangos skirtumų nėra.' : 'Papildomos įrangos nėra.') + '</td></tr>';
      $('cmptable').innerHTML = h + '</tbody>';
    }
    function toggleCmp(id, on) {
      id = String(id);
      const at = cmp.indexOf(id);
      if (on && at < 0) {
        if (cmp.length >= CMP_MAX) return false;
        cmp.push(id);
      }
      if (!on && at >= 0) cmp.splice(at, 1);
      return true;
    }
    $('cmpopen').onclick = () => { drawCompare(); $('cmpdlg').showModal(); };
    $('cmpclr').onclick = () => { cmp = []; render(); };
    $('cmpclose').onclick = () => $('cmpdlg').close();
    $('cmpdiff').onchange = drawCompare;
    $('cmptable').onclick = (e) => {
      const id = e.target.getAttribute('data-rm');
      if (id == null) return;
      toggleCmp(id, false);
      render();
      if (cmp.length < 2) $('cmpdlg').close(); else drawCompare();
    };
    $('grid').onchange = (e) => {
      const id = e.target.getAttribute('data-cmp');
      if (id == null) return;
      if (!toggleCmp(id, e.target.checked)) {
        e.target.checked = false;
        $('cmptext').textContent = 'Daugiausia ' + CMP_MAX + ' automobiliai – pirma išimkite kurį nors';
        return;
      }
      render();
    };

    // ---------- CSV export (Excel-friendly: BOM, ";" separator) ----------
    $('csv').onclick = () => {
      const cols = [['Modelis', (c) => c.m], ['Pavadinimas', (c) => c.t], ['Aprašymas', (c) => c.d], ['Kaina €', (c) => c.p], ['Kaina be nuolaidos €', (c) => c.po],
        ['Ankstesnė kaina €', (c) => c.pp], ['Pokytis', (c) => c.chg], ['Degalai', (c) => c.fu], ['Komplektacija', (c) => c.tr],
        ['Galia', (c) => c.pw], ['Pavarų dėžė', (c) => c.gb], ['Metai', (c) => c.yr], ['Spalva', (c) => c.col],
        ['Interjeras', (c) => c.int], ['Salonas', (c) => c.dl], ['Prieinamumas', (c) => c.avl], ['VIN', (c) => c.vin],
        ['Pirmą kartą matytas', (c) => String(c.fs || '').slice(0, 10)], ['Nuoroda', (c) => SITE.carUrl(c.id)],
        [SITE.hasStandard ? 'Įranga' : 'Papildoma įranga', (c) => (c.f ? 'NENUSKAITYTA' : c.o.map((i) => O[i].l + (c._s[i] ? ' (std.)' : '')).join(' | '))]];
      // Scraped text could start with = + - @ (tab/CR) and run as a spreadsheet formula
      // when opened in Excel, so such text gets a leading '. Numbers (prices) stay as they are.
      const q = (v) => {
        let s = v == null ? '' : String(v);
        if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      };
      const text = '﻿' + [cols.map((c) => q(c[0])).join(';')]
        .concat(lastRes.map((r) => cols.map((c) => q(c[1](r))).join(';'))).join('\r\n');
      const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = SITE.id + '-sandelis-' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    // ---------- cars gone since the previous refresh ----------
    if (DB.prev && DB.gone && DB.gone.length) {
      $('gone').hidden = false;
      $('gone').querySelector('summary').textContent = 'Dingo iš sandėlio nuo ' + fmtDate(DB.prev.date) + ': ' + DB.gone.length;
      $('gone').querySelector('ul').innerHTML = DB.gone.map((g) => '<li>' + esc(g.t) + (g.d ? ' – ' + esc(g.d) : '') + ' · ' + esc(fmt(g.p)) +
        (g.dl && g.dl !== 'Nenurodyta' ? ' · ' + esc(g.dl) : '') + (g.vin ? ' · VIN ' + esc(g.vin) : '') + '</li>').join('');
    }

    // ---------- events ----------
    const typed = debounce(() => go(), 150);
    $('oq').oninput = debounce(function () { st.oq = norm(this.value.trim()); render(); }, 150);
    $('q').oninput = function () { st.q = norm(this.value.trim()); typed(); };
    $('pmin').oninput = function () { st.min = +this.value || 0; typed(); };
    $('pmax').oninput = function () { st.max = +this.value || 0; typed(); };
    $('sort').onchange = function () { st.sort = this.value; go(); };
    $('mAll').onclick = () => { mode = 'all'; go(); };
    $('mAny').onclick = () => { mode = 'any'; go(); };
    $('pick').onclick = () => {
      if (!st.oq) return;
      matchO().forEach((o) => { sel[o.i] = 1; });
      if (Object.keys(sel).length > 1) mode = 'any';
      go();
    };
    $('clr').onclick = () => { sel = {}; missing = []; go(); };
    $('reset').onclick = () => {
      sel = {}; missing = []; mode = 'all'; st.q = st.oq = ''; st.min = st.max = 0;
      FAC.forEach((f) => { st.f[f[0]] = {}; });
      ['oq', 'q', 'pmin', 'pmax'].forEach((i) => { $(i).value = ''; });
      go();
    };
    $('more').onclick = () => { limit += 120; render(); };
    $('olist').onclick = (e) => {
      const h = e.target.closest('.cath');
      if (h) { const c = h.getAttribute('data-cat'); open[c] = !open[c]; render(); }
    };
    $('olist').onchange = (e) => {
      const i = e.target.getAttribute('data-o');
      if (i == null) return;
      if (e.target.checked) sel[i] = 1; else delete sel[i];
      go();
    };
    $('selchips').onclick = (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      if (b.hasAttribute('data-x')) delete sel[b.getAttribute('data-x')];
      else if (b.hasAttribute('data-m')) missing.splice(+b.getAttribute('data-m'), 1);
      go();
    };
    $('facets').onchange = (e) => {
      const k = e.target.getAttribute('data-f');
      if (!k) return;
      if (e.target.checked) st.f[k][e.target.value] = 1; else delete st.f[k][e.target.value];
      go();
    };
    $('facets').addEventListener('toggle', (e) => {
      const k = e.target.getAttribute && e.target.getAttribute('data-k');
      if (k) fopen[k] = e.target.open;
    }, true);

    infoText = 'Duomenys iš ' + host + ', atnaujinta ' + fmtDate(DB.date) + ' · ' + C.length +
      ' automobilių · ' + O.length + ' skirtingų opcijų' + (nFailed ? ' · ' + nFailed + ' įrangos nepavyko nuskaityti' : '');
    $('info').textContent = infoText;
    const days = Math.floor((Date.now() - new Date(DB.date)) / 86400000);
    if (days >= STALE_DAYS) {
      $('stale').hidden = false;
      $('stale').textContent = '⚠ Duomenys ' + days + ' d. senumo – verta atnaujinti';
    }
    render();
  }
})();
