'use strict';
{
/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseD = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const todayD = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const today = () => ymd(new Date());
const wkStart = d => addDays(d, -((d.getDay() + 1) % 7)); // الأسبوع يبدأ السبت
const DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const fmtDay = d => DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
const fmtMonth = d => MONTHS[d.getMonth()] + ' ' + d.getFullYear();
const kd = f => (f / 1000).toLocaleString('en-US', {minimumFractionDigits: 3, maximumFractionDigits: 3});
const K = f => '<span class="num">' + kd(f) + '</span>';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const WEEKS_PER_MONTH = 30.44 / 7;

// يقبل الأرقام العربية والفاصلة العربية
function parseAmt(s) {
  s = String(s ?? '').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776)
    .replace(/[٫,،]/g, '.').replace(/[^\d.]/g, '');
  const v = parseFloat(s);
  return isFinite(v) && v > 0 ? Math.round(v * 1000) : 0;
}
const amtStr = f => f ? (f / 1000).toFixed(3) : '';

/* ---------- data ---------- */
const KEY = 'masarif.v1';
const PAL = ['#ff4d5e','#ff8a1f','#ffd21f','#a3e635','#2fdc7c','#14b8a6','#1fc8d0','#38bdf8','#4f6bff','#8b5cf6','#c084fc','#ee4fc7','#f472b6','#e8913a','#a16207','#8f9ee6'];
const DEF = [['أكل ومطاعم','#ff4d5e','w'],['قهوة','#e8913a','w'],['بقالة','#1fc8d0','w'],['بنزين ومواصلات','#ffd21f','w'],
  ['فواتير','#4f6bff','m'],['تسوق','#ee4fc7','m'],['صحة','#2fdc7c','m'],['ترفيه','#ff8a1f','m']];
const fresh = () => ({v: 1, salary: 0,
  cats: [...DEF.map(([name, color, type], i) => ({id: 'c' + i, name, color, type, limit: 0})), {id: 'other', name: 'أخرى', color: '#8f9ee6', type: 'm', limit: 0}],
  items: [], presets: []});
const valid = s => s && s.v === 1 && Array.isArray(s.cats) && Array.isArray(s.items) && Array.isArray(s.presets) && s.cats.some(c => c.id === 'other');

let S;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
if (!valid(S)) S = fresh();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('ما قدرت أحفظ! تأكد من مساحة الجوال'); }
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const cat = id => S.cats.find(c => c.id === id) || S.cats.find(c => c.id === 'other');
const sumBy = (from, to, pred) => S.items.reduce((t, i) => i.d >= from && i.d <= to && (!pred || pred(i)) ? t + i.a : t, 0);
const byCat = (from, to) => { const m = {}; for (const i of S.items) if (i.d >= from && i.d <= to) m[cat(i.c).id] = (m[cat(i.c).id] || 0) + i.a; return m; };
const isW = i => cat(i.c).type === 'w';
const weekLimit = () => S.cats.reduce((t, c) => c.type === 'w' ? t + c.limit : t, 0);
const monthPlan = () => S.cats.reduce((t, c) => t + (c.type === 'w' ? Math.round(c.limit * WEEKS_PER_MONTH) : c.limit), 0);

/* ---------- undo + toast ---------- */
let toastT, undoFn = null;
function toast(msg, undo) {
  $('toastMsg').textContent = msg;
  undoFn = undo || null;
  $('toastUndo').hidden = !undo;
  $('toast').classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => $('toast').classList.remove('show'), undo ? 5000 : 2500);
}
$('toastUndo').addEventListener('click', () => {
  if (undoFn) { undoFn(); undoFn = null; }
  $('toast').classList.remove('show');
});
// يحفظ نسخة قبل أي تغيير عشان التراجع
function change(fn, msg) {
  const snap = JSON.stringify(S);
  fn(); save(); render();
  toast(msg, () => { S = JSON.parse(snap); save(); render(); toast('تم التراجع'); });
}

