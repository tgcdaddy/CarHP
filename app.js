/* Car Service Log — offline PWA. All data is stored locally in IndexedDB (prefix carmaint_). */
'use strict';
var APP_VERSION = '0.5.0';
var PREFIX = 'carmaint_';
var CATS = ['oil', 'engine', 'transmission', 'brakes', 'suspension', 'electrical', 'battery', 'ac', 'cooling', 'tires', 'body', 'glass', 'license', 'other'];
var TYPES = ['periodic', 'repair', 'accident', 'inspection', 'other'];
var TYPE_ICON = { periodic: '🛠️', repair: '⚠️', accident: '💥', inspection: '🔍', other: '📄' };
var CAT_ICON = { oil: '🛢️', engine: '⚙️', transmission: '🔩', brakes: '🛑', suspension: '🚙', electrical: '⚡', battery: '🔋', ac: '❄️', cooling: '🌡️', tires: '🛞', body: '🎨', glass: '🪟', license: '📋', other: '📄' };

/* ---------- settings ---------- */
var settings = loadSettings();
function loadSettings() {
  var s = {};
  try { s = JSON.parse(localStorage.getItem(PREFIX + 'settings') || '{}'); } catch (e) {}
  if (!s.lang) {
    var nl = (navigator.language || 'ar').slice(0, 2);
    s.lang = LANGS[nl] ? nl : 'ar';
  }
  if (!s.currency) s.currency = s.lang === 'ar' ? 'ج.م' : 'EGP';
  if (!s.alertDays) s.alertDays = 30;
  if (!s.theme) s.theme = 'dark';
  return s;
}
function saveSettings() { try { localStorage.setItem(PREFIX + 'settings', JSON.stringify(settings)); } catch (e) {} }

function t(key, vars) {
  var d = I18N[settings.lang] || I18N.en;
  var s = d[key] != null ? d[key] : (I18N.en[key] != null ? I18N.en[key] : key);
  if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
  return s;
}
function loc() { return LANGS[settings.lang].locale; }

/* ---------- helpers ---------- */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function $(id) { return document.getElementById(id); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; }
function fmtN(n) { return Math.round(n).toLocaleString(loc()); }
function money(n) { return fmtN(n) + ' ' + settings.currency; }
function shortMoney(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'k';
  return String(Math.round(n));
}
function todayStr() { var d = new Date(); return ymd(d); }
function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function parseD(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2] || 1); }
function addMonths(s, m) { var d = parseD(s); var day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + m); var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return ymd(d); }
function daysBetween(a, b) { return Math.round((parseD(b) - parseD(a)) / 86400000); }
function fmtDate(s) { if (!s) return ''; return parseD(s).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }); }
function monthName(m, style) { return new Date(2020, m, 1).toLocaleDateString(loc(), { month: style || 'long' }); }
function norm(s) { return String(s || '').trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' '); }
function toast(msg) { var el = $('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200); }
function recTotal(r) {
  var p = (r.parts || []).reduce(function (a, x) { return a + num(x.cost) * (num(x.qty) || 1); }, 0);
  return p + num(r.laborCost) + num(r.otherCost);
}

// A visit can have several categories (older visits stored one in r.category)
function recCats(r) { var c = (r.categories && r.categories.length) ? r.categories : [r.category || 'other']; return c.filter(function (x) { return CATS.indexOf(x) >= 0; }).length ? c : ['other']; }
function catLabel(r) { return recCats(r).map(function (c) { return t('cat_' + c); }).join(' + '); }
function catIcons(r) { return recCats(r).map(function (c) { return CAT_ICON[c]; }).join(''); }
// Cost per category: a part counts for its own category; labor, other costs and untagged parts are split evenly
function catCosts(r) {
  var cs = recCats(r), out = {}, shared = num(r.laborCost) + num(r.otherCost);
  cs.forEach(function (c) { out[c] = 0; });
  (r.parts || []).forEach(function (p) {
    var v = num(p.cost) * (num(p.qty) || 1);
    if (p.cat && out[p.cat] != null) out[p.cat] += v; else shared += v;
  });
  cs.forEach(function (c) { out[c] += shared / cs.length; });
  return out;
}

/* ---------- storage (IndexedDB) ---------- */
var db;
var state = { cars: [], records: [], tab: 'home', calMonth: null, calSel: null, histType: 'all', histQ: '', repYear: new Date().getFullYear() };
function openDB() {
  return new Promise(function (res, rej) {
    var rq = indexedDB.open(PREFIX + 'db', 1);
    rq.onupgradeneeded = function () {
      var d = rq.result;
      if (!d.objectStoreNames.contains('cars')) d.createObjectStore('cars', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('records')) d.createObjectStore('records', { keyPath: 'id' });
    };
    rq.onsuccess = function () { res(rq.result); };
    rq.onerror = function () { rej(rq.error); };
  });
}
function getAll(store) {
  return new Promise(function (res, rej) {
    var rq = db.transaction(store).objectStore(store).getAll();
    rq.onsuccess = function () { res(rq.result || []); }; rq.onerror = function () { rej(rq.error); };
  });
}
function put(store, obj) {
  return new Promise(function (res, rej) {
    var tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(obj);
    tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); };
  });
}
function del(store, id) {
  return new Promise(function (res, rej) {
    var tx = db.transaction(store, 'readwrite'); tx.objectStore(store).delete(id);
    tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); };
  });
}
function clearStore(store) {
  return new Promise(function (res, rej) {
    var tx = db.transaction(store, 'readwrite'); tx.objectStore(store).clear();
    tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); };
  });
}

function car() { return state.cars.find(function (c) { return c.id === settings.activeCarId; }) || state.cars[0]; }
function carRecords(c) {
  c = c || car(); if (!c) return [];
  return state.records.filter(function (r) { return r.carId === c.id; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.km || 0) - (a.km || 0); });
}

/* ---------- domain logic ---------- */
function warranties(c) {
  var recs = carRecords(c), out = [], seen = {};
  // newest first: a newer replacement of the same part supersedes the older warranty
  recs.forEach(function (r) {
    (r.parts || []).forEach(function (p) {
      var key = norm(p.name); if (!key) return;
      if (seen[key]) return;
      var wm = num(p.warrantyMonths), wk = num(p.warrantyKm);
      if (!wm && !wk) return;
      seen[key] = 1;
      var w = { part: p.name, record: r, cost: num(p.cost) };
      if (wm) { w.expDate = addMonths(r.date, wm); w.daysLeft = daysBetween(todayStr(), w.expDate); }
      if (wk && r.km) { w.expKm = num(r.km) + wk; w.kmLeft = w.expKm - num(c.currentKm); }
      var expired = (w.daysLeft != null && w.daysLeft < 0) || (w.kmLeft != null && w.kmLeft < 0);
      var soon = (w.daysLeft != null && w.daysLeft <= settings.alertDays) || (w.kmLeft != null && w.kmLeft <= 1000);
      w.status = expired ? 'expired' : soon ? 'soon' : 'active';
      out.push(w);
    });
  });
  return out.sort(function (a, b) { return (a.expDate || '9') < (b.expDate || '9') ? -1 : 1; });
}
function dueServices(c) {
  var recs = carRecords(c), seen = {}, out = [];
  recs.forEach(function (r) {
    var key = recCats(r).slice().sort().join(',') + '|' + norm(r.title);
    if (seen[key]) return; seen[key] = 1;
    if (!r.nextDate && !r.nextKm) return;
    var d = { record: r, title: r.title || catLabel(r) };
    if (r.nextDate) d.daysLeft = daysBetween(todayStr(), r.nextDate);
    if (r.nextKm && c.currentKm) d.kmLeft = num(r.nextKm) - num(c.currentKm);
    var over = (d.daysLeft != null && d.daysLeft < 0) || (d.kmLeft != null && d.kmLeft < 0);
    var soon = (d.daysLeft != null && d.daysLeft <= settings.alertDays) || (d.kmLeft != null && d.kmLeft <= 1000);
    d.status = over ? 'overdue' : soon ? 'soon' : 'ok';
    out.push(d);
  });
  return out;
}
function recurringFaults(c) {
  var groups = {};
  carRecords(c).forEach(function (r) {
    if (r.type !== 'repair') return;
    recCats(r).forEach(function (c) { (groups[c] = groups[c] || []).push(r); });
  });
  return Object.keys(groups).filter(function (k) { return groups[k].length >= 2; }).map(function (k) {
    var rs = groups[k].slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var gaps = []; for (var i = 1; i < rs.length; i++) gaps.push(daysBetween(rs[i - 1].date, rs[i].date));
    var avg = gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length;
    return { cat: k, records: rs, count: rs.length, avgDays: Math.round(avg), fast: gaps.some(function (g) { return g < 90; }), cost: rs.reduce(function (a, r) { return a + (catCosts(r)[k] || 0); }, 0) };
  }).sort(function (a, b) { return b.count - a.count; });
}
function alertsFor(c) {
  var out = [];
  dueServices(c).forEach(function (d) {
    if (d.status === 'ok') return;
    var lvl = d.status === 'overdue' ? 'bad' : 'warn', msg;
    if (d.daysLeft != null && d.daysLeft < 0) msg = t('serviceOverdue', { title: d.title, n: -d.daysLeft });
    else if (d.kmLeft != null && d.kmLeft < 0) msg = t('serviceKmOverdue', { title: d.title, n: fmtN(-d.kmLeft) });
    else if (d.daysLeft === 0) msg = t('serviceToday', { title: d.title });
    else if (d.daysLeft != null && d.daysLeft <= settings.alertDays) msg = t('serviceSoon', { title: d.title, n: d.daysLeft });
    else msg = t('serviceKmSoon', { title: d.title, n: fmtN(d.kmLeft) });
    out.push({ lvl: lvl, icon: '🛠️', msg: msg, rec: d.record.id });
  });
  warranties(c).forEach(function (w) {
    if (w.status === 'active') return;
    var msg;
    if (w.status === 'expired') {
      if (w.daysLeft != null && w.daysLeft < 0) { if (w.daysLeft < -60) return; msg = t('warrantyExpired', { part: w.part, n: -w.daysLeft }); }
      else msg = t('warrantyKmExpired', { part: w.part });
    } else if (w.daysLeft != null && w.daysLeft <= settings.alertDays) msg = t('warrantySoon', { part: w.part, n: w.daysLeft });
    else msg = t('warrantyKmSoon', { part: w.part, n: fmtN(w.kmLeft) });
    out.push({ lvl: w.status === 'expired' ? 'bad' : 'warn', icon: '🛡️', msg: msg, rec: w.record.id });
  });
  recurringFaults(c).forEach(function (g) {
    if (!g.fast && g.count < 3) return;
    out.push({ lvl: 'info', icon: '🔁', msg: t('recurringAlert', { cat: t('cat_' + g.cat), n: g.count }), goto: 'recurring' });
  });
  var order = { bad: 0, warn: 1, info: 2 };
  return out.sort(function (a, b) { return order[a.lvl] - order[b.lvl]; });
}
function healthScore(c) {
  var s = 100;
  dueServices(c).forEach(function (d) { if (d.status === 'overdue') s -= 15; else if (d.status === 'soon') s -= 5; });
  recurringFaults(c).forEach(function (g) { s -= g.fast ? 12 : 6; });
  var since = ymd(new Date(new Date().setFullYear(new Date().getFullYear() - 1)));
  s -= Math.min(30, carRecords(c).filter(function (r) { return (r.type === 'repair' || r.type === 'accident') && r.date >= since; }).length * 6);
  return Math.max(0, Math.min(100, s));
}
function carAge(c, atYear) { if (!c || !c.year) return null; return (atYear || new Date().getFullYear()) - num(c.year); }

