(function () {
  const $ = (i) => document.getElementById(i);
  const SITES = window.VWSITES;
  const siteId = new URLSearchParams(location.search).get('site');
  const SITE = SITES[siteId] || SITES.vw;
  const STORE_KEY = SITE.storeKey;
  const host = SITE.base.replace(/^https?:\/\//, '');

  document.title = SITE.name + ' sandėlis – detalus įrangos filtras';
  $('title').textContent = SITE.name + ' sandėlis – detalus įrangos filtras';
  $('sites').innerHTML = Object.values(SITES).map((s) =>
    '<a href="filter.html?site=' + s.id + '"' + (s.id === SITE.id ? ' class="on"' : '') + '>' + s.name + '</a>').join('');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ' ') + ' €'; }
  function fmtDate(iso) {
    const d = new Date(iso);
    return isNaN(d) ? iso : d.toLocaleString('lt-LT', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  // ---------- data loading ----------
  async function loadCached() {
    const r = await chrome.storage.local.get(STORE_KEY);
    return r[STORE_KEY] || null;
  }

  async function refresh() {
    $('refresh').disabled = true;
    $('app').hidden = true;
    $('loading').hidden = false;
    $('info').textContent = 'Nuskaitoma iš ' + host + '…';
    try {
      const db = await window.VWScraper.run(SITE, (text, frac) => {
        $('ltext').textContent = text;
        $('pfill').style.width = Math.round(frac * 100) + '%';
      });
      if (!db.C.length) throw new Error('Negauta nė vieno automobilio');
      await chrome.storage.local.set({ [STORE_KEY]: db });
      location.reload();
    } catch (e) {
      $('ltext').textContent = 'Nepavyko nuskaityti: ' + e.message + '. Patikrinkite, ar ' + host + ' atsidaro, ir bandykite dar kartą.';
      $('refresh').disabled = false;
    }
  }

  $('refresh').onclick = refresh;

  loadCached().then((db) => {
    if (db && db.C && db.C.length) startUI(db);
    else refresh();
  });

  // ---------- UI ----------
  function startUI(DB) {
    $('loading').hidden = true;
    $('app').hidden = false;
    const O = DB.O, C = DB.C, CATS = window.VWScraper.CATS;
    // Re-classify on every load so category fixes apply to cached data too.
    O.forEach((o, i) => { o.i = i; o.c = window.VWScraper.classify(o.l, o.x); o.n = norm(o.l + ' ' + o.x); });
    C.forEach((c) => {
      c._o = {};
      c.o.forEach((i) => { c._o[i] = 1; });
      c._n = norm([c.t, c.m, c.d, c.tr, c.col, c.vin, c.dl, c.pw].join(' '));
    });

    const FAC = [['m', 'Modelis'], ['tr', 'Komplektacija'], ['fu', 'Degalai'], ['gb', 'Pavarų dėžė'], ['dl', 'Salonas'], ['av', 'Prieinamumas'], ['yr', 'Metai']];
    let sel = {}, mode = 'all', limit = 60;
    const open = { 0: true }, fopen = {};
    const st = { q: '', oq: '', min: 0, max: 0, sort: 'p1', f: {} };
    FAC.forEach((f) => { st.f[f[0]] = {}; });

    const has = (o) => { for (const k in o) return true; return false; };
    const FACVALS = {};
    FAC.forEach(([k]) => { FACVALS[k] = new Set(C.map((c) => c[k])).size; });

    function passBase(c, skip) {
      for (const k in st.f) {
        if (k === skip) continue;
        const s = st.f[k];
        if (has(s) && !s[c[k]]) return false;
      }
      if (st.min && c.p < st.min) return false;
      if (st.max && c.p > st.max) return false;
      if (st.q && c._n.indexOf(st.q) < 0) return false;
      return true;
    }
    function passOpt(c) {
      const ids = Object.keys(sel);
      if (!ids.length) return true;
      for (const id of ids) {
        const h = c._o[id];
        if (mode === 'any' && h) return true;
        if (mode === 'all' && !h) return false;
      }
      return mode === 'all';
    }
    function matchO() {
      if (!st.oq) return O;
      const words = st.oq.split(/\s+/);
      return O.filter((o) => words.every((w) => o.n.indexOf(w) >= 0));
    }

    function drawFacets() {
      let h = '';
      FAC.forEach(([k, name]) => {
        const cnt = {};
        for (const v in st.f[k]) cnt[v] = 0;
        C.forEach((c) => { if (passBase(c, k) && passOpt(c)) cnt[c[k]] = (cnt[c[k]] || 0) + 1; });
        const vals = Object.keys(cnt).sort((a, b) => a.localeCompare(b, 'lt'));
        if (FACVALS[k] < 2) return; // nothing to choose between on this site
        h += '<details class="f" data-k="' + k + '"' + ((fopen[k] || has(st.f[k])) ? ' open' : '') + '><summary>' + name + '</summary>';
        vals.forEach((v) => {
          h += '<label class="o"><input type="checkbox" data-f="' + k + '" value="' + esc(v) + '"' + (st.f[k][v] ? ' checked' : '') +
            '><span class="n">' + esc(v) + '</span><span class="k">' + cnt[v] + '</span></label>';
        });
        h += '</details>';
      });
      $('facets').innerHTML = h;
    }

    function render() {
      const base = C.filter((c) => passBase(c));
      const res = base.filter(passOpt);
      const cnt = {};
      (mode === 'all' ? res : base).forEach((c) => c.o.forEach((i) => { cnt[i] = (cnt[i] || 0) + 1; }));

      const mo = matchO();
      let h = '';
      CATS.forEach((cn, ci) => {
        const list = mo.filter((o) => o.c === ci && (cnt[o.i] || sel[o.i]));
        if (!list.length) return;
        list.sort((a, b) => (cnt[b.i] || 0) - (cnt[a.i] || 0));
        const ns = list.filter((o) => sel[o.i]).length;
        const op = st.oq || open[ci];
        h += '<div class="cat"><div class="cath" data-cat="' + ci + '"><span>' + (op ? '▾ ' : '▸ ') + esc(cn) + (ns ? ' (' + ns + ' ✓)' : '') +
          '</span><span>' + list.length + '</span></div>';
        if (op) list.forEach((o) => {
          h += '<label class="o' + (sel[o.i] ? ' sel' : '') + '" title="' + esc(o.x || o.l) + '"><input type="checkbox" data-o="' + o.i + '"' +
            (sel[o.i] ? ' checked' : '') + '><span class="n">' + esc(o.l) + '</span><span class="k">' + (cnt[o.i] || 0) + '</span></label>';
        });
        h += '</div>';
      });
      $('olist').innerHTML = h || '<div class="empty">Tokios įrangos nerasta</div>';
      $('selchips').innerHTML = Object.keys(sel).map((i) => '<span class="chip" data-x="' + i + '" title="Pašalinti">' + esc(O[i].l) + ' ✕</span>').join('');

      const s = st.sort;
      res.sort((a, b) => s === 'p1' ? a.p - b.p : s === 'p2' ? b.p - a.p : s === 'o2' ? (b.o.length - a.o.length || a.p - b.p) : (a.t.localeCompare(b.t, 'lt') || a.p - b.p));
      $('cnt').textContent = res.length + ' iš ' + C.length + ' automobilių';

      let g = '';
      res.slice(0, limit).forEach((c) => {
        const hit = c.o.filter((i) => sel[i]), rest = c.o.filter((i) => !sel[i]);
        g += '<div class="car">' + (c.img ? '<img loading="lazy" src="' + esc(c.img) + '" alt="">' : '') +
          '<div class="b"><h3>' + esc(c.t) + '</h3><div class="d">' + esc(c.d) + (c.pw ? ' · ' + esc(c.pw) : '') + '</div>' +
          '<div class="p">' + fmt(c.p) + '</div>' +
          '<div class="meta">' + esc([c.col, c.yr !== 'Nenurodyta' ? c.yr : '', c.dl, c.av].filter(Boolean).join(' · ')) + '</div>' +
          (hit.length ? '<div class="chips">' + hit.map((i) => '<span class="chip plain">✓ ' + esc(O[i].l) + '</span>').join('') + '</div>' : '') +
          '<details><summary>Visa papildoma įranga (' + c.o.length + ')</summary><ul>' +
          hit.concat(rest).map((i) => '<li' + (sel[i] ? ' class="h"' : '') + ' title="' + esc(O[i].x) + '">' + esc(O[i].l) + '</li>').join('') +
          '</ul></details>' +
          '<div class="meta" style="margin-top:auto;padding-top:6px">' + (c.vin ? 'VIN ' + esc(c.vin) + ' · ' : '') +
          '<a target="_blank" rel="noopener" href="' + esc(SITE.carUrl(c.id)) + '">Atidaryti ' + SITE.name + ' puslapyje ↗</a></div>' +
          '</div></div>';
      });
      $('grid').innerHTML = g || '<div class="empty">Pagal šiuos filtrus automobilių nėra. Pabandykite režimą „Bent viena (ARBA)“.</div>';
      $('more').hidden = res.length <= limit;
      $('more').textContent = 'Rodyti daugiau (' + (res.length - limit) + ')';
      drawFacets();
      $('mAll').className = mode === 'all' ? 'on' : '';
      $('mAny').className = mode === 'any' ? 'on' : '';
    }
    const go = () => { limit = 60; render(); };

    $('oq').oninput = function () { st.oq = norm(this.value.trim()); render(); };
    $('q').oninput = function () { st.q = norm(this.value.trim()); go(); };
    $('pmin').oninput = function () { st.min = +this.value || 0; go(); };
    $('pmax').oninput = function () { st.max = +this.value || 0; go(); };
    $('sort').onchange = function () { st.sort = this.value; go(); };
    $('mAll').onclick = () => { mode = 'all'; go(); };
    $('mAny').onclick = () => { mode = 'any'; go(); };
    $('pick').onclick = () => {
      if (!st.oq) return;
      matchO().forEach((o) => { sel[o.i] = 1; });
      if (Object.keys(sel).length > 1) mode = 'any';
      go();
    };
    $('clr').onclick = () => { sel = {}; go(); };
    $('reset').onclick = () => {
      sel = {}; mode = 'all'; st.q = st.oq = ''; st.min = st.max = 0;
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
      const i = e.target.getAttribute('data-x');
      if (i != null) { delete sel[i]; go(); }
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

    $('info').textContent = 'Duomenys iš ' + host + ', atnaujinta ' + fmtDate(DB.date) + ' · ' + C.length +
      ' automobilių · ' + O.length + ' skirtingų opcijų' + (DB.errors ? ' · ' + DB.errors + ' nepavyko nuskaityti' : '');
    render();
  }
})();