/* ---------- tabs ---------- */
let tab = 'add';
const TITLES = {add: 'تسجيل', list: 'المصاريف', stats: 'الملخص', prefs: 'الإعدادات'};
function go(t) {
  tab = t;
  for (const k in TITLES) $('v-' + k).hidden = k !== t;
  for (const b of $('nav').children) b.classList.toggle('on', b.dataset.t === t);
  $('title').textContent = TITLES[t];
  window.scrollTo(0, 0);
  render();
}
$('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); });
function render() {
  $('sub').textContent = tab === 'add' ? fmtDay(todayD()) : '';
  ({add: rAdd, list: rList, stats: rStats, prefs: rPrefs})[tab]();
}

/* ---------- add ---------- */
let addDate = today(), dateMode = 'today';
function catTiles(sel) {
  return S.cats.map(c => `<button class="cat${c.id === sel ? ' on' : ''}" data-id="${esc(c.id)}" style="--c:${esc(c.color)}">${esc(c.name)}</button>`).join('');
}
function rAdd() {
  if (dateMode === 'today') addDate = today();
  if (dateMode === 'yest') addDate = ymd(addDays(todayD(), -1));
  const other = dateMode === 'other';
  $('dchips').innerHTML =
    `<button class="chip${dateMode === 'today' ? ' on' : ''}" data-m="today">اليوم</button>` +
    `<button class="chip${dateMode === 'yest' ? ' on' : ''}" data-m="yest">أمس</button>` +
    `<button class="chip${other ? ' on' : ''}" data-m="other">${other ? esc(fmtDay(parseD(addDate))) : 'تاريخ ثاني…'}</button>`;
  // شريط الأسبوع
  const ws = wkStart(todayD()), from = ymd(ws), to = ymd(addDays(ws, 6));
  const L = weekLimit(), sp = sumBy(from, to, isW);
  const wk = $('wk');
  if (L > 0) {
    const left = L - sp;
    wk.className = 'wk' + (left < 0 ? ' over' : '');
    wk.innerHTML = `<span>${left < 0 ? 'تعديت هالأسبوع بـ ' + K(-left) : 'باقي هالأسبوع ' + K(left)}</span><div class="bar"><i style="width:${Math.min(100, sp / L * 100).toFixed(1)}%"></i></div>`;
  } else {
    wk.className = 'wk';
    wk.innerHTML = `<span>صرفت هالأسبوع ${K(sumBy(from, to))}</span>`;
  }
  $('cats').innerHTML = catTiles();
  $('presets').innerHTML = S.presets.length
    ? S.presets.map(p => `<button data-id="${esc(p.id)}" style="--c:${esc(cat(p.c).color)}">${esc(p.name)} <span class="num">${kd(p.a)}</span></button>`).join('')
    : '<span class="hint">تقدر تضيف اختصارات من الإعدادات</span>';
  const items = S.items.filter(i => i.d === addDate).sort((a, b) => b.t - a.t);
  const isToday = addDate === today();
  $('dayTitle').innerHTML = (isToday ? 'مصاريف اليوم' : 'مصاريف ' + esc(fmtDay(parseD(addDate)))) + ' — ' + K(items.reduce((t, i) => t + i.a, 0));
  $('dayList').innerHTML = items.length ? items.map(itemRow).join('') : '<div class="empty">ما سجلت شي لهاليوم</div>';
}
function itemRow(i) {
  const c = cat(i.c);
  return `<button class="row" data-item="${esc(i.id)}"><span class="d"><i class="dot" style="--c:${esc(c.color)}"></i>${esc(c.name)}${i.n ? ' <span class="muted">· ' + esc(i.n) + '</span>' : ''}</span>${K(i.a)}</button>`;
}
$('dchips').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.m === 'other') {
    const p = $('dpick'); p.value = addDate; p.max = today();
    try { p.showPicker(); } catch (er) { p.focus(); p.click(); }
    return;
  }
  dateMode = b.dataset.m; rAdd();
});
$('dpick').addEventListener('change', e => {
  const v = e.target.value; if (!v) return;
  addDate = v;
  dateMode = v === today() ? 'today' : v === ymd(addDays(todayD(), -1)) ? 'yest' : 'other';
  rAdd();
});
function addItem(a, c, n) {
  const it = {id: uid(), a, c, d: addDate, n: n || '', t: Date.now()};
  change(() => S.items.push(it), 'تم حفظ ' + kd(a) + ' د.ك — ' + cat(c).name);
}
$('cats').addEventListener('click', e => {
  const b = e.target.closest('.cat'); if (!b) return;
  const a = parseAmt($('amt').value);
  if (!a) {
    const box = $('amtBox'); box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
    $('amt').focus(); return;
  }
  const n = $('note').value.trim();
  $('amt').value = ''; $('note').value = '';
  document.activeElement && document.activeElement.blur();
  addItem(a, b.dataset.id, n);
});
$('amtBox').addEventListener('animationend', () => $('amtBox').classList.remove('shake'));
$('amt').addEventListener('keydown', e => { if (e.key === 'Enter') $('note').focus(); });
$('presets').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const p = S.presets.find(x => x.id === b.dataset.id); if (!p) return;
  addItem(p.a, p.c, p.name);
});
document.addEventListener('click', e => {
  const r = e.target.closest('[data-item]'); if (r) openItem(r.dataset.item);
});