/* ---------- rendering ---------- */
function applyLang() {
  var L = LANGS[settings.lang];
  document.documentElement.lang = settings.lang;
  document.documentElement.dir = L.dir;
  document.title = t('appName');
  applyTheme();
}
var darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme() {
  var th = settings.theme === 'auto' ? (darkMQ && darkMQ.matches ? 'dark' : 'light') : settings.theme;
  document.documentElement.setAttribute('data-theme', th);
  var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = th === 'light' ? '#ffffff' : '#0b0e14';
}
applyTheme();
if (darkMQ && darkMQ.addEventListener) darkMQ.addEventListener('change', function () { if (settings.theme === 'auto') applyTheme(); });
function renderTabs() {
  var tabs = [['home', '🏠'], ['history', '📜'], ['calendar', '📅'], ['reports', '📊'], ['settings', '⚙️']];
  $('tabs').innerHTML = tabs.map(function (x) {
    return '<button data-tab="' + x[0] + '" class="' + (state.tab === x[0] ? 'on' : '') + '"><span class="ic">' + x[1] + '</span>' + esc(t('nav_' + x[0])) + '</button>';
  }).join('');
}
function renderHeader() {
  var c = car();
  $('hdTitle').textContent = t('appName');
  var sel = $('carSel');
  sel.style.display = state.cars.length ? '' : 'none';
  sel.innerHTML = state.cars.map(function (x) { return '<option value="' + x.id + '"' + (c && x.id === c.id ? ' selected' : '') + '>🚗 ' + esc(x.name || (x.make + ' ' + x.model)) + '</option>'; }).join('');
}
function render() {
  applyLang(); renderHeader(); renderTabs();
  $('fab').style.display = (state.cars.length && state.tab !== 'settings') ? '' : 'none';
  var m = $('main');
  if (!state.cars.length && state.tab !== 'settings') { m.innerHTML = viewWelcome(); return; }
  m.innerHTML = ({ home: viewHome, history: viewHistory, calendar: viewCalendar, reports: viewReports, settings: viewSettings }[state.tab])();
  window.scrollTo(0, 0);
}

function viewWelcome() {
  return '<div class="card empty"><div class="big">🚗</div><h2 style="justify-content:center">' + t('welcomeTitle') + '</h2><p class="muted">' + t('welcomeText') + '</p>' +
    '<button class="btn block" data-act="addCar">' + t('addCar') + '</button><div style="height:8px"></div>' +
    '<button class="btn ghost block" data-act="demo">' + t('tryDemo') + '</button></div>';
}

function recItem(r) {
  var badges = '';
  if ((r.parts || []).some(function (p) { return num(p.warrantyMonths) || num(p.warrantyKm); })) badges += '<span class="badge">🛡️</span>';
  if ((r.photos || []).length) badges += '<span class="badge">📷 ' + r.photos.length + '</span>';
  return '<li class="item" data-rec="' + r.id + '"><div class="ico ' + r.type + '">' + (CAT_ICON[recCats(r)[0]] || TYPE_ICON[r.type]) + '</div>' +
    '<div class="body"><div class="t">' + esc(r.title || catLabel(r)) + badges + '</div>' +
    '<div class="s">' + (recCats(r).length > 1 || r.title ? esc(catLabel(r)) + ' · ' : '') + fmtDate(r.date) + (r.km ? ' · <span class="num">' + fmtN(r.km) + '</span> km' : '') + ' · ' + esc(t('type_' + r.type)) + '</div></div>' +
    '<div class="amt num">' + fmtN(recTotal(r)) + '</div></li>';
}

function viewHome() {
  var c = car(), recs = carRecords(c);
  var total = recs.reduce(function (a, r) { return a + recTotal(r); }, 0);
  var since = ymd(new Date(new Date().setFullYear(new Date().getFullYear() - 1)));
  var last12 = recs.filter(function (r) { return r.date >= since; }).reduce(function (a, r) { return a + recTotal(r); }, 0);
  var kmDriven = num(c.currentKm) - num(c.purchaseKm);
  var perKm = kmDriven > 0 ? total / kmDriven : null;
  var age = carAge(c);
  var hs = healthScore(c), col = hs >= 75 ? 'var(--good)' : hs >= 45 ? 'var(--warn)' : 'var(--bad)';
  var arcLen = 2 * Math.PI * 50 * 0.75, kmNow = num(c.currentKm), lvl = Math.floor(kmNow / 10000) + 1, xp = (kmNow % 10000) / 100;
  var h = '<div class="card"><h2>🚗 ' + esc(c.name || '') + '<button class="btn ghost sm" data-act="editCar">' + t('edit') + '</button></h2><div class="hud">' +
    '<div class="gauge"><svg viewBox="0 0 120 120"><circle class="trk" cx="60" cy="60" r="50" stroke-dasharray="' + arcLen + ' 999"/>' +
    '<circle class="val" cx="60" cy="60" r="50" style="stroke:' + col + ';color:' + col + '" stroke-dasharray="' + (arcLen * hs / 100) + ' 999"/></svg>' +
    '<div class="lbl"><b>' + hs + '</b><span>' + t('health') + '</span></div></div>' +
    '<div style="flex:1;min-width:0"><div class="muted">' + esc([c.make, c.model, c.year].filter(Boolean).join(' · ')) + (c.plate ? ' · ' + esc(c.plate) : '') + '</div>' +
    '<div class="muted">' + (age != null ? t('carAge') + ': ' + age + ' ' + t('years') : '') + '</div>' +
    '<span class="lvl">LVL ' + lvl + '</span> <span class="muted small num">' + fmtN(kmNow) + ' km</span>' +
    '<div class="xp" title="' + t('nextLevel') + '"><i style="width:' + xp.toFixed(1) + '%"></i></div><div class="muted small">' + t('nextLevel') + ': <span class="num">' + fmtN(10000 - kmNow % 10000) + ' km</span></div></div></div></div>';
  h += '<div class="tiles">' +
    tile(t('totalSpent'), money(total)) + tile(t('last12'), money(last12)) +
    tile(t('visits'), fmtN(recs.length)) + tile(t('perKm'), perKm != null ? perKm.toFixed(2) + ' ' + settings.currency : '—') + '</div>';
  var al = alertsFor(c);
  h += '<div class="card"><h2>🔔 ' + t('alerts') + '</h2>' + (al.length ? al.map(function (a) {
    return '<div class="alert ' + a.lvl + '"' + (a.rec ? ' data-rec="' + a.rec + '"' : '') + (a.goto ? ' data-act="gotoRecurring"' : '') + ' style="cursor:pointer"><span>' + a.icon + '</span><span>' + esc(a.msg) + '</span></div>';
  }).join('') : '<div class="muted">' + t('noAlerts') + '</div>') + '</div>';
  var ws = warranties(c).filter(function (w) { return w.status !== 'expired'; });
  h += '<div class="card"><h2>🛡️ ' + t('activeWarranties') + '</h2>' + (ws.length ? '<ul class="list">' + ws.map(warrantyItem).join('') + '</ul>' : '<div class="muted">' + t('noWarranties') + '</div>') + '</div>';
  h += '<div class="card"><h2>🕘 ' + t('recent') + (recs.length > 5 ? '<button class="btn ghost sm" data-tab="history">' + t('seeAll') + '</button>' : '') + '</h2>' +
    (recs.length ? '<ul class="list">' + recs.slice(0, 5).map(recItem).join('') + '</ul>' : '<div class="muted">' + t('noRecords') + '</div>') + '</div>';
  return h;
}
function tile(l, v) { return '<div class="tile"><div class="l">' + esc(l) + '</div><div class="v">' + esc(v) + '</div></div>'; }
function warrantyItem(w) {
  var cls = w.status === 'expired' ? 'bad' : w.status === 'soon' ? 'warn' : 'good';
  var left = [];
  if (w.daysLeft != null) left.push(w.daysLeft >= 0 ? t('remaining') + ' ' + w.daysLeft + ' ' + t('days') : t('expired'));
  if (w.kmLeft != null) left.push(w.kmLeft >= 0 ? t('remaining') + ' ' + fmtN(w.kmLeft) + ' km' : t('expired'));
  return '<li class="item" data-rec="' + w.record.id + '"><div class="ico">🛡️</div><div class="body"><div class="t">' + esc(w.part) + '</div>' +
    '<div class="s">' + (w.expDate ? t('until') + ' ' + fmtDate(w.expDate) : '') + (w.expKm ? ' · <span class="num">' + fmtN(w.expKm) + ' km</span>' : '') + '</div></div>' +
    '<span class="badge ' + cls + '">' + esc(left.join(' · ')) + '</span></li>';
}

