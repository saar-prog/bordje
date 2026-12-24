/* Bordje: voedingsdagboek, alleen lokaal opgeslagen. */
(function () {
  'use strict';

  var VER = '1.17.0';
  var KEY = 'bordje.v1';
  var $ = function (id) { return document.getElementById(id); };
  var view = $('view'), sheet = $('sheet');

  /* ---------- voedingsstoffen ---------- */
  var NUT = [
    { k: 'kcal', n: 'Energie', u: 'kcal', g: 'Macro', d: 0 },
    { k: 'prot', n: 'Eiwit', u: 'g', g: 'Macro', d: 0 },
    { k: 'carb', n: 'Koolhydraten', u: 'g', g: 'Macro', d: 0 },
    { k: 'fat', n: 'Vet', u: 'g', g: 'Macro', d: 0 },
    { k: 'fiber', n: 'Vezels', u: 'g', g: 'Overig', d: 0 },
    { k: 'sugar', n: 'Suikers', u: 'g', g: 'Overig', d: 0, max: 1 },
    { k: 'satfat', n: 'Verzadigd vet', u: 'g', g: 'Overig', d: 1, max: 1 },
    { k: 'salt', n: 'Zout', u: 'g', g: 'Overig', d: 1, max: 1 },
    { k: 'ca', n: 'Calcium', u: 'mg', g: 'Mineralen', d: 0 },
    { k: 'fe', n: 'IJzer', u: 'mg', g: 'Mineralen', d: 1 },
    { k: 'mg', n: 'Magnesium', u: 'mg', g: 'Mineralen', d: 0 },
    { k: 'k', n: 'Kalium', u: 'mg', g: 'Mineralen', d: 0 },
    { k: 'zn', n: 'Zink', u: 'mg', g: 'Mineralen', d: 1 },
    { k: 'p', n: 'Fosfor', u: 'mg', g: 'Mineralen', d: 0 },
    { k: 'cu', n: 'Koper', u: 'mg', g: 'Mineralen', d: 2 },
    { k: 'se', n: 'Seleen', u: 'µg', g: 'Mineralen', d: 0 },
    { k: 'id', n: 'Jodium', u: 'µg', g: 'Mineralen', d: 0 },
    { k: 'vitc', n: 'Vitamine C', u: 'mg', g: 'Vitamines', d: 0 },
    { k: 'vitd', n: 'Vitamine D', u: 'µg', g: 'Vitamines', d: 1 },
    { k: 'b12', n: 'Vitamine B12', u: 'µg', g: 'Vitamines', d: 1 },
    { k: 'vita', n: 'Vitamine A', u: 'µg', g: 'Vitamines', d: 0 },
    { k: 'folate', n: 'Foliumzuur (B11)', u: 'µg', g: 'Vitamines', d: 0 },
    { k: 'vite', n: 'Vitamine E', u: 'mg', g: 'Vitamines', d: 1 },
    { k: 'vitk', n: 'Vitamine K', u: 'µg', g: 'Vitamines', d: 0 },
    { k: 'b1', n: 'Vitamine B1', u: 'mg', g: 'Vitamines', d: 2 },
    { k: 'b2', n: 'Vitamine B2', u: 'mg', g: 'Vitamines', d: 2 },
    { k: 'b3', n: 'Vitamine B3', u: 'mg', g: 'Vitamines', d: 1 },
    { k: 'b6', n: 'Vitamine B6', u: 'mg', g: 'Vitamines', d: 2 }
  ];
  var NBY = {}; NUT.forEach(function (n) { NBY[n.k] = n; });
  var MEALS = [['ontbijt', 'Ontbijt'], ['lunch', 'Lunch'], ['diner', 'Diner'], ['tussen', 'Tussendoor']];

  /* ---------- opslag ---------- */
  var S = load();
  function load() {
    var d = {};
    try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    d.log = d.log || {};          /* datum -> {e:[{id,meal,name,g,p}], w:ml} */
    d.foods = d.foods || [];      /* eigen producten en recepten */
    d.targets = d.targets || defaultTargets('v', 'onderhoud', 2000, 70, 35);
    d.weights = d.weights || {};  /* datum -> kg */
    d.waist = d.waist || {};
    var dt = defaultTargets('v', 'onderhoud', d.targets.kcal || 2000, 70, 35);
    Object.keys(dt).forEach(function (k) { if (d.targets[k] == null) d.targets[k] = dt[k]; });
    d.fast = d.fast || null;
    d.recent = d.recent || [];
    d.rep = d.rep || []; /* terugkerende items */
    d.wfast = d.wfast || {}; d.navel = d.navel || {};
    d.plan = d.plan || null; /* weekmenu: {titel, days:{datum:[slots]}} */
    d.goals = d.goals || { steps: 8000, sleep: 8 };
    if (d.goals.burn == null) d.goals.burn = 0.5; /* aandeel verbrande kcal dat extra eetruimte geeft */
    d.cycle = d.cycle || { periods: [] }; /* {start,end} */
    d.profile = d.profile || null;
    return d;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Opslaan lukt niet (geheugen vol?)'); } }

  /* ---------- hulpjes ---------- */
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var a = s.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return ymd(d); }
  function r(x, d) { var m = Math.pow(10, d || 0); return Math.round(x * m) / m; }
  function fmt(x, d) { return r(x, d).toLocaleString('nl-NL', { maximumFractionDigits: d || 0 }); }
  function num(v) { var x = parseFloat(String(v).replace(',', '.')); return isNaN(x) ? 0 : x; }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function toast(t) { var el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2600); }
  function dayName(s) {
    var today = ymd(new Date());
    if (s === today) return 'Vandaag';
    if (s === addDays(today, -1)) return 'Gisteren';
    if (s === addDays(today, 1)) return 'Morgen';
    return parse(s).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  /* ---------- doelen ---------- */
  function defaultTargets(sex, goal, kcal, kg, age, ov) {
    ov = ov || {}; age = age || 35;
    var m = sex === 'm';
    var prot = ov.prot || (goal === 'onderhoud' ? 1.2 * kg : 1.8 * kg);
    var fat = ov.fat || kcal * 0.28 / 9;
    var carb = ov.carb || Math.max(0, (kcal - prot * 4 - fat * 9) / 4);
    if (!ov.kcal && (ov.prot || ov.fat || ov.carb)) kcal = prot * 4 + carb * 4 + fat * 9;
    return {
      kcal: Math.round(kcal), prot: Math.round(prot), carb: Math.round(carb), fat: Math.round(fat),
      fiber: 30, sugar: Math.round(kcal * 0.1 / 4), satfat: Math.round(kcal * 0.1 / 9), salt: 6,
      ca: (age >= 70 || (!m && age >= 50)) ? 1200 : 1000,
      fe: m ? 11 : (age >= 50 ? 9 : 15),
      mg: m ? 350 : 300, k: 3500, zn: m ? 11 : 8, vitc: 75,
      vitd: age >= 70 ? 20 : 10, b12: 4, vita: m ? 750 : 600, folate: 300,
      p: 550, cu: m ? 1.6 : 1.3, se: 70, id: 150, vite: m ? 13 : 11, vitk: 70, b1: 1.1, b2: m ? 1.6 : 1.3, b3: m ? 16 : 14, b6: m ? 1.7 : 1.6
    };
  }
  function pct(k, v) { var t = S.targets[k]; return t ? v / t : 0; }

  /* ---------- dag-gegevens ---------- */
  var day = ymd(new Date());
  function getDay(d, make) {
    if (!S.log[d] && make) S.log[d] = { e: [], w: 0 };
    return S.log[d] || { e: [], w: 0 };
  }
  function entryN(e) { var o = {}; NUT.forEach(function (n) { o[n.k] = (e.p[n.k] || 0) * e.g / 100; }); return o; }
  function totals(d) {
    var t = {}; NUT.forEach(function (n) { t[n.k] = 0; });
    getDay(d).e.forEach(function (e) { var n = entryN(e); NUT.forEach(function (x) { t[x.k] += n[x.k]; }); });
    return t;
  }

  /* ---------- producten ---------- */
  /* USDA (Engelse namen); Nederlandse zoekwoorden worden vertaald */
  var NL = { kip: 'chicken', kippenborst: 'chicken breast', kipfilet: 'chicken breast', rund: 'beef', rundvlees: 'beef', gehakt: 'beef ground', varken: 'pork', varkensvlees: 'pork', spek: 'bacon', ham: 'ham', worst: 'sausage', zalm: 'salmon', tonijn: 'tuna', kabeljauw: 'cod', haring: 'herring', makreel: 'mackerel', garnalen: 'shrimp', vis: 'fish', ei: 'egg', eieren: 'egg', melk: 'milk', yoghurt: 'yogurt', kwaak: 'curd', kaas: 'cheese', boter: 'butter', room: 'cream', ijs: 'ice cream', brood: 'bread', beschuit: 'rusk', rijst: 'rice', pasta: 'pasta', spaghetti: 'spaghetti', macaroni: 'macaroni', aardappel: 'potato', aardappelen: 'potato', patat: 'french fries', zoete: 'sweet', havermout: 'oats', haver: 'oats', granen: 'cereal', ontbijtgranen: 'cereal', muesli: 'granola', appel: 'apple', peer: 'pear', banaan: 'banana', sinaasappel: 'orange', citroen: 'lemon', druiven: 'grapes', aardbeien: 'strawberries', frambozen: 'raspberries', bramen: 'blackberries', bosbessen: 'blueberries', kers: 'cherries', kersen: 'cherries', ananas: 'pineapple', meloen: 'melon', watermeloen: 'watermelon', perzik: 'peaches', pruim: 'plums', pruimen: 'plums', abrikoos: 'apricots', dadels: 'dates', vijgen: 'figs', rozijnen: 'raisins', tomaat: 'tomatoes', tomaten: 'tomatoes', komkommer: 'cucumber', wortel: 'carrots', wortelen: 'carrots', ui: 'onions', uien: 'onions', knoflook: 'garlic', sla: 'lettuce', spinazie: 'spinach', boerenkool: 'kale', broccoli: 'broccoli', bloemkool: 'cauliflower', spruitjes: 'brussels sprouts', paprika: 'peppers', champignons: 'mushrooms', courgette: 'squash', aubergine: 'eggplant', mais: 'corn', erwten: 'peas', bonen: 'beans', linzen: 'lentils', kikkererwten: 'chickpeas', tofu: 'tofu', sojamelk: 'soy milk', noten: 'nuts', amandelen: 'almonds', walnoten: 'walnuts', pinda: 'peanuts', pindas: 'peanuts', pindakaas: 'peanut butter', hazelnoten: 'hazelnuts', cashewnoten: 'cashew', zaden: 'seeds', zonnebloempitten: 'sunflower seeds', chocolade: 'chocolate', koek: 'cookies', koekjes: 'cookies', taart: 'cake', cake: 'cake', suiker: 'sugar', honing: 'honey', jam: 'jams', olie: 'oil', olijfolie: 'olive oil', mayonaise: 'mayonnaise', ketchup: 'catsup', soep: 'soup', pizza: 'pizza', koffie: 'coffee', thee: 'tea', bier: 'beer', wijn: 'wine', sap: 'juice', limonade: 'carbonated', cola: 'cola', water: 'water', gekookt: 'cooked boiled', gebakken: 'fried', gebraden: 'roasted', rauw: 'raw', gegrild: 'grilled', gestoomd: 'steamed', vol: 'whole', magere: 'nonfat', halfvol: '2%', eiwit: 'egg white', eigeel: 'egg yolk', lam: 'lamb', kalkoen: 'turkey', eend: 'duck', kalf: 'veal', lever: 'liver', rijstwafel: 'rice cakes', cracker: 'crackers', crackers: 'crackers', popcorn: 'popcorn', chips: 'potato chips', tortilla: 'tortilla', couscous: 'couscous', quinoa: 'quinoa', bulgur: 'bulgur', gerst: 'barley', roggebrood: 'rye bread', volkoren: 'whole-wheat', mango: 'mango', kiwi: 'kiwifruit', avocado: 'avocados', granaatappel: 'pomegranate', rode: 'red', witte: 'white', groene: 'green', zwarte: 'black' };
  /* gemiddeld gewicht per stuk/portie voor NEVO-producten (eetbaar deel, afgerond) */
  var PORT = [
    [/^Ei kippen-/, 50, 'ei'], [/^Appel (z|m) schil/, 150, 'appel'], [/^Banaan$/, 110, 'banaan'], [/^Sinaasappel$/, 130, 'sinaasappel'],
    [/^Mandarijn$/, 60, 'mandarijn'], [/^Kiwi/, 75, 'kiwi'], [/^Peer (z|m) schil/, 140, 'peer'], [/^Perzik/, 110, 'perzik'], [/^Pruimen m schil/, 40, 'pruim'],
    [/^Avocado$/, 100, 'halve avocado'], [/^Mango$/, 200, 'mango'], [/^Tomaat gewoon rauw/, 100, 'tomaat'], [/^Wortel .*rauw/, 70, 'wortel'],
    [/^Ui rauw/, 80, 'ui'], [/^Paprika .*rauw/, 150, 'paprika'], [/^Aardappelen (nieuwe |oude )?gekookt/, 70, 'aardappel'],
    [/^(Tarwebrood|Roggebrood|Roggetarwebrood|Meergranenbrood|Volkorenbrood|Tarwekrentenbrood|Tarwerozijnenbrood)/, 35, 'snee'],
    [/^Beschuit/, 10, 'beschuit'], [/^Cracker/, 8, 'cracker'], [/^Kaas (?!smeer|strooi|room)/, 20, 'plak'], [/^Boter (ongezouten|gezouten)/, 7, 'smeerlaagje'],
    [/^Melk (volle|halfvolle|magere)$/, 200, 'glas'], [/^Karnemelk/, 200, 'glas'], [/^Yoghurt (volle|halfvolle|magere)$/, 150, 'bakje'], [/^Kwark (volle|halfvolle|magere)$/, 150, 'bakje'],
    [/^Koffie bereid$/, 125, 'kopje'], [/^Thee bereid$/, 150, 'kopje'], [/^Wijn /, 125, 'glas'], [/^Bier (pils|alcoholvrij)/, 250, 'glas'], [/^Frisdrank/, 330, 'blikje'],
    [/^Olie /, 10, 'eetlepel'], [/^Pindakaas$/, 15, 'eetlepel'], [/^Honing$/, 20, 'eetlepel'], [/^Jam$/, 15, 'eetlepel'], [/^Suiker (kristal|riet|basterd)/, 5, 'theelepel'],
    [/^Noten /, 25, 'handje'], [/^Pinda's (ongezouten|gezouten|dry)/, 25, 'handje'], [/^Pannenkoek huishoudelijk bereid m margarine/, 80, 'pannenkoek'],
    [/^Croissant (roomboter|gem)/, 45, 'croissant'], [/^Koekje gem/, 12, 'koekje'], [/^Pasta .*gekookt/, 150, 'portie'], [/^Rijst .*gekookt/, 150, 'portie'], [/^Hagelslag/, 10, 'portie']
  ];
  function portFor(name) { for (var i = 0; i < PORT.length; i++) if (PORT[i][0].test(name)) return PORT[i]; return null; }
  function unitOf(x) { return (x && x.unit) || 'portie'; }
  function pcs(n) { return fmt(n, 2) + ' ×'; }

  var usdaFoods = [], nevoFoods = [];

  /* oude dagboekregels (van voor v1.6) missen de 10 nieuwe voedingsstoffen: aanvullen uit de bron */
  var NEWK = ['p', 'cu', 'se', 'id', 'vite', 'vitk', 'b1', 'b2', 'b3', 'b6'];
  var MAJOR = { kcal: 1, prot: 1, carb: 1, fat: 1 };
  function srcOf(f) { return f.nevo ? 'NEVO' : f.usda ? 'USDA' : f.off ? 'Open Food Facts' : f.supp ? 'supplement' : f.r ? 'recept' : f.builtin ? 'startlijst' : 'handmatig'; }
  /* 1.14: onbekend is niet 0. Oude merkproducten (Open Food Facts) hadden 0 voor alles wat het etiket niet noemde. */
  function migrateSrc() {
    var changed = false, own = {}, all = {};
    S.foods.forEach(function (f) { own[f.name] = f; });
    [usdaFoods, nevoFoods].forEach(function (src) { src.forEach(function (f) { if (f.name) all[f.name] = f; }); });
    var ready = nevoFoods.length && usdaFoods.length;
    S.foods.forEach(function (f) { if (f.off && !f.supp && !f.u14) { NUT.forEach(function (n) { if (!MAJOR[n.k] && f.p[n.k] === 0) delete f.p[n.k]; }); f.u14 = 1; changed = true; } });
    Object.keys(S.log).forEach(function (d) {
      (S.log[d].e || []).forEach(function (e) {
        if (e.src) return;
        var f = own[e.name];
        if (f) { e.src = srcOf(f); if (f.off && !f.supp) NUT.forEach(function (n) { if (!MAJOR[n.k] && e.p[n.k] === 0) delete e.p[n.k]; }); changed = true; return; }
        if (all[e.name]) { e.src = srcOf(all[e.name]); changed = true; return; }
        if (ready) { e.src = 'handmatig'; changed = true; }
      });
    });
    if (changed) save();
  }
  function unknownNote(days) {
    var tot = 0, un = 0;
    days.forEach(function (d) { getDay(d).e.forEach(function (e) { if (e.supp || e.src === 'snel') return; tot++; if (e.p.ca == null && e.p.fe == null && e.p.mg == null && e.p.k == null) un++; }); });
    return un ? '<div class="msg">' + un + ' van ' + tot + ' gelogde producten hebben geen vitamines en mineralen in de database (meestal merkproducten). Die tellen niet mee, dus je echte inname ligt hoger dan hier staat.</div>' : '';
  }
  function cycleOn(d) {
    var ps = S.cycle.periods.filter(function (p) { return p.start <= d; }).sort(function (a, b) { return a.start < b.start ? 1 : -1; });
    if (!ps.length) return { nr: '', m: '' };
    var p = ps[0], nr = Math.round((parse(d) - parse(p.start)) / 864e5) + 1;
    if (nr > 60) return { nr: '', m: '' };
    return { nr: nr, m: p.end ? (d <= p.end ? 'ja' : 'nee') : (nr <= 5 ? 'ja' : 'nee') };
  }
  function migrate() {
    migrateSrc();
    var byName = {}, changed = false;
    [usdaFoods, nevoFoods, S.foods].forEach(function (src) { src.forEach(function (f) { if (f.name) byName[f.name] = f; }); });
    Object.keys(S.log).forEach(function (d) {
      (S.log[d].e || []).forEach(function (e) {
        if (e.mig === 1 || e.p.p !== undefined) return;
        var f = byName[e.name];
        if (!f && !(nevoFoods.length && usdaFoods.length)) return; /* bronnen nog niet geladen: later opnieuw proberen */
        NEWK.forEach(function (k) { if (f && f.p[k] != null) e.p[k] = f.p[k]; }); /* onbekend blijft onbekend */
        e.mig = 1; changed = true;
      });
    });
    if (changed) { save(); if (tab === 'dag') renderDay(); }
  }
  function loadNevo() {
    if (window.BORDJE_NEVO_ROWS || document.getElementById('nevojs')) return;
    var sc = document.createElement('script'); sc.id = 'nevojs'; sc.src = 'nevo.js';
    sc.onload = function () {
      var K = ['kcal', 'prot', 'carb', 'fat', 'sugar', 'fiber', 'satfat', 'sodium', 'ca', 'fe', 'mg', 'k', 'zn', 'vitc', 'vitd', 'b12', 'vita', 'folate', 'p', 'cu', 'se', 'id', 'vite', 'vitk', 'b1', 'b2', 'b3', 'b6'];
      nevoFoods = window.BORDJE_NEVO_ROWS.map(function (r, i) {
        var p = {}; for (var j = 0; j < K.length; j++) p[K[j]] = r[2 + j];
        p.salt = Math.round(p.sodium * 2.5) / 1000; delete p.sodium;
        var pf = portFor(r[0]);
        return { id: 'n' + i, name: r[0], portion: pf ? pf[1] : 0, unit: pf ? pf[2] : '', p: p, builtin: true, nevo: true, nn: norm(r[0]), n: norm(r[0] + ' ' + (r[30] || '')) };
      });
      window.BORDJE_NEVO_ROWS = null; migrate();
      var q = $('q'); if (q && !sheet.hidden && $('results') && q.value && !q.oninput) results();
    };
    document.head.appendChild(sc);
  }
  function loadUsda() {
    if (window.BORDJE_USDA_ROWS || document.getElementById('usdajs')) return;
    var sc = document.createElement('script'); sc.id = 'usdajs'; sc.src = 'usda.js';
    sc.onload = function () {
      var K = ['kcal', 'prot', 'carb', 'fat', 'sugar', 'fiber', 'satfat', 'sodium', 'ca', 'fe', 'mg', 'k', 'zn', 'vitc', 'vitd', 'b12', 'vita', 'folate', 'p', 'cu', 'se', 'id', 'vite', 'vitk', 'b1', 'b2', 'b3', 'b6'];
      usdaFoods = window.BORDJE_USDA_ROWS.map(function (r, i) {
        var p = {}; for (var j = 0; j < K.length; j++) p[K[j]] = r[2 + j];
        p.salt = Math.round(p.sodium * 2.5) / 1000; delete p.sodium;
        return { id: 'u' + i, name: r[0], portion: r[1], p: p, builtin: true, usda: true, n: norm(r[0]) };
      });
      window.BORDJE_USDA_ROWS = null; migrate();
      var q = $('q'); if (q && !sheet.hidden && $('results') && q.value && !q.oninput) results();
    };
    document.head.appendChild(sc);
  }
  function allFoods() { return S.foods.concat(window.BORDJE_FOODS || [], nevoFoods, usdaFoods); }
  function findFood(id) { return allFoods().filter(function (f) { return f.id === id; })[0]; }
  function search(q) {
    var words = norm(q).split(/\s+/).filter(Boolean);
    var alts = words.map(function (w) { var e = NL[w]; return e ? e.toLowerCase().split(/\s+/) : []; });
    function score(n, ws, al, nn) {
      nn = nn || n;
      var sc = 9;
      for (var x = 0; x < ws.length; x++) {
        var best = 0, cands = [ws[x]].concat(al && al[x] && al[x].length ? [al[x]] : []);
        cands.forEach(function (c) {
          var parts = Array.isArray(c) ? c : [c], b = 9;
          parts.forEach(function (w) {
            var v = 0;
            if (nn.indexOf(w) === 0) v = 4;
            else if (new RegExp('(^|[^a-z0-9])' + w.replace(/[^a-z0-9]/g, '')).test(nn)) v = 3;
            else if (new RegExp('(^|[^a-z0-9])' + w.replace(/[^a-z0-9]/g, '')).test(n)) v = 2;
            else if (n.indexOf(w) >= 0) v = 1;
            b = Math.min(b, v);
          });
          best = Math.max(best, b === 9 ? 0 : b);
        });
        if (!best) return 0;
        sc = Math.min(sc, best);
      }
      return sc;
    }
    var list = S.foods.concat(nevoFoods.length ? [] : (window.BORDJE_FOODS || [])).filter(function (f) { return score(norm(f.name + ' ' + (f.brand || '')), words) > 0; });
    var mine = list.length;
    (S.goals.src === 'usda' ? [usdaFoods, nevoFoods] : [nevoFoods, usdaFoods]).forEach(function (src) {
      var si = src === usdaFoods ? 1 : 0;
      if (!src.length) return;
      var hits = [];
      for (var k = 0; k < src.length; k++) { var sc = score(src[k].n, words, si ? alts : null, src[k].nn || src[k].n); if (sc) hits.push([sc, src[k]]); }
      hits.sort(function (a, b) { return (b[0] - a[0]) || (a[1].name.length - b[1].name.length); });
      list = list.concat(hits.slice(0, 40).map(function (h) { return h[1]; }));
    });
    list.sort(function (a, b) {
      var ra = S.recent.indexOf(a.id), rb = S.recent.indexOf(b.id);
      if (ra >= 0 || rb >= 0) return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
      return (a.builtin ? 1 : 0) - (b.builtin ? 1 : 0);
    });
    return list.slice(0, 50);
  }


  /* ---------- gezondheid: stappen, slaap, cyclus ---------- */
  var SYM = ['Krampen', 'Hoofdpijn', 'Opgeblazen', 'Moe', 'Gevoelig', 'Misselijk', 'Acne', 'Rugpijn'];
  var MOOD = ['😄', '🙂', '😐', '😟', '😢'];
  function cycleInfo() {
    var ps = S.cycle.periods.slice().sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    if (!ps.length) return null;
    var gaps = [];
    for (var i = 1; i < ps.length; i++) gaps.push((parse(ps[i].start) - parse(ps[i - 1].start)) / 864e5);
    gaps = gaps.filter(function (g) { return g >= 18 && g <= 60; }).slice(-6);
    var len = gaps.length ? Math.round(gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length) : 28;
    var last = ps[ps.length - 1], today = ymd(new Date());
    var dd = Math.round((parse(today) - parse(last.start)) / 864e5) + 1;
    var active = !last.end || last.end >= today;
    var next = addDays(last.start, len);
    return { len: len, last: last, dayNr: dd, active: active && dd <= 10, next: next, est: gaps.length < 2, ovul: addDays(next, -14) };
  }
  function cycleLine() {
    var c = cycleInfo();
    if (!c) return 'Nog niets vastgelegd.';
    var left = Math.round((parse(c.next) - parse(ymd(new Date()))) / 864e5);
    var t = c.active ? 'Menstruatie, dag ' + c.dayNr : 'Cyclusdag ' + c.dayNr;
    t += left >= 0 ? ' · volgende over ca. ' + left + ' dagen' : ' · ' + (-left) + ' dagen later dan verwacht';
    return t + (c.est ? ' (schatting, wordt beter met meer data)' : '');
  }
  function healthCard(D) {
    var st = D.steps || 0, sl = D.sleep || 0, gs = S.goals;
    var h = '<div class="card"><h2>Gezondheid</h2>';
    h += '<div class="row sp"><span>🚶 Stappen</span><button class="btn alt sm" data-a="steps">' + (st ? fmt(st) : 'Invullen') + '</button></div>' + barHtml0(st / gs.steps);
    h += '<div class="row sp" style="margin-top:12px"><span>😴 Slaap</span><button class="btn alt sm" data-a="sleep">' + (sl ? fmt(sl, 1) + ' u' + (D.sq ? ' · ' + D.sq + '/5' : '') : 'Invullen') + '</button></div>' + barHtml0(sl / gs.sleep);
    var bm = D.bm || [];
    h += '<div class="row sp" style="margin-top:12px"><span>🚽 Ontlasting</span><button class="btn alt sm" data-a="bm">' + (bm.length ? bm.length + '× · type ' + bm.map(function (x) { return x.t; }).join(', ') : 'Invullen') + '</button></div>';
    h += '<div class="row sp" style="margin-top:12px"><span>🌸 Cyclus</span><button class="btn alt sm" data-a="cycle">Open</button></div><div class="muted">' + esc(cycleLine()) + (D.mood ? ' · stemming ' + D.mood : '') + '</div></div>';
    return h;
  }
  var BRISTOL = ['Harde keutels (obstipatie)', 'Worstvormig, klonterig', 'Worst met barstjes', 'Gladde worst (ideaal)', 'Zachte stukjes', 'Papperig', 'Waterig (diarree)'];
  var DGSYM = ['Opgeblazen', 'Krampen', 'Gasvorming', 'Harde persing', 'Bloed gezien', 'Pijn'];
  function bmSheet() {
    var D = getDay(day), bm = D.bm || [], ds = D.dg || [];
    var h = head('Ontlasting') + '<div class="muted">Kies het type (Bristol-schaal) en tik op Toevoegen. Meerdere keren per dag kan. Geen keer geweest? Dan laat je het leeg, dat zie je terug bij Voortgang.</div>';
    h += '<label>Type</label><div class="chips" id="bmt">' + BRISTOL.map(function (x, i) { return '<button class="chip' + (i === 3 ? ' on' : '') + '" data-a="bmpick" data-v="' + (i + 1) + '">' + (i + 1) + '</button>'; }).join('') + '</div><div class="muted" id="bmd">' + BRISTOL[3] + '</div>';
    h += '<button class="btn full" style="margin-top:12px" data-a="bmadd">Toevoegen op ' + esc(dayName(day).toLowerCase()) + '</button>';
    if (bm.length) h += '<h2 style="margin-top:18px">Genoteerd</h2>' + bm.map(function (x, i) { return '<div class="row sp" style="padding:8px 0;border-top:1px solid var(--line)"><span>Type ' + x.t + ' · ' + BRISTOL[x.t - 1] + '</span><button class="btn alt sm" data-a="bmdel" data-v="' + i + '">Weg</button></div>'; }).join('');
    h += '<h2 style="margin-top:18px">Klachten</h2><div class="chips">' + DGSYM.map(function (s) { return '<button class="chip' + (ds.indexOf(s) >= 0 ? ' on' : '') + '" data-a="dgsym" data-v="' + s + '">' + s + '</button>'; }).join('') + '</div>';
    h += '<div class="msg" style="margin-top:14px">Bloed in de ontlasting, aanhoudende pijn of veranderingen die weken duren: bespreek het met je huisarts. Deze app geeft geen medisch advies.</div>';
    openSheet(h);
  }
  var bmType = 4;
  function bmAdvice() {
    var days = []; for (var i = 0; i < 14; i++) days.push(addDays(day, -i));
    var logged = days.filter(function (d) { return S.log[d] && ((S.log[d].e && S.log[d].e.length) || S.log[d].bm); });
    var n = logged.length, cnt = 0, hard = 0, soft = 0, tot = 0;
    logged.forEach(function (d) { (getDay(d).bm || []).forEach(function (x) { tot++; if (x.t <= 2) hard++; if (x.t >= 6) soft++; }); if ((getDay(d).bm || []).length) cnt++; });
    var gap = 0; for (var j = 0; j < days.length; j++) { var L = S.log[days[j]]; if (j === 0 && !(L && L.bm && L.bm.length)) continue; if (L && L.bm && L.bm.length) break; gap++; }
    var fib = 0, fd = 0; logged.forEach(function (d) { var t = totals(d); if (t.kcal > 300) { fib += t.fiber; fd++; } });
    fib = fd ? fib / fd : 0;
    var wat = 0, wd = 0; logged.forEach(function (d) { if (S.log[d].w) { wat += S.log[d].w; wd++; } }); wat = wd ? wat / wd : 0;
    var t = ['Afgelopen 14 dagen: ontlasting op ' + cnt + ' van ' + n + ' gelogde dagen' + (fd ? ', gemiddeld ' + fmt(fib) + ' g vezels en ' + (wd ? fmt(wat / 1000, 1) + ' l vocht' : 'geen vocht gelogd') + ' per dag.' : '.')];
    if (gap >= 3 && tot > 0) t.push('Al ' + gap + ' dagen geen ontlasting gelogd. Vezels (peulvruchten, havermout, fruit met schil), water en bewegen helpen vaak. Duurt het langer dan een paar dagen of heb je pijn: bel de huisarts.');
    if (tot >= 3 && hard / tot >= 0.4) t.push('Veel type 1 of 2 (hard). Meestal te weinig vezels of vocht; doel ruwweg 25 tot 30 g vezels en 1,5 tot 2 l vocht.');
    if (tot >= 3 && soft / tot >= 0.4) t.push('Veel type 6 of 7 (los). Kijk of het samenvalt met bepaalde producten, veel koffie of zoetstoffen.');
    if (fd && fib < 20) t.push('Je vezelinname is gemiddeld laag voor je spijsvertering. Bouw rustig op, anders krijg je meer gas.');
    return t;
  }
  function stepsSheet() {
    var D = getDay(day);
    openSheet(head('Stappen en hartslag') + '<div class="muted">Een webapp kan niet zelf in Apple Gezondheid kijken. Vul het hier in, of plak ze vanuit een snelkoppeling (hieronder).' + (D.stepsrc ? ' Bron van deze dag: ' + esc(D.stepsrc) + '.' : '') + '</div><label for="sv">Stappen op ' + esc(dayName(day).toLowerCase()) + '</label><input id="sv" type="number" inputmode="numeric" value="' + (D.steps || '') + '"><div class="two"><div><label for="srh">Rusthartslag (bpm)</label><input id="srh" type="number" inputmode="numeric" value="' + (D.rhr || '') + '"></div><div><label for="shv">HRV (ms)</label><input id="shv" type="number" inputmode="decimal" value="' + (D.hrv || '') + '"></div></div><label for="sg">Dagdoel stappen</label><input id="sg" type="number" inputmode="numeric" value="' + S.goals.steps + '"><button class="btn full" style="margin-top:14px" data-a="stepsave">Opslaan</button>' +
      '<h2 style="margin-top:22px">Uit Apple Gezondheid plakken</h2><div class="muted">Laat een Opdrachten-snelkoppeling per dag een regel op het klembord zetten, bijvoorbeeld <b>2026-12-19; 200; 54; 48</b> (datum; stappen; rusthartslag; HRV). Stappen alleen mag ook. Meerdere dagen onder elkaar kan. Plak hieronder of tik op de knop.</div><textarea id="hpaste" rows="4" placeholder="2026-12-19; 200; 54; 48" style="margin-top:8px"></textarea><div class="g2" style="margin-top:8px"><button class="btn alt" data-a="hclip">📋 Klembord</button><button class="btn" data-a="hgo">Verwerk</button></div>');
  }
  function toN(s) { s = String(s).trim(); if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); return num(s); }
  function parseHealth(text) {
    var cnt = 0;
    String(text || '').split(/\n+/).forEach(function (l) {
      var m = l.match(/(\d{4})-(\d{1,2})-(\d{1,2})/), d, rest;
      if (m) { d = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2); rest = l.slice(l.indexOf(m[0]) + m[0].length); }
      else { m = l.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/); if (!m) return; d = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); rest = l.slice(l.indexOf(m[0]) + m[0].length); }
      var v = rest.split(/[;\t|\s]+/).filter(function (x) { return /^[\d.,]+$/.test(x); }).map(toN);
      if (!v.length) return;
      var D = getDay(d, true);
      if (v[0] > 0) { D.steps = Math.round(v[0]); D.stepsrc = 'Apple Gezondheid'; }
      if (v[1] > 0) D.rhr = v[1];
      if (v[2] > 0) D.hrv = v[2];
      cnt++;
    });
    return cnt;
  }
  function sleepSheet() {
    var D = getDay(day); sqv = D.sq || 0;
    openSheet(head('Slaap') + '<div class="two"><div><label for="slv">Uren geslapen</label><input id="slv" type="number" inputmode="decimal" step="0.25" value="' + (D.sleep || '') + '"></div><div><label for="slg">Doel (uur)</label><input id="slg" type="number" inputmode="decimal" step="0.25" value="' + S.goals.sleep + '"></div></div><label>Hoe uitgerust? (1 tot 5)</label><div class="chips" id="sq">' + [1, 2, 3, 4, 5].map(function (n) { return '<button class="chip' + (D.sq === n ? ' on' : '') + '" data-a="sq" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div><button class="btn full" style="margin-top:14px" data-a="sleepsave">Opslaan</button>');
  }
  function cycleSheet() {
    var D = getDay(day), c = cycleInfo(), sym = D.sym || [];
    var h = head('Cyclus') + '<div class="card"><b>' + esc(cycleLine()) + '</b>' + (c ? '<div class="muted">Gemiddelde cyclus ' + c.len + ' dagen. Verwachte eisprong rond ' + esc(dayShort(c.ovul)) + ' (schatting, geen anticonceptie).</div>' : '') + '</div>' +
      '<div class="row"><button class="btn grow" data-a="perstart">Menstruatie begint (' + esc(dayShort(day)) + ')</button></div>' +
      '<div class="row" style="margin-top:8px"><button class="btn alt grow" data-a="perend">Menstruatie eindigt (' + esc(dayShort(day)) + ')</button></div>' +
      '<h2 style="margin-top:18px">Klachten op ' + esc(dayName(day).toLowerCase()) + '</h2><div class="chips" id="syms">' + SYM.map(function (x) { return '<button class="chip' + (sym.indexOf(x) >= 0 ? ' on' : '') + '" data-a="sym" data-v="' + x + '">' + x + '</button>'; }).join('') + '</div>' +
      '<div class="chips">' + MOOD.map(function (m) { return '<button class="chip' + (D.mood === m ? ' on' : '') + '" data-a="mood" data-v="' + m + '">' + m + '</button>'; }).join('') + '</div>';
    var ps = S.cycle.periods.slice().sort(function (a, b) { return a.start < b.start ? 1 : -1; }).slice(0, 8);
    if (ps.length) h += '<h2 style="margin-top:18px">Eerdere periodes</h2>' + ps.map(function (p) { return '<div class="entry"><span>' + esc(dayShort(p.start)) + (p.end ? ' tot ' + esc(dayShort(p.end)) : ' (loopt)') + '</span><button class="btn alt sm" data-a="perdel" data-v="' + p.start + '">✕</button></div>'; }).join('');
    h += '<div class="muted" style="margin-top:14px">Alles blijft op dit toestel en zit in je back-up. Niets wordt gedeeld.</div>';
    openSheet(h);
  }


  /* ---------- training ---------- */
  var TRAIN = [['Wandelen', 3.5], ['Hardlopen', 9.8], ['Fietsen', 7.5], ['Zwemmen', 6], ['Krachttraining', 5], ['4x4 intervallen', 8.5], ['Zone 2 cardio', 6], ['HIIT / circuit', 8], ['Yoga', 2.5], ['Pilates', 3], ['Roeien', 7], ['Dansen', 5], ['Voetbal / hockey', 7], ['Tennis / padel', 7], ['Klimmen', 7], ['Anders', 5]];
  function burned(d) { return (getDay(d).tr || []).reduce(function (a, t) { return a + (t.kcal || 0); }, 0); }
  function estKcal(type, min) {
    var met = (TRAIN.filter(function (t) { return t[0] === type; })[0] || [0, 5])[1];
    var kg = lastWeight() || (S.profile && S.profile.kg) || 70;
    return Math.round(met * kg * min / 60);
  }
  function trainCard(D) {
    var tr = D.tr || [], tot = tr.reduce(function (a, t) { return a + (t.kcal || 0); }, 0);
    var h = '<div class="card"><div class="row sp"><h2 style="margin:0">Training</h2><b>' + (tot ? fmt(tot) + ' kcal' : '') + '</b></div>';
    tr.forEach(function (t) { h += '<button class="entry" data-a="edittr" data-id="' + t.id + '"><span>' + esc(t.type) + '<small>' + fmt(t.min) + ' min' + (t.hr ? ' · ' + t.hr + ' bpm' : '') + (t.zone ? ' · zone ' + t.zone : '') + (t.note ? ' · ' + esc(t.note) : '') + '</small></span><b>' + fmt(t.kcal) + '</b></button>'; });
    return h + '<button class="btn alt sm full" style="margin-top:8px" data-a="addtr">+ Training</button></div>';
  }
  var trCtx = null;
  function trainSheet(t) {
    trCtx = t || null;
    var cur = t ? t.type : 'Wandelen';
    openSheet(head(t ? 'Training aanpassen' : 'Training') +
      '<label for="tt">Soort</label><select id="tt">' + TRAIN.map(function (x) { return '<option' + (x[0] === cur ? ' selected' : '') + '>' + x[0] + '</option>'; }).join('') + '</select>' +
      '<div class="two"><div><label for="tm">Minuten</label><input id="tm" type="number" inputmode="numeric" value="' + (t ? t.min : 30) + '"></div><div><label for="tk">Verbrande kcal</label><input id="tk" type="number" inputmode="numeric" value="' + (t ? t.kcal : estKcal(cur, 30)) + '"></div></div>' +
      '<div class="muted" id="tnote">Schatting op basis van soort, duur en je gewicht. Heb je een sporthorloge of de Gezondheid-app, vul dan die waarde in.</div>' +
      '<div class="two"><div><label for="th">Gem. hartslag (bpm)</label><input id="th" type="number" inputmode="numeric" value="' + (t && t.hr || '') + '"></div><div><label for="tz">Zone</label><select id="tz"><option value="">-</option>' + [1, 2, 3, 4, 5].map(function (z) { return '<option' + (t && String(t.zone) === String(z) ? ' selected' : '') + '>' + z + '</option>'; }).join('') + '</select></div></div>' +
      '<label for="tn">Notitie (optioneel)</label><input id="tn" value="' + esc(t && t.note || '') + '" placeholder="bijv. 5 km of bovenlichaam">' +
      '<div class="row" style="margin-top:14px"><button class="btn grow" data-a="trsave">Opslaan</button>' + (t ? '<button class="btn bad" data-a="trdel">Verwijder</button>' : '') + '</div>');
    trTouched = !!t;
  }
  var trTouched = false;


  function microLine(p, mult, max) {
    var list = NUT.filter(function (n) { return n.g === 'Mineralen' || n.g === 'Vitamines'; })
      .map(function (n) { return { n: n, v: (p[n.k] || 0) * mult }; })
      .filter(function (x) { return x.v > 0 && S.targets[x.n.k]; })
      .map(function (x) { x.pc = x.v / S.targets[x.n.k]; return x; })
      .sort(function (a, b) { return b.pc - a.pc; }).slice(0, max || 4);
    return list.map(function (x) { return x.n.n.replace('Vitamine ', 'vit. ') + ' ' + fmt(x.v, x.n.d) + ' ' + x.n.u + ' (' + Math.round(x.pc * 100) + '%)'; }).join(' · ');
  }


  /* welke producten dragen het meest bij aan een voedingsstof */
  function contribSheet(k, scope, dstr) {
    var dd = dstr || day;
    var n = NBY[k], days = scope === 'day' ? [dd] : lastDays(range), agg = {}, total = 0, logged = 0;
    days.forEach(function (d) {
      var es = getDay(d).e; if (es.length) logged++;
      es.forEach(function (e) {
        var v = (e.p[k] || 0) * e.g / 100; total += v;
        var a = agg[e.name] || (agg[e.name] = { name: e.name, v: 0, n: 0, g: 0 }); a.v += v; a.n++; a.g += e.g;
      });
    });
    var list = Object.keys(agg).map(function (x) { return agg[x]; }).filter(function (a) { return a.v > 0; }).sort(function (a, b) { return b.v - a.v; });
    var per = scope === 'day' ? 1 : Math.max(1, logged), t = S.targets[k];
    var h = head(esc(n.n)) + (dstr ? '<button class="btn alt sm" data-a="contribback" data-k="' + k + '" style="margin-bottom:8px">‹ Terug naar de periode</button>' : '') + '<div class="muted">' + (scope === 'day' ? esc(dayName(dd)) : 'Laatste ' + range + ' dagen (' + logged + ' met gegevens)') + '</div>' +
      '<div class="card" style="margin-top:10px"><div class="big">' + fmt(total / per, n.d) + ' <span style="font-size:16px;font-weight:600">' + n.u + (scope === 'day' ? '' : ' per dag') + '</span></div>' +
      (t ? '<div class="muted">' + (n.max ? 'Limiet' : 'Doel') + ' ' + fmt(t, n.d) + ' ' + n.u + ' · ' + Math.round(total / per / t * 100) + '%</div>' : '') + '</div>';
    if (!list.length) h += '<div class="muted">Niets in je dagboek levert deze stof. Dat kan ook komen doordat de bron geen waarde voor deze stof heeft.</div>';
    list.slice(0, 20).forEach(function (a, i) {
      var pc = total ? a.v / total * 100 : 0;
      h += '<div class="hit" style="cursor:default"><div class="row sp"><b>' + (i + 1) + '. ' + esc(a.name) + '</b><b>' + fmt(a.v / per, n.d) + ' ' + n.u + '</b></div>' +
        '<div class="bar" style="margin:6px 0"><i style="width:' + Math.min(100, pc) + '%"></i></div><small>' + Math.round(pc) + '% van het totaal · ' + a.n + '× gelogd · samen ' + fmt(a.g) + ' g</small></div>';
    });
    if (list.length > 20) h += '<div class="muted">En nog ' + (list.length - 20) + ' andere producten.</div>';
    if (scope !== 'day') {
      var tot = days.map(function (d) { return totals(d)[k]; });
      h += '<h2 style="margin-top:18px">Per dag</h2>' + barChart(tot, [dayShort(days[0]), dayShort(days[days.length - 1])], t, n.max ? '#E2A72E' : '#4F6B3D') + '<div class="muted" style="margin-bottom:8px">Tik op een dag voor de bijdragers van die dag.</div>';
      days.slice().reverse().forEach(function (d) {
        var es = getDay(d).e; if (!es.length) return;
        var top = es.map(function (e) { return { name: e.name, v: (e.p[k] || 0) * e.g / 100 }; }).filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 2);
        var tv = totals(d)[k];
        h += '<button class="hit" data-a="contribday" data-k="' + k + '" data-d="' + d + '"><div class="row sp"><b>' + esc(dayName(d)) + '</b><b>' + fmt(tv, n.d) + ' ' + n.u + (t ? ' · ' + Math.round(tv / t * 100) + '%' : '') + '</b></div><small>' + (top.length ? top.map(function (x) { return esc(x.name) + ' ' + fmt(x.v, n.d); }).join(' · ') : 'Geen bijdrage') + '</small></button>';
      });
    }
    openSheet(h);
  }

  /* ---------- schermen ---------- */
  var tab = 'dag';
  var range = 14;
  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    tab = b.dataset.tab;
    Array.prototype.forEach.call($('tabs').children, function (x) { x.classList.toggle('on', x === b); });
    render(); window.scrollTo(0, 0);
  });
  function render() {
    if (tab === 'dag') renderDay();
    else if (tab === 'voortgang') renderProgress();
    else if (tab === 'eigen') renderOwn();
    else renderMore();
  }

  function barHtml(k, v) {
    var n = NBY[k], t = S.targets[k] || 0, p = t ? v / t : 0, cls = '';
    if (n.max) cls = p > 1 ? 'over' : p > 0.85 ? 'warn' : '';
    else cls = '';
    return '<div class="bar ' + cls + '"><i style="width:' + Math.min(100, p * 100) + '%"></i></div>';
  }

  var WD = [[1, 'Ma'], [2, 'Di'], [3, 'Wo'], [4, 'Do'], [5, 'Vr'], [6, 'Za'], [0, 'Zo']];
  function applyRep(d) {
    if (!S.rep.length || d > ymd(new Date())) return;
    var wd = parse(d).getDay(), D = null;
    S.rep.forEach(function (r) {
      if (r.from > d || r.wd.indexOf(wd) < 0) return;
      D = getDay(d, true); D.ra = D.ra || [];
      if (D.ra.indexOf(r.id) >= 0) return;
      D.ra.push(r.id);
      D.e.push({ id: uid(), meal: r.meal, name: r.name, g: r.g, portion: r.portion, unit: r.unit, supp: r.supp, each: r.each, src: r.src, p: JSON.parse(JSON.stringify(r.p)), rep: r.id });
      save();
    });
  }
  var repWd = [1, 2, 3, 4, 5, 6, 0];
  function repSheet() {
    var en = amountCtx.entry;
    repWd = [1, 2, 3, 4, 5, 6, 0];
    openSheet(head('Herhalen') + '<div class="muted">' + esc(en.name) + ' wordt op de gekozen dagen automatisch bij ' + esc((MEALS.filter(function (m) { return m[0] === en.meal; })[0] || ['', ''])[1].toLowerCase()) + ' gezet, met deze hoeveelheid. Je kunt het per dag nog aanpassen of weghalen.</div><label>Op welke dagen?</label><div class="chips" id="repd">' + WD.map(function (w) { return '<button class="chip on" data-a="repday" data-v="' + w[0] + '">' + w[1] + '</button>'; }).join('') + '</div><button class="btn full" style="margin-top:14px" data-a="repsave">Elke gekozen dag herhalen</button>');
  }

  /* ---------- weekmenu (JSON van Claude, ook in Smakelijk) ---------- */
  var PMEAL = { ontbijt: 'ontbijt', lunch: 'lunch', avondeten: 'diner', tussendoor: 'tussen' };
  var PNAME = { ontbijt: 'Ontbijt', lunch: 'Lunch', avondeten: 'Avondeten', tussendoor: 'Tussendoor' };
  function planSlots(d) { return (S.plan && S.plan.days && S.plan.days[d]) || []; }
  function planEntry(s, d) {
    var p = {}, put = function (k, v) { if (v != null && v !== '' && !isNaN(+v)) p[k] = +v * 100; };
    put('kcal', s.kcal); put('prot', s.eiwit); put('carb', s.kh); put('fat', s.vet); put('alc', s.alc);
    if (p.kcal == null) p.kcal = 0;
    return { id: uid(), meal: PMEAL[s.soort] || 'tussen', name: s.title, g: 1, portion: 1, unit: 'portie', each: true, src: s.est ? 'weekmenu (schatting)' : 'weekmenu', p: p };
  }
  function planLive(s, d) { return s.done && getDay(d).e.some(function (e) { return e.id === s.done; }); }
  function planCard(d) {
    var ss = planSlots(d); if (!ss.length) return '';
    var left = ss.filter(function (s) { return !planLive(s, d); });
    var h = '<div class="card"><div class="row sp"><h2 style="margin:0">Weekmenu</h2>' + (left.length > 1 ? '<button class="btn sm" data-a="plogall">Log alles</button>' : '') + '</div>';
    ss.forEach(function (s, i) {
      var ok = planLive(s, d);
      h += '<div class="row sp" style="padding:8px 0;border-top:1px solid var(--line)"><span style="min-width:0"><small class="muted" style="display:block">' + PNAME[s.soort] + '</small>' + esc(s.title) + '<small class="muted" style="display:block">' + (s.kcal != null ? (s.est ? '~' : '') + fmt(s.kcal) + ' kcal' : '') + (s.eiwit != null ? ' · ' + fmt(s.eiwit, 1) + ' g eiwit' : '') + '</small></span>' +
        (ok ? '<span class="muted">✓ gelogd</span>' : '<button class="btn alt sm" data-a="plog" data-i="' + i + '">Log</button>') + '</div>';
    });
    var dn = S.plan.notes && S.plan.notes[d];
    return h + (dn ? '<div class="muted" style="margin-top:6px">' + esc(dn) + '</div>' : '') + '</div>';
  }
  function parsePlan(text) {
    var t = String(text || '').trim(), i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i < 0 || j <= i) throw new Error('geen JSON gevonden');
    var o = JSON.parse(t.slice(i, j + 1));
    if (!o.dagen || !o.dagen.length) throw new Error('geen dagen in het menu');
    return o;
  }
  function importPlan(o) {
    var pl = S.plan || { titel: '', days: {}, notes: {} }; pl.days = pl.days || {}; pl.notes = pl.notes || {};
    var cut = addDays(ymd(new Date()), -21);
    Object.keys(pl.days).forEach(function (k) { if (k < cut) { delete pl.days[k]; delete pl.notes[k]; } });
    var n = 0;
    o.dagen.forEach(function (d) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.datum || '')) return;
      pl.days[d.datum] = (d.maaltijden || []).map(function (m) { return { soort: PMEAL[m.soort] ? m.soort : 'tussendoor', title: m.naam, kcal: m.kcal, eiwit: m.eiwit, kh: m.kh, vet: m.vet, alc: m.alcohol_g, est: !!m.schatting || !!m.schatting_macros }; });
      if (d.notitie) pl.notes[d.datum] = d.notitie; else delete pl.notes[d.datum];
      n++;
    });
    pl.titel = o.titel || pl.titel; S.plan = pl; save(); return n;
  }
  function planSheet() {
    var pl = S.plan, ks = pl ? Object.keys(pl.days).sort() : [];
    openSheet(head('Weekmenu') + '<div class="muted">' + (ks.length ? 'Nu geladen: ' + esc(pl.titel) + ' (' + ks[0] + ' t/m ' + ks[ks.length - 1] + '). ' : '') + 'Plak de JSON die Claude bij je weekmenu levert, dezelfde als in Smakelijk. Op Vandaag verschijnt dan per dag het menu met een Log-knop per onderdeel. Eigen kcal en eiwit uit het menu worden gelogd; vitamines en mineralen blijven onbekend.</div><textarea id="pj" rows="8" placeholder="Plak hier de JSON" style="margin-top:10px"></textarea><div class="g2" style="margin-top:8px"><button class="btn alt" data-a="plclip">📋 Klembord</button><button class="btn alt" data-a="plfile">Bestand</button></div><input type="file" id="pjfi" accept=".json,.txt" hidden><button class="btn full" style="margin-top:10px" data-a="plgo">Importeren</button>' + (ks.length ? '<button class="btn alt full" style="margin-top:10px" data-a="plclear">Weekmenu wissen</button>' : ''));
    var fi = $('pjfi'); if (fi) fi.onchange = function () { var f = fi.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { $('pj').value = rd.result; planGo(rd.result); }; rd.readAsText(f); };
  }
  function planGo(txt) {
    var o; try { o = parsePlan(txt); } catch (e) { toast('Dit is geen geldig weekmenu: ' + e.message); return; }
    var n = importPlan(o); closeSheet(); toast(n + ' dagen geladen'); if (tab === 'dag') { day = o.dagen[0].datum; renderDay(); }
  }

  /* ---------- controle op onwaarschijnlijke waarden + alcohol ---------- */
  var LIM = { ca: 1500, fe: 25, mg: 700, k: 4000, zn: 20, p: 1500, cu: 5, se: 400, vitc: 600, b12: 50 }; /* per 100 g, gewone producten */
  function suspect(p) { return Object.keys(LIM).filter(function (k) { return p[k] != null && p[k] > LIM[k]; }); }
  function suspects() {
    var out = {};
    var add = function (name, p, where) { if (!name || !p) return; var s = suspect(p); if (!s.length) return; if (!out[name]) out[name] = { name: name, keys: s, p: p, where: where }; };
    S.foods.forEach(function (f) { if (f.supp) return; if (f.r) f.r.items.forEach(function (it) { add(it.name, it.p, 'recept ' + f.name); }); add(f.name, f.p, 'product'); });
    Object.keys(S.log).forEach(function (d) { S.log[d].e.forEach(function (e) { if (e.supp || e.each || /^weekmenu|snel/.test(e.src || '')) return; add(e.name, e.p, 'dagboek'); }); });
    return Object.keys(out).map(function (k) { return out[k]; });
  }
  /* nieuwe micro's uit newP (of onbekend als null) toepassen op alle voorkomens van name */
  function fixMicros(name, newP) {
    var micro = NUT.filter(function (n) { return !MAJOR[n.k]; }).map(function (n) { return n.k; });
    var apply = function (p) { micro.forEach(function (k) { if (newP && newP[k] != null) p[k] = newP[k]; else delete p[k]; }); };
    var n = 0;
    S.foods.forEach(function (f) {
      if (f.name === name && !f.supp) { apply(f.p); n++; }
      if (f.r) {
        var hit = false;
        f.r.items.forEach(function (it) { if (it.name === name) { apply(it.p); hit = true; } });
        if (hit) {
          var g = 0, t = {}; micro.forEach(function (k) { t[k] = 0; });
          f.r.items.forEach(function (it) { g += it.g; micro.forEach(function (k) { if (it.p[k] != null) t[k] += it.p[k] * it.g / 100; }); });
          var w = (f.portion || 0) * (f.r.portions || 1) || g;
          micro.forEach(function (k) { f.p[k] = t[k] / w * 100; });
          n++;
        }
      }
    });
    var byName = {}; S.foods.forEach(function (f) { byName[f.name] = f; });
    Object.keys(S.log).forEach(function (d) {
      S.log[d].e.forEach(function (e) {
        if (e.name !== name && !(byName[e.name] && byName[e.name].r && byName[e.name].r.items.some(function (it) { return it.name === name; }))) return;
        if (e.supp || e.each) return;
        var src = e.name === name ? newP : byName[e.name].p;
        micro.forEach(function (k) { if (src && src[k] != null) e.p[k] = src[k]; else delete e.p[k]; });
        n++;
      });
    });
    save(); return n;
  }
  var ALC_RE = /(wijn|bier|whisk|wodka|vodka|jenever|likeur|cognac|brandy|sherry|champagne|prosecco|cava|cider|cocktail|aperol|\bwine\b|\bbeer\b|\bliquor\b|\bgin\b|\brum\b|\bport\b|\btequila\b)/i;
  function alcOf(e) {
    if (e.p.alc != null) return e.p.alc * e.g / 100;
    if (!ALC_RE.test(e.name) || /azijn|vinegar/i.test(e.name)) return 0;
    var n = entryN(e), res = n.kcal - 4 * (n.carb + n.prot) - 9 * n.fat;
    return res > 7 ? res / 7 : 0; /* alcohol levert 7 kcal per gram */
  }
  var chkQ = '';
  function checkSheet(pickName) {
    var list = suspects(), h = head('Producten controleren');
    if (pickName) {
      var res = chkQ ? search(chkQ).slice(0, 12) : [];
      h += '<div class="muted">Kies de database-waarden voor <b>' + esc(pickName) + '</b>. Alleen vitamines en mineralen worden vervangen; je calorieën en macro\'s blijven zoals ze zijn.</div><input id="cq" type="search" value="' + esc(chkQ || pickName) + '" style="margin-top:8px"><div id="cr" style="margin-top:8px"></div>';
      openSheet(h);
      var show = function () { var qv = $('cq').value, ok = function (f) { return !suspect(f.p).length; }, rr = search(qv).filter(ok).slice(0, 12); if (!rr.length) qv.split(/\s+/).reverse().some(function (w) { rr = w.length > 2 ? search(w).filter(ok).slice(0, 12) : []; return rr.length; }); rr.sort(function (x, y) { var c = function (f) { return /^pap\b|bereid|gekookt|cooked|prepared|reep|bar\b/i.test(f.name) ? 1 : 0; }; return c(x) - c(y); }); $('cr').innerHTML = rr.map(function (f, i) { return '<button class="hit" data-a="chkuse" data-i="' + i + '" data-n="' + esc(pickName) + '"><b>' + esc(f.name) + '</b><small>mg ' + fmt(f.p.mg, 0) + ' · ijzer ' + fmt(f.p.fe, 1) + ' per 100 g · ' + srcOf(f) + '</small></button>'; }).join('') || '<div class="muted">Niets gevonden</div>'; chkRes = rr; };
      show(); $('cq').oninput = show; return;
    }
    h += '<div class="muted">Hier staan producten met waarden die niet kunnen kloppen voor gewoon eten (bijvoorbeeld meer dan 700 mg magnesium per 100 g). Meestal is dat een fout in Open Food Facts. Een correctie geldt direct voor alles wat je al gelogd hebt, ook in recepten.</div>';
    if (!list.length) h += '<div class="msg" style="margin-top:10px">Alles ziet er plausibel uit.</div>';
    list.forEach(function (s) {
      h += '<div class="card" style="margin-top:10px"><b>' + esc(s.name) + '</b><div class="muted">' + s.keys.map(function (k) { return NBY[k].n + ' ' + fmt(s.p[k], 1) + ' ' + NBY[k].u; }).join(', ') + ' per 100 g (' + esc(s.where) + ')</div><div class="g2" style="margin-top:8px"><button class="btn" data-a="chkpick" data-n="' + esc(s.name) + '">Databasewaarden</button><button class="btn alt" data-a="chkunk" data-n="' + esc(s.name) + '">Onbekend maken</button></div></div>';
    });
    openSheet(h);
  }
  var chkRes = [];
  function renderDay() {
    applyRep(day);
    var D = getDay(day), T = totals(day), kt = S.targets.kcal || 0;
    var bu = burned(day), credit = bu * (S.goals.burn || 0), left = kt + credit - T.kcal;
    var h = '<div class="date"><button data-a="prev" aria-label="Vorige dag">‹</button><b>' + esc(dayName(day)) + '</b><button data-a="next" aria-label="Volgende dag">›</button></div>';
    h += '<div class="card"><div class="row sp"><div><div class="big">' + fmt(T.kcal) + '</div><div class="muted">van ' + fmt(kt) + (credit ? ' + ' + fmt(credit) + ' training' : '') + ' kcal</div></div>' +
      '<div style="text-align:right"><div class="big" style="color:' + (left < 0 ? 'var(--danger)' : 'var(--brand)') + '">' + fmt(Math.abs(left)) + '</div><div class="muted">' + (left < 0 ? 'kcal over' : 'kcal over te eten') + '</div></div></div>' +
      '<div style="margin:10px 0">' + barHtml('kcal', T.kcal) + '</div><div class="macros">' +
      ['prot', 'carb', 'fat'].map(function (k) { return '<div><b>' + NBY[k].n + '</b><br>' + fmt(T[k]) + ' / ' + fmt(S.targets[k]) + ' g' + barHtml(k, T[k]) + '</div>'; }).join('') + '</div>' + (function () { var al = D.e.reduce(function (m, e) { return m + alcOf(e); }, 0); return al > 0.5 ? '<div class="muted" style="margin-top:8px">Alcohol: ' + fmt(al, 0) + ' g (' + fmt(al * 7) + ' kcal)</div>' : ''; })() + '</div>';

    h += planCard(day);

    MEALS.forEach(function (m) {
      var es = D.e.filter(function (e) { return e.meal === m[0]; });
      var kc = es.reduce(function (a, e) { return a + (e.p.kcal || 0) * e.g / 100; }, 0);
      h += '<div class="card meal"><div class="row sp"><h3>' + m[1] + '</h3><span class="muted">' + (es.length ? fmt(kc) + ' kcal' : '') + '</span></div>';
      es.forEach(function (e) {
        h += '<button class="entry" data-a="edit" data-id="' + e.id + '"><span>' + esc(e.name) + '<small>' + (e.rep ? '🔁 ' : '') + (e.supp || e.each ? fmt(e.g, 2) + ' × ' + esc(e.unit || 'tablet') : (e.portion ? fmt(e.g / e.portion, 1) + ' × ' + esc(unitOf(e)) + ' · ' : '') + fmt(e.g) + ' g') + (e.supp ? ' · ' + esc(microLine(e.p, e.g / 100, 3)) : '') + '</small></span><b>' + (e.supp ? '💊' : fmt((e.p.kcal || 0) * e.g / 100, (e.p.kcal || 0) * e.g / 100 < 10 ? 1 : 0)) + '</b></button>';
      });
      h += '<div class="row" style="margin-top:8px"><button class="btn alt sm grow" data-a="add" data-meal="' + m[0] + '">+ Toevoegen</button><button class="btn alt sm" data-a="copy" data-meal="' + m[0] + '">Kopieer…</button></div></div>';
    });

    var wg = S.goals.water || 2000, bots = S.goals.bottles || [{ n: 'Glas', ml: 250 }, { n: 'Fles', ml: 500 }];
    h += '<div class="card"><div class="row sp"><h2 style="margin:0">Water</h2><b>' + fmt((D.w || 0) / 1000, 2) + ' / ' + fmt(wg / 1000, 1) + ' l</b></div>' + barHtml0((D.w || 0) / wg) +
      '<div class="chips" style="margin-top:10px">' + bots.map(function (x) { return '<button class="chip" data-a="water" data-v="' + x.ml + '">+ ' + esc(x.n) + ' (' + fmt(x.ml) + ')</button>'; }).join('') +
      '<button class="chip" data-a="watermore">Eigen hoeveelheid…</button><button class="chip" data-a="water" data-v="-250">−</button></div></div>';

    h += trainCard(D);
    h += healthCard(D);

    if (!D.e.length) {
      var prev = addDays(day, -1);
      if (getDay(prev).e.length) h += '<button class="btn alt full" style="margin-bottom:14px" data-a="copyprev">Kopieer ' + esc(dayName(prev).toLowerCase()) + '</button>';
    }

    h += renderGaps(T, D);

    var groups = ['Macro', 'Overig', 'Mineralen', 'Vitamines'];
    h += '<div class="card"><h2>Alle voedingsstoffen</h2>';
    groups.forEach(function (g) {
      h += '<div class="muted" style="margin-top:8px"><b>' + g + '</b></div>';
      NUT.filter(function (n) { return n.g === g; }).forEach(function (n) {
        h += '<button class="nut" data-a="contrib" data-k="' + n.k + '" data-scope="day"><span>' + n.n + '</span>' + barHtml(n.k, T[n.k]) + '<span>' + fmt(T[n.k], n.d) + ' / ' + fmt(S.targets[n.k], n.d) + ' ' + n.u + ' ›</span></button>';
      });
    });
    h += '</div>';
    view.innerHTML = h;
  }

  function renderGaps(T, D) {
    if (!D.e.length) return '';
    var low = NUT.filter(function (n) { return !n.max && n.k !== 'kcal' && S.targets[n.k]; })
      .map(function (n) { return { n: n, p: T[n.k] / S.targets[n.k] }; })
      .filter(function (x) { return x.p < 0.6; })
      .sort(function (a, b) { return a.p - b.p; }).slice(0, 4);
    if (!low.length) return '<div class="card"><h2>Mooi bezig</h2><div class="muted">Alles staat boven 60% van je doel.</div></div>';
    var h = '<div class="card"><h2>Nog te weinig</h2><ul class="tip" style="margin:0;padding-left:20px">';
    low.forEach(function (x) {
      var k = x.n.k;
      var tips = (window.BORDJE_FOODS || []).filter(function (f) { return f.p.kcal > 0 && f.p[k] > 0; })
        .sort(function (a, b) { return (b.p[k] / (a.p.kcal + 30) * 0) + (b.p[k] / (b.p.kcal + 30)) - (a.p[k] / (a.p.kcal + 30)); }).slice(0, 3).map(function (f) { return f.name.toLowerCase(); });
      h += '<li><b>' + x.n.n + '</b> ' + Math.round(x.p * 100) + '%' + (tips.length ? '. Denk aan ' + tips.join(', ') + '.' : '') + '</li>';
    });
    return h + '</ul></div>' + unknownNote([day]);
  }

  /* voortgang */
  function lastDays(n) { var a = [], t = ymd(new Date()); for (var i = n - 1; i >= 0; i--) a.push(addDays(t, -i)); return a; }
  function barChart(vals, labels, target, color) {
    var W = 320, H = 130, max = Math.max.apply(null, vals.concat([target || 0, 1])) * 1.1, bw = W / vals.length;
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + (H + 18) + '" role="img">';
    vals.forEach(function (v, i) {
      var h = v / max * H;
      s += '<rect x="' + (i * bw + 1) + '" y="' + (H - h) + '" width="' + Math.max(1, bw - 2) + '" height="' + h + '" rx="2" fill="' + (v ? color : 'rgba(128,128,128,.25)') + '"/>';
    });
    if (target) { var y = H - target / max * H; s += '<line x1="0" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#3B2A20" stroke-width="2" stroke-dasharray="5 4"/>'; }
    s += '<text x="0" y="' + (H + 14) + '" font-size="10" fill="currentColor" opacity=".6">' + labels[0] + '</text><text x="' + W + '" y="' + (H + 14) + '" font-size="10" text-anchor="end" fill="currentColor" opacity=".6">' + labels[labels.length - 1] + '</text></svg>';
    return s;
  }
  function lineChart(pts, unit, trend) {
    if (pts.length < 2) return '<div class="muted">Voer minstens twee metingen in voor een grafiek.</div>';
    var W = 320, H = 130, xs = pts.map(function (p) { return p.t; }), ys = pts.map(function (p) { return p.v; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys) - 0.5, y1 = Math.max.apply(null, ys) + 0.5;
    var px = function (t) { return 8 + (t - x0) / (x1 - x0 || 1) * (W - 16); }, py = function (v) { return H - 6 - (v - y0) / (y1 - y0 || 1) * (H - 14); };
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + (H + 18) + '"><polyline fill="none" stroke="#4F6B3D" stroke-width="3" stroke-linejoin="round" points="' + pts.map(function (p) { return px(p.t) + ',' + py(p.v); }).join(' ') + '"/>';
    pts.forEach(function (p) { s += '<circle cx="' + px(p.t) + '" cy="' + py(p.v) + '" r="3.5" fill="#4F6B3D"/>'; });
    if (trend) {
      var tr = pts.map(function (p) { var w = pts.filter(function (q) { return q.t <= p.t && q.t > p.t - 7 * 864e5; }); return { t: p.t, v: w.reduce(function (m, q) { return m + q.v; }, 0) / w.length }; });
      s = s.replace(/fill="#4F6B3D"\/>/g, 'fill="#9CAF88"/>').replace('stroke="#4F6B3D" stroke-width="3"', 'stroke="#D7DFCF" stroke-width="2"');
      s += '<polyline fill="none" stroke="#A84A25" stroke-width="3.5" stroke-linejoin="round" points="' + tr.map(function (p) { return px(p.t) + ',' + py(p.v); }).join(' ') + '"/>';
    }
    s += '<text x="0" y="' + (H + 14) + '" font-size="10" fill="currentColor" opacity=".6">' + fmt(ys[0], 1) + ' ' + unit + '</text><text x="' + W + '" y="' + (H + 14) + '" font-size="10" text-anchor="end" fill="currentColor" opacity=".6">' + fmt(ys[ys.length - 1], 1) + ' ' + unit + '</text></svg>';
    return s;
  }
  function weekGoals() {
    var days = lastDays(7), goals = [['prot', 'Eiwit'], ['fiber', 'Vezels']];
    var h = '<div class="card"><h2>Deze week op doel</h2>';
    goals.forEach(function (g) {
      var tg = S.targets[g.k || g[0]], ok = 0, str = 0, dots = '';
      days.forEach(function (d) {
        var lg = getDay(d).e.length >= 2, hit = lg && totals(d)[g[0]] >= 0.9 * tg;
        if (hit) ok++;
        dots += '<span style="display:inline-block;width:26px;height:26px;border-radius:50%;margin-right:4px;text-align:center;line-height:26px;font-size:13px;' + (hit ? 'background:var(--olijf);color:#fff' : lg ? 'border:2px solid var(--terracotta);color:var(--terracotta)' : 'border:2px dashed var(--rand);color:var(--muted)') + '">' + (hit ? '✓' : lg ? '✗' : '·') + '</span>';
      });
      for (var i = 6; i >= 0; i--) { var dd = days[i], l2 = getDay(dd).e.length >= 2; if (i === 6 && !l2) continue; if (l2 && totals(dd)[g[0]] >= 0.9 * tg) str++; else break; }
      h += '<div style="margin:8px 0"><div class="row sp"><b>' + g[1] + '</b><span class="muted">' + ok + ' van 7 dagen' + (str >= 2 ? ' · reeks van ' + str : '') + '</span></div><div style="margin-top:4px">' + dots + '</div></div>';
    });
    return h + '<div class="muted">✓ = minstens 90% van je doel (' + fmt(S.targets.prot) + ' g eiwit, ' + fmt(S.targets.fiber) + ' g vezels). Een lege stip betekent dat die dag niet (genoeg) is gelogd.</div></div>';
  }
  function renderProgress() {
    var days = lastDays(range), logged = days.filter(function (d) { return getDay(d).e.length; });
    var tots = days.map(totals);
    var h = '<div class="chips">' + [7, 14, 30, 90].map(function (n) { return '<button class="chip' + (n === range ? ' on' : '') + '" data-a="range" data-v="' + n + '">' + n + ' dagen</button>'; }).join('') + '</div>';
    var avg = {}; NUT.forEach(function (n) { avg[n.k] = logged.length ? logged.reduce(function (a, d) { return a + totals(d)[n.k]; }, 0) / logged.length : 0; });
    h += weekGoals();
    h += '<div class="card"><h2>Calorieën per dag</h2>' + barChart(tots.map(function (t) { return t.kcal; }), [dayShort(days[0]), dayShort(days[days.length - 1])], S.targets.kcal, '#4F6B3D') +
      '<div class="muted">Gemiddeld ' + fmt(avg.kcal) + ' kcal op ' + logged.length + ' van ' + range + ' dagen met gegevens. Gestreepte lijn = doel.</div></div>';
    h += '<div class="card"><h2>Eiwit per dag</h2>' + barChart(tots.map(function (t) { return t.prot; }), [dayShort(days[0]), dayShort(days[days.length - 1])], S.targets.prot, '#A84A25') + '<div class="muted">Gemiddeld ' + fmt(avg.prot) + ' g.</div></div>';
    h += '<div class="card"><h2>Stappen per dag</h2>' + barChart(days.map(function (d) { return getDay(d).steps || 0; }), [dayShort(days[0]), dayShort(days[days.length - 1])], S.goals.steps, '#3B2A20') + '</div>';
    h += '<div class="card"><h2>Slaap per dag</h2>' + barChart(days.map(function (d) { return getDay(d).sleep || 0; }), [dayShort(days[0]), dayShort(days[days.length - 1])], S.goals.sleep, '#E2A72E') + '</div>';
    h += '<div class="card"><h2>Spijsvertering</h2>' + barChart(days.map(function (d) { return (getDay(d).bm || []).length; }), [dayShort(days[0]), dayShort(days[days.length - 1])], 0, '#4F6B3D') + bmAdvice().map(function (x) { return '<p class="muted">' + esc(x) + '</p>'; }).join('') + '</div>';
    h += '<div class="card"><h2>Training: verbrande kcal</h2>' + barChart(days.map(burned), [dayShort(days[0]), dayShort(days[days.length - 1])], 0, '#A84A25') + '<div class="muted">' + days.filter(function (d) { return burned(d) > 0; }).length + ' trainingsdagen in deze periode.</div></div>';
    var wp = Object.keys(S.weights).sort().map(function (d) { return { t: parse(d).getTime(), v: S.weights[d] }; });
    var wtxt = '';
    if (wp.length >= 2) {
      var tn = function (t) { var w = wp.filter(function (q) { return q.t <= t && q.t > t - 7 * 864e5; }); return w.length ? w.reduce(function (m, q) { return m + q.v; }, 0) / w.length : null; };
      var tNow = tn(wp[wp.length - 1].t), tOld = tn(wp[wp.length - 1].t - 14 * 864e5);
      wtxt = '<div class="muted">Trend (7-daags gemiddelde, rode lijn): ' + fmt(tNow, 1) + ' kg' + (tOld != null ? ', ' + (tNow - tOld > 0 ? '+' : '') + fmt(tNow - tOld, 1) + ' kg in 2 weken' : '') + '. De losse weging schommelt door vocht, zout en je cyclus; kijk dus naar de trend.</div>';
    }
    h += '<div class="card"><div class="row sp"><h2 style="margin:0">Gewicht</h2><button class="btn sm" data-a="measure">Meting</button></div>' + lineChart(wp.slice(-60), 'kg', true) + wtxt + '</div>';
    var wa = Object.keys(S.waist).sort().map(function (d) { return { t: parse(d).getTime(), v: S.waist[d] }; });
    if (wa.length) h += '<div class="card"><h2>Tailleomtrek</h2>' + lineChart(wa.slice(-60), 'cm') + '</div>';
    h += unknownNote(days) + '<div class="card"><h2>Gemiddelde per voedingsstof</h2><div class="muted">Als % van je doel, over de dagen met gegevens. Tik op een voedingsstof om te zien welke producten het meest bijdroegen.</div>';
    NUT.forEach(function (n) { h += '<button class="nut" data-a="contrib" data-k="' + n.k + '" data-scope="range"><span>' + n.n + '</span>' + barHtml(n.k, avg[n.k]) + '<span>' + Math.round(pct(n.k, avg[n.k]) * 100) + '% ›</span></button>'; });
    view.innerHTML = h + '</div>';
  }
  function dayShort(d) { return parse(d).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }); }

  /* eigen producten en recepten */
  function renderOwn() {
    var h = '<div class="row"><button class="btn grow" data-a="newfood">+ Eigen product</button><button class="btn grow acc" data-a="newrecipe">+ Recept</button></div><button class="btn alt full" style="margin-top:8px" data-a="recfromclip">📋 Recept van Smakelijk plakken</button><button class="btn alt full" style="margin-top:8px" data-a="newsupp">💊 + Supplement (vitaminepil)</button><div style="height:14px"></div>';
    var mine = S.foods.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'nl'); });
    if (!mine.length) h += '<div class="card muted">Nog niets eigen. Voeg een product toe met de waarden van het etiket, of maak een recept van losse ingrediënten. Gescande producten worden hier ook bewaard.</div>';
    mine.forEach(function (f) {
      h += '<button class="hit" data-a="editfood" data-id="' + f.id + '"><b>' + (f.r ? '🍲 ' : f.supp ? '💊 ' : '') + esc(f.name) + '</b><small>' + (f.supp ? '1 ' + esc(unitOf(f)) + ': ' + esc(microLine(f.p, 0.01, 6)) : fmt(f.p.kcal) + ' kcal per 100 g') + (f.brand ? ' · ' + esc(f.brand) : '') + '</small></button>';
    });
    view.innerHTML = h;
  }

  function renderMore() {
    var t = S.targets;
    view.innerHTML =
      '<div class="card"><h2>Mijn doel</h2><div class="muted">' + fmt(t.kcal) + ' kcal · ' + fmt(t.prot) + ' g eiwit' + (S.profile ? ' · ' + esc(S.profile.goalName) : '') + '</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn grow" data-a="calc">Doel berekenen</button><button class="btn alt grow" data-a="targets">Doelen aanpassen</button></div></div>' +
      '<div class="card"><h2>Producten controleren</h2><div class="muted">' + (suspects().length ? suspects().length + ' product(en) met onwaarschijnlijke waarden gevonden.' : 'Zoekt naar waarden die niet kunnen kloppen, zoals 10x te veel magnesium.') + '</div><button class="btn alt full" style="margin-top:10px" data-a="chk">Controleren</button></div>' +
      '<div class="card"><h2>Weekmenu</h2><div class="muted">' + (S.plan && Object.keys(S.plan.days).length ? esc(S.plan.titel) + ' staat erin. Het menu zie je op Vandaag.' : 'Plak het weekmenu van Claude (zelfde JSON als in Smakelijk). Per dag kun je dan met één tik loggen wat je eet.') + '</div><button class="btn full" style="margin-top:10px" data-a="plan">Weekmenu plakken</button></div>' +
      '<div class="card"><h2>Terugkerende items</h2>' + (S.rep.length ? S.rep.map(function (r) { return '<div class="row sp" style="padding:8px 0;border-top:1px solid var(--line)"><span>🔁 ' + esc(r.name) + '<small class="muted" style="display:block">' + (r.wd.length === 7 ? 'elke dag' : WD.filter(function (w) { return r.wd.indexOf(w[0]) >= 0; }).map(function (w) { return w[1]; }).join(' ')) + ' · ' + esc((MEALS.filter(function (m) { return m[0] === r.meal; })[0] || ['', ''])[1].toLowerCase()) + '</small></span><button class="btn alt sm" data-a="repdel" data-v="' + r.id + '">Stop</button></div>'; }).join('') : '<div class="muted">Open een product in je dagboek en kies Herhalen, bijvoorbeeld je supplementen of koffie met melk. Daarna staat het er elke gekozen dag vanzelf in.</div>') + '</div>' +
      '<div class="card"><h2>Training telt mee</h2><div class="muted">Hoeveel van je verbrande calorieën mag je extra eten? Schattingen zijn vaak te hoog, dus de helft is een veilige keuze bij afvallen.</div><div class="chips">' + [[0, 'Niet'], [0.5, 'Voor de helft'], [1, 'Volledig']].map(function (o) { return '<button class="chip' + (S.goals.burn === o[0] ? ' on' : '') + '" data-a="burn" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="card"><h2>App bijwerken</h2><div class="muted">Versie ' + VER + '. Als je een nieuwe functie mist: tik hieronder. Je gegevens blijven bewaard.</div><button class="btn alt full" style="margin-top:10px" data-a="refresh">Nu bijwerken</button></div>' +
      '<div class="card"><h2>Voorkeursbron voor zoeken</h2><div class="muted">NEVO is Nederlands (RIVM). USDA is Amerikaans en wordt ook door Cronometer gebruikt. Waarden kunnen verschillen: aalbessen zijn 36 kcal in NEVO en 56 in USDA. Je ziet beide in de resultaten, de voorkeursbron staat bovenaan.</div><div class="chips">' + [['nevo', 'NEVO eerst'], ['usda', 'USDA eerst']].map(function (o) { return '<button class="chip' + ((S.goals.src || 'nevo') === o[0] ? ' on' : '') + '" data-a="src" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="card"><h2>Vasten</h2>' + fastHtml() + '</div>' +
      '<div class="card"><h2>Meting invoeren</h2><button class="btn alt full" data-a="measure">Gewicht of tailleomtrek</button></div>' +
      '<div class="card"><h2>Back-up</h2><div class="muted">Alles staat alleen op dit toestel, ook je cyclus. Maak regelmatig een back-up (bewaar het bestand in iCloud Drive). Als je de app van het beginscherm haalt, is alles weg.</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn grow" data-a="export">Back-up maken</button><button class="btn alt grow" data-a="import">Terugzetten</button></div>' +
      '<button class="btn alt full" style="margin-top:8px" data-a="csv">Dagboek als CSV (Excel)</button></div>' +
      '<div class="card"><h2>Over Bordje</h2><div class="muted">Versie ' + VER + '. Voedingswaarden: Nederlands Voedingsstoffenbestand, NEVO-online versie 2025/9.0, Rijksinstituut voor Volksgezondheid en Milieu (RIVM), licentie CC BY 4.0; USDA FoodData Central (SR Legacy); Open Food Facts. Het RIVM aanvaardt geen aansprakelijkheid voor gebruik van de gegevens. Geen account, geen advertenties, geen tracking. Alleen als je zelf een barcode scant of online zoekt, gaat die zoekterm naar Open Food Facts. De ingebouwde startlijst bevat ruwe gemiddelden; controleer gescande en eigen producten met het etiket.</div></div>';
  }
  function fastHtml() {
    var f = S.fast;
    if (!f) return '<div class="muted">Geen vastenperiode actief.</div><div class="row" style="margin-top:8px"><button class="btn grow" data-a="fast" data-v="14">14 uur</button><button class="btn grow" data-a="fast" data-v="16">16 uur</button><button class="btn grow" data-a="fast" data-v="18">18 uur</button></div>';
    var el = (Date.now() - f.start) / 3600000, left = f.goal - el;
    return '<div class="big">' + fmt(el, 1) + ' u</div><div class="muted">' + (left > 0 ? 'Nog ' + fmt(left, 1) + ' uur tot je ' + f.goal + ' uur haalt.' : 'Doel van ' + f.goal + ' uur gehaald.') + '</div>' + barHtml0(el / f.goal) +
      '<button class="btn alt full" style="margin-top:10px" data-a="fastend">Stoppen</button>';
  }
  function barHtml0(p) { return '<div class="bar" style="margin-top:8px"><i style="width:' + Math.min(100, p * 100) + '%"></i></div>'; }

  /* ---------- sheets ---------- */
  var stack = [];
  function openSheet(html, keep) {
    if (!keep) stack = [];
    sheet.innerHTML = '<div class="inner">' + html + '</div>';
    sheet.hidden = false; sheet.scrollTop = 0; document.body.style.overflow = 'hidden';
  }
  function closeSheet() { cp = null; stopScan(); sheet.hidden = true; sheet.innerHTML = ''; document.body.style.overflow = ''; render(); }
  function head(title) { return '<div class="row sp"><h2>' + title + '</h2><button class="btn alt sm" data-a="close">Sluiten</button></div>'; }

  /* toevoegen */
  var curMeal = 'ontbijt', sqv = 0;
  function addSheet(q) {
    q = q || '';
    var h = head('Toevoegen aan ' + (MEALS.filter(function (m) { return m[0] === curMeal; })[0] || ['', ''])[1].toLowerCase()) +
      '<div class="chips">' + MEALS.map(function (m) { return '<button class="chip' + (m[0] === curMeal ? ' on' : '') + '" data-a="setmeal" data-v="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>' +
      '<input id="q" type="search" placeholder="Zoek een product" value="' + esc(q) + '" autocomplete="off">' +
      '<div class="row" style="margin:10px 0"><button class="btn grow" data-a="scan">📷 Scan barcode</button><button class="btn alt grow" data-a="online">Zoek online</button></div>' +
      '<div class="g2" style="margin-bottom:12px"><button class="btn alt sm grow" data-a="quick">Snel calorieën</button><button class="btn alt sm grow" data-a="newfood">Eigen product</button><button class="btn alt sm grow" data-a="newrecipe">Recept</button><button class="btn alt sm grow" data-a="newsupp">💊 Supplement</button></div>' +
      '<div id="results"></div>';
    openSheet(h);
    results();
    setTimeout(function () { var el = $('q'); if (el && !q) el.focus(); }, 50);
  }
  function results() {
    var q = $('q').value.trim(), list;
    if (q) list = search(q);
    else list = S.recent.map(findFood).filter(Boolean).slice(0, 12);
    var el = $('results');
    if (!list.length) { el.innerHTML = '<div class="muted">' + (q ? 'Niks gevonden. Probeer "Zoek online", scan de barcode of maak een eigen product.' : 'Typ om te zoeken. Hier verschijnen straks je recente producten.') + '</div>'; return; }
    el.innerHTML = (q ? '' : '<div class="muted" style="margin-bottom:6px">Recent</div>') + list.map(function (f) {
      return '<button class="hit" data-a="pick" data-id="' + f.id + '"><b>' + (f.r ? '🍲 ' : '') + esc(f.name) + '</b><small>' + (f.supp ? '1 ' + esc(unitOf(f)) + ': ' + esc(microLine(f.p, 0.01, 4)) : fmt(f.p.kcal) + ' kcal per 100 g') + (f.portion && !f.supp ? ' · 1 ' + esc(unitOf(f)) + ' = ' + fmt(f.portion) + ' g = ' + fmt(f.p.kcal * f.portion / 100) + ' kcal' : '') + (f.brand ? ' · ' + esc(f.brand) : '') + (f.usda ? ' · USDA' : f.nevo ? ' · NEVO' : f.builtin ? ' · startlijst' : '') + '</small></button>';
    }).join('');
  }
  var amountCtx = null;
  function amountSheet(f, entry) {
    amountCtx = { f: f, entry: entry, supp: !!((entry || f).supp), each: !!((entry || f).each) };
    var por = entry ? entry.portion : f.portion, unit = unitOf(entry || f);
    amountCtx.por = por || 0;
    var g = entry ? entry.g : (por || 100);
    var block;
    if (amountCtx.supp || amountCtx.each) {
      block = '<label for="amt">Aantal ' + esc(unit) + '</label><input id="amt" type="number" inputmode="decimal" value="' + g + '" min="0" step="any"><div class="chips">' + [1, 2, 3, 4].map(function (n) { return '<button class="chip" data-a="amtset" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div>';
    } else {
      block = '<div class="two"><div><label for="amt">Gram of ml</label><input id="amt" type="number" inputmode="decimal" value="' + g + '" min="0" step="any"></div>' +
        (por ? '<div><label for="amp">Aantal ' + esc(unit) + ' (à ' + fmt(por) + ' g)</label><input id="amp" type="number" inputmode="decimal" value="' + r(g / por, 2) + '" min="0" step="any"></div>' : '') + '</div>' +
        '<div class="chips">' + [50, 100, 150, 200, 250].map(function (n) { return '<button class="chip" data-a="amtset" data-v="' + n + '">' + n + '</button>'; }).join('') + (por ? [0.5, 1, 1.5, 2].map(function (x) { return '<button class="chip" data-a="amtset" data-v="' + r(por * x, 1) + '">' + (x === 0.5 ? '½' : x === 1.5 ? '1½' : x) + ' × ' + esc(unit) + '</button>'; }).join('') : '') + '</div>';
    }
    var src = entry ? null : f, empty = src && src.off && !NUT.some(function (n) { return n.k !== 'salt' && src.p[n.k] > 0; });
    if (empty) {
      openSheet(head(esc(f.name)) + '<div class="msg"><b>Open Food Facts heeft geen voedingswaarden voor dit product.</b> Vul ze zelf in van het etiket, dan wordt het jouw eigen product.</div><div class="row" style="margin-bottom:10px"><button class="btn grow" data-a="fixsupp" data-id="' + f.id + '">💊 Als supplement</button><button class="btn alt grow" data-a="fixfood" data-id="' + f.id + '">Als product</button></div>');
      return;
    }
    var h = head(esc(entry ? entry.name : f.name)) + block +
      '<div class="card" id="amtprev"></div>' +
      (entry ? '' : '<label for="meal">Maaltijd</label>') + '<select id="meal"' + (entry ? '' : '') + '>' + MEALS.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === (entry ? entry.meal : curMeal) ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select>' +
      '<div class="row" style="margin-top:14px"><button class="btn grow" data-a="amtsave">' + (entry ? 'Opslaan' : 'Toevoegen') + '</button>' + (entry ? '<button class="btn bad" data-a="amtdel">Verwijder</button>' : '') + '</div>' + (entry ? '<button class="btn alt full" style="margin-top:10px" data-a="amtrep">🔁 Herhalen op vaste dagen</button>' : '');
    openSheet(h);
    amtPreview();
  }
  function amtPreview(fromAmp) {
    var g = num($('amt').value), p = (amountCtx.entry || amountCtx.f).p, supp = amountCtx.supp;
    if (!fromAmp && $('amp') && amountCtx.por) $('amp').value = r(g / amountCtx.por, 2);
    var html = supp ? '' : '<div class="row sp"><b>' + fmt(p.kcal * g / 100) + ' kcal</b><span class="muted">E ' + fmt(p.prot * g / 100, 1) + ' · K ' + fmt(p.carb * g / 100, 1) + ' · V ' + fmt(p.fat * g / 100, 1) + ' g</span></div>';
    var ml = microLine(p, g / 100, supp ? 10 : 4);
    if (ml) html += '<div class="muted" style="margin-top:6px">' + (supp ? 'Levert: ' : 'Bevat o.a.: ') + ml + '</div>';
    var open = $('amtall') && $('amtall').open;
    var all = '<details id="amtall"' + (open ? ' open' : '') + ' style="margin-top:10px"><summary style="font-weight:700;cursor:pointer">Alle voedingsstoffen</summary>' +
      ['Macro', 'Overig', 'Mineralen', 'Vitamines'].map(function (gr) {
        return '<div class="muted" style="margin-top:8px"><b>' + gr + '</b></div>' + NUT.filter(function (n) { return n.g === gr; }).map(function (n) {
          var v = (p[n.k] || 0) * g / 100, t = S.targets[n.k], pc = t ? Math.round(v / t * 100) : 0;
          return '<div class="nut" style="grid-template-columns:120px 1fr 96px"><span>' + n.n + '</span><div class="bar' + (n.max && pc > 100 ? ' over' : '') + '"><i style="width:' + Math.min(100, pc) + '%"></i></div><span>' + fmt(v, n.d) + ' ' + n.u + (t ? ' · ' + pc + '%' : '') + '</span></div>';
        }).join('');
      }).join('') + '</details>';
    $('amtprev').innerHTML = (html || '<div class="muted">Geen waarden ingevuld.</div>') + all;
  }

  var EXTRA = [['alc', 'Alcohol (g)'], ['epadha', 'EPA+DHA (g)'], ['ala', 'ALA (g)']];
  function foodForm(f) {
    var p = f ? f.p : {};
    var h = head(f ? 'Product aanpassen' : 'Eigen product') +
      '<div class="msg">Vul de waarden in van het etiket, per 100 gram of per portie (kies hieronder). Leeg laten = onbekend (telt niet mee). Typ alleen een 0 als er echt niets in zit. Opgeslagen staat het altijd per 100 g.</div>' +
      '<label for="fn">Naam</label><input id="fn" value="' + esc(f ? f.name : '') + '">' +
      '<div class="two"><div><label for="fb">Merk (optioneel)</label><input id="fb" value="' + esc(f && f.brand || '') + '"></div><div><label for="fp">Gewicht van 1 stuk of portie (g)</label><input id="fp" type="number" inputmode="decimal" value="' + (f && f.portion || '') + '"></div></div>' +
      '<label for="fq">Hoe heet dat stuk of die portie? (bijv. stuk, ei, boterham)</label><input id="fq" value="' + esc(f && f.unit || '') + '" placeholder="portie">' +
      '<label for="fc">Barcode (optioneel)</label><input id="fc" inputmode="numeric" value="' + esc(f && f.code || '') + '">' +
      '<h2 style="margin-top:16px">Voedingswaarden</h2><label for="fu">De waarden die ik invul zijn per:</label><select id="fu"><option value="100">100 gram of ml</option><option value="portie">1 stuk of portie (vul hierboven het gewicht in gram in)</option></select>' +
      '<div class="msg" id="fsum" style="margin-top:10px"></div>' +
      '<div class="two">' + NUT.map(function (n) { return '<div><label for="n_' + n.k + '">' + n.n + ' (' + n.u + ')</label><input id="n_' + n.k + '" type="number" inputmode="decimal" step="any" value="' + (p[n.k] != null && p[n.k] !== '' ? p[n.k] : '') + '"></div>'; }).join('') + EXTRA.map(function (x) { return '<div><label for="n_' + x[0] + '">' + x[1] + '</label><input id="n_' + x[0] + '" type="number" inputmode="decimal" step="any" value="' + (p[x[0]] != null ? p[x[0]] : '') + '"></div>'; }).join('') + '</div>' +
      '<div class="row" style="margin-top:14px"><button class="btn grow" data-a="foodsave" data-id="' + (f && f.id || '') + '">Opslaan</button>' + (f && f.id ? '<button class="btn bad" data-a="fooddel" data-id="' + f.id + '">Verwijder</button>' : '') + '</div>';
    openSheet(h); fsum();
  }

  function fsum() {
    var el = $('fsum'); if (!el) return;
    var k = num($('n_kcal').value), pg = num($('fp').value), per = $('fu').value, un = ($('fq').value || 'portie').trim();
    var k100 = per === 'portie' ? (pg > 0 ? k * 100 / pg : 0) : k;
    var t = per === 'portie' && !(pg > 0) ? 'Vul bovenaan het gewicht van 1 ' + un + ' in gram in, anders kan ik niet omrekenen.' : 'Opgeslagen als ' + fmt(k100, 1) + ' kcal per 100 g' + (pg > 0 ? ', dus 1 ' + un + ' (' + fmt(pg) + ' g) = ' + fmt(k100 * pg / 100, 1) + ' kcal.' : '. Geef bovenaan het gewicht van 1 stuk of portie op als je per ' + un + ' wilt loggen.');
    el.textContent = t;
  }
  function saveFood(id) {
    var name = $('fn').value.trim(); if (!name) { toast('Geef het product een naam'); return; }
    var p = {}, pg = num($('fp').value), perPortion = $('fu').value === 'portie';
    if (perPortion && !(pg > 0)) { toast('Vul eerst de portiegrootte in gram in'); return; }
    var mult = perPortion ? 100 / pg : 1;
    NUT.concat(EXTRA.map(function (x) { return { k: x[0] }; })).forEach(function (n) { var raw = $('n_' + n.k).value; if (String(raw).trim() === '') { if (MAJOR[n.k]) p[n.k] = 0; return; } p[n.k] = num(raw) * mult; });
    var f = id ? S.foods.filter(function (x) { return x.id === id; })[0] : null;
    if (!f) { f = { id: uid() }; S.foods.push(f); }
    f.name = name; f.brand = $('fb').value.trim(); f.portion = num($('fp').value) || 0; f.unit = $('fq').value.trim(); f.code = $('fc').value.trim(); f.p = p;
    save(); toast('Opgeslagen');
    if (afterFood) { var cb = afterFood; afterFood = null; cb(f); } else closeSheet();
  }
  var afterFood = null;


  function suppForm(f) {
    var p = f ? f.p : {}, micro = NUT.filter(function (n) { return n.g === 'Mineralen' || n.g === 'Vitamines'; });
    openSheet(head(f ? 'Supplement aanpassen' : 'Supplement') +
      '<div class="msg">Vul de hoeveelheden in <b>per 1 tablet</b> (of capsule, druppel, schepje), zoals op het etiket. Je hoeft het gewicht niet te weten. Laat leeg wat er niet in zit.</div>' +
      '<label for="sn">Naam</label><input id="sn" value="' + esc(f ? f.name : '') + '" placeholder="bijv. Multivitamine">' +
      '<div class="two"><div><label for="sb">Merk (optioneel)</label><input id="sb" value="' + esc(f && f.brand || '') + '"></div><div><label for="su">Eenheid</label><input id="su" value="' + esc(f && f.unit || 'tablet') + '" placeholder="tablet"></div></div>' +
      '<h2 style="margin-top:14px">Per 1 ' + esc(f && f.unit || 'tablet') + '</h2><div class="two">' +
      micro.map(function (n) { var v = p[n.k] ? r(p[n.k] / 100, 4) : ''; return '<div><label for="s_' + n.k + '">' + n.n + ' (' + n.u + ')</label><input id="s_' + n.k + '" type="number" inputmode="decimal" step="any" value="' + v + '"></div>'; }).join('') + [['epadha', 'EPA+DHA (mg)'], ['ala', 'ALA (mg)']].map(function (x) { return '<div><label for="s_' + x[0] + '">' + x[1] + '</label><input id="s_' + x[0] + '" type="number" inputmode="decimal" step="any" value="' + (p[x[0]] ? r(p[x[0]] / 0.1, 3) : '') + '"></div>'; }).join('') + '</div>' +
      '<div class="row" style="margin-top:14px"><button class="btn grow" data-a="suppsave" data-id="' + (f ? f.id : '') + '">Opslaan</button>' + (f ? '<button class="btn bad" data-a="fooddel" data-id="' + f.id + '">Verwijder</button>' : '') + '</div>');
  }
  function saveSupp(id) {
    var name = $('sn').value.trim(); if (!name) { toast('Geef het supplement een naam'); return; }
    var p = {}; NUT.forEach(function (n) { var el = $('s_' + n.k); p[n.k] = el ? num(el.value) * 100 : 0; });
    var f = id ? S.foods.filter(function (x) { return x.id === id; })[0] : null;
    if (!f) { f = { id: uid() }; S.foods.push(f); }
    ['epadha', 'ala'].forEach(function (k) { var v = num($('s_' + k).value); if (v > 0) p[k] = v * 0.1; }); /* mg per tablet -> g per 100 g bij portie 1 g */
    f.name = name; f.brand = $('sb').value.trim(); f.unit = $('su').value.trim() || 'tablet'; f.portion = 1; f.supp = true; f.p = p;
    save(); toast('Opgeslagen'); closeSheet();
  }


  /* ---------- recept uit geplakte tekst ---------- */
  var UNITS = { g: ['g', 1], gr: ['g', 1], gram: ['g', 1], kg: ['g', 1000], kilo: ['g', 1000], mg: ['g', 0.001], ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000], liter: ['ml', 1000],
    el: ['el', 15], eetlepel: ['el', 15], eetlepels: ['el', 15], tl: ['tl', 5], theelepel: ['tl', 5], theelepels: ['tl', 5], koffielepel: ['tl', 5], tbsp: ['el', 15], tsp: ['tl', 5], cup: ['ml', 240], cups: ['ml', 240], kopje: ['ml', 150], oz: ['g', 28.35], lb: ['g', 453.6],
    stuk: ['stuk', 0], stuks: ['stuk', 0], st: ['stuk', 0], stukje: ['stuk', 0], stukjes: ['stuk', 0], plak: ['plak', 20], plakken: ['plak', 20], plakje: ['plak', 20], plakjes: ['plak', 20], snee: ['snee', 35], sneden: ['snee', 35], sneetje: ['snee', 35], sneetjes: ['snee', 35],
    teen: ['teen', 4], tenen: ['teen', 4], teentje: ['teen', 4], teentjes: ['teen', 4], bosje: ['bosje', 30], handje: ['handje', 25], handjes: ['handje', 25], blik: ['blik', 400], blikje: ['blik', 400], pak: ['pak', 250], zakje: ['zakje', 100], snufje: ['snufje', 0.5], mespunt: ['snufje', 0.5], scheutje: ['ml', 15], scheut: ['ml', 15] };
  var SKIP = /^(zout|peper|water|naar smaak|ijs|ijsblokjes|bloem om|olie om)/;
  var NOISE = /\b(grote|grove|kleine|middelgrote|verse|vers|gesneden|gehakte|gehakt|in blokjes|in plakjes|in reepjes|geraspte|geraspt|fijngesneden|fijn|grof|ongeveer|ca|circa|optioneel|desgewenst|naar keuze|extra|biologische|rijpe|gekookte)\b/g;
  function parseQty(str) {
    var map = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 0.33, '⅔': 0.67 };
    var m = str.match(/^\s*(\d+)?\s*([½¼¾⅓⅔]|\d+\s*\/\s*\d+)/);
    if (m) { var f = map[m[2]] != null ? map[m[2]] : (function () { var a = m[2].split('/'); return +a[0] / +a[1]; })(); return { q: (m[1] ? +m[1] : 0) + f, rest: str.slice(m[0].length) }; }
    m = str.match(/^\s*(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|tot)\s*(\d+(?:[.,]\d+)?))?/);
    if (m) { var a = num(m[1]), b2 = m[2] ? num(m[2]) : a; return { q: (a + b2) / 2, rest: str.slice(m[0].length) }; }
    return null;
  }
  function parseLine(raw) {
    var line = raw.replace(/^[\s•*·\-–—\u2022]+/, '').replace(/^\d+[.)]\s+(?=\d|\w)/, function (x) { return /^\d+\.\s+\d/.test(x) ? x : ''; }).trim();
    if (!line || /:$/.test(line) || /^(ingredi|bereiding|benodigd|voor de|voor het)/i.test(line)) return null;
    var por = line.match(/(\d+)\s*(personen|persoon|porties|portie|servings)/i); if (por && !/\d+\s*(g|ml|el|tl)\b/i.test(line)) return { portions: +por[1] };
    var qp = parseQty(line), q = null, rest = line, unit = '', mult = 0;
    if (qp) { q = qp.q; rest = qp.rest.replace(/^\s+/, ''); }
    var w = rest.match(/^([A-Za-zéëï]+)\.?\s*(.*)$/);
    if (w && UNITS[w[1].toLowerCase()] && (qp || /^(snufje|mespunt|scheutje)$/i.test(w[1]))) { var u = UNITS[w[1].toLowerCase()]; unit = u[0]; mult = u[1]; rest = w[2].replace(/^(van|of)\s+/i, ''); if (q == null) q = 1; }
    var name = rest.replace(/\([^)]*\)/g, ' ').split(/[,;]| of /)[0].replace(NOISE, ' ').replace(/\s+/g, ' ').trim();
    if (!name) return null;
    if (SKIP.test(name.toLowerCase()) && !qp) return { skip: true, text: raw.trim() };
    return { text: raw.trim(), name: name, q: q == null ? 1 : q, unit: unit, mult: mult, noq: q == null };
  }
  var SING = { eieren: 'ei', eitjes: 'ei', tomaten: 'tomaat', tomatenblokjes: 'tomaat', tomatenpuree: 'tomatenpuree', uien: 'ui', sjalotten: 'sjalot', aardappelen: 'aardappel', aardappels: 'aardappel', bananen: 'banaan', wortelen: 'wortel', wortels: 'wortel', peren: 'peer', appels: 'appel', citroenen: 'citroen', champignons: 'champignon', paprikas: 'paprika', komkommers: 'komkommer', courgettes: 'courgette', bonen: 'boon', noten: 'noten', aubergines: 'aubergine' };
  var ALIAS = { ei: 'ei kippen- rauw gem', olijfolie: 'olie olijf-', zonnebloemolie: 'olie zonnebloem-', olie: 'olie zonnebloem-', boter: 'boter gezouten', margarine: 'margarine', melk: 'melk halfvolle', room: 'slagroom', slagroom: 'slagroom', suiker: 'suiker kristal-', bloem: 'bloem tarwe', meel: 'bloem tarwe', rijst: 'rijst witte rauw', pasta: 'pasta witte rauw', spaghetti: 'pasta witte rauw', macaroni: 'pasta witte rauw', yoghurt: 'yoghurt halfvolle', kwark: 'kwark magere', kaas: 'kaas jong belegen', zout: 'zout keuken-', peper: 'peper zwarte', knoflook: 'knoflook rauw', ui: 'ui rauw', tomaat: 'tomaat gewoon rauw', wortel: 'wortel rauw', paprika: 'paprika rode rauw', komkommer: 'komkommer m schil rauw', aardappel: 'aardappelen rauw', spinazie: 'spinazie rauw', broccoli: 'broccoli rauw', courgette: 'courgette rauw', champignon: 'champignons rauw', kipfilet: 'kipfilet rauw', gehakt: 'rundergehakt rauw', honing: 'honing', havermout: 'havermout', brood: 'tarwebrood volkoren' };
  function singular(w) { w = w.toLowerCase(); if (SING[w]) return SING[w]; return w.replace(/(blokjes|stukjes|plakjes|snippers|schijfjes|reepjes)$/, ''); }
  function matchFood(name) {
    name = name.split(' ').map(singular).join(' ');
    var cooked = /(gekookt|gebakken|bereid|gebraden|gestoofd|gegrild)/i.test(name);
    if (ALIAS[name.toLowerCase()]) { var al = search(ALIAS[name.toLowerCase()]); if (al.length) return al[0]; }
    var words = name.split(' ').filter(Boolean), tries = [name];
    for (var i = 1; i < words.length; i++) { tries.push(words.slice(i).join(' ')); tries.push(words.slice(0, words.length - i).join(' ')); }
    for (var j = 0; j < tries.length; j++) {
      var r2 = search(tries[j]);
      if (r2.length) { if (!cooked) { var raw = r2.slice(0, 6).filter(function (f) { return /\brauw\b/i.test(f.name); })[0]; if (raw && !/gekookt|bereid/i.test(r2[0].name) === false) return raw; } return r2[0]; }
    }
    return null;
  }
  function gramsFor(row, f) {
    var q = row.q, guess = false, g;
    if (!f) return { g: 0, guess: true };
    if (row.unit === 'g') g = q * row.mult;
    else if (row.unit === 'ml') g = q * row.mult;
    else if (row.unit === 'el' || row.unit === 'tl') { var fu = (f.unit || '').toLowerCase(); g = (f.portion && (fu === 'eetlepel' && row.unit === 'el' || fu === 'theelepel' && row.unit === 'tl')) ? q * f.portion : q * row.mult; if (!(f.portion && fu === 'eetlepel') ) guess = true; }
    else if (f.portion && (!row.unit || row.unit === 'stuk' || (f.unit || '').toLowerCase() === row.unit)) g = q * f.portion;
    else if (row.unit && row.mult) { g = q * row.mult; guess = true; }
    else { g = q * 100; guess = true; }
    return { g: Math.round(g * 10) / 10, guess: guess };
  }
  var imp = null;
  function readClip(cb) {
    if (!navigator.clipboard || !navigator.clipboard.readText) { toast('Plakken lukt hier niet: plak de tekst zelf in het vak'); cb(''); return; }
    navigator.clipboard.readText().then(function (t) { if (!t || !/\S/.test(t)) toast('Het klembord is leeg: kopieer eerst een recept in Smakelijk'); cb(t || ''); }, function () { toast('Plakken niet toegestaan: houd het tekstvak ingedrukt en kies Plak'); cb(''); });
  }
  function importSheet(text) {
    openSheet(head('Recept uit tekst') + '<div class="muted">Plak de ingrediëntenlijst van een website of app. Eén ingrediënt per regel, bijvoorbeeld "200 g pasta", "2 el olijfolie" of "1 ui". Ik zoek de producten erbij en jij controleert het.</div>' +
      '<textarea id="imptext" rows="10" placeholder="200 g pasta&#10;2 el olijfolie&#10;1 ui&#10;3 tenen knoflook&#10;150 g kipfilet" style="margin-top:10px">' + esc(text || '') + '</textarea>' +
      '<button class="btn full" style="margin-top:12px" data-a="impparse">Zoek de producten</button><button class="btn alt full" style="margin-top:8px" data-a="impclip">📋 Plakken van klembord</button><button class="btn alt full" style="margin-top:8px" data-a="impback">Terug naar het recept</button>');
  }
  function impParse() {
    var lines = $('imptext').value.split(/\n+/), rows = [], por = null, skipped = [], rname = '';
    lines.forEach(function (l) {
      var nm = l.match(/^\s*Recept:\s*(.+)$/i); if (nm) { rname = nm[1].trim(); return; }
      var p = parseLine(l); if (!p) return;
      if (p.portions) { por = p.portions; return; }
      if (p.skip) { skipped.push(p.text); return; }
      var f = matchFood(p.name), gg = gramsFor(p, f);
      rows.push({ text: p.text, f: f, g: gg.g, guess: gg.guess || !f });
    });
    if (!rows.length) { toast('Ik vond geen ingrediënten in de tekst'); return; }
    imp = { rows: rows, portions: por, skipped: skipped, name: rname, text: $('imptext').value };
    impReview();
  }
  function impKcal(row) { return row.f ? row.f.p.kcal * row.g / 100 : 0; }
  function impReview() {
    var tot = imp.rows.reduce(function (a, r) { return a + impKcal(r); }, 0);
    var h = head('Controleer ingrediënten') + '<div class="muted">Tik op een product om een ander product te kiezen. Pas de gram aan waar nodig. Met ⚠ is het gewicht een schatting.</div><div style="margin-top:10px">';
    imp.rows.forEach(function (r, i) {
      h += '<div class="card" style="padding:10px 12px"><div class="muted">' + esc(r.text) + '</div>' +
        '<button class="hit" style="margin:6px 0" data-a="imppick" data-i="' + i + '"><b>' + (r.f ? esc(r.f.name) : 'Geen product gevonden, tik om te zoeken') + '</b>' + (r.f ? '<small>' + fmt(r.f.p.kcal) + ' kcal per 100 g' + (r.f.nevo ? ' · NEVO' : r.f.usda ? ' · USDA' : '') + '</small>' : '') + '</button>' +
        '<div class="row"><input id="impg' + i + '" type="number" inputmode="decimal" value="' + r.g + '" style="width:110px" data-i="' + i + '"><span>g</span><span class="grow muted" id="impk' + i + '">' + (r.guess ? '⚠ ' : '') + fmt(impKcal(r)) + ' kcal</span><button class="btn alt sm" data-a="impdel" data-i="' + i + '">✕</button></div></div>';
    });
    h += '</div>' + (imp.skipped.length ? '<div class="muted">Overgeslagen (te weinig om mee te tellen): ' + esc(imp.skipped.join(', ')) + '</div>' : '') +
      '<div class="card"><b>Totaal <span id="imptot">' + fmt(tot) + '</span> kcal</b>' + (imp.portions ? '<div class="muted">Recept voor ' + imp.portions + ' porties</div>' : '') + '</div>' +
      '<button class="btn full" data-a="impadd">Toevoegen aan het recept</button><button class="btn alt full" style="margin-top:8px" data-a="impedit">‹ Tekst aanpassen</button>';
    openSheet(h);
  }
  var impPickIdx = -1;
  function impPicker(i) {
    impPickIdx = i;
    openSheet(head('Product kiezen') + '<input id="q" type="search" placeholder="Zoek een product" autocomplete="off" value="' + esc((imp.rows[i].text || '').replace(/^[\d\s.,\/½¼¾]+/, '')) + '"><div id="results" style="margin-top:10px"></div>', true);
    $('q').oninput = ipResults; ipResults(); $('q').focus();
  }
  function ipResults() {
    var q = $('q').value.trim(), list = q ? search(q) : [];
    $('results').innerHTML = list.map(function (f) { return '<button class="hit" data-a="impset" data-id="' + f.id + '"><b>' + esc(f.name) + '</b><small>' + fmt(f.p.kcal) + ' kcal per 100 g</small></button>'; }).join('') || '<div class="muted">Typ om te zoeken.</div>';
  }


  /* ---------- kopieer eerder gegeten producten naar een andere dag ---------- */
  var cp = null;
  function copySheet(meal) {
    if (!cp) cp = { from: addDays(day, -1), to: day, tomeal: 'same', sel: null, focus: meal };
    var D = getDay(cp.from), es = D.e;
    if (!cp.sel) cp.sel = {}, es.forEach(function (e) { if (!cp.focus || e.meal === cp.focus) cp.sel[e.id] = true; });
    var h = head('Kopiëren') + '<div class="two"><div><label for="cpf">Van dag</label><input id="cpf" type="date" value="' + cp.from + '"></div><div><label for="cpt">Naar dag</label><input id="cpt" type="date" value="' + cp.to + '"></div></div>' +
      '<div class="chips"><button class="chip" data-a="cpfrom" data-v="-1">Gisteren</button><button class="chip" data-a="cpfrom" data-v="-2">Eergisteren</button><button class="chip" data-a="cpfrom" data-v="-7">Vorige week</button></div>' +
      '<label for="cpm">Naar maaltijd</label><select id="cpm"><option value="same"' + (cp.tomeal === 'same' ? ' selected' : '') + '>Dezelfde maaltijd als de bron</option>' + MEALS.map(function (m) { return '<option value="' + m[0] + '"' + (cp.tomeal === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select>' +
      '<h2 style="margin-top:16px">Kies wat je wilt kopiëren</h2>';
    if (!es.length) h += '<div class="muted">Op ' + esc(dayName(cp.from).toLowerCase()) + ' staat niets in het dagboek.</div>';
    MEALS.forEach(function (m) {
      var ms = es.filter(function (e) { return e.meal === m[0]; }); if (!ms.length) return;
      h += '<div class="card" style="padding:10px 14px"><div class="row sp"><b>' + m[1] + '</b><button class="btn alt sm" data-a="cpall" data-meal="' + m[0] + '">Alles</button></div>';
      ms.forEach(function (e) {
        h += '<label class="entry" style="margin:0;font-weight:400;align-items:center"><span style="flex:1">' + esc(e.name) + '<small>' + (e.supp || e.each ? fmt(e.g, 2) + ' × ' + esc(e.unit || 'tablet') : (e.portion ? fmt(e.g / e.portion, 1) + ' × ' + esc(unitOf(e)) + ' · ' : '') + fmt(e.g) + ' g') + ' · ' + fmt((e.p.kcal || 0) * e.g / 100) + ' kcal</small></span><input type="checkbox" data-cp="' + e.id + '"' + (cp.sel[e.id] ? ' checked' : '') + ' style="width:26px;height:26px;flex:none"></label>';
      });
      h += '</div>';
    });
    var n = Object.keys(cp.sel).filter(function (k) { return cp.sel[k]; }).length;
    h += '<button class="btn full" style="margin-top:6px" data-a="cpgo"' + (n ? '' : ' disabled') + '>' + (n ? n + ' ' + (n === 1 ? 'product' : 'producten') + ' kopiëren naar ' + esc(dayName(cp.to).toLowerCase()) : 'Kies eerst iets') + '</button>';
    openSheet(h);
  }


  function waterSheet() {
    var bots = S.goals.bottles || [{ n: 'Glas', ml: 250 }, { n: 'Fles', ml: 500 }], D = getDay(day);
    openSheet(head('Water') + '<div class="muted">Vandaag: ' + fmt((D.w || 0)) + ' ml</div>' +
      '<label for="wml">Hoeveelheid (ml) toevoegen</label><div class="row"><input id="wml" type="number" inputmode="numeric" placeholder="bijv. 887"><button class="btn" data-a="wadd">Toevoegen</button></div>' +
      '<div class="muted" style="margin-top:6px">Negatief getal haalt water weg (bijv. -250).</div>' +
      '<h2 style="margin-top:18px">Mijn flessen en glazen</h2><div class="muted">Bewaar je vaste bidon of glas als knop op het scherm Vandaag.</div>' +
      bots.map(function (x, i) { return '<div class="entry"><span>' + esc(x.n) + '<small>' + fmt(x.ml) + ' ml</small></span><button class="btn alt sm" data-a="botdel" data-i="' + i + '">✕</button></div>'; }).join('') +
      '<div class="two" style="margin-top:8px"><div><label for="bn">Naam</label><input id="bn" placeholder="bijv. Stanley"></div><div><label for="bm">Inhoud (ml)</label><input id="bm" type="number" inputmode="numeric" placeholder="887"></div></div>' +
      '<button class="btn alt full" style="margin-top:8px" data-a="botadd">Opslaan als knop</button>' +
      '<label for="wgoal" style="margin-top:16px">Dagdoel water (ml)</label><input id="wgoal" type="number" inputmode="numeric" value="' + (S.goals.water || 2000) + '"><button class="btn alt full" style="margin-top:8px" data-a="wgoal">Doel opslaan</button>');
  }

  /* recepten */
  var rec = null;
  function recipeSheet(f) {
    if (!rec) rec = f && f.r ? { id: f.id, name: f.name, portions: f.r.portions, items: f.r.items.slice() } : { id: '', name: '', portions: 4, items: [] };
    var tot = recTotals();
    var h = head(rec.id ? 'Recept aanpassen' : 'Nieuw recept') +
      '<label for="rn">Naam</label><input id="rn" value="' + esc(rec.name) + '">' +
      '<label for="rp">Aantal porties</label><input id="rp" type="number" inputmode="numeric" value="' + rec.portions + '">' +
      '<h2 style="margin-top:16px">Ingrediënten</h2>' +
      rec.items.map(function (it, i) { return '<div class="entry"><span>' + esc(it.name) + '<small>' + fmt(it.g) + ' g</small></span><button class="btn alt sm" data-a="recdel" data-i="' + i + '">✕</button></div>'; }).join('') +
      '<button class="btn alt full" style="margin-top:8px" data-a="recadd">+ Ingrediënt</button><button class="btn alt full" style="margin-top:8px" data-a="impstart">📋 Ingrediënten plakken uit tekst</button>' +
      '<div class="card" style="margin-top:14px"><b>Per portie:</b> ' + fmt(tot.kcal / Math.max(1, rec.portions)) + ' kcal · E ' + fmt(tot.prot / Math.max(1, rec.portions)) + ' · K ' + fmt(tot.carb / Math.max(1, rec.portions)) + ' · V ' + fmt(tot.fat / Math.max(1, rec.portions)) + ' g<div class="muted">Totaal gewicht ' + fmt(tot.g) + ' g. Weeg het eindgerecht en vul dat in als je wilt (anders tel ik de rauwe ingrediënten).</div>' +
      '<label for="rw">Gewicht eindgerecht in gram (optioneel)</label><input id="rw" type="number" inputmode="decimal" value="' + (rec.weight || '') + '"></div>' +
      '<div class="row"><button class="btn grow" data-a="recsave">Opslaan</button><button class="btn alt" data-a="reccancel">Annuleren</button></div>';
    openSheet(h);
  }
  function recTotals() {
    var t = { g: 0 }; NUT.forEach(function (n) { t[n.k] = 0; });
    rec.items.forEach(function (it) { t.g += it.g; NUT.forEach(function (n) { t[n.k] += (it.p[n.k] || 0) * it.g / 100; }); });
    return t;
  }
  function keepRec() { if ($('rn')) { rec.name = $('rn').value; rec.portions = num($('rp').value) || 1; rec.weight = num($('rw').value) || 0; } }

  /* instellingen */
  function targetsSheet() {
    var h = head('Doelen aanpassen') + '<div class="muted">Bij "max" is het een bovengrens.</div><div class="two">' +
      NUT.map(function (n) { return '<div><label for="t_' + n.k + '">' + n.n + ' (' + n.u + ')' + (n.max ? ' max' : '') + '</label><input id="t_' + n.k + '" type="number" inputmode="decimal" step="any" value="' + (S.targets[n.k] || '') + '"></div>'; }).join('') +
      '</div><button class="btn full" style="margin-top:14px" data-a="targetsave">Opslaan</button>';
    openSheet(h);
  }
  function calcSheet() {
    var pr = S.profile || { sex: 'v', age: 35, h: 170, kg: 70, act: 1.4, goal: 'afvallen', rate: 0.5 };
    var h = head('Doel berekenen') + '<div class="msg">Een schatting (Mifflin-St Jeor), geen medisch advies. Kijk na 2 tot 3 weken naar je gewichtslijn en pas aan.</div>' +
      '<div class="two"><div><label for="cs">Geslacht (voor de formule)</label><select id="cs"><option value="v"' + (pr.sex === 'v' ? ' selected' : '') + '>Vrouw</option><option value="m"' + (pr.sex === 'm' ? ' selected' : '') + '>Man</option></select></div><div><label for="ca2">Leeftijd</label><input id="ca2" type="number" inputmode="numeric" value="' + pr.age + '"></div>' +
      '<div><label for="ch">Lengte (cm)</label><input id="ch" type="number" inputmode="decimal" value="' + pr.h + '"></div><div><label for="ck">Gewicht (kg)</label><input id="ck" type="number" inputmode="decimal" value="' + (lastWeight() || pr.kg) + '"></div></div>' +
      '<label for="cact">Hoe actief ben je?</label><select id="cact">' + [[1.2, 'Zittend, weinig bewegen'], [1.4, 'Licht actief (wandelen, 1-2x sport)'], [1.55, 'Actief (3-4x sport)'], [1.75, 'Zeer actief']].map(function (a) { return '<option value="' + a[0] + '"' + (a[0] === pr.act ? ' selected' : '') + '>' + a[1] + '</option>'; }).join('') + '</select>' +
      '<label for="cg">Doel</label><select id="cg"><option value="afvallen"' + (pr.goal === 'afvallen' ? ' selected' : '') + '>Afvallen (eiwitrijk om spier te houden)</option><option value="spier"' + (pr.goal === 'spier' ? ' selected' : '') + '>Spier opbouwen</option><option value="onderhoud"' + (pr.goal === 'onderhoud' ? ' selected' : '') + '>Gezond eten, gewicht houden</option></select>' +
      '<label for="cr">Afvallen: kilo per week</label><select id="cr">' + [0.25, 0.5, 0.75].map(function (x) { return '<option value="' + x + '"' + (x === pr.rate ? ' selected' : '') + '>' + x + ' kg (' + (x === 0.5 ? 'aanbevolen' : x < 0.5 ? 'rustig' : 'pittig') + ')</option>'; }).join('') + '</select>' +
      '<h2 style="margin-top:18px">Eigen macrodoelen (optioneel)</h2><div class="muted">Laat leeg voor automatisch. Vul je alleen macro\'s in, dan reken ik de calorieën daaruit. Vul je alleen calorieën in, dan verdeel ik de rest.</div>' +
      '<div class="two"><div><label for="ok">Calorieën</label><input id="ok" type="number" inputmode="decimal" value="' + ((pr.ov && pr.ov.kcal) || '') + '"></div><div><label for="op">Eiwit (g)</label><input id="op" type="number" inputmode="decimal" value="' + ((pr.ov && pr.ov.prot) || '') + '"></div><div><label for="oc">Koolhydraten (g)</label><input id="oc" type="number" inputmode="decimal" value="' + ((pr.ov && pr.ov.carb) || '') + '"></div><div><label for="of">Vet (g)</label><input id="of" type="number" inputmode="decimal" value="' + ((pr.ov && pr.ov.fat) || '') + '"></div></div>' +
      '<button class="btn full" style="margin-top:14px" data-a="calcsave">Berekenen en toepassen</button><div class="muted" style="margin-top:8px">Mineralen en vitamines komen uit de aanbevolen hoeveelheden voor je geslacht en leeftijd (lengte speelt daar geen rol in, die telt mee voor je energiebehoefte). Dit overschrijft je doelen voor energie, macro\'s en de mineralen/vitamines naar standaardwaarden voor je geslacht. Daarna kun je alles nog los aanpassen.</div>';
    openSheet(h);
  }
  function lastWeight() { var k = Object.keys(S.weights).sort(); return k.length ? S.weights[k[k.length - 1]] : 0; }
  function calcSave() {
    var sex = $('cs').value, age = num($('ca2').value), hh = num($('ch').value), kg = num($('ck').value), act = num($('cact').value), goal = $('cg').value, rate = num($('cr').value);
    if (!age || !hh || !kg) { toast('Vul leeftijd, lengte en gewicht in'); return; }
    var bmr = 10 * kg + 6.25 * hh - 5 * age + (sex === 'm' ? 5 : -161), tdee = bmr * act, kcal = tdee;
    if (goal === 'afvallen') kcal = Math.max(sex === 'm' ? 1500 : 1200, tdee - rate * 7700 / 7);
    if (goal === 'spier') kcal = tdee + 250;
    var ov = { kcal: num($('ok').value), prot: num($('op').value), carb: num($('oc').value), fat: num($('of').value) };
    if (ov.kcal) kcal = ov.kcal;
    S.profile = { ov: ov, sex: sex, age: age, h: hh, kg: kg, act: act, goal: goal, rate: rate, goalName: { afvallen: 'afvallen', spier: 'spier opbouwen', onderhoud: 'onderhoud' }[goal] };
    S.targets = defaultTargets(sex, goal, kcal, kg, age, ov);
    save(); toast('Doel: ' + fmt(S.targets.kcal) + ' kcal, ' + fmt(S.targets.prot) + ' g eiwit'); closeSheet();
  }
  function measureSheet() {
    var d = ymd(new Date());
    openSheet(head('Meting') + '<label for="md">Datum</label><input id="md" type="date" value="' + d + '"><div class="two"><div><label for="mw">Gewicht (kg)</label><input id="mw" type="number" inputmode="decimal" step="0.1" value="' + (S.weights[d] || lastWeight() || '') + '"></div><div><label for="mf">Nuchtere ochtendmeting?</label><select id="mf"><option value="ja">Ja</option><option value="nee">Nee</option></select></div><div><label for="mt">Taille, smalste punt (cm)</label><input id="mt" type="number" inputmode="decimal" step="0.5"></div><div><label for="mn">Buik op navelhoogte (cm)</label><input id="mn" type="number" inputmode="decimal" step="0.5"></div></div><div class="muted">Taille en buik meet je één keer per week. Laat ze op andere dagen leeg.</div><button class="btn full" style="margin-top:14px" data-a="measavesave">Opslaan</button>');
  }

  /* quick kcal */
  function quickSheet() {
    openSheet(head('Snel calorieën') + '<label for="qn">Omschrijving</label><input id="qn" value="Snel toegevoegd"><div class="two"><div><label for="qk">kcal</label><input id="qk" type="number" inputmode="decimal"></div><div><label for="qp">Eiwit (g)</label><input id="qp" type="number" inputmode="decimal"></div><div><label for="qc">Koolh. (g)</label><input id="qc" type="number" inputmode="decimal"></div><div><label for="qf">Vet (g)</label><input id="qf" type="number" inputmode="decimal"></div></div><button class="btn full" style="margin-top:14px" data-a="quicksave">Toevoegen</button>');
  }

  /* ---------- Open Food Facts ---------- */
  function offToFood(p) {
    var n = p.nutriments || {}, sq = +p.serving_quantity || 0, perServ = false;
    var g = function (k, mult) {
      if (n[k + '_100g'] != null) return +n[k + '_100g'] * (mult || 1);
      if (n[k + '_serving'] != null) { if (sq > 0) return +n[k + '_serving'] * 100 / sq * (mult || 1); perServ = true; return +n[k + '_serving'] * 100 * (mult || 1); }
      return undefined;
    };
    var kcal = n['energy-kcal_100g'] != null ? +n['energy-kcal_100g'] : (n['energy_100g'] ? n['energy_100g'] / 4.184 : (g('energy-kcal') || 0));
    var salt = g('salt'); if (salt === undefined) { var so = g('sodium'); salt = so === undefined ? undefined : so * 2.5; }
    var res = {
      id: uid(), name: p.product_name_nl || p.product_name || 'Onbekend product', brand: (p.brands || '').split(',')[0], code: p.code || '',
      portion: +p.serving_quantity || 0, off: true,
      p: { kcal: kcal, prot: g('proteins'), carb: g('carbohydrates'), fat: g('fat'), sugar: g('sugars'), fiber: g('fiber'), satfat: g('saturated-fat'), salt: salt,
        ca: g('calcium', 1000), fe: g('iron', 1000), mg: g('magnesium', 1000), k: g('potassium', 1000), zn: g('zinc', 1000), vitc: g('vitamin-c', 1000), vitd: g('vitamin-d', 1e6), b12: g('vitamin-b12', 1e6), vita: g('vitamin-a', 1e6), folate: g('vitamin-b9', 1e6), p: g('phosphorus', 1000), cu: g('copper', 1000), se: g('selenium', 1e6), id: g('iodine', 1e6), vite: g('vitamin-e', 1000), vitk: g('vitamin-k', 1e6), b1: g('vitamin-b1', 1000), b2: g('vitamin-b2', 1000), b3: g('vitamin-pp', 1000), b6: g('vitamin-b6', 1000) }
    };
    Object.keys(res.p).forEach(function (k) { var v = res.p[k]; if (v === undefined || v === null || isNaN(v)) { if (MAJOR[k]) res.p[k] = 0; else delete res.p[k]; } });
    var num100 = function (k) { return n[k + '_100g'] != null ? +n[k + '_100g'] : null; };
    if (num100('alcohol') != null) res.p.alc = num100('alcohol') * 0.789; /* % vol -> g per 100 ml */
    var epa = num100('eicosapentaenoic-acid'), dha = num100('docosahexaenoic-acid'), ala = num100('alpha-linolenic-acid');
    if (epa != null || dha != null) res.p.epadha = (epa || 0) + (dha || 0);
    if (ala != null) res.p.ala = ala;
    if (perServ) { res.portion = 1; res.unit = 'portie'; res.each = true; }
    return res;
  }
  var OFF_FIELDS = 'code,product_name,product_name_nl,brands,nutriments,serving_quantity';
  function offLookup(code) {
    var msg = $('scanmsg'); if (msg) { msg.hidden = false; msg.textContent = 'Zoeken naar ' + code + '…'; }
    return fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=' + OFF_FIELDS)
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.status !== 1 || !j.product) { toast('Niet gevonden in Open Food Facts. Maak het product zelf aan.'); afterFood = null; foodForm({ name: '', code: code, p: {} }); return; }
        useOff(offToFood(j.product));
      })
      .catch(function () { toast('Geen verbinding met Open Food Facts'); });
  }
  function useOff(f) {
    var ex = S.foods.filter(function (x) { return f.code && x.code === f.code; })[0];
    if (ex) f = ex; else { S.foods.push(f); save(); }
    stopScan(); amountSheet(f);
    if (!f.supp && suspect(f.p).length) toast('Let op: ' + suspect(f.p).map(function (k) { return NBY[k].n; }).join(', ') + ' lijkt onwaarschijnlijk hoog. Controleer via Meer > Producten controleren.');
  }
  function offSearch(q) {
    $('results').innerHTML = '<div class="muted">Zoeken…</div>';
    fetch('https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=20&cc=nl&lc=nl&fields=' + OFF_FIELDS + '&search_terms=' + encodeURIComponent(q))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var list = (j.products || []).filter(function (p) { return p.nutriments && (p.nutriments['energy-kcal_100g'] != null || p.nutriments.energy_100g != null); }).map(offToFood);
        offList = list;
        $('results').innerHTML = list.length ? list.map(function (f, i) { return '<button class="hit" data-a="pickoff" data-i="' + i + '"><b>' + esc(f.name) + '</b><small>' + fmt(f.p.kcal) + ' kcal per 100 g' + (f.brand ? ' · ' + esc(f.brand) : '') + ' · Open Food Facts</small></button>'; }).join('') : '<div class="muted">Niets gevonden online.</div>';
      })
      .catch(function () { $('results').innerHTML = '<div class="muted">Geen verbinding met Open Food Facts.</div>'; });
  }
  var offList = [];

  /* ---------- scanner ---------- */
  var stream = null, timer = null, canvas = document.createElement('canvas'), reader = null, flip = false;
  function getReader() {
    if (reader) return reader;
    var Z = window.ZXing, hints = new Map();
    hints.set(Z.DecodeHintType.TRY_HARDER, true);
    reader = new Z.MultiFormatReader(); reader.setHints(hints); return reader;
  }
  function decode(c, alt) {
    var Z = window.ZXing;
    try {
      var src = new Z.HTMLCanvasElementLuminanceSource(c);
      var bin = alt ? new Z.GlobalHistogramBinarizer(src) : new Z.HybridBinarizer(src);
      return getReader().decode(new Z.BinaryBitmap(bin)).getText();
    } catch (e) { return null; }
  }
  function scanSheet() {
    var live = navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext;
    openSheet(head('Scan barcode') +
      (live ? '<div class="scanwrap"><video id="video" autoplay muted playsinline></video><div class="aim"></div></div>' : '') +
      '<div class="msg" id="scanmsg">' + (live ? 'Houd de barcode binnen het oranje kader, 10 tot 20 cm van de camera, met goed licht. Wacht even tot hij scherp is.' : 'Live scannen werkt hier niet. Maak een foto van de barcode.') + '</div>' +
      '<label class="btn alt full" style="display:block;text-align:center;margin:10px 0" for="photo">📸 Foto van de barcode maken of kiezen</label><input id="photo" type="file" accept="image/*" hidden>' +
      '<div class="muted">Lukt het niet? Typ het nummer onder de streepjes:</div><div class="row"><input id="codein" inputmode="numeric" placeholder="bijv. 8710398506251"><button class="btn" data-a="codego">Zoek</button></div>');
    $('photo').addEventListener('change', function () { photoScan(this.files && this.files[0]); });
    if (!live) return;
    var v = $('video'); v.muted = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } })
      .then(function (s) {
        if (sheet.hidden) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s; tries = 0; v.srcObject = s;
        try { var tr = s.getVideoTracks()[0], caps = tr.getCapabilities ? tr.getCapabilities() : {}; var adv = {}; if (caps.focusMode && caps.focusMode.indexOf('continuous') >= 0) adv.focusMode = 'continuous'; if (Object.keys(adv).length) tr.applyConstraints({ advanced: [adv] }).catch(function () {}); } catch (e) {}
        var p = v.play(); if (p && p.catch) p.catch(function () { var m = $('scanmsg'); if (m) m.textContent = 'Tik op het beeld om de camera te starten.'; v.onclick = function () { v.play(); }; });
        tick();
      })
      .catch(function () { var m = $('scanmsg'); if (m) m.textContent = 'Geen toegang tot de camera. Sta de camera toe (Instellingen, Safari, Camera) of gebruik de foto-knop of typ het nummer.'; });
  }
  var tries = 0;
  function nativeDetect(v) {
    if (!('BarcodeDetector' in window)) return Promise.resolve(null);
    try {
      var d = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      return d.detect(v).then(function (r) { return r && r.length ? r[0].rawValue : null; }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function grab(v, mode) {
    var vw = v.videoWidth, vh = v.videoHeight;
    var visW = Math.min(vw, vh * 4 / 3), visH = Math.min(vh, vw * 3 / 4), x0 = (vw - visW) / 2, y0 = (vh - visH) / 2;
    var sx, sy, cw, ch, maxW;
    if (mode === 0) { cw = visW * 0.8; ch = visH * 0.6; sx = x0 + visW * 0.1; sy = y0 + visH * 0.2; maxW = 1000; }
    else if (mode === 1) { cw = visW; ch = visH; sx = x0; sy = y0; maxW = 1400; }
    else { cw = visW * 0.6; ch = visH * 0.4; sx = x0 + visW * 0.2; sy = y0 + visH * 0.3; maxW = 1600; }
    var sc = Math.min(1, maxW / cw);
    canvas.width = Math.round(cw * sc); canvas.height = Math.round(ch * sc);
    canvas.getContext('2d', { willReadFrequently: true }).drawImage(v, sx, sy, cw, ch, 0, 0, canvas.width, canvas.height);
  }
  function tick() {
    timer = setTimeout(function () {
      if (!stream) return;
      var v = $('video');
      if (v && v.readyState >= 2 && v.videoWidth) {
        tries++;
        var m = $('scanmsg'); if (m && tries === 25) m.textContent = 'Nog niets gevonden. Houd het iets verder weg of dichterbij, kantel tegen schittering, of gebruik de foto-knop.';
        nativeDetect(v).then(function (t) {
          if (!stream) return;
          if (!t) { grab(v, tries % 3); flip = !flip; t = decode(canvas, flip); }
          if (t) { stopScan(); offLookup(t); } else tick();
        });
        return;
      }
      tick();
    }, 110);
  }
  function stopScan() { clearTimeout(timer); if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } }
  function photoScan(f) {
    if (!f) return;
    var m = $('scanmsg'); if (m) m.textContent = 'Bezig met zoeken naar een barcode…';
    var url = URL.createObjectURL(f), img = new Image();
    img.onload = function () {
      setTimeout(function () {
        var t = null, sizes = [1400, 900, 2000];
        for (var i = 0; i < sizes.length && !t; i++) for (var rot = 0; rot < 2 && !t; rot++) {
          var c = document.createElement('canvas'), w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, sizes[i] / Math.max(w, h)), dw = Math.round(w * k), dh = Math.round(h * k);
          c.width = rot ? dh : dw; c.height = rot ? dw : dh;
          var cx = c.getContext('2d', { willReadFrequently: true });
          if (rot) { cx.translate(dh, 0); cx.rotate(Math.PI / 2); }
          cx.drawImage(img, 0, 0, dw, dh);
          t = decode(c, false) || decode(c, true);
        }
        URL.revokeObjectURL(url);
        if (t) { stopScan(); offLookup(t); } else if (m) m.textContent = 'Geen barcode gevonden. Maak een scherpe foto van dichtbij, recht van voren, zonder schittering. Of typ het nummer.';
      }, 30);
    };
    img.onerror = function () { URL.revokeObjectURL(url); if (m) m.textContent = 'Deze foto kon niet geopend worden.'; };
    img.src = url;
  }

  /* ---------- back-up ---------- */
  function download(name, text, type) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function csv() {
    var EXN = [['alc', 'alcohol (g)'], ['epadha', 'EPA+DHA (g)'], ['ala', 'ALA (g)']];
    var rows = [['datum', 'maaltijd', 'product', 'bron', 'gram'].concat(NUT.map(function (n) { return n.n + ' (' + n.u + ')'; })).concat(EXN.map(function (x) { return x[1]; }))];
    var val = function (e, k) { if (k === 'alc') { var al = alcOf(e); return al > 0 ? r(al, 1) : (e.p.alc != null ? 0 : ''); } return e.p[k] == null ? '' : r(e.p[k] * e.g / 100, 2); };
    Object.keys(S.log).sort().forEach(function (d) { S.log[d].e.forEach(function (e) { rows.push([d, e.meal, e.name, e.src || '', e.g].concat(NUT.map(function (x) { return val(e, x.k); })).concat(EXN.map(function (x) { return val(e, x[0]); }))); }); });
    rows.push([]);
    rows.push(['datum', 'gewicht_kg', 'nuchter', 'taille_smalst_cm', 'buik_navel_cm', 'cyclusdag', 'menstruatie', 'stappen', 'stappen_bron', 'rusthartslag', 'hrv_ms', 'slaap_u', 'slaap_score_1_5', 'stemming', 'klachten', 'ontlasting_types', 'spijsvertering_klachten', 'water_ml', 'training_soort', 'training_min', 'training_hartslag', 'training_zone', 'verbrand_kcal', 'kcal', 'eiwit_g', 'koolh_g', 'vet_g', 'vezels_g', 'alcohol_g']);
    var set = {}; [S.log, S.weights, S.waist, S.navel].forEach(function (o) { Object.keys(o).forEach(function (d) { set[d] = 1; }); });
    Object.keys(set).sort().forEach(function (d) {
      var L = S.log[d] || { e: [] }, c = cycleOn(d), tr = L.tr || [], t = totals(d), has = L.e.length > 0;
      var alc = L.e.reduce(function (m, e) { return m + alcOf(e); }, 0);
      rows.push([d, S.weights[d] || '', S.weights[d] ? (S.wfast[d] || '') : '', S.waist[d] || '', S.navel[d] || '', c.nr, c.m, L.steps || '', L.steps ? (L.stepsrc || 'handmatig') : '', L.rhr || '', L.hrv || '', L.sleep || '', L.sq || '', L.mood || '', (L.sym || []).join(', '), (L.bm || []).map(function (x) { return x.t; }).join(' '), (L.dg || []).join(', '), L.w || '',
        tr.map(function (x) { return x.type; }).join(' | '), tr.map(function (x) { return x.min; }).join(' | '), tr.map(function (x) { return x.hr || ''; }).join(' | '), tr.map(function (x) { return x.zone || ''; }).join(' | '), tr.reduce(function (m, x) { return m + (x.kcal || 0); }, 0) || '',
        has ? r(t.kcal, 0) : '', has ? r(t.prot, 1) : '', has ? r(t.carb, 1) : '', has ? r(t.fat, 1) : '', has ? r(t.fiber, 1) : '', has ? r(alc, 1) : '']);
    });
    download('bordje-dagboek.csv', '\ufeff' + rows.map(function (r2) { return r2.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\n'), 'text/csv');
  }

  /* ---------- acties ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-a]'); if (!b) return;
    var a = b.dataset.a, D;
    switch (a) {
      case 'addtr': trainSheet(null); break;
      case 'edittr': var tt0 = (getDay(day).tr || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (tt0) trainSheet(tt0); break;
      case 'trsave':
        D = getDay(day, true); D.tr = D.tr || []; var tmin = num($('tm').value), tk = num($('tk').value);
        if (!(tmin > 0)) { toast('Vul de minuten in'); break; }
        var obj = trCtx || { id: uid() }; obj.type = $('tt').value; obj.min = tmin; obj.kcal = tk; obj.note = $('tn').value.trim(); obj.hr = num($('th').value) || ''; obj.zone = $('tz').value;
        if (!trCtx) D.tr.push(obj); save(); closeSheet(); break;
      case 'trdel': D = getDay(day, true); D.tr = (D.tr || []).filter(function (x) { return x !== trCtx; }); save(); closeSheet(); break;
      case 'refresh':
        (window.caches ? caches.keys().then(function (k) { return Promise.all(k.map(function (x) { return caches.delete(x); })); }) : Promise.resolve())
          .then(function () { return navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (x) { return x.unregister(); })); }) : null; })
          .then(function () { location.reload(); }); break;
      case 'src': S.goals.src = b.dataset.v; save(); renderMore(); break;
      case 'burn': S.goals.burn = +b.dataset.v; save(); renderMore(); break;
      case 'contrib': contribSheet(b.dataset.k, b.dataset.scope); break;
      case 'contribback': contribSheet(b.dataset.k, 'range'); break;
      case 'contribday': contribSheet(b.dataset.k, 'day', b.dataset.d); break;
      case 'impstart': keepRec(); importSheet(''); break;
      case 'impparse': impParse(); break;
      case 'impclip': readClip(function (t) { if (t) { $('imptext').value = t; impParse(); } }); break;
      case 'recfromclip': rec = null; rec = { id: '', name: '', portions: 4, items: [] }; readClip(function (t) { importSheet(t || ''); if (t && /\S/.test(t)) impParse(); }); break;
      case 'impback': recipeSheet(); break;
      case 'impedit': importSheet(imp ? imp.text : ''); break;
      case 'impdel': imp.rows.splice(+b.dataset.i, 1); impReview(); break;
      case 'imppick': impPicker(+b.dataset.i); break;
      case 'impset': var nf = findFood(b.dataset.id); var rw = imp.rows[impPickIdx]; rw.f = nf; var parsed = parseLine(rw.text), gg2 = parsed && parsed.name ? gramsFor(parsed, nf) : { g: rw.g, guess: true }; rw.g = gg2.g; rw.guess = gg2.guess; impReview(); break;
      case 'impadd':
        if (!rec) rec = { id: '', name: '', portions: 4, items: [] };
        imp.rows.forEach(function (r2) { if (r2.f && r2.g > 0) rec.items.push({ name: r2.f.name, g: r2.g, p: r2.f.p }); });
        if (imp.portions) rec.portions = imp.portions;
        if (imp.name && !String(rec.name || '').trim()) rec.name = imp.name;
        imp = null; recipeSheet(); toast('Ingrediënten toegevoegd'); break;
      case 'copy': cp = null; copySheet(b.dataset.meal); break;
      case 'cpfrom': cp.from = addDays(cp.to, +b.dataset.v); cp.sel = null; copySheet(); break;
      case 'cpall': var cm = b.dataset.meal; getDay(cp.from).e.forEach(function (e) { if (e.meal === cm) cp.sel[e.id] = true; }); copySheet(); break;
      case 'cpgo':
        var tod = getDay(cp.to, true), cnt = 0;
        getDay(cp.from).e.forEach(function (e) { if (!cp.sel[e.id]) return; var c = JSON.parse(JSON.stringify(e)); c.id = uid(); if (cp.tomeal !== 'same') c.meal = cp.tomeal; tod.e.push(c); cnt++; });
        save(); day = cp.to; cp = null; closeSheet(); toast(cnt + ' toegevoegd'); break;
      case 'watermore': waterSheet(); break;
      case 'wadd': var wv = num($('wml').value); if (!wv) { toast('Vul een aantal ml in'); break; } D = getDay(day, true); D.w = Math.max(0, (D.w || 0) + wv); save(); closeSheet(); break;
      case 'botadd': var bnm = $('bn').value.trim(), bml = num($('bm').value); if (!bnm || !(bml > 0)) { toast('Vul een naam en inhoud in'); break; } S.goals.bottles = (S.goals.bottles || [{ n: 'Glas', ml: 250 }, { n: 'Fles', ml: 500 }]).concat([{ n: bnm, ml: bml }]); save(); waterSheet(); break;
      case 'botdel': S.goals.bottles = (S.goals.bottles || [{ n: 'Glas', ml: 250 }, { n: 'Fles', ml: 500 }]).filter(function (x, i) { return i !== +b.dataset.i; }); save(); waterSheet(); break;
      case 'wgoal': S.goals.water = num($('wgoal').value) || 2000; save(); toast('Opgeslagen'); break;
      case 'steps': stepsSheet(); break;
      case 'hgo': var hc = parseHealth($('hpaste').value); if (!hc) toast('Ik vond geen regels met een datum'); else { save(); closeSheet(); renderDay(); toast(hc + ' dag(en) verwerkt'); } break;
      case 'hclip':
        if (!navigator.clipboard || !navigator.clipboard.readText) { toast('Plakken kan hier niet: plak de tekst zelf in het vak'); break; }
        navigator.clipboard.readText().then(function (t) { if (!t) { toast('Het klembord is leeg'); return; } $('hpaste').value = t; var c2 = parseHealth(t); if (c2) { save(); closeSheet(); renderDay(); toast(c2 + ' dag(en) verwerkt'); } else toast('Ik vond geen regels met een datum'); }, function () { toast('Plakken niet toegestaan: plak zelf in het vak'); }); break;
      case 'stepsave': D = getDay(day, true); var sv0 = Math.round(num($('sv').value)); if (sv0 !== (D.steps || 0)) D.stepsrc = 'handmatig'; D.steps = sv0; D.rhr = num($('srh').value) || ''; D.hrv = num($('shv').value) || ''; S.goals.steps = num($('sg').value) || 8000; save(); closeSheet(); break;
      case 'sleep': sleepSheet(); break;
      case 'sq': sqv = +b.dataset.v; Array.prototype.forEach.call($('sq').children, function (x) { x.classList.toggle('on', +x.dataset.v === sqv); }); break;
      case 'sleepsave': D = getDay(day, true); D.sleep = num($('slv').value); if (sqv) D.sq = sqv; S.goals.sleep = num($('slg').value) || 8; save(); closeSheet(); break;
      case 'cycle': cycleSheet(); break;
      case 'perstart':
        if (!S.cycle.periods.some(function (p) { return p.start === day; })) S.cycle.periods.push({ start: day, end: '' });
        save(); cycleSheet(); break;
      case 'perend':
        var open = S.cycle.periods.filter(function (p) { return p.start <= day; }).sort(function (a, b) { return a.start < b.start ? 1 : -1; })[0];
        if (open) { open.end = day; save(); } else toast('Zet eerst een begindatum'); cycleSheet(); break;
      case 'perdel': S.cycle.periods = S.cycle.periods.filter(function (p) { return p.start !== b.dataset.v; }); save(); cycleSheet(); break;
      case 'sym':
        D = getDay(day, true); D.sym = D.sym || []; var si = D.sym.indexOf(b.dataset.v); if (si >= 0) D.sym.splice(si, 1); else D.sym.push(b.dataset.v);
        save(); b.classList.toggle('on'); break;
      case 'bm': bmType = 4; bmSheet(); break;
      case 'bmpick': bmType = +b.dataset.v; Array.prototype.forEach.call($('bmt').children, function (x) { x.classList.toggle('on', +x.dataset.v === bmType); }); $('bmd').textContent = BRISTOL[bmType - 1]; break;
      case 'bmadd': D = getDay(day, true); D.bm = D.bm || []; D.bm.push({ t: bmType }); save(); bmSheet(); break;
      case 'bmdel': D = getDay(day, true); D.bm.splice(+b.dataset.v, 1); if (!D.bm.length) delete D.bm; save(); bmSheet(); break;
      case 'dgsym': D = getDay(day, true); D.dg = D.dg || []; var di = D.dg.indexOf(b.dataset.v); if (di >= 0) D.dg.splice(di, 1); else D.dg.push(b.dataset.v); save(); b.classList.toggle('on'); break;
      case 'mood': D = getDay(day, true); D.mood = D.mood === b.dataset.v ? '' : b.dataset.v; save(); cycleSheet(); break;
      case 'prev': day = addDays(day, -1); renderDay(); break;
      case 'next': day = addDays(day, 1); renderDay(); break;
      case 'close': closeSheet(); break;
      case 'add': curMeal = b.dataset.meal; addSheet(); break;
      case 'setmeal': curMeal = b.dataset.v; var q0 = $('q').value; addSheet(q0); break;
      case 'water': D = getDay(day, true); D.w = Math.max(0, (D.w || 0) + (+b.dataset.v)); save(); renderDay(); break;
      case 'copyprev':
        D = getDay(day, true);
        getDay(addDays(day, -1)).e.forEach(function (e) { var c = JSON.parse(JSON.stringify(e)); c.id = uid(); D.e.push(c); });
        save(); renderDay(); break;
      case 'range': range = +b.dataset.v; renderProgress(); break;
      case 'pick': amountSheet(findFood(b.dataset.id)); break;
      case 'pickoff': var f = offList[+b.dataset.i]; useOff(f); break;
      case 'amtset': $('amt').value = b.dataset.v; amtPreview(); break;
      case 'amtsave':
        var g = num($('amt').value); if (g <= 0) { toast('Vul een hoeveelheid in'); break; }
        D = getDay(day, true);
        if (amountCtx.entry) { amountCtx.entry.g = g; amountCtx.entry.meal = $('meal').value; }
        else {
          var fd = amountCtx.f;
          D.e.push({ id: uid(), meal: $('meal').value, name: fd.name, g: g, portion: fd.portion || 0, unit: fd.unit || '', supp: !!fd.supp, each: !!fd.each, src: srcOf(fd), p: JSON.parse(JSON.stringify(fd.p)) });
          S.recent = [fd.id].concat(S.recent.filter(function (x) { return x !== fd.id; })).slice(0, 20);
        }
        save(); closeSheet(); toast('Toegevoegd'); break;
      case 'plog': var ps = planSlots(day)[+b.dataset.i]; if (ps && !planLive(ps, day)) { D = getDay(day, true); var pe = planEntry(ps, day); D.e.push(pe); ps.done = pe.id; save(); renderDay(); toast('Gelogd'); } break;
      case 'plogall': D = getDay(day, true); planSlots(day).forEach(function (s2) { if (!planLive(s2, day)) { var e2 = planEntry(s2, day); D.e.push(e2); s2.done = e2.id; } }); save(); renderDay(); toast('Alles gelogd'); break;
      case 'plan': planSheet(); break;
      case 'plgo': planGo($('pj').value); break;
      case 'plfile': $('pjfi').click(); break;
      case 'plclip':
        if (!navigator.clipboard || !navigator.clipboard.readText) { toast('Plakken kan hier niet: plak zelf in het vak'); break; }
        navigator.clipboard.readText().then(function (t) { if (!t) { toast('Het klembord is leeg'); return; } $('pj').value = t; planGo(t); }, function () { toast('Plakken niet toegestaan: plak zelf in het vak'); }); break;
      case 'plclear': if (confirm('Het weekmenu wissen? Gelogde producten blijven staan.')) { S.plan = null; save(); closeSheet(); } break;
      case 'chk': checkSheet(); break;
      case 'chkpick': chkQ = b.dataset.n; checkSheet(b.dataset.n); break;
      case 'chkunk': var cn = fixMicros(b.dataset.n, null); toast('Onbekend gemaakt op ' + cn + ' plaatsen'); checkSheet(); break;
      case 'chkuse': var cf = chkRes[+b.dataset.i]; if (cf) { var cn2 = fixMicros(b.dataset.n, cf.p); toast('Vervangen op ' + cn2 + ' plaatsen'); checkSheet(); } break;
      case 'amtrep': repSheet(); break;
      case 'repday': var wv = +b.dataset.v, wi = repWd.indexOf(wv); if (wi >= 0) repWd.splice(wi, 1); else repWd.push(wv); b.classList.toggle('on'); break;
      case 'repsave':
        if (!repWd.length) { toast('Kies minstens één dag'); break; }
        var re = amountCtx.entry, rid = uid(); D = getDay(day, true); D.ra = D.ra || []; D.ra.push(rid); re.rep = rid;
        S.rep.push({ id: rid, meal: re.meal, name: re.name, g: re.g, portion: re.portion, unit: re.unit, supp: re.supp, each: re.each, src: re.src, p: JSON.parse(JSON.stringify(re.p)), wd: repWd.slice(), from: day });
        save(); closeSheet(); toast('Wordt herhaald'); renderDay(); break;
      case 'repdel': S.rep = S.rep.filter(function (r) { return r.id !== b.dataset.v; }); save(); renderMore(); toast('Gestopt'); break;
      case 'amtdel': D = getDay(day, true); D.e = D.e.filter(function (e) { return e !== amountCtx.entry; }); save(); closeSheet(); break;
      case 'edit': var en = getDay(day).e.filter(function (e) { return e.id === b.dataset.id; })[0]; if (en) amountSheet(null, en); break;
      case 'online': var qq = $('q').value.trim(); if (!qq) { toast('Typ eerst een zoekterm'); break; } offSearch(qq); break;
      case 'scan': scanSheet(); break;
      case 'codego': var c = $('codein').value.replace(/\D/g, ''); if (c.length < 8) { toast('Een barcode heeft 8 tot 13 cijfers'); break; } stopScan(); offLookup(c); break;
      case 'quick': quickSheet(); break;
      case 'quicksave':
        D = getDay(day, true);
        D.e.push({ id: uid(), meal: curMeal, name: $('qn').value || 'Snel toegevoegd', g: 100, src: 'snel', p: { kcal: num($('qk').value), prot: num($('qp').value), carb: num($('qc').value), fat: num($('qf').value) } });
        save(); closeSheet(); break;
      case 'newsupp': suppForm(null); break;
      case 'fixsupp': suppForm(S.foods.filter(function (x) { return x.id === b.dataset.id; })[0]); break;
      case 'fixfood': foodForm(S.foods.filter(function (x) { return x.id === b.dataset.id; })[0]); break;
      case 'suppsave': saveSupp(b.dataset.id); break;
      case 'newfood': afterFood = null; foodForm(null); break;
      case 'editfood': var ef = S.foods.filter(function (x) { return x.id === b.dataset.id; })[0]; if (ef && ef.r) { rec = null; recipeSheet(ef); } else if (ef && ef.supp) suppForm(ef); else foodForm(ef); break;
      case 'foodsave': saveFood(b.dataset.id); break;
      case 'fooddel': if (confirm('Dit product verwijderen? Het dagboek blijft zoals het was.')) { S.foods = S.foods.filter(function (x) { return x.id !== b.dataset.id; }); save(); closeSheet(); } break;
      case 'newrecipe': rec = null; recipeSheet(null); break;
      case 'recadd': keepRec(); recPicker(); break;
      case 'recdel': keepRec(); rec.items.splice(+b.dataset.i, 1); recipeSheet(); break;
      case 'recpick':
        var rf = findFood(b.dataset.id); var gg = num(prompt('Hoeveel gram ' + rf.name + '?', rf.portion || 100)); if (gg > 0) rec.items.push({ name: rf.name, g: gg, p: rf.p }); recipeSheet(); break;
      case 'reccancel': rec = null; closeSheet(); break;
      case 'recsave':
        keepRec(); if (!rec.name.trim()) { toast('Geef het recept een naam'); break; } if (!rec.items.length) { toast('Voeg ingrediënten toe'); break; }
        var t = recTotals(), w = rec.weight || t.g, p = {};
        NUT.forEach(function (n) { p[n.k] = t[n.k] / w * 100; });
        var food = rec.id ? S.foods.filter(function (x) { return x.id === rec.id; })[0] : null;
        if (!food) { food = { id: uid() }; S.foods.push(food); }
        food.name = rec.name.trim(); food.p = p; food.portion = Math.round(w / rec.portions); food.r = { portions: rec.portions, items: rec.items };
        rec = null; save(); toast('Recept opgeslagen'); closeSheet(); break;
      case 'targets': targetsSheet(); break;
      case 'targetsave': NUT.forEach(function (n) { S.targets[n.k] = num($('t_' + n.k).value); }); save(); closeSheet(); break;
      case 'calc': calcSheet(); break;
      case 'calcsave': calcSave(); break;
      case 'measure': measureSheet(); break;
      case 'measavesave':
        var md = $('md').value, mw = num($('mw').value), mt = num($('mt').value);
        var mn = num($('mn').value); if (mw > 0) { S.weights[md] = mw; S.wfast[md] = $('mf').value; } if (mt > 0) S.waist[md] = mt; if (mn > 0) S.navel[md] = mn; save(); closeSheet(); break;
      case 'fast': S.fast = { start: Date.now(), goal: +b.dataset.v }; save(); renderMore(); break;
      case 'fastend': S.fast = null; save(); renderMore(); break;
      case 'export': download('bordje-backup-' + ymd(new Date()) + '.json', JSON.stringify(S), 'application/json'); break;
      case 'csv': csv(); break;
      case 'import':
        var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
        inp.onchange = function () {
          var file = inp.files[0]; if (!file) return;
          var rd = new FileReader();
          rd.onload = function () {
            try { var d = JSON.parse(rd.result); if (!d.log || !d.targets) throw 0; if (!confirm('Dit vervangt alles in de app door de back-up. Doorgaan?')) return; S = d; save(); S = load(); toast('Back-up teruggezet'); render(); }
            catch (e) { toast('Dit is geen geldige back-up'); }
          };
          rd.readAsText(file);
        };
        inp.click(); break;
    }
  });
  function recPicker() {
    openSheet(head('Ingrediënt kiezen') + '<input id="q" type="search" placeholder="Zoek een product" autocomplete="off"><div id="results" style="margin-top:10px"></div>', true);
    $('q').oninput = rpResults; rpResults();
    $('q').focus();
  }
  function rpResults() {
    var q = $('q').value.trim(), list = q ? search(q) : S.recent.map(findFood).filter(Boolean);
    $('results').innerHTML = list.map(function (f) { return '<button class="hit" data-a="recpick" data-id="' + f.id + '"><b>' + esc(f.name) + '</b><small>' + fmt(f.p.kcal) + ' kcal per 100 g</small></button>'; }).join('') || '<div class="muted">Typ om te zoeken.</div>';
  }
  sheet.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'fu') fsum();
    if (cp && t.id === 'cpf' && t.value) { cp.from = t.value; cp.sel = null; copySheet(); }
    if (cp && t.id === 'cpt' && t.value) { cp.to = t.value; copySheet(); }
    if (cp && t.id === 'cpm') { cp.tomeal = t.value; }
    if (cp && t.dataset && t.dataset.cp) { cp.sel[t.dataset.cp] = t.checked; var n = Object.keys(cp.sel).filter(function (k) { return cp.sel[k]; }).length, g = sheet.querySelector('[data-a=cpgo]'); if (g) { g.disabled = !n; g.textContent = n ? n + ' ' + (n === 1 ? 'product' : 'producten') + ' kopiëren naar ' + dayName(cp.to).toLowerCase() : 'Kies eerst iets'; } }
  });
  sheet.addEventListener('input', function (e) {
    if (/^impg\d+$/.test(e.target.id) && imp) { var ri = +e.target.dataset.i; imp.rows[ri].g = num(e.target.value); imp.rows[ri].guess = false; $('impk' + ri).textContent = fmt(impKcal(imp.rows[ri])) + ' kcal'; $('imptot').textContent = fmt(imp.rows.reduce(function (a, r) { return a + impKcal(r); }, 0)); }
    if (/^(n_|fp$|fq$)/.test(e.target.id)) fsum();
    if ((e.target.id === 'tt' || e.target.id === 'tm') && !trTouched) $('tk').value = estKcal($('tt').value, num($('tm').value));
    if (e.target.id === 'tk') trTouched = true;
    if (e.target.id === 'q' && $('results') && !e.target.oninput) results(); if (e.target.id === 'amt') amtPreview(); if (e.target.id === 'amp' && amountCtx && amountCtx.por) { $('amt').value = r(num(e.target.value) * amountCtx.por, 1); amtPreview(true); } });

  /* start */
  setTimeout(loadNevo, 300); setTimeout(loadUsda, 900);
  var hadSW = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      reg.update().catch(function () {});
      document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); });
    }).catch(function () {});
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadSW && !window.__reloaded) { window.__reloaded = true; location.reload(); } });
  }
  document.title = 'Bordje';
  (function () { var h = document.getElementById('title'); if (h) h.innerHTML = 'Bordje <small style="font-size:12px;font-weight:600;opacity:.7;margin-left:6px">v' + VER + '</small>'; })();
  render();
  if (!S.profile && !Object.keys(S.log).length) { setTimeout(calcSheet, 300); }
})();