/* ---------- list ---------- */
let lOff = 0;
const monthOf = off => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth() + off, 1); };
const monthRange = m => [ymd(m), ymd(new Date(m.getFullYear(), m.getMonth() + 1, 0))];
function rList() {
  const m = monthOf(lOff), [from, to] = monthRange(m);
  $('lMonth').textContent = fmtMonth(m);
  $('lNext').disabled = lOff >= 0;
  const sel = $('qc'), cur = sel.value;
  sel.innerHTML = '<option value="">كل الفئات</option>' + S.cats.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  sel.value = S.cats.some(c => c.id === cur) ? cur : '';
  const q = $('q').value.trim().toLowerCase(), qc = sel.value;
  const items = S.items.filter(i => i.d >= from && i.d <= to && (!qc || cat(i.c).id === qc) &&
    (!q || (i.n || '').toLowerCase().includes(q) || cat(i.c).name.toLowerCase().includes(q)))
    .sort((a, b) => a.d === b.d ? b.t - a.t : a.d < b.d ? 1 : -1);
  if (!items.length) { $('list').innerHTML = '<div class="empty">ما في مصاريف' + (q || qc ? ' تطابق البحث' : ' بهالشهر') + '</div>'; return; }
  const total = items.reduce((t, i) => t + i.a, 0);
  let h = `<div class="dh"><span>المجموع (${items.length})</span>${K(total)}</div>`, day = '';
  for (const i of items) {
    if (i.d !== day) {
      day = i.d;
      h += `<div class="dh"><span>${esc(fmtDay(parseD(day)))}</span>${K(items.reduce((t, x) => x.d === day ? t + x.a : t, 0))}</div>`;
    }
    h += itemRow(i);
  }
  $('list').innerHTML = h;
}
$('lPrev').addEventListener('click', () => { lOff--; rList(); });
$('lNext').addEventListener('click', () => { if (lOff < 0) { lOff++; rList(); } });
$('q').addEventListener('input', rList);
$('qc').addEventListener('change', rList);