function viewHistory() {
  var c = car(), recs = carRecords(c), q = norm(state.histQ);
  var chips = ['all'].concat(TYPES).concat(['recurring']);
  var h = '<input type="search" id="histQ" placeholder="' + esc(t('search')) + '" value="' + esc(state.histQ) + '" style="margin-bottom:8px">' +
    '<div class="chips">' + chips.map(function (x) { return '<button class="chip' + (state.histType === x ? ' on' : '') + '" data-htype="' + x + '">' + esc(x === 'all' ? t('all') : x === 'recurring' ? '🔁 ' + t('recurring') : t('type_' + x)) + '</button>'; }).join('') + '</div>';
  if (state.histType === 'recurring') return h + viewRecurring(c);
  var list = recs.filter(function (r) {
    if (state.histType !== 'all' && r.type !== state.histType) return false;
    if (!q) return true;
    var hay = norm([r.title, r.cause, r.details, r.workshop, r.notes, catLabel(r)].concat((r.parts || []).map(function (p) { return p.name; })).join(' '));
    return hay.indexOf(q) >= 0;
  });
  if (!list.length) return h + '<div class="card muted">' + t('noRecords') + '</div>';
  var groups = [], cur = null;
  list.forEach(function (r) { var k = r.date.slice(0, 7); if (!cur || cur.k !== k) { cur = { k: k, items: [] }; groups.push(cur); } cur.items.push(r); });
  return h + groups.map(function (g) {
    var sum = g.items.reduce(function (a, r) { return a + recTotal(r); }, 0);
    var d = parseD(g.k + '-01');
    return '<div class="card"><h2><span>' + monthName(d.getMonth()) + ' ' + d.getFullYear() + '</span><span class="muted num">' + money(sum) + '</span></h2><ul class="list">' + g.items.map(recItem).join('') + '</ul></div>';
  }).join('');
}
function viewRecurring(c) {
  var gs = recurringFaults(c);
  if (!gs.length) return '<div class="card muted">' + t('noRecurring') + '</div>';
  return gs.map(function (g) {
    return '<div class="card"><h2><span>' + CAT_ICON[g.cat] + ' ' + esc(t('cat_' + g.cat)) + ' <span class="badge ' + (g.fast ? 'bad' : 'warn') + '">' + g.count + ' ' + t('times') + '</span></span><span class="muted num">' + money(g.cost) + '</span></h2>' +
      '<div class="muted small">' + t('avgInterval') + ': ' + g.avgDays + ' ' + t('days') + (g.fast ? ' · ⚡ ' + t('fastRepeat') : '') + '</div>' +
      '<ul class="list">' + g.records.slice().reverse().map(recItem).join('') + '</ul></div>';
  }).join('');
}

function viewCalendar() {
  var c = car(), recs = carRecords(c);
  if (!state.calMonth) state.calMonth = todayStr().slice(0, 7);
  var first = parseD(state.calMonth + '-01'), y = first.getFullYear(), mo = first.getMonth();
  var daysIn = new Date(y, mo + 1, 0).getDate();
  var startDow = (first.getDay() + 1) % 7; // week starts Saturday
  var ev = {};
  function addEv(d, kind, obj) { (ev[d] = ev[d] || []).push({ kind: kind, obj: obj }); }
  recs.forEach(function (r) { if (r.date.slice(0, 7) === state.calMonth) addEv(r.date, (r.type === 'repair' || r.type === 'accident') ? 'repair' : 'periodic', r); });
  warranties(c).forEach(function (w) { if (w.expDate && w.expDate.slice(0, 7) === state.calMonth) addEv(w.expDate, 'warranty', w); });
  dueServices(c).forEach(function (d) { var r = d.record; if (r.nextDate && r.nextDate.slice(0, 7) === state.calMonth) addEv(r.nextDate, 'due', d); });
  var monthSum = recs.filter(function (r) { return r.date.slice(0, 7) === state.calMonth; }).reduce(function (a, r) { return a + recTotal(r); }, 0);
  var dn = [];
  for (var i = 0; i < 7; i++) dn.push(new Date(2022, 0, 1 + i).toLocaleDateString(loc(), { weekday: 'short' })); // 2022-01-01 is Saturday
  var h = '<div class="card"><div class="cal-hd"><button data-cal="-1" aria-label="prev">' + (LANGS[settings.lang].dir === 'rtl' ? '→' : '←') + '</button><div style="text-align:center"><b>' + monthName(mo) + ' ' + y + '</b><div class="muted small">' + t('monthTotal') + ': <span class="num">' + money(monthSum) + '</span></div></div><button data-cal="1" aria-label="next">' + (LANGS[settings.lang].dir === 'rtl' ? '←' : '→') + '</button></div>';
  h += '<div class="cal">' + dn.map(function (d) { return '<div class="dn">' + esc(d) + '</div>'; }).join('');
  for (i = 0; i < startDow; i++) h += '<div class="d out"></div>';
  var today = todayStr();
  for (var d = 1; d <= daysIn; d++) {
    var ds = state.calMonth + '-' + String(d).padStart(2, '0');
    var kinds = {}; (ev[ds] || []).forEach(function (e) { kinds[e.kind] = 1; });
    h += '<div class="d' + (ds === today ? ' today' : '') + (ds === state.calSel ? ' sel' : '') + '" data-day="' + ds + '"><span>' + d + '</span><div class="dots">' + Object.keys(kinds).map(function (k) { return '<i class="dot ' + k + '"></i>'; }).join('') + '</div></div>';
  }
  h += '</div><div class="legend"><span><i class="dot repair"></i>' + t('legend_repair') + '</span><span><i class="dot periodic"></i>' + t('legend_periodic') + '</span><span><i class="dot warranty"></i>' + t('legend_warranty') + '</span><span><i class="dot due"></i>' + t('legend_due') + '</span></div></div>';
  var showDays = state.calSel && state.calSel.slice(0, 7) === state.calMonth ? [state.calSel] : Object.keys(ev).sort();
  var items = '';
  showDays.forEach(function (ds) {
    (ev[ds] || []).forEach(function (e) {
      if (e.kind === 'repair' || e.kind === 'periodic') items += recItem(e.obj);
      else if (e.kind === 'warranty') items += warrantyItem(e.obj);
      else items += '<li class="item" data-rec="' + e.obj.record.id + '"><div class="ico">🗓️</div><div class="body"><div class="t">' + esc(e.obj.title) + '</div><div class="s">' + t('legend_due') + ' · ' + fmtDate(ds) + '</div></div></li>';
    });
  });
  h += '<div class="card">' + (items ? '<ul class="list">' + items + '</ul>' : '<div class="muted">' + t('nothingThisDay') + '</div>') + '</div>';
  return h;
}