/* ---------- stats ---------- */
let sMode = 'w', wOff = 0, mOff = 0;
function barRow(c, sp, lim, extra) {
  let bar = '', note = '';
  if (lim > 0) {
    const r = sp / lim, cls = r > 1 ? 'over' : r >= .85 ? 'warn' : '';
    const col = r > 1 ? 'var(--r)' : r >= .85 ? 'var(--y)' : 'var(--t)';
    bar = `<div class="bar"><i style="width:${Math.min(100, r * 100).toFixed(1)}%;--bc:${col}"></i></div>`;
    note = r > 1 ? `<div class="muted over">تعديت بـ ${K(sp - lim)}</div>`
      : `<div class="muted ${cls}">باقي ${K(lim - sp)}${r >= .85 ? ' · قربت تخلص' : ''}</div>`;
  } else note = `<div class="muted">${extra || 'ما حددت مبلغ لهالفئة'}</div>`;
  return `<div class="bc"><div class="h"><span><i class="dot" style="--c:${esc(c.color)}"></i>${esc(c.name)}</span><span class="amts"><b class="${lim && sp > lim ? 'over' : ''}">${kd(sp)}</b>${lim ? ' <span class="muted">/ ' + kd(lim) + '</span>' : ''}</span></div>${bar}${note}</div>`;
}
function rStats() {
  for (const b of $('seg').children) b.classList.toggle('on', b.dataset.m === sMode);
  sMode === 'w' ? rWeek() : rMonth();
}
function rWeek() {
  const ws = addDays(wkStart(todayD()), wOff * 7), we = addDays(ws, 6), from = ymd(ws), to = ymd(we);
  $('sRange').textContent = ws.getDate() + (ws.getMonth() !== we.getMonth() ? ' ' + MONTHS[ws.getMonth()] : '') + ' – ' + we.getDate() + ' ' + MONTHS[we.getMonth()] + (wOff === 0 ? ' (هالأسبوع)' : '');
  $('sNext').disabled = wOff >= 0;
  const bc = byCat(from, to), wc = S.cats.filter(c => c.type === 'w'), L = weekLimit();
  const sp = wc.reduce((t, c) => t + (bc[c.id] || 0), 0), all = sumBy(from, to);
  let h = '<div class="hero">';
  if (L > 0) {
    const left = L - sp, cur = wOff === 0, daysLeft = cur ? Math.round((we - todayD()) / 864e5) + 1 : 0;
    h += `<div class="muted">${left < 0 ? 'تعديت المخصص هالأسبوع بـ' : cur ? 'باقي لك تصرف هالأسبوع' : 'باقي من مخصص هالأسبوع'}</div>
      <div class="big${left < 0 ? ' neg' : ''}"><span class="num">${kd(Math.abs(left))}</span> <small>د.ك</small></div>
      <div class="bar"><i style="width:${Math.min(100, sp / L * 100).toFixed(1)}%;--bc:${left < 0 ? 'var(--r)' : 'var(--t)'}"></i></div>
      <div class="muted">صرفت ${K(sp)} من ${K(L)}${cur ? ' · باقي ' + (daysLeft === 1 ? 'يوم واحد' : daysLeft === 2 ? 'يومين' : daysLeft + ' أيام') : ''}</div>`;
    if (cur && left > 0 && daysLeft > 0) h += `<div class="muted">يعني تقدر تصرف ${K(Math.floor(left / daysLeft))} باليوم</div>`;
  } else {
    h += `<div class="muted">صرفت هالأسبوع</div><div class="big"><span class="num">${kd(all)}</span> <small>د.ك</small></div>
      <div class="muted">حدد مبالغ للفئات الأسبوعية من الإعدادات عشان تشوف كم باقي لك</div>`;
  }
  h += '</div><div class="lbl">المصاريف الأسبوعية</div>';
  h += wc.length ? wc.map(c => barRow(c, bc[c.id] || 0, c.limit)).join('') : '<div class="empty">ما في فئات أسبوعية</div>';
  h += `<div class="row"><span>مصاريف شهرية صارت هالأسبوع</span>${K(all - sp)}</div>`;
  h += `<div class="row"><span><b>كل مصاريف الأسبوع</b></span>${K(all)}</div>`;
  // مقارنة بالأسابيع اللي قبل
  const prev = [];
  for (let k = 1; k <= 4; k++) { const s = addDays(ws, -7 * k); prev.push([k, sumBy(ymd(s), ymd(addDays(s, 6)), isW)]); }
  const mx = Math.max(sp, L, ...prev.map(p => p[1]), 1);
  const lab = k => k === 1 ? 'اللي فات' : k === 2 ? 'قبل أسبوعين' : 'قبل ' + k + ' أسابيع';
  h += '<div class="lbl">مقارنة المصاريف الأسبوعية</div><div class="wbars">' +
    [[0, sp], ...prev].map(([k, v]) => `<div class="wb"><span>${k ? lab(k) : '<b>هالأسبوع</b>'}</span><div class="bar"><i style="width:${(v / mx * 100).toFixed(1)}%;--bc:${L && v > L ? 'var(--r)' : k ? 'var(--b)' : 'var(--t)'}"></i></div><span class="num${L && v > L ? ' over' : ''}">${kd(v)}</span></div>`).join('') + '</div>';
  $('stats').innerHTML = h;
}
function rMonth() {
  const m = monthOf(mOff), [from, to] = monthRange(m);
  $('sRange').textContent = fmtMonth(m);
  $('sNext').disabled = mOff >= 0;
  const bc = byCat(from, to), all = sumBy(from, to);
  const pm = monthOf(mOff - 1), [pf, pt] = monthRange(pm), prevAll = sumBy(pf, pt);
  let h = `<div class="hero"><div class="muted">${S.salary ? 'المعاش ' + K(S.salary) + ' · ' : ''}صرفت ${mOff === 0 ? 'هالشهر لين الحين' : 'بهالشهر'}</div>
    <div class="big"><span class="num">${kd(all)}</span> <small>د.ك</small></div>`;
  if (S.salary) {
    if (mOff === 0) {
      // المتوقع: الأكبر بين اللي صرفته والمخصص لكل فئة
      const dim = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
      const proj = S.cats.reduce((t, c) => { const s = bc[c.id] || 0, lim = c.type === 'w' ? Math.round(c.limit * dim / 7) : c.limit; return t + Math.max(s, lim); }, 0);
      const sv = S.salary - proj;
      h += `<div class="muted">المتوقع يتوفر لك آخر الشهر: <b class="num ${sv < 0 ? 'over' : 'good'}">≈ ${kd(sv)}</b></div>`;
    } else {
      const sv = S.salary - all;
      h += `<div class="muted">توفر لك: <b class="num ${sv < 0 ? 'over' : 'good'}">${kd(sv)}</b></div>`;
    }
  }
  h += `<div class="muted">${MONTHS[pm.getMonth()]}: ${K(prevAll)}</div></div>`;
  const mc = S.cats.filter(c => c.type === 'm'), wc = S.cats.filter(c => c.type === 'w');
  h += '<div class="lbl">المصاريف الشهرية</div>' + (mc.length ? mc.map(c => barRow(c, bc[c.id] || 0, c.limit)).join('') : '<div class="empty">ما في فئات شهرية</div>');
  h += '<div class="lbl">الفئات الأسبوعية بهالشهر</div>' +
    wc.map(c => barRow(c, bc[c.id] || 0, 0, c.limit ? 'مخصص ' + kd(c.limit) + ' بالأسبوع' : '')).join('');
  h += `<div class="row"><span><b>كل مصاريف الشهر</b></span>${K(all)}</div>`;
  $('stats').innerHTML = h;
}
$('seg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sMode = b.dataset.m; rStats(); } });
$('sPrev').addEventListener('click', () => { sMode === 'w' ? wOff-- : mOff--; rStats(); });
$('sNext').addEventListener('click', () => { if (sMode === 'w') { if (wOff < 0) wOff++; } else if (mOff < 0) mOff++; rStats(); });

/* ---------- prefs ---------- */
function rPrefs() {
  if (document.activeElement !== $('salary')) $('salary').value = amtStr(S.salary);
  $('catList').innerHTML = S.cats.map(c => `<button class="cr" data-cat="${esc(c.id)}"><i class="sw" style="--c:${esc(c.color)}"></i><span class="nm">${esc(c.name)}</span>${c.limit ? K(c.limit) : '<span class="muted">بدون مبلغ</span>'}<span class="tg ${c.type}">${c.type === 'w' ? 'أسبوعي' : 'شهري'}</span><span class="chev">‹</span></button>`).join('') +
    '<button class="addrow" data-cat="">+ إضافة فئة</button>';
  const plan = monthPlan();
  $('plan').innerHTML = `<div class="r"><span>مخصص للصرف بالشهر</span><span class="num">≈ ${kd(plan)}</span></div>` +
    (S.salary ? `<div class="r"><span>يتوفر لك من المعاش</span><span class="num ${S.salary - plan < 0 ? 'over' : 'good'}">≈ ${kd(S.salary - plan)}</span></div>` : '') +
    `<div class="r muted">الأسبوعي محسوب على ${WEEKS_PER_MONTH.toFixed(2)} أسبوع بالشهر</div>`;
  $('preList').innerHTML = S.presets.map(p => `<button class="cr" data-pre="${esc(p.id)}"><i class="sw" style="--c:${esc(cat(p.c).color)}"></i><span class="nm">${esc(p.name)} <span class="muted">· ${esc(cat(p.c).name)}</span></span>${K(p.a)}<span class="chev">‹</span></button>`).join('') +
    '<button class="addrow" data-pre="">+ إضافة اختصار</button>';
}
$('salary').addEventListener('change', e => { S.salary = parseAmt(e.target.value); save(); rPrefs(); toast('تم حفظ المعاش'); });
$('catList').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (b) openCat(b.dataset.cat); });
$('preList').addEventListener('click', e => { const b = e.target.closest('[data-pre]'); if (b) openPreset(b.dataset.pre); });
$('backupBtn').addEventListener('click', openBackup);

/* ---------- sheet ---------- */
let sheetOpen = false;
function openSheet(html) {
  $('sheet').innerHTML = html;
  $('sheet').hidden = $('scrim').hidden = false;
  if (!sheetOpen) { sheetOpen = true; history.pushState({sheet: 1}, ''); }
}
function closeSheet(fromPop) {
  if (!sheetOpen) return;
  sheetOpen = false;
  $('sheet').hidden = $('scrim').hidden = true;
  $('sheet').innerHTML = '';
  if (!fromPop) history.back();
}
addEventListener('popstate', () => { if (sheetOpen) closeSheet(true); });
$('scrim').addEventListener('click', () => closeSheet());
const head = t => `<h3><span>${t}</span><button class="x" data-x aria-label="إغلاق">✕</button></h3>`;
$('sheet').addEventListener('click', e => { if (e.target.closest('[data-x]')) closeSheet(); });
// زر الحذف يحتاج ضغطتين
function twoTap(btn, fn) {
  btn.addEventListener('click', () => {
    if (btn.classList.contains('sure')) return fn();
    btn.classList.add('sure'); btn.dataset.t = btn.textContent; btn.textContent = 'متأكد؟ اضغط مرة ثانية';
    setTimeout(() => { if (btn.isConnected) { btn.classList.remove('sure'); btn.textContent = btn.dataset.t; } }, 3000);
  });
}
function pickCats(box, get, set) {
  box.addEventListener('click', e => {
    const b = e.target.closest('.cat'); if (!b) return;
    set(b.dataset.id);
    for (const x of box.children) x.classList.toggle('on', x.dataset.id === get());
  });
}