/* ---------- charts (inline SVG, single hue) ---------- */
function barChart(data, opts) {
  opts = opts || {};
  var W = 340, H = 190, padT = 14, padB = opts.sub ? 34 : 22, padS = 34;
  var max = Math.max.apply(null, data.map(function (d) { return d.value; }).concat([0]));
  if (max <= 0) return '<div class="muted">' + t('noData') + '</div>';
  var step = niceStep(max / 4), top = Math.ceil(max / step) * step;
  var rtl = LANGS[settings.lang].dir === 'rtl';
  var plotW = W - padS - 6, bw = plotW / data.length, gap = Math.min(6, bw * 0.25);
  var s = '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label || '') + '"><g class="grid">';
  for (var v = 0; v <= top + 1e-9; v += step) {
    var y = padT + (H - padT - padB) * (1 - v / top);
    s += '<line x1="' + (rtl ? 6 : padS) + '" x2="' + (rtl ? W - padS : W - 6) + '" y1="' + y + '" y2="' + y + '"/>';
    s += '<text class="ax" x="' + (rtl ? W - padS + 4 : padS - 4) + '" y="' + (y + 4) + '" text-anchor="' + (rtl ? 'start' : 'end') + '">' + shortMoney(v) + '</text>';
  }
  s += '</g>';
  data.forEach(function (d, i) {
    var idx = rtl ? data.length - 1 - i : i;
    var x0 = (rtl ? 6 : padS) + idx * bw;
    var bh = (H - padT - padB) * (d.value / top), x = x0 + gap / 2, w = bw - gap, yb = H - padB, yt = yb - bh;
    var r = Math.min(4, w / 2, bh);
    var tip = esc(d.tip || (d.label + ': ' + money(d.value)));
    s += '<rect class="hit" x="' + x0 + '" y="' + padT + '" width="' + bw + '" height="' + (H - padT - padB) + '" data-tip="' + tip + '"/>';
    if (bh > 0) s += '<path class="bar' + (d.hi ? ' hi' : '') + '" d="M' + x + ',' + yb + 'V' + (yt + r) + 'Q' + x + ',' + yt + ' ' + (x + r) + ',' + yt + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + yt + ' ' + (x + w) + ',' + (yt + r) + 'V' + yb + 'Z"/>';
    s += '<text class="ax" x="' + (x0 + bw / 2) + '" y="' + (H - padB + 14) + '" text-anchor="middle">' + esc(d.label) + '</text>';
    if (d.sub) s += '<text class="ax" x="' + (x0 + bw / 2) + '" y="' + (H - padB + 27) + '" text-anchor="middle">' + esc(d.sub) + '</text>';
  });
  s += '</svg><div class="tip"></div></div>';
  return s;
}
function niceStep(x) { if (x <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
function hbars(rows) {
  var max = Math.max.apply(null, rows.map(function (r) { return r.value; }).concat([1]));
  return rows.map(function (r) { return '<div class="hbar"><span>' + esc(r.label) + '</span><div class="track"><div class="fill" style="width:' + (r.value / max * 100).toFixed(1) + '%"></div></div><span class="val">' + fmtN(r.value) + '</span></div>'; }).join('');
}

function yearlySeries(c) {
  var recs = carRecords(c); if (!recs.length) return [];
  var y0 = Math.min.apply(null, recs.map(function (r) { return +r.date.slice(0, 4); }));
  var y1 = new Date().getFullYear(), out = [];
  for (var y = y0; y <= y1; y++) {
    var rs = recs.filter(function (r) { return +r.date.slice(0, 4) === y; });
    var kms = rs.map(function (r) { return num(r.km); }).filter(Boolean);
    out.push({ year: y, value: rs.reduce(function (a, r) { return a + recTotal(r); }, 0), age: carAge(c, y), kmMin: kms.length ? Math.min.apply(null, kms) : 0, kmMax: kms.length ? Math.max.apply(null, kms) : 0 });
  }
  // approximate km driven per year from odometer readings of consecutive years
  for (var i = 0; i < out.length; i++) { var prev = i ? out[i - 1].kmMax : 0; out[i].kmDriven = out[i].kmMax && prev ? out[i].kmMax - prev : 0; }
  return out;
}

function decisionHtml(c) {
  var recs = carRecords(c);
  var since = ymd(new Date(new Date().setFullYear(new Date().getFullYear() - 1)));
  var last12 = recs.filter(function (r) { return r.date >= since; }).reduce(function (a, r) { return a + recTotal(r); }, 0);
  var h = '';
  var ys = yearlySeries(c), cy = new Date().getFullYear();
  function sumY(a, b) { return ys.filter(function (x) { return x.year >= a && x.year <= b; }).reduce(function (s, x) { return s + x.value; }, 0); }
  var recent = sumY(cy - 1, cy), before = sumY(cy - 3, cy - 2), trend = null;
  if (before > 0) trend = (recent - before) / before * 100;
  var verdict = null;
  if (num(c.marketValue) > 0) {
    var pct = last12 / num(c.marketValue) * 100;
    h += '<p>' + t('decisionRatio', { pct: pct.toFixed(1) }) + '</p>';
    verdict = pct > 25 ? 'Sell' : (pct > 10 || (trend != null && trend > 50)) ? 'Watch' : 'Keep';
  } else h += '<p class="muted">' + t('decisionNoValue') + ' <button class="btn ghost sm" data-act="editCar">' + t('edit') + '</button></p>';
  if (trend != null) h += '<p>' + t('decisionTrend', { dir: trend >= 0 ? t('trendUp') : t('trendDown'), pct: Math.abs(trend).toFixed(0) }) + '</p>';
  if (verdict) h = '<div class="verdict">' + t('verdict' + verdict) + '</div>' + h;
  return h + '<p class="muted small">' + t('decisionNote') + '</p>';
}

function viewReports() {
  var c = car(), recs = carRecords(c), Y = state.repYear;
  var years = {}; recs.forEach(function (r) { years[r.date.slice(0, 4)] = 1; }); years[new Date().getFullYear()] = 1;
  var yl = Object.keys(years).sort().reverse();
  var yr = recs.filter(function (r) { return +r.date.slice(0, 4) === Y; });
  var months = []; for (var m = 0; m < 12; m++) months.push(0);
  yr.forEach(function (r) { months[+r.date.slice(5, 7) - 1] += recTotal(r); });
  var total = months.reduce(function (a, b) { return a + b; }, 0);
  var monthsElapsed = Y === new Date().getFullYear() ? new Date().getMonth() + 1 : 12;
  var hiM = months.indexOf(Math.max.apply(null, months));
  var h = '<div class="card noprint"><div class="row"><select id="repYear">' + yl.map(function (y) { return '<option' + (+y === Y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
    '<button class="btn ghost" data-act="share">📤 ' + (settings.lang === 'ar' ? 'مشاركة' : 'Share') + '</button></div></div>';
  h += '<div class="tiles">' + tile(t('total') + ' ' + Y, money(total)) + tile(t('avgMonthly'), money(total / monthsElapsed)) +
    tile(t('highestMonth'), total ? monthName(hiM) : '—') + tile(t('visits'), fmtN(yr.length)) + '</div>';
  h += '<div class="card"><h2>' + t('monthlyCost') + ' ' + Y + '</h2>' + barChart(months.map(function (v, i) { return { label: monthName(i, 'narrow'), value: v, tip: monthName(i) + ': ' + money(v) }; }), { label: t('monthlyCost') }) +
    '<details><summary>' + t('monthTable') + '</summary><table class="t">' + months.map(function (v, i) { return '<tr><td>' + monthName(i) + '</td><td class="n">' + money(v) + '</td></tr>'; }).join('') + '</table></details></div>';
  var byCat = {}; yr.forEach(function (r) { var cc = catCosts(r); Object.keys(cc).forEach(function (k) { byCat[k] = (byCat[k] || 0) + cc[k]; }); });
  var catRows = Object.keys(byCat).map(function (k) { return { label: t('cat_' + k), value: byCat[k] }; }).sort(function (a, b) { return b.value - a.value; });
  h += '<div class="card"><h2>' + t('byCategory') + '</h2>' + (catRows.length ? hbars(catRows) : '<div class="muted">' + t('noData') + '</div>') + '</div>';
  var byType = {}; yr.forEach(function (r) { byType[r.type] = (byType[r.type] || 0) + recTotal(r); });
  var typeRows = Object.keys(byType).map(function (k) { return { label: t('type_' + k), value: byType[k] }; }).sort(function (a, b) { return b.value - a.value; });
  h += '<div class="card"><h2>' + t('byType') + '</h2>' + (typeRows.length ? hbars(typeRows) : '<div class="muted">' + t('noData') + '</div>') + '</div>';
  var ys = yearlySeries(c);
  h += '<div class="card"><h2>' + t('yearlyCost') + '</h2>' + barChart(ys.map(function (x) {
    return { label: String(x.year), sub: x.age != null ? x.age + t('yearsShort') : '', value: x.value, hi: x.year === Y, tip: x.year + (x.age != null ? ' (' + t('carAge') + ' ' + x.age + ')' : '') + ': ' + money(x.value) };
  }), { sub: true, label: t('yearlyCost') });
  var kmRows = ys.filter(function (x) { return x.kmDriven > 0; });
  if (kmRows.length) h += '<details open><summary>' + t('costPer1000') + '</summary><table class="t">' + kmRows.map(function (x) { return '<tr><td>' + x.year + '</td><td class="n">' + money(x.value / x.kmDriven * 1000) + '</td></tr>'; }).join('') + '</table></details>';
  h += '</div>';
  h += '<div class="card"><h2>🤔 ' + t('decision') + '</h2>' + decisionHtml(c) + '</div>';
  h += '<button class="btn ghost block noprint" data-act="print">' + t('print') + '</button>';
  return h;
}

function viewSettings() {
  var h = '<div class="card"><h2>🌐 ' + t('language') + '</h2><div class="seg">' + Object.keys(LANGS).map(function (k) { return '<button data-lang="' + k + '" class="' + (settings.lang === k ? 'on' : '') + '">' + LANGS[k].name + '</button>'; }).join('') + '</div>' +
    '<div class="muted small">' + t('theme') + '</div><div class="seg">' + ['dark', 'light', 'auto'].map(function (k) { return '<button data-theme-set="' + k + '" class="' + (settings.theme === k ? 'on' : '') + '">' + t('theme_' + k) + '</button>'; }).join('') + '</div>' +
    '<label class="f"><span>' + t('currency') + '</span><input type="text" id="setCur" value="' + esc(settings.currency) + '"></label>' +
    '<label class="f"><span>' + t('alertDays') + '</span><input type="number" inputmode="numeric" id="setDays" value="' + settings.alertDays + '"></label></div>';
  h += '<div class="card"><h2>🚗 ' + t('cars') + '<button class="btn ghost sm" data-act="addCar">＋ ' + t('addCar') + '</button></h2><ul class="list">' +
    state.cars.map(function (c) { return '<li class="item" data-editcar="' + c.id + '"><div class="ico">🚗</div><div class="body"><div class="t">' + esc(c.name) + '</div><div class="s">' + esc([c.make, c.model, c.year].filter(Boolean).join(' · ')) + '</div></div><span class="badge">' + t('edit') + '</span></li>'; }).join('') + '</ul></div>';
  h += '<div class="card"><h2>💾 ' + t('backup') + '</h2><p class="muted small">' + t('backupHint') + '</p>' +
    '<button class="btn ghost block" data-act="export">' + t('exportData') + '</button><div style="height:8px"></div>' +
    '<button class="btn ghost block" data-act="import">' + t('importData') + '</button></div>';
  h += '<div class="card">' + (deferredInstall ? '<button class="btn block" data-act="install">' + t('install') + '</button><div style="height:8px"></div>' : '') +
    '<button class="btn block" data-act="features">' + t('featuresBtn') + '</button><div style="height:8px"></div>' +
    '<button class="btn ghost block" data-act="about">ℹ️ ' + t('about') + '</button><div style="height:8px"></div>' +
    '<button class="btn danger block" data-act="wipe">' + t('deleteAll') + '</button><p class="muted small" style="text-align:center">' + t('version') + ' ' + APP_VERSION + ' · ' + t('offlineReady') + '</p></div>';
  return h;
}

/* ---------- sheets (bottom panels) ---------- */
var sheetOpen = false;
function openSheet(title, html, onReady) {
  $('pane').oninput = null;
  $('pane').innerHTML = '<div class="hd"><h3>' + esc(title) + '</h3><button data-act="closeSheet" aria-label="close">✕</button></div>' + html;
  $('sheet').classList.add('open'); $('pane').scrollTop = 0; document.body.classList.add('lock');
  if (!sheetOpen) { sheetOpen = true; try { history.pushState({ sheet: 1 }, ''); } catch (e) {} }
  if (onReady) onReady();
}
function closeSheet(fromPop) {
  if (!sheetOpen) return;
  sheetOpen = false; $('sheet').classList.remove('open'); $('pane').innerHTML = ''; document.body.classList.remove('lock');
  if (!fromPop) { try { history.back(); } catch (e) {} }
}
window.addEventListener('popstate', function () { if ($('aboutModal').classList.contains('open')) { $('aboutModal').classList.remove('open'); return; } if ($('viewer').classList.contains('open')) { $('viewer').classList.remove('open'); if (sheetOpen) history.pushState({ sheet: 1 }, ''); return; } closeSheet(true); });

function field(label, input) { return '<label class="f"><span>' + esc(label) + '</span>' + input + '</label>'; }
function inp(id, val, type, extra) { return '<input type="' + (type || 'text') + '" id="' + id + '" value="' + esc(val == null ? '' : val) + '"' + (type === 'number' ? ' inputmode="decimal"' : '') + (extra || '') + '>'; }

function carForm(c) {
  var isNew = !c; c = c || { id: uid(), fuel: 'petrol', gearbox: 'auto' };
  var opt = function (list, val, pre) { return list.map(function (x) { return '<option value="' + x + '"' + (val === x ? ' selected' : '') + '>' + esc(t(pre + x)) + '</option>'; }).join(''); };
  var h = field(t('carName') + ' *', inp('cName', c.name, 'text', ' placeholder="' + esc(t('carNamePh')) + '"')) +
    '<div class="grid2">' + field(t('make'), inp('cMake', c.make)) + field(t('model'), inp('cModel', c.model)) +
    field(t('year'), inp('cYear', c.year, 'number')) + field(t('plate'), inp('cPlate', c.plate)) +
    field(t('color'), inp('cColor', c.color)) + field(t('fuel'), '<select id="cFuel">' + opt(['petrol', 'diesel', 'hybrid', 'electric', 'gas'], c.fuel, 'fuel_') + '</select>') +
    field(t('gearbox'), '<select id="cGear">' + opt(['auto', 'manual'], c.gearbox, 'gear_') + '</select>') + field(t('vin'), inp('cVin', c.vin)) +
    field(t('purchaseDate'), inp('cPDate', c.purchaseDate, 'date')) + field(t('purchasePrice'), inp('cPPrice', c.purchasePrice, 'number')) +
    field(t('purchaseKm'), inp('cPKm', c.purchaseKm, 'number')) + field(t('currentKm'), inp('cKm', c.currentKm, 'number')) + '</div>' +
    field(t('marketValue'), inp('cValue', c.marketValue, 'number')) + '<div class="muted small" style="margin:-6px 0 10px">' + t('marketValueHint') + '</div>' +
    field(t('notes'), '<textarea id="cNotes">' + esc(c.notes) + '</textarea>') +
    '<button class="btn block" id="cSave">' + t('save') + '</button>' +
    (isNew ? '' : '<div style="height:8px"></div><button class="btn danger block" id="cDel">' + t('delete') + '</button>');
  openSheet(isNew ? t('addCar') : t('editCar'), h, function () {
    $('cSave').onclick = function () {
      var name = $('cName').value.trim();
      if (!name) { $('cName').focus(); toast(t('required')); return; }
      var o = Object.assign({}, c, {
        name: name, make: $('cMake').value.trim(), model: $('cModel').value.trim(), year: $('cYear').value, plate: $('cPlate').value.trim(),
        color: $('cColor').value.trim(), fuel: $('cFuel').value, gearbox: $('cGear').value, vin: $('cVin').value.trim(),
        purchaseDate: $('cPDate').value, purchasePrice: num($('cPPrice').value) || '', purchaseKm: num($('cPKm').value) || '',
        currentKm: num($('cKm').value) || '', marketValue: num($('cValue').value) || '', notes: $('cNotes').value
      });
      put('cars', o).then(function () {
        var i = state.cars.findIndex(function (x) { return x.id === o.id; });
        if (i >= 0) state.cars[i] = o; else state.cars.push(o);
        settings.activeCarId = o.id; saveSettings(); closeSheet(); toast(t('saved'));
        if (state.tab === 'settings' && isNew) state.tab = 'home';
        render();
      });
    };
    if ($('cDel')) $('cDel').onclick = function () {
      if (!confirm(t('deleteCarConfirm'))) return;
      var rs = state.records.filter(function (r) { return r.carId === c.id; });
      Promise.all(rs.map(function (r) { return del('records', r.id); }).concat([del('cars', c.id)])).then(function () {
        state.records = state.records.filter(function (r) { return r.carId !== c.id; });
        state.cars = state.cars.filter(function (x) { return x.id !== c.id; });
        settings.activeCarId = state.cars[0] && state.cars[0].id; saveSettings(); closeSheet(); toast(t('deleted')); render();
      });
    };
  });
}

var formPhotos = [];
function recordForm(r) {
  var c = car(), isNew = !r;
  r = r ? JSON.parse(JSON.stringify(r)) : { id: uid(), carId: c.id, type: 'periodic', date: todayStr(), km: c.currentKm || '', categories: ['oil'], parts: [], photos: [] };
  formPhotos = (r.photos || []).slice();
  var titles = {}, shops = {}, partsN = {};
  state.records.forEach(function (x) { if (x.title) titles[x.title] = 1; if (x.workshop) shops[x.workshop] = 1; (x.parts || []).forEach(function (p) { if (p.name) partsN[p.name] = 1; }); });
  var dl = function (id, o) { return '<datalist id="' + id + '">' + Object.keys(o).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>'; };
  var h = '<div class="muted small">' + t('recordType') + '</div><div class="seg" id="rType">' + TYPES.map(function (x) { return '<button type="button" data-v="' + x + '" class="' + (r.type === x ? 'on' : '') + '">' + TYPE_ICON[x] + ' ' + esc(t('type_' + x)) + '</button>'; }).join('') + '</div>' +
    '<div class="grid2">' + field(t('date') + ' *', inp('rDate', r.date, 'date')) + field(t('km'), inp('rKm', r.km, 'number')) + '</div>' +
    '<div class="muted small">' + t('category') + ' <span class="small">(' + t('catMulti') + ')</span></div><div class="chips wrap" id="rCats">' + CATS.map(function (x) { return '<button type="button" class="chip' + (recCats(r).indexOf(x) >= 0 ? ' on' : '') + '" data-c="' + x + '" aria-pressed="' + (recCats(r).indexOf(x) >= 0) + '">' + CAT_ICON[x] + ' ' + esc(t('cat_' + x)) + '</button>'; }).join('') + '</div>' +
    field(t('title'), inp('rTitle', r.title, 'text', ' list="dlTitles" placeholder="' + esc(t('titlePh')) + '"')) + dl('dlTitles', titles) +
    '<div id="causeWrap">' + field(t('cause'), '<textarea id="rCause" placeholder="' + esc(t('causePh')) + '">' + esc(r.cause) + '</textarea>') + '</div>' +
    field(t('details'), '<textarea id="rDetails">' + esc(r.details) + '</textarea>') +
    field(t('workshop'), inp('rShop', r.workshop, 'text', ' list="dlShops"')) + dl('dlShops', shops) + dl('dlParts', partsN) +
    '<h4 style="margin:14px 0 8px">🔩 ' + t('parts') + '</h4><div id="partsBox"></div><button type="button" class="btn ghost sm" id="addPart">' + t('addPart') + '</button>' +
    '<div class="grid2" style="margin-top:12px">' + field(t('laborCost'), inp('rLabor', r.laborCost, 'number')) + field(t('otherCost'), inp('rOther', r.otherCost, 'number')) + '</div>' +
    '<div class="totalbar"><span>' + t('total') + '</span><span class="num" id="rTotal"></span></div>' +
    '<h4 style="margin:6px 0 8px">🗓️ ' + t('nextService') + '</h4><div class="grid2">' + field(t('nextDate'), inp('rNextDate', r.nextDate, 'date')) + field(t('nextKm'), inp('rNextKm', r.nextKm, 'number')) + '</div>' +
    '<div class="quick" id="quick"><button type="button" data-m="3">+3 ' + (settings.lang === 'ar' ? 'شهور' : 'mo') + '</button><button type="button" data-m="6">+6 ' + (settings.lang === 'ar' ? 'شهور' : 'mo') + '</button><button type="button" data-m="12">+12 ' + (settings.lang === 'ar' ? 'شهر' : 'mo') + '</button><button type="button" data-k="5000">+5,000 km</button><button type="button" data-k="10000">+10,000 km</button></div>' +
    '<h4 style="margin:6px 0 8px">📷 ' + t('photos') + '</h4><div class="photos" id="rPhotos"></div><button type="button" class="btn ghost sm" id="addPhoto" style="margin-top:8px">' + t('addPhoto') + '</button>' +
    field('', '') + field(t('notes'), '<textarea id="rNotes">' + esc(r.notes) + '</textarea>') +
    '<button class="btn block" id="rSave">' + t('save') + '</button>';
  openSheet(isNew ? t('addRecord') : t('edit'), h, function () {
    var type = r.type, selCats = recCats(r).slice();
    $('rCats').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var c = b.dataset.c, i = selCats.indexOf(c);
      if (i >= 0) { if (selCats.length === 1) return; selCats.splice(i, 1); } else selCats.push(c);
      b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', i < 0);
      syncPartCats();
    };
    function syncPartCats() {
      Array.prototype.forEach.call(document.querySelectorAll('#partsBox .pCatWrap'), function (w) {
        var sel = w.querySelector('select'), cur = sel.value || sel.dataset.v;
        sel.innerHTML = '<option value="">' + esc(t('sharedCat')) + '</option>' + selCats.map(function (c) { return '<option value="' + c + '"' + (c === cur ? ' selected' : '') + '>' + CAT_ICON[c] + ' ' + esc(t('cat_' + c)) + '</option>'; }).join('');
        w.style.display = selCats.length > 1 ? '' : 'none';
      });
    }
    function syncType() { $('causeWrap').style.display = (type === 'repair' || type === 'accident') ? '' : 'none'; }
    syncType();
    $('rType').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; type = b.dataset.v; Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); }); syncType(); };
    var box = $('partsBox');
    function partRow(p) {
      var d = document.createElement('div'); d.className = 'part';
      d.innerHTML = '<button type="button" class="rm" aria-label="remove">×</button>' + field(t('partName'), '<input type="text" class="pName" list="dlParts" value="' + esc(p.name) + '">') +
        '<div class="grid2">' + field(t('partCost'), '<input type="number" inputmode="decimal" class="pCost" value="' + esc(p.cost) + '">') + field(t('qty'), '<input type="number" inputmode="numeric" class="pQty" value="' + esc(p.qty || 1) + '">') +
        field(t('warrantyMonths'), '<input type="number" inputmode="numeric" class="pWm" value="' + esc(p.warrantyMonths) + '">') + field(t('warrantyKm'), '<input type="number" inputmode="numeric" class="pWk" value="' + esc(p.warrantyKm) + '">') + '</div>' +
        '<div class="pCatWrap">' + field(t('partCat'), '<select class="pCat" data-v="' + esc(p.cat || '') + '"></select>') + '</div>';
      d.querySelector('.rm').onclick = function () { d.remove(); calc(); };
      box.appendChild(d); syncPartCats();
    }
    (r.parts || []).forEach(partRow);
    $('addPart').onclick = function () { partRow({}); var l = box.lastChild.querySelector('.pName'); l.focus(); };
    function readParts() {
      return Array.prototype.map.call(box.children, function (d) {
        return { name: d.querySelector('.pName').value.trim(), cost: num(d.querySelector('.pCost').value), qty: num(d.querySelector('.pQty').value) || 1, warrantyMonths: num(d.querySelector('.pWm').value) || '', warrantyKm: num(d.querySelector('.pWk').value) || '', cat: selCats.length > 1 ? (d.querySelector('.pCat').value || '') : '' };
      }).filter(function (p) { return p.name || p.cost; });
    }
    function calc() { $('rTotal').textContent = money(recTotal({ parts: readParts(), laborCost: $('rLabor').value, otherCost: $('rOther').value })); }
    $('pane').oninput = calc; calc();
    $('quick').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.m) $('rNextDate').value = addMonths($('rDate').value || todayStr(), +b.dataset.m);
      if (b.dataset.k) { var k = num($('rKm').value); if (k) $('rNextKm').value = k + num(b.dataset.k); }
    };
    function drawPhotos() {
      $('rPhotos').innerHTML = formPhotos.map(function (p, i) { return '<div class="ph"><img src="' + p + '" data-view="' + i + '" alt=""><button type="button" data-rmph="' + i + '">×</button></div>'; }).join('');
    }
    drawPhotos();
    $('rPhotos').onclick = function (e) {
      if (e.target.dataset.rmph != null) { formPhotos.splice(+e.target.dataset.rmph, 1); drawPhotos(); }
      else if (e.target.dataset.view != null) viewImg(formPhotos[+e.target.dataset.view]);
    };
    $('addPhoto').onclick = function () { $('photoInput').value = ''; $('photoInput').click(); };
    $('photoInput').onchange = function () {
      Promise.all(Array.prototype.map.call(this.files, compressImage)).then(function (urls) { formPhotos = formPhotos.concat(urls.filter(Boolean)); drawPhotos(); });
    };
    $('rSave').onclick = function () {
      var date = $('rDate').value; if (!date) { $('rDate').focus(); toast(t('required')); return; }
      var o = Object.assign(r, {
        type: type, date: date, km: num($('rKm').value) || '', categories: selCats.slice(), category: selCats[0], title: $('rTitle').value.trim(),
        cause: (type === 'repair' || type === 'accident') ? $('rCause').value : '', details: $('rDetails').value, workshop: $('rShop').value.trim(),
        parts: readParts(), laborCost: num($('rLabor').value) || '', otherCost: num($('rOther').value) || '',
        nextDate: $('rNextDate').value, nextKm: num($('rNextKm').value) || '', photos: formPhotos, notes: $('rNotes').value, updatedAt: Date.now()
      });
      var jobs = [put('records', o)];
      if (o.km && o.km > num(c.currentKm)) { c.currentKm = o.km; jobs.push(put('cars', c)); }
      Promise.all(jobs).then(function () {
        var i = state.records.findIndex(function (x) { return x.id === o.id; });
        if (i >= 0) state.records[i] = o; else state.records.push(o);
        closeSheet(); toast(t('saved')); render();
      }).catch(function (e) { alert(String(e)); });
    };
  });
}

function recordDetail(id) {
  var r = state.records.find(function (x) { return x.id === id; }); if (!r) return;
  var c = state.cars.find(function (x) { return x.id === r.carId; }) || car();
  var ws = {}; warranties(c).forEach(function (w) { if (w.record.id === r.id) ws[norm(w.part)] = w; });
  var h = '<div class="muted">' + TYPE_ICON[r.type] + ' ' + esc(t('type_' + r.type)) + ' · ' + recCats(r).map(function (c) { return CAT_ICON[c] + ' ' + esc(t('cat_' + c)); }).join(' · ') + '</div>' +
    '<dl class="kv" style="margin:10px 0">' +
    '<dt>' + t('date') + '</dt><dd>' + fmtDate(r.date) + '</dd>' +
    (r.km ? '<dt>' + t('km') + '</dt><dd class="num">' + fmtN(r.km) + '</dd>' : '') +
    (r.workshop ? '<dt>' + t('workshop') + '</dt><dd>' + esc(r.workshop) + '</dd>' : '') +
    (r.nextDate || r.nextKm ? '<dt>' + t('nextService') + '</dt><dd>' + [r.nextDate ? fmtDate(r.nextDate) : '', r.nextKm ? fmtN(r.nextKm) + ' km' : ''].filter(Boolean).join(' / ') + '</dd>' : '') +
    '</dl>' +
    (r.cause ? '<h4>' + t('cause') + '</h4><p style="white-space:pre-wrap">' + esc(r.cause) + '</p>' : '') +
    (r.details ? '<h4>' + t('details') + '</h4><p style="white-space:pre-wrap">' + esc(r.details) + '</p>' : '');
  if ((r.parts || []).length) {
    h += '<h4>' + t('parts') + '</h4><table class="t"><tr><th>' + t('partName') + '</th><th>' + t('qty') + '</th><th>' + t('partCost') + '</th></tr>' + r.parts.map(function (p) {
      var w = ws[norm(p.name)], wb = '';
      if (num(p.warrantyMonths) || num(p.warrantyKm)) {
        var st = w ? w.status : 'expired';
        wb = '<br><span class="badge ' + (st === 'expired' ? 'bad' : st === 'soon' ? 'warn' : 'good') + '">🛡️ ' + (st === 'expired' ? t('expired') : st === 'soon' ? t('soon') : t('active')) +
          (w && w.expDate ? ' · ' + t('until') + ' ' + fmtDate(w.expDate) : !w && p.warrantyMonths ? ' · ' + fmtDate(addMonths(r.date, num(p.warrantyMonths))) : '') + '</span>';
      }
      return '<tr><td>' + (p.cat && recCats(r).length > 1 ? CAT_ICON[p.cat] + ' ' : '') + esc(p.name) + wb + '</td><td>' + (p.qty || 1) + '</td><td class="n">' + fmtN(num(p.cost) * (num(p.qty) || 1)) + '</td></tr>';
    }).join('') + '</table>';
  }
  h += '<table class="t" style="margin-top:8px">' + (num(r.laborCost) ? '<tr><td>' + t('laborCost') + '</td><td class="n">' + money(r.laborCost) + '</td></tr>' : '') +
    (num(r.otherCost) ? '<tr><td>' + t('otherCost') + '</td><td class="n">' + money(r.otherCost) + '</td></tr>' : '') +
    '<tr><th>' + t('total') + '</th><th class="n" style="text-align:end">' + money(recTotal(r)) + '</th></tr></table>';
  if ((r.photos || []).length) h += '<h4>' + t('photos') + '</h4><div class="photos" id="dPhotos">' + r.photos.map(function (p, i) { return '<div class="ph"><img src="' + p + '" data-view="' + i + '" alt=""></div>'; }).join('') + '</div>';
  if (r.notes) h += '<h4>' + t('notes') + '</h4><p style="white-space:pre-wrap">' + esc(r.notes) + '</p>';
  h += '<div class="row" style="margin-top:16px"><button class="btn" id="dEdit">' + t('edit') + '</button><button class="btn danger" id="dDel">' + t('delete') + '</button></div>';
  openSheet(r.title || catLabel(r), h, function () {
    if ($('dPhotos')) $('dPhotos').onclick = function (e) { if (e.target.dataset.view != null) viewImg(r.photos[+e.target.dataset.view]); };
    $('dEdit').onclick = function () { recordForm(r); };
    $('dDel').onclick = function () {
      if (!confirm(t('deleteRecordConfirm'))) return;
      del('records', r.id).then(function () { state.records = state.records.filter(function (x) { return x.id !== r.id; }); closeSheet(); toast(t('deleted')); render(); });
    };
  });
}