function openItem(id) {
  const it = S.items.find(i => i.id === id); if (!it) return;
  let c = cat(it.c).id;
  openSheet(head('تعديل المصروف') + `
    <label class="f"><span>المبلغ</span><input id="e-a" class="n" inputmode="decimal" value="${amtStr(it.a)}" autocomplete="off"></label>
    <div class="lbl">الفئة</div><div class="cats sheet-cats" id="e-c">${catTiles(c)}</div>
    <label class="f"><span>التاريخ</span><input id="e-d" type="date" value="${esc(it.d)}"></label>
    <label class="f"><span>ملاحظة</span><input id="e-n" value="${esc(it.n)}" autocomplete="off" style="text-align:right"></label>
    <div class="btns"><button class="pri" id="e-save">حفظ</button><button class="del" id="e-del">حذف</button></div>`);
  pickCats($('e-c'), () => c, v => c = v);
  $('e-save').addEventListener('click', () => {
    const a = parseAmt($('e-a').value), d = $('e-d').value;
    if (!a) { $('e-a').focus(); return toast('اكتب مبلغ صحيح'); }
    if (!d) return toast('اختار التاريخ');
    const n = $('e-n').value.trim();
    closeSheet();
    change(() => Object.assign(it, {a, c, d, n}), 'تم تعديل المصروف');
  });
  twoTap($('e-del'), () => {
    closeSheet();
    change(() => S.items = S.items.filter(i => i.id !== id), 'تم حذف ' + kd(it.a) + ' د.ك');
  });
}

function openCat(id) {
  const ex = S.cats.find(c => c.id === id);
  const c = ex ? {...ex} : {id: uid(), name: '', color: PAL[S.cats.length % PAL.length], type: 'w', limit: 0};
  const prev = () => { const p = $('c-prev'); p.style.setProperty('--c', c.color); p.textContent = c.name || 'فئة جديدة'; };
  openSheet(head(ex ? 'تعديل فئة' : 'فئة جديدة') + `
    <div class="prev"><div class="cat" id="c-prev"></div></div>
    <label class="f"><span>الاسم</span><input id="c-n" value="${esc(c.name)}" maxlength="24" autocomplete="off" style="text-align:right"></label>
    <div class="lbl">اللون</div>
    <div class="pal" id="c-pal">${PAL.map(p => `<button class="pc${p === c.color ? ' on' : ''}" data-c="${p}" style="--c:${p}" aria-label="لون"></button>`).join('')}</div>
    <label class="custom"><i class="rainbow"></i><span>لون ثاني… (تختاره بنفسك)</span><input type="color" id="c-col" value="${esc(c.color)}"></label>
    <div class="lbl">نوع الصرف</div>
    <div class="seg2" id="c-t"><button data-t="w">أسبوعي</button><button data-t="m">شهري</button></div>
    <label class="f"><span id="c-ll">المبلغ المخصص</span><input id="c-l" class="n" inputmode="decimal" value="${amtStr(c.limit)}" placeholder="اختياري" autocomplete="off"></label>
    <div class="btns"><button class="pri" id="c-save">حفظ</button>${ex && ex.id !== 'other' ? '<button class="del" id="c-del">حذف الفئة</button>' : ''}</div>
    ${ex && ex.id !== 'other' ? '<p>لو حذفت الفئة، مصاريفها تنتقل لفئة «أخرى».</p>' : ''}`);
  prev();
  const segT = () => { for (const b of $('c-t').children) b.classList.toggle('on', b.dataset.t === c.type); $('c-ll').textContent = c.type === 'w' ? 'المبلغ بالأسبوع' : 'المبلغ بالشهر'; };
  segT();
  const setCol = v => { c.color = v; for (const b of $('c-pal').children) b.classList.toggle('on', b.dataset.c === v); prev(); };
  $('c-pal').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) setCol(b.dataset.c); });
  $('c-col').addEventListener('input', e => setCol(e.target.value));
  $('c-n').addEventListener('input', e => { c.name = e.target.value.trim(); prev(); });
  $('c-t').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { c.type = b.dataset.t; segT(); } });
  $('c-save').addEventListener('click', () => {
    if (!c.name) { $('c-n').focus(); return toast('اكتب اسم الفئة'); }
    c.limit = parseAmt($('c-l').value);
    closeSheet();
    change(() => { if (ex) Object.assign(ex, c); else S.cats.splice(S.cats.findIndex(x => x.id === 'other'), 0, c); }, ex ? 'تم حفظ الفئة' : 'تمت إضافة الفئة');
  });
  if ($('c-del')) twoTap($('c-del'), () => {
    closeSheet();
    change(() => {
      S.cats = S.cats.filter(x => x.id !== id);
      for (const i of S.items) if (i.c === id) i.c = 'other';
      for (const p of S.presets) if (p.c === id) p.c = 'other';
    }, 'تم حذف الفئة');
  });
}