function viewImg(src) { $('viewerImg').src = src; $('viewer').classList.add('open'); try { history.pushState({ viewer: 1 }, ''); } catch (e) {} }
$('viewerClose').onclick = function () { history.back(); };

function compressImage(file) {
  return new Promise(function (res) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1400, w = img.width, h = img.height, s = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement('canvas'); cv.width = Math.round(w * s); cv.height = Math.round(h * s);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        res(cv.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = function () { res(null); };
      img.src = fr.result;
    };
    fr.onerror = function () { res(null); };
    fr.readAsDataURL(file);
  });
}

function openFeatures() {
  var d = I18N[settings.lang] && I18N[settings.lang].featGroups ? I18N[settings.lang] : I18N.en;
  var nFeat = d.featGroups.reduce(function (a, g) { return a + g[1].length; }, 0);
  var h = '<div class="feat-hero"><img src="icons/icon-192.png" alt=""><div><div class="feat-name">CarHP</div><h3>' + esc(d.featTitle) + '</h3></div></div>' +
    '<p class="feat-sub">' + esc(d.featSub) + '</p>' +
    '<div class="feat-stats">' + d.featStats.map(function (x) { return '<div><b>' + esc(x[0].replace('{n}', nFeat)) + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>' +
    d.featGroups.map(function (g) {
      return '<h4 class="feat-g">' + esc(g[0]) + '</h4><div class="feat-grid">' + g[1].map(function (f) {
        return '<div class="feat"><div class="fi">' + f[0] + '</div><div><b>' + esc(f[1]) + '</b><p>' + esc(f[2]) + '</p></div></div>';
      }).join('') + '</div>';
    }).join('') +
    '<button class="btn block" data-act="closeSheet" style="margin-top:16px">' + t('close') + '</button>';
  openSheet(d.featuresBtn.replace(/^✨\s*/, ''), h);
}
function openAbout() {
  var ar = settings.lang === 'ar';
  $('aboutBox').innerHTML = '<img class="logo" src="icons/icon-192.png" alt="CarHP">' +
    '<h2>CarHP</h2><div class="ver">' + t('aboutSub') + ' — v' + APP_VERSION + '</div>' +
    '<div class="box"><b>' + t('designDev') + '</b><br>' + 'Eng. Islam Sabry' + '<br>' +
    '<a href="mailto:en_islam_sabry@yahoo.com">📧 en_islam_sabry@yahoo.com</a><br>' +
    '<span class="copy">© 2026 – ' + t('rights') + '</span>' + (ar ? '<br><span class="copy">All Rights Reserved</span>' : '') + '</div>' +
    '<div class="note">' + t('noCopy') + '</div>' +
    '<button class="btn block" data-act="closeAbout">' + t('close') + '</button>';
  $('aboutModal').classList.add('open');
  try { history.pushState({ about: 1 }, ''); } catch (e) {}
}
$('aboutModal').addEventListener('click', function (e) { if (e.target === this) history.back(); });

/* ---------- shareable report (self-contained HTML file) ---------- */
function shareDialog() {
  var ar = settings.lang === 'ar';
  var h = '<p class="muted small">' + (ar ? 'هيتعمل ملف تقرير فيه بيانات العربية وسجل الصيانة كامل، تقدر تبعته للمشتري أو للورشة على واتساب أو الإيميل. الملف بيتفتح على أي موبايل أو كمبيوتر.' : 'Creates a report file with the car details and full service history that you can send to a buyer or workshop via WhatsApp or email. It opens on any phone or computer.') + '</p>' +
    '<label class="f row" style="gap:8px"><input type="checkbox" id="shCosts" checked style="flex:none;width:22px;height:22px"><span>' + (ar ? 'إظهار التكاليف' : 'Include costs') + '</span></label>' +
    '<label class="f row" style="gap:8px"><input type="checkbox" id="shPhotos" style="flex:none;width:22px;height:22px"><span>' + (ar ? 'إرفاق صور الفواتير (الملف هيكبر)' : 'Include receipt photos (larger file)') + '</span></label>' +
    '<label class="f row" style="gap:8px"><input type="checkbox" id="shPrivate" checked style="flex:none;width:22px;height:22px"><span>' + (ar ? 'إخفاء رقم الشاسيه والملاحظات الخاصة' : 'Hide VIN and private notes') + '</span></label>' +
    '<button class="btn block" id="shGo">📤 ' + (ar ? 'مشاركة التقرير' : 'Share report') + '</button><div style="height:8px"></div>' +
    '<button class="btn ghost block" id="shDl">⬇️ ' + (ar ? 'تنزيل الملف' : 'Download file') + '</button>';
  openSheet(ar ? 'مشاركة تقرير السيارة' : 'Share car report', h, function () {
    function build() { return buildReport(car(), { costs: $('shCosts').checked, photos: $('shPhotos').checked, priv: $('shPrivate').checked }); }
    function fname() { var c = car(); return (String(c.name || 'car').replace(/[^\w؀-ۿ-]+/g, '_')) + '-report-' + todayStr() + '.html'; }
    $('shGo').onclick = function () {
      var blob = new Blob([build()], { type: 'text/html' });
      var file = new File([blob], fname(), { type: 'text/html' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: t('appName') }).catch(function () {});
      } else download(blob, fname());
    };
    $('shDl').onclick = function () { download(new Blob([build()], { type: 'text/html' }), fname()); };
  });
}
function download(blob, name) {
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function buildReport(c, o) {
  var L = LANGS[settings.lang], recs = carRecords(c).slice().reverse();
  var total = recs.reduce(function (a, r) { return a + recTotal(r); }, 0);
  var ar = settings.lang === 'ar';
  var info = [[t('make'), c.make], [t('model'), c.model], [t('year'), c.year], [t('plate'), c.plate], [t('color'), c.color], [t('fuel'), c.fuel ? t('fuel_' + c.fuel) : ''], [t('gearbox'), c.gearbox ? t('gear_' + c.gearbox) : ''], [t('currentKm'), c.currentKm ? fmtN(c.currentKm) : '']];
  if (!o.priv) info.push([t('vin'), c.vin]);
  var rows = recs.map(function (r) {
    var parts = (r.parts || []).map(function (p) {
      var w = num(p.warrantyMonths) ? ' 🛡️ ' + t('until') + ' ' + fmtDate(addMonths(r.date, num(p.warrantyMonths))) : num(p.warrantyKm) ? ' 🛡️ ' + fmtN(p.warrantyKm) + ' km' : '';
      return esc(p.name) + (p.qty > 1 ? ' ×' + p.qty : '') + w;
    }).join('<br>');
    var photos = o.photos && (r.photos || []).length ? '<div class="ph">' + r.photos.map(function (p) { return '<img src="' + p + '">'; }).join('') + '</div>' : '';
    return '<tr><td>' + fmtDate(r.date) + '</td><td class="n">' + (r.km ? fmtN(r.km) : '') + '</td><td><b>' + esc(r.title || catLabel(r)) + '</b><br><small>' + esc(t('type_' + r.type)) + ' · ' + esc(catLabel(r)) + (r.workshop ? ' · ' + esc(r.workshop) : '') + '</small>' +
      (r.cause ? '<br><small>' + esc(r.cause) + '</small>' : '') + (r.details ? '<br><small>' + esc(r.details) + '</small>' : '') + (!o.priv && r.notes ? '<br><small><i>' + esc(r.notes) + '</i></small>' : '') + photos + '</td><td>' + parts + '</td>' +
      (o.costs ? '<td class="n">' + fmtN(recTotal(r)) + '</td>' : '') + '</tr>';
  }).join('');
  var rec = recurringFaults(c);
  var ws = warranties(c).filter(function (w) { return w.status !== 'expired'; });
  var html = '<!DOCTYPE html><html lang="' + settings.lang + '" dir="' + L.dir + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(c.name) + ' — ' + esc(t('appName')) + '</title><style>' +
    'body{font-family:system-ui,Tahoma,sans-serif;margin:0;padding:16px;color:#18202c;line-height:1.5;max-width:900px;margin:auto}h1{font-size:22px;margin:0}h2{font-size:17px;border-bottom:2px solid #1f5fbf;padding-bottom:4px;margin-top:22px}' +
    'table{width:100%;border-collapse:collapse;font-size:14px}td,th{border-bottom:1px solid #e3e7ee;padding:6px 4px;text-align:start;vertical-align:top}.n{text-align:end;direction:ltr;unicode-bidi:isolate;white-space:nowrap}' +
    '.kv td:first-child{color:#5b6676;width:40%}.sum{display:flex;gap:10px;flex-wrap:wrap}.sum div{background:#e6eefb;border-radius:10px;padding:8px 12px}.ph img{width:120px;margin:4px;border-radius:6px;border:1px solid #ccc}small{color:#5b6676}.foot{color:#5b6676;font-size:12px;margin-top:24px}' +
    '@media(max-width:600px){table.log td:nth-child(4){display:none}table.log th:nth-child(4){display:none}}</style></head><body>' +
    '<h1>🚗 ' + esc(c.name) + '</h1><div><small>' + (ar ? 'تقرير سجل الصيانة' : 'Service history report') + ' · ' + fmtDate(todayStr()) + '</small></div>' +
    '<h2>' + (ar ? 'بيانات السيارة' : 'Car details') + '</h2><table class="kv">' + info.filter(function (x) { return x[1]; }).map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td>' + esc(x[1]) + '</td></tr>'; }).join('') + '</table>' +
    '<h2>' + (ar ? 'ملخص' : 'Summary') + '</h2><div class="sum"><div>' + t('visits') + ': <b>' + recs.length + '</b></div>' + (o.costs ? '<div>' + t('totalSpent') + ': <b>' + money(total) + '</b></div>' : '') +
    (recs.length ? '<div>' + (ar ? 'من' : 'From') + ' ' + fmtDate(recs[0].date) + ' ' + (ar ? 'إلى' : 'to') + ' ' + fmtDate(recs[recs.length - 1].date) + '</div>' : '') + '</div>' +
    (ws.length ? '<h2>🛡️ ' + t('activeWarranties') + '</h2><table>' + ws.map(function (w) { return '<tr><td>' + esc(w.part) + '</td><td>' + (w.expDate ? t('until') + ' ' + fmtDate(w.expDate) : '') + (w.expKm ? ' · ' + fmtN(w.expKm) + ' km' : '') + '</td></tr>'; }).join('') + '</table>' : '') +
    (rec.length ? '<h2>🔁 ' + t('recurring') + '</h2><table>' + rec.map(function (g) { return '<tr><td>' + esc(t('cat_' + g.cat)) + '</td><td>' + g.count + ' ' + t('times') + '</td></tr>'; }).join('') + '</table>' : '') +
    '<h2>📜 ' + (ar ? 'سجل الصيانة' : 'Service log') + '</h2><table class="log"><tr><th>' + t('date') + '</th><th>km</th><th>' + t('details') + '</th><th>' + t('parts') + '</th>' + (o.costs ? '<th>' + settings.currency + '</th>' : '') + '</tr>' + rows + '</table>' +
    '<div class="foot">' + esc(t('appName')) + ' · ' + (ar ? 'البيانات مُدخلة بواسطة المالك' : 'Data entered by the owner') + '</div></body></html>';
  return html;
}

/* ---------- backup ---------- */
function exportData() {
  var data = { app: 'carmaint', version: 1, exportedAt: new Date().toISOString(), settings: settings, cars: state.cars, records: state.records };
  download(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'car-maintenance-backup-' + todayStr() + '.json');
}
$('importInput').onchange = function () {
  var f = this.files[0]; if (!f) return;
  f.text().then(function (txt) {
    var d; try { d = JSON.parse(txt); } catch (e) { d = null; }
    if (!d || d.app !== 'carmaint' || !Array.isArray(d.cars) || !Array.isArray(d.records)) { alert(t('importBad')); return; }
    if (!confirm(t('importConfirm'))) return;
    Promise.all([clearStore('cars'), clearStore('records')]).then(function () {
      return Promise.all(d.cars.map(function (c) { return put('cars', c); }).concat(d.records.map(function (r) { return put('records', r); })));
    }).then(function () {
      state.cars = d.cars; state.records = d.records;
      settings.activeCarId = d.cars[0] && d.cars[0].id; saveSettings(); toast(t('importDone')); state.tab = 'home'; render();
    });
  });
};

/* ---------- demo data ---------- */
function loadDemo() {
  var ar = settings.lang === 'ar', y = new Date().getFullYear();
  var c = { id: uid(), name: ar ? 'عربيتي (تجربة)' : 'My car (demo)', make: 'Hyundai', model: 'Elantra', year: y - 8, plate: ar ? 'ب ط ر 1234' : 'ABC 1234', color: ar ? 'فضي' : 'Silver', fuel: 'petrol', gearbox: 'auto', purchaseDate: (y - 8) + '-03-10', purchasePrice: 280000, purchaseKm: 0, currentKm: 0, marketValue: 520000 };
  var recs = [], km = 0;
  function d(yy, mm, dd) { return yy + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0'); }
  for (var yy = y - 7; yy <= y; yy++) {
    var age = yy - (y - 8), f = 1 + age * 0.18;
    [2, 7, 11].forEach(function (mm, i) {
      if (yy === y && mm > new Date().getMonth() + 1) return;
      km += 5200 + i * 300;
      recs.push({ id: uid(), carId: c.id, type: 'periodic', category: 'oil', title: ar ? 'تغيير زيت وفلتر' : 'Oil & filter change', date: d(yy, mm, 5 + i * 3), km: km, workshop: ar ? 'مركز الخدمة' : 'Service center',
        parts: [{ name: ar ? 'زيت محرك 4 لتر' : 'Engine oil 4L', cost: Math.round(900 * f), qty: 1 }, { name: ar ? 'فلتر زيت' : 'Oil filter', cost: Math.round(150 * f), qty: 1 }], laborCost: Math.round(150 * f),
        nextDate: addMonths(d(yy, mm, 5 + i * 3), 4), nextKm: km + 5000, photos: [] });
    });
    if (age >= 3) recs.push({ id: uid(), carId: c.id, type: 'repair', category: 'brakes', title: ar ? 'تغيير تيل فرامل' : 'Brake pads', cause: ar ? 'صوت صفير عند الفرملة' : 'Squeal when braking', date: d(yy, 5, 18), km: km - 2000, workshop: ar ? 'ورشة الأمل' : 'Al Amal garage', parts: [{ name: ar ? 'تيل فرامل أمامي' : 'Front brake pads', cost: Math.round(1100 * f), qty: 1, warrantyMonths: 6 }], laborCost: Math.round(300 * f), photos: [] });
    if (age >= 5) recs.push({ id: uid(), carId: c.id, type: 'repair', category: 'ac', title: ar ? 'إصلاح التكييف' : 'A/C repair', cause: ar ? 'التكييف مش بيبرد — تسريب فريون' : 'A/C not cooling — refrigerant leak', date: d(yy, 6, 22), km: km - 1500, workshop: ar ? 'ورشة الأمل' : 'Al Amal garage', parts: [{ name: ar ? 'شحن فريون' : 'Refrigerant recharge', cost: Math.round(700 * f), qty: 1 }], laborCost: Math.round(400 * f), photos: [] });
    if (age === 7) recs.push({ id: uid(), carId: c.id, type: 'repair', category: 'suspension', title: ar ? 'تغيير مساعدين أمامي' : 'Front shock absorbers', cause: ar ? 'خبط في العفشة' : 'Knocking in suspension', date: d(yy, 9, 9), km: km - 800, workshop: ar ? 'ورشة الأمل' : 'Al Amal garage', parts: [{ name: ar ? 'مساعدين أمامي' : 'Front shocks', cost: 6500, qty: 2, warrantyMonths: 12, warrantyKm: 20000 }], laborCost: 800, photos: [] });
  }
  var mc = new Date(); mc.setMonth(mc.getMonth() - 5); mc.setDate(14);
  recs.push({ id: uid(), carId: c.id, type: 'periodic', categories: ['oil', 'brakes', 'tires'], category: 'oil', title: ar ? 'صيانة 125 ألف' : '125k service', date: ymd(mc), km: km - 7000, workshop: ar ? 'مركز الخدمة' : 'Service center',
    parts: [{ name: ar ? 'زيت محرك 4 لتر' : 'Engine oil 4L', cost: 1500, qty: 1, cat: 'oil' }, { name: ar ? 'تيل فرامل خلفي' : 'Rear brake pads', cost: 1400, qty: 1, cat: 'brakes', warrantyMonths: 6 }, { name: ar ? 'ترصيص وزوايا' : 'Wheel balancing & alignment', cost: 600, qty: 1, cat: 'tires' }], laborCost: 450, photos: [] });
  var tm = new Date(); tm.setMonth(tm.getMonth() - 23); tm.setDate(Math.min(tm.getDate(), 28));
  recs.push({ id: uid(), carId: c.id, type: 'repair', category: 'battery', title: ar ? 'تغيير البطارية' : 'Battery replacement', cause: ar ? 'العربية مش بتدور الصبح' : 'Car would not start in the morning', date: ymd(tm), km: km - 9000, workshop: ar ? 'محل بطاريات' : 'Battery shop', parts: [{ name: ar ? 'بطارية 70 أمبير' : 'Battery 70Ah', cost: 4200, qty: 1, warrantyMonths: 24 }], laborCost: 0, photos: [] });
  var ac2 = new Date(); ac2.setMonth(ac2.getMonth() - 2); ac2.setDate(10);
  recs.push({ id: uid(), carId: c.id, type: 'repair', category: 'ac', title: ar ? 'تغيير كباس التكييف' : 'A/C compressor', cause: ar ? 'العطل رجع تاني — الكباس بايظ' : 'Fault came back — compressor failed', date: ymd(ac2), km: km - 400, workshop: ar ? 'ورشة الأمل' : 'Al Amal garage', parts: [{ name: ar ? 'كباس تكييف' : 'A/C compressor', cost: 9500, qty: 1, warrantyMonths: 6 }], laborCost: 1200, photos: [] });
  c.currentKm = km + 600;
  return put('cars', c).then(function () { return Promise.all(recs.map(function (r) { return put('records', r); })); }).then(function () {
    state.cars.push(c); state.records = state.records.concat(recs); settings.activeCarId = c.id; saveSettings(); render();
  });
}

/* ---------- events ---------- */
document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-tab],[data-act],[data-rec],[data-htype],[data-cal],[data-day],[data-lang],[data-editcar],[data-theme-set]');
  if (!el) return;
  var ds = el.dataset;
  if (ds.tab) { state.tab = ds.tab; if (sheetOpen) closeSheet(); render(); return; }
  if (ds.act) {
    var a = ds.act;
    if (a === 'closeSheet') closeSheet();
    else if (a === 'addCar') carForm();
    else if (a === 'editCar') carForm(car());
    else if (a === 'demo') loadDemo();
    else if (a === 'print') window.print();
    else if (a === 'share') shareDialog();
    else if (a === 'export') exportData();
    else if (a === 'import') { $('importInput').value = ''; $('importInput').click(); }
    else if (a === 'about') openAbout();
    else if (a === 'features') openFeatures();
    else if (a === 'closeAbout') history.back();
    else if (a === 'gotoRecurring') { state.tab = 'history'; state.histType = 'recurring'; render(); }
    else if (a === 'install' && deferredInstall) { deferredInstall.prompt(); deferredInstall = null; }
    else if (a === 'wipe') {
      if (!confirm(t('deleteAllConfirm'))) return;
      Promise.all([clearStore('cars'), clearStore('records')]).then(function () { state.cars = []; state.records = []; settings.activeCarId = null; saveSettings(); state.tab = 'home'; render(); });
    }
    return;
  }
  if (ds.rec) { recordDetail(ds.rec); return; }
  if (ds.htype) { state.histType = ds.htype; render(); return; }
  if (ds.cal) { var d = parseD(state.calMonth + '-01'); d.setMonth(d.getMonth() + +ds.cal); state.calMonth = ymd(d).slice(0, 7); state.calSel = null; render(); return; }
  if (ds.day) { state.calSel = state.calSel === ds.day ? null : ds.day; var sy = window.scrollY; render(); window.scrollTo(0, sy); return; }
  if (ds.themeSet) { settings.theme = ds.themeSet; saveSettings(); render(); return; }
  if (ds.lang) { settings.lang = ds.lang; saveSettings(); render(); return; }
  if (ds.editcar) { carForm(state.cars.find(function (c) { return c.id === ds.editcar; })); return; }
});
$('sheet').addEventListener('click', function (e) { if (e.target === $('sheet')) closeSheet(); });
$('fab').onclick = function () { recordForm(); };
$('carSel').onchange = function () { settings.activeCarId = this.value; saveSettings(); render(); };
document.addEventListener('input', function (e) {
  if (e.target.id === 'histQ') {
    state.histQ = e.target.value; var pos = e.target.selectionStart; render();
    var q = $('histQ'); q.focus(); try { q.setSelectionRange(pos, pos); } catch (er) {}
  }
});
document.addEventListener('change', function (e) {
  if (e.target.id === 'repYear') { state.repYear = +e.target.value; render(); }
  if (e.target.id === 'setCur') { settings.currency = e.target.value.trim() || settings.currency; saveSettings(); }
  if (e.target.id === 'setDays') { settings.alertDays = Math.max(1, num(e.target.value) || 30); saveSettings(); }
});
// chart tooltips (hover + tap)
function showTip(e) {
  var hit = e.target.closest && e.target.closest('.hit');
  document.querySelectorAll('.chart .tip').forEach(function (x) { x.style.display = 'none'; });
  document.querySelectorAll('.chart .bar.act').forEach(function (x) { x.classList.remove('act'); });
  if (!hit) return;
  var ch = hit.closest('.chart'), tip = ch.querySelector('.tip'), r = hit.getBoundingClientRect(), cr = ch.getBoundingClientRect();
  tip.textContent = hit.getAttribute('data-tip'); tip.style.display = 'block';
  var x = r.left + r.width / 2 - cr.left; x = Math.max(60, Math.min(cr.width - 60, x));
  tip.style.left = x + 'px'; tip.style.top = (r.top - cr.top + 18) + 'px';
  if (hit.nextElementSibling && hit.nextElementSibling.classList.contains('bar')) hit.nextElementSibling.classList.add('act');
}
document.addEventListener('pointerover', showTip);
document.addEventListener('pointerdown', showTip);

var deferredInstall = null;
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; if (state.tab === 'settings') render(); });

/* ---------- start ---------- */
openDB().then(function (d) {
  db = d;
  return Promise.all([getAll('cars'), getAll('records')]);
}).then(function (res) {
  state.cars = res[0]; state.records = res[1];
  if (state.cars.length && !car()) settings.activeCarId = state.cars[0].id;
  render();
}).catch(function (e) { $('main').innerHTML = '<div class="card">Storage error: ' + esc(e && e.message || e) + '</div>'; });
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
try {
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    var hadController = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      reg.update().catch(function () {});
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') reg.update().catch(function () {}); });
    }).catch(function () {});
    // a new version took over: reload once so the new files show (not when a form is open)
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloaded) { hadController = true; return; }
      reloaded = true;
      if (!sheetOpen) location.reload(); else toast(settings.lang === 'ar' ? 'فيه تحديث جديد، هيظهر لما تفتح التطبيق تاني' : 'Update ready, reopen the app');
    });
  }
} catch (e) {}