function openPreset(id) {
  const ex = S.presets.find(p => p.id === id);
  const p = ex ? {...ex} : {id: uid(), name: '', a: 0, c: S.cats[0].id};
  p.c = cat(p.c).id;
  openSheet(head(ex ? 'تعديل اختصار' : 'اختصار جديد') + `
    <label class="f"><span>الاسم</span><input id="p-n" value="${esc(p.name)}" maxlength="24" placeholder="مثلاً: قهوة الصبح" autocomplete="off" style="text-align:right"></label>
    <label class="f"><span>المبلغ</span><input id="p-a" class="n" inputmode="decimal" value="${amtStr(p.a)}" autocomplete="off"></label>
    <div class="lbl">الفئة</div><div class="cats sheet-cats" id="p-c">${catTiles(p.c)}</div>
    <div class="btns"><button class="pri" id="p-save">حفظ</button>${ex ? '<button class="del" id="p-del">حذف</button>' : ''}</div>`);
  pickCats($('p-c'), () => p.c, v => p.c = v);
  $('p-save').addEventListener('click', () => {
    p.name = $('p-n').value.trim(); p.a = parseAmt($('p-a').value);
    if (!p.name) { $('p-n').focus(); return toast('اكتب اسم للاختصار'); }
    if (!p.a) { $('p-a').focus(); return toast('اكتب مبلغ صحيح'); }
    closeSheet();
    change(() => { if (ex) Object.assign(ex, p); else S.presets.push(p); }, 'تم حفظ الاختصار');
  });
  if (ex) twoTap($('p-del'), () => { closeSheet(); change(() => S.presets = S.presets.filter(x => x.id !== id), 'تم حذف الاختصار'); });
}

function openBackup() {
  const data = JSON.stringify(S);
  openSheet(head('نسخة احتياطية') + `
    <p>عندك ${S.items.length} مصروف محفوظ. احفظ النسخة بمكان آمن (الواتساب، الملاحظات، أو Google Drive).</p>
    <div class="btns" style="margin-top:0"><button class="pri" id="b-share">مشاركة / حفظ ملف</button><button class="sec" id="b-copy">نسخ كنص</button></div>
    <div class="lbl" style="margin-top:18px">استرجاع نسخة</div>
    <p>الاسترجاع يستبدل كل البيانات اللي على الجوال الحين بالنسخة.</p>
    <textarea id="b-txt" placeholder="الصق النص هني…" aria-label="نص النسخة"></textarea>
    <div class="btns"><button class="sec" id="b-paste">استرجاع من النص</button><label class="sec filebtn btn-like" style="flex:1;padding:12px;border-radius:12px;font-weight:700;text-align:center">من ملف<input type="file" id="b-file" accept=".json,application/json,text/plain"></label></div>`);
  const name = 'masarif-' + today() + '.json';
  $('b-share').addEventListener('click', async () => {
    const file = new File([data], name, {type: 'application/json'});
    try {
      if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({files: [file], title: 'نسخة مصاريفي'}); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('تم تنزيل الملف');
  });
  $('b-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(data); toast('تم النسخ، الصقه بالواتساب أو الملاحظات'); }
    catch (e) { $('b-txt').value = data; $('b-txt').select(); toast('انسخ النص من المربع'); }
  });
  const restore = txt => {
    let n; try { n = JSON.parse(txt.trim()); } catch (e) { return toast('النص مو صحيح'); }
    if (!valid(n)) return toast('هذي مو نسخة من مصاريفي');
    closeSheet();
    change(() => { S = n; }, 'تم الاسترجاع (' + n.items.length + ' مصروف)');
  };
  twoTap($('b-paste'), () => restore($('b-txt').value));
  $('b-file').addEventListener('change', async e => { const f = e.target.files[0]; if (f) restore(await f.text()); });
}

/* ---------- start ---------- */
// لو انفتح التطبيق بعد منتصف الليل، يحدث "اليوم"
document.addEventListener('visibilitychange', () => { if (!document.hidden && !sheetOpen) render(); });
addEventListener('storage', e => { if (e.key === KEY) { try { const n = JSON.parse(e.newValue); if (valid(n)) { S = n; render(); } } catch (er) {} } });
go('add');
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
