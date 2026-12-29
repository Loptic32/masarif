'use strict';
{
/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseD = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
const todayD = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const today = () => ymd(new Date());
const wkStart = d => addDays(d, -((d.getDay() + 1) % 7)); // الأسبوع يبدأ السبت
const DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const fmtDay = d => DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
const fmtDM = d => d.getDate() + ' ' + MONTHS[d.getMonth()];
const fmtFull = s => { const d = parseD(s); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };
const fmtMonth = d => MONTHS[d.getMonth()] + ' ' + d.getFullYear();
const kd = f => (f / 1000).toLocaleString('en-US', {minimumFractionDigits: 3, maximumFractionDigits: 3});
const K = f => '<span class="num">' + kd(f) + '</span>';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const WEEKS_PER_MONTH = 30.44 / 7;

// يقبل الأرقام العربية والفاصلة العربية، ويجمع لو انكتب 2.5+1.25
// 1,250.500 فيها فاصلتين: الأخيرة للفلوس، واللي قبلها للألوف. و3,250 بروحها يعني 3 دنانير و250 فلس
function parseAmt(s) {
  s = String(s ?? '').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776)
    .replace(/[\d.,٫،]+/g, x => /^\d{1,3}([.,٫،]\d{3})+[.,٫،]\d+$/.test(x) ? x.replace(/[.,٫،](?=.*[.,٫،])/g, '') : x)
    .replace(/[٫,،]/g, '.').replace(/[−–]/g, '-').replace(/[^\d.+-]/g, '');
  const parts = s.match(/[+-]?[^+-]+/g) || [];
  let t = 0;
  for (const p of parts) { const v = parseFloat(p); if (isFinite(v)) t += v; }
  return t > 0 ? Math.round(t * 1000) : 0;
}
const amtStr = f => f ? (f / 1000).toFixed(3) : '';

/* ---------- data ---------- */
const KEY = 'masarif.v1';
const PAL = ['#ff4d5e','#ff8a1f','#ffd21f','#a3e635','#2fdc7c','#14b8a6','#1fc8d0','#38bdf8','#4f6bff','#8b5cf6','#c084fc','#ee4fc7','#f472b6','#e8913a','#a16207','#8f9ee6'];
const DEF = [['أكل ومطاعم','#ff4d5e','w'],['قهوة','#e8913a','w'],['بقالة','#1fc8d0','w'],['بنزين ومواصلات','#ffd21f','w'],
  ['فواتير','#4f6bff','m'],['تسوق','#ee4fc7','m'],['صحة','#2fdc7c','m'],['ترفيه','#ff8a1f','m']];
const fresh = () => migrate({v: 1, salary: 0,
  cats: [...DEF.map(([name, color, type], i) => ({id: 'c' + i, name, color, type, limit: 0})), {id: 'other', name: 'أخرى', color: '#8f9ee6', type: 'm', limit: 0}],
  items: [], presets: []});
// يحوّل أي نسخة قديمة للشكل الجديد (بدون ما يضيع شي)
function migrate(s) {
  if (!s || (s.v !== 1 && s.v !== 2) || !Array.isArray(s.cats) || !Array.isArray(s.items) || !s.cats.some(c => c.id === 'other')) return null;
  s.v = 2;
  s.salary = s.salary || 0;
  s.startDay = Math.min(28, Math.max(1, s.startDay | 0 || 1));
  s.presets = Array.isArray(s.presets) ? s.presets : [];
  s.methods = Array.isArray(s.methods) && s.methods.length ? s.methods : [{id: 'cash', name: 'كاش'}, {id: 'knet', name: 'كي نت'}];
  s.recurring = Array.isArray(s.recurring) ? s.recurring : [];
  s.annual = Array.isArray(s.annual) ? s.annual : [];
  s.goals = Array.isArray(s.goals) ? s.goals : [];
  if (!s.methods.some(m => m.id === s.lastP)) s.lastP = s.methods[0].id;
  s.listMode = s.listMode === 'list' ? 'list' : 'cal';
  s.incomes = Array.isArray(s.incomes) ? s.incomes : [];
  s.incTypes = Array.isArray(s.incTypes) && s.incTypes.length ? s.incTypes : [['bonus','💼','بونص'],['gift','🎁','هدية'],['sale','🏷️','بيع'],['trans','💸','تحويل وصلني'],['other','➕','ثاني']].map(([id, icon, name]) => ({id, icon, name}));
  if (typeof s.lastBackup !== 'string') s.lastBackup = ymd(todayD());
  if (typeof s.sumSeen !== 'string') s.sumSeen = ymd(wkStart(todayD()));
  return s;
}

let S;
try { S = migrate(JSON.parse(localStorage.getItem(KEY))); } catch (e) { S = null; }
if (!S) S = fresh();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('ما قدرت أحفظ! تأكد من مساحة الجوال'); }
}
save();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const cat = id => S.cats.find(c => c.id === id) || S.cats.find(c => c.id === 'other');
const meth = id => S.methods.find(m => m.id === id);
const sumBy = (from, to, pred) => S.items.reduce((t, i) => i.d >= from && i.d <= to && (!pred || pred(i)) ? t + i.a : t, 0);
const incT = id => S.incTypes.find(t => t.id === id) || {id: '', icon: '➕', name: 'دخل'};
const incSum = (from, to) => S.incomes.reduce((t, x) => x.d >= from && x.d <= to ? t + x.a : t, 0);
const byCat = (from, to) => { const m = {}; for (const i of S.items) if (i.d >= from && i.d <= to) m[cat(i.c).id] = (m[cat(i.c).id] || 0) + i.a; return m; };
const isW = i => cat(i.c).type === 'w';

/* ---------- periods ---------- */
// الشهر يبدأ من يوم المعاش
function perStart(d) { const s = S.startDay; return d.getDate() >= s ? new Date(d.getFullYear(), d.getMonth(), s) : new Date(d.getFullYear(), d.getMonth() - 1, s); }
function perOf(off) { const a = addMonths(perStart(todayD()), off); return [a, addDays(addMonths(a, 1), -1)]; }
const perLabel = ([a, b]) => S.startDay === 1 ? fmtMonth(a) : fmtDM(a) + ' – ' + fmtDM(b);
const perShort = ([a, b]) => MONTHS[(S.startDay === 1 ? a : b).getMonth()];
// بداية ونهاية الفترة (أسبوع أو شهر) اللي فيها تاريخ معين
const spanOf = (type, d) => { if (type === 'w') { const a = wkStart(d); return [a, addDays(a, 6)]; } const a = perStart(d); return [a, addDays(addMonths(a, 1), -1)]; };
const nextSpan = (type, a) => type === 'w' ? addDays(a, 7) : addMonths(a, 1);

// ترحيل الباقي: مجموع (المخصص - المصروف) لكل الفترات من يوم تشغيل الترحيل لين الفترة اللي قبل
function carry(c, curStart) {
  if (!c.roll || !c.limit || !c.rollFrom) return 0;
  let [p] = spanOf(c.type, parseD(c.rollFrom)), t = 0, g = 0;
  while (p < curStart && g++ < 600) {
    const e = addDays(nextSpan(c.type, p), -1);
    t += c.limit - sumBy(ymd(p), ymd(e), i => cat(i.c).id === c.id);
    p = nextSpan(c.type, p);
  }
  return t;
}
const effLim = (c, start) => c.limit ? c.limit + carry(c, start) : 0;
const weekLim = ws => S.cats.reduce((t, c) => c.type === 'w' ? t + effLim(c, ws) : t, 0);
const annualPer = a => { const t = todayD(); let d = new Date(t.getFullYear(), a.m - 1, a.d); if (d < t) d = new Date(t.getFullYear() + 1, a.m - 1, a.d); const ml = (d.getFullYear() - t.getFullYear()) * 12 + d.getMonth() - t.getMonth(); return {due: d, left: ml, per: Math.ceil(a.a / Math.max(1, ml))}; };
const monthPlan = () => S.cats.reduce((t, c) => t + (c.type === 'w' ? Math.round(c.limit * WEEKS_PER_MONTH) : c.limit), 0);
const annualMonthly = () => S.annual.reduce((t, a) => t + Math.round(a.a / 12), 0);

/* ---------- undo + toast ---------- */
let toastT, undoFn = null;
function toast(msg, undo, sub, bad) {
  $('toastMsg').innerHTML = esc(msg) + (sub ? '<small>' + esc(sub) + '</small>' : '');
  $('toast').classList.toggle('bad', !!bad);
  undoFn = undo || null;
  $('toastUndo').hidden = !undo;
  $('toast').classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => $('toast').classList.remove('show'), undo ? (sub ? 6000 : 5000) : 2500);
}
$('toastUndo').addEventListener('click', () => {
  if (undoFn) { undoFn(); undoFn = null; }
  $('toast').classList.remove('show');
});
// يحفظ نسخة قبل أي تغيير عشان التراجع
// subFn (اختياري) يرجع سطر ثاني للرسالة بعد التغيير: {t, bad}
function change(fn, msg, subFn) {
  const snap = JSON.stringify(S);
  fn(); save(); render();
  const sub = subFn ? subFn() : null;
  toast(msg, () => { S = JSON.parse(snap); save(); render(); if (sheetOpen && curSheet) curSheet(); toast('تم التراجع'); }, sub && sub.t, sub && sub.bad);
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

/* ---------- shared bits ---------- */
function catTiles(sel) {
  return S.cats.map(c => `<button class="cat${c.id === sel ? ' on' : ''}" data-id="${esc(c.id)}" style="--c:${esc(c.color)}">${esc(c.name)}</button>`).join('');
}
const payChips = sel => S.methods.map(m => `<button class="pm${m.id === sel ? ' on' : ''}" data-p="${esc(m.id)}">${esc(m.name)}</button>`).join('');
function itemRow(i, withDate) {
  const c = cat(i.c), m = meth(i.p);
  return `<button class="row" data-item="${esc(i.id)}"><span class="d"><i class="dot" style="--c:${esc(c.color)}"></i>${esc(c.name)}${i.n ? ' <span class="muted">· ' + esc(i.n) + '</span>' : ''}</span>${withDate ? '<span class="tagd">' + esc(fmtDM(parseD(i.d))) + '</span>' : ''}${m && S.methods.length > 1 ? '<span class="tagm">' + esc(m.name) + '</span>' : ''}${K(i.a)}</button>`;
}
function incRow(x, withDate) {
  const t = incT(x.t);
  return `<button class="row inc" data-inc="${esc(x.id)}"><span class="d"><span class="ie">${esc(t.icon)}</span>${esc(t.name)}${x.n ? ' <span class="muted">· ' + esc(x.n) + '</span>' : ''}</span>${withDate ? '<span class="tagd">' + esc(fmtDM(parseD(x.d))) + '</span>' : ''}<b class="num good">+${kd(x.a)}</b></button>`;
}
document.addEventListener('click', e => {
  const r = e.target.closest('[data-item]'); if (r) return openItem(r.dataset.item);
  const n = e.target.closest('[data-inc]'); if (n) nav(() => openIncome(n.dataset.inc));
});

/* ---------- recurring (مصاريف ثابتة) ---------- */
function pending() {
  const t = todayD(), out = [];
  for (const r of S.recurring) {
    let [y, m] = r.start.split('-').map(Number); m--;
    for (let g = 0; g < 24; g++) {
      const d = new Date(y, m, Math.min(r.day, new Date(y, m + 1, 0).getDate()));
      if (d > t) break;
      const key = y + '-' + pad(m + 1);
      if (!r.done[key]) out.push({r, key, d});
      if (++m > 11) { m = 0; y++; }
    }
  }
  return out.sort((a, b) => a.d - b.d);
}
function rPend() {
  const p = pending();
  $('pend').innerHTML = p.map(({r, key, d}) => `<div class="pend" data-r="${esc(r.id)}" data-k="${key}">
    <div class="ph"><span><b>موعد ${esc(r.name)}</b> <span class="muted">· ${esc(fmtDM(d))}</span></span><i class="dot" style="--c:${esc(cat(r.c).color)}"></i></div>
    <div class="pr"><label class="pa"><input inputmode="decimal" value="${amtStr(r.a)}" aria-label="المبلغ" autocomplete="off"><span>د.ك</span></label>
    <button class="pok">سجّله</button><button class="pskip">تخطي</button></div></div>`).join('');
}
$('pend').addEventListener('click', e => {
  const box = e.target.closest('.pend'); if (!box) return;
  const r = S.recurring.find(x => x.id === box.dataset.r), key = box.dataset.k; if (!r) return;
  const d = ymd(new Date(+key.slice(0, 4), +key.slice(5) - 1, Math.min(r.day, new Date(+key.slice(0, 4), +key.slice(5), 0).getDate())));
  if (e.target.closest('.pok')) {
    const a = parseAmt(box.querySelector('input').value);
    if (!a) return toast('اكتب مبلغ صحيح');
    change(() => { S.items.push({id: uid(), a, c: r.c, d, n: r.name, p: r.p, t: Date.now()}); r.done[key] = 1; }, 'تم تسجيل ' + r.name + ' ' + kd(a) + ' د.ك', () => leftMsg(cat(r.c), d));
  } else if (e.target.closest('.pskip')) {
    change(() => { r.done[key] = 2; }, 'تم تخطي ' + r.name + ' لهالشهر');
  }
});

/* ---------- add ---------- */
let addDate = today(), dateMode = 'today';
function rAdd() {
  if (dateMode === 'today') addDate = today();
  if (dateMode === 'yest') addDate = ymd(addDays(todayD(), -1));
  const other = dateMode === 'other';
  for (const b of $('dchips').children) b.classList.toggle('on', b.dataset.m === dateMode);
  $('dlabel').textContent = other ? fmtDay(parseD(addDate)) : 'تاريخ ثاني…';
  $('dpick').value = addDate; $('dpick').max = today();
  // شريط الأسبوع
  const ws = wkStart(todayD()), from = ymd(ws), to = ymd(addDays(ws, 6));
  const L = weekLim(ws), sp = sumBy(from, to, isW);
  const wk = $('wk');
  if (S.cats.some(c => c.type === 'w' && c.limit)) {
    const left = L - sp;
    wk.className = 'wk' + (left < 0 ? ' over' : '');
    wk.innerHTML = `<span>${left < 0 ? 'تعديت هالأسبوع بـ ' + K(-left) : 'باقي هالأسبوع ' + K(left)}</span><div class="bar"><i style="width:${L > 0 ? Math.min(100, sp / L * 100).toFixed(1) : 100}%"></i></div><span class="tap" aria-hidden="true">‹</span>`;
  } else {
    wk.className = 'wk';
    wk.innerHTML = `<span>صرفت هالأسبوع ${K(sumBy(from, to))}</span><span class="sp"></span><span class="tap" aria-hidden="true">‹</span>`;
  }
  rPend();
  // تنبيه النسخة الاحتياطية: يطلع من بداية الشهر (يوم الراتب) لين ينزّل نسخة
  const needB = S.items.length > 0 && S.lastBackup < ymd(perStart(todayD()));
  $('bkb').hidden = !needB;
  if (needB) $('bkbSub').textContent = 'آخر نسخة: ' + fmtDM(parseD(S.lastBackup)) + ' · اضغط هني';
  $('paym').innerHTML = payChips(S.lastP);
  $('paym').hidden = S.methods.length < 2;
  $('cats').innerHTML = catTiles();
  $('presets').innerHTML = S.presets.length
    ? S.presets.map(p => `<button data-id="${esc(p.id)}" style="--c:${esc(cat(p.c).color)}">${esc(p.name)} <span class="num">${kd(p.a)}</span></button>`).join('')
    : '<span class="hint">تقدر تضيف اختصارات من الإعدادات</span>';
  const items = S.items.filter(i => i.d === addDate).sort((a, b) => b.t - a.t);
  $('dayTitle').innerHTML = (addDate === today() ? 'مصاريف اليوم' : 'مصاريف ' + esc(fmtDay(parseD(addDate)))) + ' — ' + K(items.reduce((t, i) => t + i.a, 0));
  $('dayList').innerHTML = items.length ? items.map(i => itemRow(i)).join('') : '<div class="empty">ما سجلت شي لهاليوم</div>';
}
$('dchips').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; // "تاريخ ثاني" يفتح التقويم مباشرة
  dateMode = b.dataset.m; rAdd();
});
$('dpick').addEventListener('change', e => {
  const v = e.target.value; if (!v) return;
  addDate = v > today() ? today() : v;
  dateMode = addDate === today() ? 'today' : addDate === ymd(addDays(todayD(), -1)) ? 'yest' : 'other';
  rAdd();
});
$('paym').addEventListener('click', e => {
  const b = e.target.closest('[data-p]'); if (!b) return;
  S.lastP = b.dataset.p; save();
  for (const x of $('paym').children) x.classList.toggle('on', x === b);
});
function addItem(a, c, n) {
  const it = {id: uid(), a, c, d: addDate, n: n || '', p: S.lastP, t: Date.now()};
  change(() => S.items.push(it), 'تم حفظ ' + kd(a) + ' د.ك — ' + cat(c).name, () => leftMsg(cat(c), it.d));
}
// شكثر باقي في الفئة بالفترة اللي فيها التاريخ (أسبوع أو شهر على حسب الفئة)
function leftMsg(c, d) {
  const [a, b] = spanOf(c.type, parseD(d)), cur = todayD() >= a && todayD() <= b;
  const per = c.type === 'w' ? (cur ? 'هالأسبوع' : 'ذاك الأسبوع') : (cur ? 'هالشهر' : 'ذاك الشهر');
  const sp = sumBy(ymd(a), ymd(b), i => cat(i.c).id === c.id);
  if (!c.limit) return {t: 'صرفت ' + kd(sp) + ' على ' + c.name + ' ' + per};
  const left = effLim(c, a) - sp;
  return left >= 0 ? {t: 'باقي لك ' + kd(left) + ' في ' + c.name + ' ' + per}
    : {t: 'تعديت حد ' + c.name + ' ' + per + ' بـ ' + kd(-left), bad: true};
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

/* ---------- list + calendar ---------- */
let lOff = 0, calSel = null;
const monthOf = off => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth() + off, 1); };
const monthRange = m => [ymd(m), ymd(new Date(m.getFullYear(), m.getMonth() + 1, 0))];
let qScope = 'all', qPay = '', qcWant = null;
function rList() {
  const m = monthOf(lOff), [from, to] = monthRange(m), cal = S.listMode === 'cal';
  for (const b of $('lseg').children) b.classList.toggle('on', b.dataset.m === S.listMode);
  $('lMonth').textContent = fmtMonth(m);
  $('lNext').disabled = lOff >= 0;
  const q = $('q').value.trim().toLowerCase(), all = !cal && !!q && qScope === 'all';
  $('cal').hidden = !cal; $('filters').hidden = cal;
  $('qx').hidden = !q;
  $('qscope').hidden = cal || !q;
  $('qpay').hidden = cal || S.methods.length < 2;
  $('lnav').hidden = all;
  if (cal) return rCal(m, from, to);
  for (const b of $('qscope').children) b.classList.toggle('on', b.dataset.s === qScope);
  if (qPay && !meth(qPay)) qPay = '';
  $('qpay').innerHTML = `<button class="pm${qPay ? '' : ' on'}" data-p="">الكل</button>` + S.methods.map(x => `<button class="pm${x.id === qPay ? ' on' : ''}" data-p="${esc(x.id)}">${esc(x.name)}</button>`).join('');
  const sel = $('qc'), cur = qcWant !== null ? qcWant : sel.value; qcWant = null;
  sel.innerHTML = '<option value="">كل الفئات</option>' + S.cats.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  sel.value = S.cats.some(c => c.id === cur) ? cur : '';
  const qc = sel.value, filt = !!(q || qc || qPay);
  // لو كتب رقم يدور بالمبلغ بعد (مثل 1.250)
  const qa = /^[\d٠-٩.,٫،\s]+$/.test(q) ? parseAmt(q) : 0;
  const items = S.items.filter(i => (all || (i.d >= from && i.d <= to)) && (!qc || cat(i.c).id === qc) && (!qPay || i.p === qPay) &&
    (!q || (i.n || '').toLowerCase().includes(q) || cat(i.c).name.toLowerCase().includes(q) || (qa && i.a === qa)))
    .sort((a, b) => a.d === b.d ? b.t - a.t : a.d < b.d ? 1 : -1);
  const incs = qc || qPay ? [] : S.incomes.filter(x => (all || (x.d >= from && x.d <= to)) &&
    (!q || (x.n || '').toLowerCase().includes(q) || incT(x.t).name.toLowerCase().includes(q) || (qa && x.a === qa)));
  if (!items.length && !incs.length) { $('list').innerHTML = '<div class="empty">ما في مصاريف' + (filt ? ' تطابق البحث' + (all ? '' : ' بهالشهر') : ' بهالشهر') + '</div>'; return; }
  const total = items.reduce((t, i) => t + i.a, 0);
  let h = filt ? `<div class="sum"><span>${items.length === 1 ? 'نتيجة وحدة' : items.length + ' نتيجة'}${all ? ' في كل الشهور' : ''}</span>${K(total)}</div>`
    : `<div class="dh"><span>المجموع (${items.length})</span>${K(total)}</div>`;
  const key = all ? i => i.d.slice(0, 7) : i => i.d;
  const ent = [...items.map(i => ({i})), ...incs.map(x => ({x}))].sort((a, b) => { const A = a.i || a.x, B = b.i || b.x; return A.d === B.d ? (a.x ? -1 : 0) - (b.x ? -1 : 0) || (B.t || B.ts || 0) - (A.t || A.ts || 0) : A.d < B.d ? 1 : -1; });
  let g = '';
  for (const e of ent) {
    const o = e.i || e.x;
    if (key(o) !== g) {
      g = key(o);
      const grp = items.filter(x => key(x) === g), sum = grp.reduce((t, x) => t + x.a, 0), isum = incs.reduce((t, x) => key(x) === g ? t + x.a : t, 0);
      const lab = all ? MONTHS[+g.slice(5) - 1] + ' ' + g.slice(0, 4) + ` <span class="muted">(${grp.length})</span>` : esc(fmtDay(parseD(g)));
      h += `<div class="dh"><span>${lab}</span><span>${grp.length ? K(sum) : ''}${isum ? ' <span class="good num">+' + kd(isum) + '</span>' : ''}</span></div>`;
    }
    h += e.i ? itemRow(e.i, all) : incRow(e.x, all);
  }
  $('list').innerHTML = h;
}
const shortNum = f => { const v = f / 1000; return v >= 100 ? Math.round(v) + '' : (+v.toFixed(v >= 10 ? 1 : 2)) + ''; };
function rCal(m, from, to) {
  const tot = {}, td = today();
  for (const i of S.items) if (i.d >= from && i.d <= to) tot[i.d] = (tot[i.d] || 0) + i.a;
  const incD = {}; for (const x of S.incomes) if (x.d >= from && x.d <= to) incD[x.d] = 1;
  const mx = Math.max(1, ...Object.values(tot));
  const lead = (m.getDay() + 1) % 7, dim = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  if (!calSel || calSel < from || calSel > to) calSel = td >= from && td <= to ? td : null;
  let h = '<div class="wd">' + ['سبت','أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة'].map(x => `<span>${x}</span>`).join('') + '</div><div class="grid">';
  for (let i = 0; i < lead; i++) h += '<span class="cd e"></span>';
  for (let d = 1; d <= dim; d++) {
    const k = ymd(new Date(m.getFullYear(), m.getMonth(), d)), v = tot[k] || 0;
    const lvl = !v ? 0 : v / mx < .34 ? 1 : v / mx < .67 ? 2 : 3;
    h += `<button class="cd l${lvl}${k === td ? ' today' : ''}${k === calSel ? ' sel' : ''}${k > td ? ' fut' : ''}" data-day="${k}" ${k > td ? 'disabled' : ''}>${incD[k] ? '<i class="idot"></i>' : ''}<b>${d}</b>${v ? '<span class="num">' + shortNum(v) + '</span>' : ''}</button>`;
  }
  h += '</div>';
  $('cal').innerHTML = `<div class="calw">${h}</div>`;
  const total = Object.values(tot).reduce((a, b) => a + b, 0);
  let l = `<div class="dh"><span>مجموع الشهر</span>${K(total)}</div>`;
  if (calSel) {
    const items = S.items.filter(i => i.d === calSel).sort((a, b) => b.t - a.t), incs = S.incomes.filter(x => x.d === calSel);
    const isum = incs.reduce((t, x) => t + x.a, 0);
    l += `<div class="dh"><span>${esc(fmtDay(parseD(calSel)))}</span><span>${K(tot[calSel] || 0)}${isum ? ' <span class="good num">+' + kd(isum) + '</span>' : ''}</span></div>` +
      incs.map(x => incRow(x)).join('') + (items.length ? items.map(i => itemRow(i)).join('') : incs.length ? '' : '<div class="empty">ما في مصاريف بهاليوم</div>');
  } else l += '<div class="empty">اضغط على يوم عشان تشوف مصاريفه</div>';
  $('list').innerHTML = l;
}
$('cal').addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b) { calSel = b.dataset.day; rList(); } });
$('lseg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.listMode = b.dataset.m; save(); rList(); } });
$('lPrev').addEventListener('click', () => { lOff--; rList(); });
$('lNext').addEventListener('click', () => { if (lOff < 0) { lOff++; rList(); } });
$('q').addEventListener('input', rList);
$('qx').addEventListener('click', () => { $('q').value = ''; rList(); $('q').focus(); });
$('qscope').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { qScope = b.dataset.s; rList(); } });
$('qpay').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { qPay = b.dataset.p; rList(); } });
$('qc').addEventListener('change', rList);

/* ---------- stats ---------- */
let sMode = 'w', wOff = 0, mOff = 0;
function barRow(c, sp, lim, cr, extra, tail) {
  let bar = '', note = '';
  const crTxt = cr ? ` · <span class="${cr > 0 ? 'good' : 'over'}">${cr > 0 ? '+' + kd(cr) + ' مرحّل' : '−' + kd(-cr) + ' منخصم'} من اللي قبل</span>` : '';
  if (c.limit) {
    const r = lim > 0 ? sp / lim : sp > 0 ? 2 : 1, cls = r > 1 ? 'over' : r >= .85 ? 'warn' : '';
    const col = r > 1 ? 'var(--r)' : r >= .85 ? 'var(--y)' : 'var(--t)';
    bar = `<div class="bar"><i style="width:${Math.min(100, r * 100).toFixed(1)}%;--bc:${col}"></i></div>`;
    note = sp > lim ? `<div class="muted"><span class="over">تعديت بـ ${K(sp - lim)}</span>${crTxt}</div>`
      : `<div class="muted"><span class="${cls}">باقي ${K(lim - sp)}${r >= .85 ? ' · قربت تخلص' : ''}</span>${tail || ''}${crTxt}</div>`;
  } else note = `<div class="muted">${extra || 'ما حددت مبلغ لهالفئة'}</div>`;
  return `<div class="bc" data-catp="${esc(c.id)}"><div class="h"><span><i class="dot" style="--c:${esc(c.color)}"></i>${esc(c.name)}</span><span class="amts"><b class="${c.limit && sp > lim ? 'over' : ''}">${kd(sp)}</b>${c.limit ? ' <span class="muted">/ ' + kd(lim) + '</span>' : ''}</span></div>${bar}${note}</div>`;
}
function rStats() {
  for (const b of $('seg').children) b.classList.toggle('on', b.dataset.m === sMode);
  sMode === 'w' ? rWeek() : rMonth();
}
function rWeek() {
  const ws = addDays(wkStart(todayD()), wOff * 7), we = addDays(ws, 6), from = ymd(ws), to = ymd(we);
  $('sRange').textContent = ws.getDate() + (ws.getMonth() !== we.getMonth() ? ' ' + MONTHS[ws.getMonth()] : '') + ' – ' + we.getDate() + ' ' + MONTHS[we.getMonth()] + (wOff === 0 ? ' (هالأسبوع)' : '');
  $('sNext').disabled = wOff >= 0;
  const bc = byCat(from, to), wc = S.cats.filter(c => c.type === 'w'), L = weekLim(ws), hasL = wc.some(c => c.limit);
  const sp = wc.reduce((t, c) => t + (bc[c.id] || 0), 0), all = sumBy(from, to);
  let h = '<div class="hero">';
  if (hasL) {
    const left = L - sp, cur = wOff === 0, daysLeft = cur ? Math.round((we - todayD()) / 864e5) + 1 : 0;
    h += `<div class="muted">${left < 0 ? 'تعديت المخصص هالأسبوع بـ' : cur ? 'باقي لك تصرف هالأسبوع' : 'باقي من مخصص هالأسبوع'}</div>
      <div class="big${left < 0 ? ' neg' : ''}"><span class="num">${kd(Math.abs(left))}</span> <small>د.ك</small></div>
      <div class="bar"><i style="width:${L > 0 ? Math.min(100, sp / L * 100).toFixed(1) : 100}%;--bc:${left < 0 ? 'var(--r)' : 'var(--t)'}"></i></div>
      <div class="muted">صرفت ${K(sp)} من ${K(L)}${cur ? ' · باقي ' + (daysLeft === 1 ? 'يوم واحد' : daysLeft === 2 ? 'يومين' : daysLeft + ' أيام') : ''}</div>`;
    if (cur && left > 0 && daysLeft > 0) h += `<div class="muted">يعني تقدر تصرف ${K(Math.floor(left / daysLeft))} باليوم</div>`;
  } else {
    h += `<div class="muted">صرفت هالأسبوع</div><div class="big"><span class="num">${kd(all)}</span> <small>د.ك</small></div>
      <div class="muted">حدد مبالغ للفئات الأسبوعية من الإعدادات عشان تشوف كم باقي لك</div>`;
  }
  h += '</div><div class="lbl">المصاريف الأسبوعية</div>';
  h += wc.length ? wc.map(c => barRow(c, bc[c.id] || 0, effLim(c, ws), carry(c, ws))).join('') : '<div class="empty">ما في فئات أسبوعية</div>';
  h += `<div class="row"><span>مصاريف شهرية صارت هالأسبوع</span>${K(all - sp)}</div>`;
  h += `<div class="row"><span><b>كل مصاريف الأسبوع</b></span>${K(all)}</div>`;
  if (wOff < 0) h += `<div class="btns"><button class="sec" data-wsum="${from}">ملخص هالأسبوع</button></div>`;
  const prev = [];
  for (let k = 1; k <= 4; k++) { const s = addDays(ws, -7 * k); prev.push([k, sumBy(ymd(s), ymd(addDays(s, 6)), isW), weekLim(s)]); }
  const mx = Math.max(sp, L, ...prev.map(p => p[1]), 1);
  const lab = k => k === 1 ? 'اللي فات' : k === 2 ? 'قبل أسبوعين' : 'قبل ' + k + ' أسابيع';
  h += '<div class="lbl">مقارنة المصاريف الأسبوعية</div><div class="wbars">' +
    [[0, sp, L], ...prev].map(([k, v, l]) => { const ov = hasL && v > l; return `<div class="wb"><span>${k ? lab(k) : '<b>هالأسبوع</b>'}</span><div class="bar"><i style="width:${(v / mx * 100).toFixed(1)}%;--bc:${ov ? 'var(--r)' : k ? 'var(--b)' : 'var(--t)'}"></i></div><span class="num${ov ? ' over' : ''}">${kd(v)}</span></div>`; }).join('') + '</div>';
  $('stats').innerHTML = h;
}
function donut(bc, total) {
  const rows = Object.entries(bc).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return '<div class="empty">ما في مصاريف بهالفترة</div>';
  let acc = 0;
  const gap = rows.length > 1 ? 1.2 : 0;
  const stops = rows.map(([id, v]) => { const s = acc / total * 360; acc += v; const e = acc / total * 360; return `${esc(cat(id).color)} ${s.toFixed(2)}deg ${(e - gap).toFixed(2)}deg,transparent ${(e - gap).toFixed(2)}deg ${e.toFixed(2)}deg`; });
  const top = rows.slice(0, 5), rest = rows.slice(5).reduce((t, [, v]) => t + v, 0);
  const lg = (color, name, v, id) => `<div class="lg"${id ? ' data-catp="' + esc(id) + '"' : ''}><i class="dot" style="--c:${color}"></i><span>${name}</span>${K(v)}<span class="muted">${Math.round(v / total * 100)}%</span></div>`;
  return `<div class="donutw"><div class="donut" style="background:conic-gradient(${stops.join(',')})"><div><b class="num">${Math.round(total / 1000)}</b><span>د.ك</span></div></div>
    <div class="legend">${top.map(([id, v]) => lg(esc(cat(id).color), esc(cat(id).name), v, id)).join('')}${rest ? lg('#8e99cc', 'الباقي', rest) : ''}</div></div>`;
}
function rMonth() {
  const per = perOf(mOff), [a, b] = per, from = ymd(a), to = ymd(b);
  $('sRange').textContent = perLabel(per);
  $('sNext').disabled = mOff >= 0;
  const bc = byCat(from, to), all = sumBy(from, to);
  const pp = perOf(mOff - 1), prevAll = sumBy(ymd(pp[0]), ymd(pp[1])), inc = incSum(from, to), IN = S.salary + inc;
  let h = `<div class="hero"><div class="muted">صرفت ${mOff === 0 ? 'لين الحين' : 'بهالشهر'}</div>
    <div class="big"><span class="num">${kd(all)}</span> <small>د.ك</small></div>`;
  if (IN) h += `<div class="io"><div><span class="muted">المعاش</span><b class="num">${kd(S.salary)}</b></div><div><span class="muted">دخل إضافي</span><b class="num good">+${kd(inc)}</b></div></div>`;
  if (IN) {
    if (mOff === 0) {
      const days = Math.round((b - a) / 864e5) + 1;
      const proj = S.cats.reduce((t, c) => { const s = bc[c.id] || 0, lim = c.type === 'w' ? Math.round(c.limit * days / 7) : effLim(c, a); return t + Math.max(s, lim); }, 0);
      const sv = IN - proj;
      h += `<div class="muted">المتوقع يتوفر لك آخر الشهر: <b class="num ${sv < 0 ? 'over' : 'good'}">≈ ${kd(sv)}</b></div>`;
    } else {
      const sv = IN - all;
      h += `<div class="muted">توفر لك: <b class="num ${sv < 0 ? 'over' : 'good'}">${kd(sv)}</b></div>`;
    }
  }
  h += `<div class="muted">الشهر اللي قبل: ${K(prevAll)}</div></div>`;
  if (inc) {
    const bt = {}; for (const x of S.incomes) if (x.d >= from && x.d <= to) bt[incT(x.t).id] = (bt[incT(x.t).id] || 0) + x.a;
    h += '<div class="lbl">الدخل الإضافي بهالشهر</div><div class="set">' + Object.entries(bt).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<div class="r"><span>${esc(incT(id).icon)} ${esc(incT(id).name)}</span><b class="num good">+${kd(v)}</b></div>`).join('') + '</div>';
  }
  h += '<div class="lbl">وين راحت فلوسك</div>' + donut(bc, all);
  const mc = S.cats.filter(c => c.type === 'm'), wc = S.cats.filter(c => c.type === 'w');
  h += '<div class="lbl">المصاريف الشهرية</div>' + (mc.length ? mc.map(c => barRow(c, bc[c.id] || 0, effLim(c, a), carry(c, a))).join('') : '<div class="empty">ما في فئات شهرية</div>');
  h += '<div class="lbl">الفئات الأسبوعية بهالشهر</div>' +
    wc.map(c => barRow({...c, limit: 0}, bc[c.id] || 0, 0, 0, c.limit ? 'مخصص ' + kd(c.limit) + ' بالأسبوع' : '')).join('');
  h += `<div class="row"><span><b>كل مصاريف الشهر</b></span>${K(all)}</div>`;
  if (mOff === 0 && S.annual.length) {
    h += '<div class="lbl">مصاريف سنوية: حوّش لها</div><div class="set">' + S.annual.map(x => { const r = annualPer(x); return `<div class="an"><div class="h"><span>${esc(x.name)}</span>${K(x.a)}</div><div class="muted">موعدها ${esc(fmtDM(r.due))} · ${r.left <= 0 ? 'هالشهر' : 'باقي ' + (r.left === 1 ? 'شهر' : r.left === 2 ? 'شهرين' : r.left + ' شهور')}</div><div class="save">حوّش هالشهر <b class="num">${kd(r.per)}</b></div></div>`; }).join('') + '</div>';
  }
  if (S.goals.length) h += '<div class="lbl">أهدافك</div><div class="set">' + S.goals.map(goalRow).join('') + '</div>';
  if (S.methods.length > 1) {
    const bm = {};
    for (const i of S.items) if (i.d >= from && i.d <= to) { const k = meth(i.p) ? i.p : '?'; bm[k] = (bm[k] || 0) + i.a; }
    h += '<div class="lbl">حسب طريقة الدفع</div><div class="set">' + S.methods.map(m => `<div class="r"><span>${esc(m.name)}</span>${K(bm[m.id] || 0)}</div>`).join('') + (bm['?'] ? `<div class="r"><span class="muted">غير محدد</span>${K(bm['?'])}</div>` : '') + '</div>';
  }
  // آخر 6 شهور
  const tr = []; for (let k = 5; k >= 0; k--) { const p = perOf(mOff - k); tr.push([perShort(p), sumBy(ymd(p[0]), ymd(p[1]))]); }
  const mx = Math.max(1, ...tr.map(t => t[1]));
  h += '<div class="lbl">آخر 6 شهور</div><div class="trend">' + tr.map(([n, v], i) => `<div class="tb"><span class="num tv">${Math.round(v / 1000)}</span><i style="height:${Math.max(2, v / mx * 100).toFixed(0)}%${i === 5 ? ';background:var(--y)' : ''}"></i><span>${n}</span></div>`).join('') + '</div>';
  $('stats').innerHTML = h;
}
function goalRow(g) {
  const r = g.target ? Math.min(1, g.saved / g.target) : 0;
  return `<div class="goal"><div class="h"><span>${esc(g.name)}</span><span class="amts"><b>${kd(g.saved)}</b> <span class="muted">/ ${kd(g.target)}</span></span></div>
    <div class="bar"><i style="width:${(r * 100).toFixed(1)}%;--bc:var(--g)"></i></div>
    <div class="gb"><span class="muted">${g.saved >= g.target ? '<span class="good">وصلت للهدف!</span>' : Math.round(r * 100) + '% · باقي ' + kd(g.target - g.saved)}</span><button class="mini" data-dep="${esc(g.id)}">+ أضف مبلغ</button></div></div>`;
}
$('seg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sMode = b.dataset.m; rStats(); } });
$('sPrev').addEventListener('click', () => { sMode === 'w' ? wOff-- : mOff--; rStats(); });
$('sNext').addEventListener('click', () => { if (sMode === 'w') { if (wOff < 0) wOff++; } else if (mOff < 0) mOff++; rStats(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-dep]'); if (b) openDeposit(b.dataset.dep); });

/* ---------- prefs ---------- */
const HD = '<span class="hd" aria-label="اسحب لتغيير الترتيب">≡</span>';
let catsAll = false;
const CAT_SHOW = 4;
function rPrefs() {
  if (document.activeElement !== $('salary')) $('salary').value = amtStr(S.salary);
  if (document.activeElement !== $('startDay')) $('startDay').value = S.startDay;
  const [pa, pb] = perOf(0), inc = incSum(ymd(pa), ymd(pb));
  $('incRow').innerHTML = `<span>الدخل الإضافي هالشهر <span class="muted">(${S.incomes.length ? S.incomes.filter(x => x.d >= ymd(pa) && x.d <= ymd(pb)).length : 0})</span></span><span><b class="num good">+${kd(inc)}</b> <span class="chev">‹</span></span>`;
  const more = S.cats.length > CAT_SHOW + 1;
  $('catList').innerHTML = (more && !catsAll ? S.cats.slice(0, CAT_SHOW) : S.cats).map(c => `<div class="cr srt" data-cat="${esc(c.id)}">${HD}<i class="sw" style="--c:${esc(c.color)}"></i><span class="nm">${esc(c.name)}${c.roll && c.limit ? ' <span class="muted">· ترحيل</span>' : ''}</span>${c.limit ? K(c.limit) : '<span class="muted">بدون مبلغ</span>'}<span class="tg ${c.type}">${c.type === 'w' ? 'أسبوعي' : 'شهري'}</span><span class="chev">‹</span></div>`).join('') +
    (more ? `<button class="morerow" id="catMore">${catsAll ? 'عرض أقل ⌃' : 'عرض كل الفئات (' + S.cats.length + ') ⌄'}</button>` : '') +
    '<button class="addrow" data-cat="">+ إضافة فئة</button>';
  const plan = monthPlan(), ann = annualMonthly(), tot = plan + ann;
  $('plan').innerHTML = `<div class="r"><span>مخصص للصرف بالشهر</span><span class="num">≈ ${kd(plan)}</span></div>` +
    (ann ? `<div class="r"><span>مصاريف سنوية (مقسومة على 12)</span><span class="num">≈ ${kd(ann)}</span></div>` : '') +
    (S.salary ? `<div class="r"><span>يتوفر لك من المعاش</span><span class="num ${S.salary - tot < 0 ? 'over' : 'good'}">≈ ${kd(S.salary - tot)}</span></div>` : '') +
    `<div class="r muted">الأسبوعي محسوب على ${WEEKS_PER_MONTH.toFixed(2)} أسبوع بالشهر</div>`;
  $('recList').innerHTML = S.recurring.map(r => `<button class="cr" data-rec="${esc(r.id)}"><i class="sw" style="--c:${esc(cat(r.c).color)}"></i><span class="nm">${esc(r.name)} <span class="muted">· كل شهر يوم ${r.day}</span></span>${K(r.a)}<span class="chev">‹</span></button>`).join('') +
    '<button class="addrow" data-rec="">+ إضافة مصروف ثابت</button>';
  $('annList').innerHTML = S.annual.map(x => `<button class="cr" data-ann="${esc(x.id)}"><span class="nm">${esc(x.name)} <span class="muted">· ${x.d} ${MONTHS[x.m - 1]}</span></span>${K(x.a)}<span class="chev">‹</span></button>`).join('') +
    '<button class="addrow" data-ann="">+ إضافة مصروف سنوي</button>';
  $('goalList').innerHTML = S.goals.map(g => `<button class="cr" data-goal="${esc(g.id)}"><span class="nm">${esc(g.name)}</span><span class="amts"><b>${kd(g.saved)}</b> <span class="muted">/ ${kd(g.target)}</span></span><span class="chev">‹</span></button>`).join('') +
    '<button class="addrow" data-goal="">+ إضافة هدف</button>';
  $('preList').innerHTML = S.presets.map(p => `<div class="cr srt" data-pre="${esc(p.id)}">${HD}<i class="sw" style="--c:${esc(cat(p.c).color)}"></i><span class="nm">${esc(p.name)} <span class="muted">· ${esc(cat(p.c).name)}</span></span>${K(p.a)}<span class="chev">‹</span></div>`).join('') +
    '<button class="addrow" data-pre="">+ إضافة اختصار</button>';
  $('payList').innerHTML = S.methods.map(m => `<button class="cr" data-pay="${esc(m.id)}"><span class="nm">${esc(m.name)}</span><span class="chev">‹</span></button>`).join('') +
    '<button class="addrow" data-pay="">+ إضافة طريقة دفع</button>';
}
$('salary').addEventListener('change', e => { S.salary = parseAmt(e.target.value); save(); rPrefs(); toast('تم حفظ المعاش'); });
$('startDay').addEventListener('change', e => {
  const v = parseInt(String(e.target.value).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632), 10);
  if (!(v >= 1 && v <= 28)) { e.target.value = S.startDay; return toast('اختار يوم من 1 لين 28'); }
  S.startDay = v; save(); rPrefs(); toast('الشهر صار يبدأ يوم ' + v);
});
const onRow = (id, attr, fn) => $(id).addEventListener('click', e => { if (e.target.closest('.hd')) return; const b = e.target.closest('[' + attr + ']'); if (b) fn(b.getAttribute(attr)); });
onRow('catList', 'data-cat', id => openCat(id));
$('catList').addEventListener('click', e => { if (e.target.closest('#catMore')) { catsAll = !catsAll; rPrefs(); } });
$('incAdd').addEventListener('click', () => nav(() => openIncome()));
$('incRow').addEventListener('click', () => nav(openIncomes));
onRow('preList', 'data-pre', id => openPreset(id));
onRow('recList', 'data-rec', id => openRec(id));
onRow('annList', 'data-ann', id => openAnnual(id));
onRow('goalList', 'data-goal', id => openGoal(id));
onRow('payList', 'data-pay', id => openPay(id));
$('backupBtn').addEventListener('click', openBackup);

// ترتيب بالسحب من علامة ≡ (يشتغل باللمس على الآيفون والأندرويد)
function sortable(box, arr) {
  box.addEventListener('pointerdown', e => {
    const h = e.target.closest('.hd'); if (!h) return;
    const row = h.closest('.srt'), rows = [...box.querySelectorAll('.srt')], from = rows.indexOf(row);
    e.preventDefault();
    try { h.setPointerCapture(e.pointerId); } catch (er) {}
    const rects = rows.map(r => r.getBoundingClientRect()), y0 = e.clientY, H = rects[from].height;
    let to = from;
    row.classList.add('drag');
    const move = ev => {
      const dy = ev.clientY - y0, cy = rects[from].top + H / 2 + dy;
      row.style.transform = `translateY(${dy}px)`;
      to = rows.reduce((n, r, i) => i !== from && rects[i].top + rects[i].height / 2 < cy ? n + 1 : n, 0);
      rows.forEach((r, i) => {
        if (i === from) return;
        const s = from < to && i > from && i <= to ? -H : to < from && i >= to && i < from ? H : 0;
        r.style.transform = s ? `translateY(${s}px)` : '';
      });
    };
    const end = () => {
      h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', end); h.removeEventListener('pointercancel', end);
      rows.forEach(r => r.style.transform = ''); row.classList.remove('drag');
      if (to !== from) { const list = arr(); const [x] = list.splice(from, 1); list.splice(to, 0, x); save(); render(); }
    };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
  });
}
sortable($('catList'), () => S.cats);
sortable($('preList'), () => S.presets);

/* ---------- sheet ---------- */
let sheetOpen = false, curSheet = null, sheetStack = [];
function openSheet(html) {
  $('sheet').innerHTML = html;
  $('sheet').hidden = $('scrim').hidden = false;
  $('sheet').scrollTop = 0;
  if (!sheetOpen) { sheetOpen = true; sheetStack = []; curSheet = null; history.pushState({sheet: 1}, ''); }
}
// يفتح ورقة؛ لو فيه ورقة مفتوحة تنفتح فوقها، وزر الرجوع يرجعك للي قبلها
function nav(fn) {
  if (sheetOpen && curSheet) { sheetStack.push(curSheet); history.pushState({sheet: 1}, ''); }
  fn(); curSheet = fn;
}
function closeSheet(fromPop) {
  if (!sheetOpen) return;
  const n = sheetStack.length + 1;
  sheetOpen = false; sheetStack = []; curSheet = null;
  $('sheet').hidden = $('scrim').hidden = true;
  $('sheet').innerHTML = '';
  if (!fromPop) history.go(-n);
}
// يرجع للورقة اللي قبل (أو يسكّر لو ما فيه)
const backSheet = () => sheetStack.length ? history.back() : closeSheet();
addEventListener('popstate', () => {
  if (!sheetOpen) return;
  if (sheetStack.length) { curSheet = sheetStack.pop(); curSheet(); } else closeSheet(true);
});
$('scrim').addEventListener('click', () => closeSheet());
const backBtn = () => sheetStack.length ? '<button class="x bk" data-back aria-label="رجوع">›</button>' : '';
const head = t => `<h3><span class="hh">${backBtn()}<span>${t}</span></span><button class="x" data-x aria-label="إغلاق">✕</button></h3>`;
$('sheet').addEventListener('click', e => { if (e.target.closest('[data-x]')) closeSheet(); else if (e.target.closest('[data-back]')) history.back(); });
// زر الحذف يحتاج ضغطتين
function twoTap(btn, fn) {
  btn.addEventListener('click', () => {
    if (btn.classList.contains('sure')) return fn();
    btn.classList.add('sure'); btn.dataset.t = btn.textContent; btn.textContent = 'متأكد؟ اضغط مرة ثانية';
    setTimeout(() => { if (btn.isConnected) { btn.classList.remove('sure'); btn.textContent = btn.dataset.t; } }, 3000);
  });
}
function pick(box, sel, get, set) {
  box.addEventListener('click', e => {
    const b = e.target.closest(sel); if (!b) return;
    set(b.dataset.id || b.dataset.p);
    for (const x of box.children) x.classList.toggle('on', (x.dataset.id || x.dataset.p) === get());
  });
}
const delBtn = (id, label) => `<button class="del" id="${id}">${label || 'حذف'}</button>`;
const fld = (label, id, val, opts = '') => `<label class="f"><span>${label}</span><input id="${id}" value="${esc(val)}" autocomplete="off" ${opts}></label>`;
const numFld = (label, id, val, ph) => fld(label, id, amtStr(val), `class="n" inputmode="decimal"${ph ? ' placeholder="' + ph + '"' : ''}`);
const txtFld = (label, id, val, ph) => fld(label, id, val, `maxlength="30" style="text-align:right"${ph ? ' placeholder="' + esc(ph) + '"' : ''}`);

function openItem(id) {
  const it = S.items.find(i => i.id === id); if (!it) return;
  let c = cat(it.c).id, p = meth(it.p) ? it.p : S.methods[0].id;
  openSheet(head('تعديل المصروف') + numFld('المبلغ', 'e-a', it.a) + `
    <div class="lbl">الفئة</div><div class="cats sheet-cats" id="e-c">${catTiles(c)}</div>
    ${S.methods.length > 1 ? '<div class="lbl">طريقة الدفع</div><div class="paym" id="e-p">' + payChips(p) + '</div>' : ''}
    <label class="f"><span>التاريخ</span><input id="e-d" type="date" value="${esc(it.d)}"></label>` + txtFld('ملاحظة', 'e-n', it.n) + `
    <div class="btns"><button class="pri" id="e-save">حفظ</button>${delBtn('e-del')}</div>`);
  pick($('e-c'), '.cat', () => c, v => c = v);
  if ($('e-p')) pick($('e-p'), '.pm', () => p, v => p = v);
  $('e-save').addEventListener('click', () => {
    const a = parseAmt($('e-a').value), d = $('e-d').value;
    if (!a) { $('e-a').focus(); return toast('اكتب مبلغ صحيح'); }
    if (!d) return toast('اختار التاريخ');
    const n = $('e-n').value.trim();
    closeSheet();
    change(() => Object.assign(it, {a, c, d, n, p}), 'تم تعديل المصروف');
  });
  twoTap($('e-del'), () => { closeSheet(); change(() => S.items = S.items.filter(i => i.id !== id), 'تم حذف ' + kd(it.a) + ' د.ك'); });
}

function openCat(id) {
  const ex = S.cats.find(c => c.id === id);
  const c = ex ? {...ex} : {id: uid(), name: '', color: PAL[S.cats.length % PAL.length], type: 'w', limit: 0};
  const prev = () => { const p = $('c-prev'); p.style.setProperty('--c', c.color); p.textContent = c.name || 'فئة جديدة'; };
  openSheet(head(ex ? 'تعديل فئة' : 'فئة جديدة') + `
    <div class="prev"><div class="cat" id="c-prev"></div></div>` + txtFld('الاسم', 'c-n', c.name) + `
    <div class="lbl">اللون</div>
    <div class="pal" id="c-pal">${PAL.map(p => `<button class="pc${p === c.color ? ' on' : ''}" data-c="${p}" style="--c:${p}" aria-label="لون"></button>`).join('')}</div>
    <label class="custom"><i class="rainbow"></i><span>لون ثاني… (تختاره بنفسك)</span><input type="color" id="c-col" value="${esc(c.color)}"></label>
    <div class="lbl">نوع الصرف</div>
    <div class="seg2" id="c-t"><button data-t="w">أسبوعي</button><button data-t="m">شهري</button></div>
    <label class="f"><span id="c-ll">المبلغ المخصص</span><input id="c-l" class="n" inputmode="decimal" value="${amtStr(c.limit)}" placeholder="اختياري" autocomplete="off"></label>
    <button class="tgl" id="c-roll" role="switch"><span><b>ترحيل الباقي</b><span class="muted" id="c-rt"></span></span><i class="sw2"></i></button>
    <div class="btns"><button class="pri" id="c-save">حفظ</button>${ex && ex.id !== 'other' ? delBtn('c-del', 'حذف الفئة') : ''}</div>
    ${ex && ex.id !== 'other' ? '<p>لو حذفت الفئة، مصاريفها تنتقل لفئة «أخرى».</p>' : ''}`);
  prev();
  const unit = () => c.type === 'w' ? 'للأسبوع الجاي' : 'للشهر الجاي';
  const segT = () => {
    for (const b of $('c-t').children) b.classList.toggle('on', b.dataset.t === c.type);
    $('c-ll').textContent = c.type === 'w' ? 'المبلغ بالأسبوع' : 'المبلغ بالشهر';
    $('c-roll').classList.toggle('on', !!c.roll); $('c-roll').setAttribute('aria-checked', !!c.roll);
    $('c-rt').textContent = 'اللي يبقى من المبلغ ينضاف ' + unit() + '، واللي تتعداه ينخصم منه';
  };
  segT();
  const setCol = v => { c.color = v; for (const b of $('c-pal').children) b.classList.toggle('on', b.dataset.c === v); prev(); };
  $('c-pal').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) setCol(b.dataset.c); });
  $('c-col').addEventListener('input', e => setCol(e.target.value));
  $('c-n').addEventListener('input', e => { c.name = e.target.value.trim(); prev(); });
  $('c-t').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { c.type = b.dataset.t; segT(); } });
  $('c-roll').addEventListener('click', () => { c.roll = !c.roll; segT(); });
  $('c-save').addEventListener('click', () => {
    if (!c.name) { $('c-n').focus(); return toast('اكتب اسم الفئة'); }
    c.limit = parseAmt($('c-l').value);
    // الترحيل يبدأ من الفترة الحالية، ويرجع يبدأ من جديد لو تغير النوع
    if (c.roll && (!ex || !ex.roll || ex.type !== c.type || !c.rollFrom)) c.rollFrom = ymd(spanOf(c.type, todayD())[0]);
    if (!c.roll) delete c.rollFrom;
    closeSheet();
    change(() => { if (ex) Object.assign(ex, c); else S.cats.splice(S.cats.findIndex(x => x.id === 'other'), 0, c); }, ex ? 'تم حفظ الفئة' : 'تمت إضافة الفئة');
  });
  if ($('c-del')) twoTap($('c-del'), () => {
    closeSheet();
    change(() => {
      S.cats = S.cats.filter(x => x.id !== id);
      for (const i of S.items) if (i.c === id) i.c = 'other';
      for (const p of S.presets) if (p.c === id) p.c = 'other';
      for (const r of S.recurring) if (r.c === id) r.c = 'other';
    }, 'تم حذف الفئة');
  });
}

function openPreset(id) {
  const ex = S.presets.find(p => p.id === id);
  const p = ex ? {...ex} : {id: uid(), name: '', a: 0, c: S.cats[0].id};
  p.c = cat(p.c).id;
  openSheet(head(ex ? 'تعديل اختصار' : 'اختصار جديد') + txtFld('الاسم', 'p-n', p.name, 'مثلاً: قهوة الصبح') + numFld('المبلغ', 'p-a', p.a) + `
    <div class="lbl">الفئة</div><div class="cats sheet-cats" id="p-c">${catTiles(p.c)}</div>
    <div class="btns"><button class="pri" id="p-save">حفظ</button>${ex ? delBtn('p-del') : ''}</div>`);
  pick($('p-c'), '.cat', () => p.c, v => p.c = v);
  $('p-save').addEventListener('click', () => {
    p.name = $('p-n').value.trim(); p.a = parseAmt($('p-a').value);
    if (!p.name) { $('p-n').focus(); return toast('اكتب اسم للاختصار'); }
    if (!p.a) { $('p-a').focus(); return toast('اكتب مبلغ صحيح'); }
    closeSheet();
    change(() => { if (ex) Object.assign(ex, p); else S.presets.push(p); }, 'تم حفظ الاختصار');
  });
  if (ex) twoTap($('p-del'), () => { closeSheet(); change(() => S.presets = S.presets.filter(x => x.id !== id), 'تم حذف الاختصار'); });
}

function openRec(id) {
  const ex = S.recurring.find(r => r.id === id);
  const r = ex ? {...ex} : {id: uid(), name: '', a: 0, c: S.cats[0].id, p: S.lastP, day: 1, done: {}};
  r.c = cat(r.c).id;
  openSheet(head(ex ? 'تعديل مصروف ثابت' : 'مصروف ثابت جديد') + txtFld('الاسم', 'r-n', r.name, 'مثلاً: إيجار') + numFld('المبلغ', 'r-a', r.a) +
    fld('كل شهر يوم', 'r-d', r.day, 'class="n" inputmode="numeric"') + `
    <div class="lbl">الفئة</div><div class="cats sheet-cats" id="r-c">${catTiles(r.c)}</div>
    ${S.methods.length > 1 ? '<div class="lbl">طريقة الدفع</div><div class="paym" id="r-p">' + payChips(r.p) + '</div>' : ''}
    <p>لما يجي موعده، يطلع لك في صفحة التسجيل وتختار تسجله أو تتخطاه. وتقدر تعدل المبلغ قبل ما تسجله.</p>
    <div class="btns"><button class="pri" id="r-save">حفظ</button>${ex ? delBtn('r-del') : ''}</div>`);
  pick($('r-c'), '.cat', () => r.c, v => r.c = v);
  if ($('r-p')) pick($('r-p'), '.pm', () => r.p, v => r.p = v);
  $('r-save').addEventListener('click', () => {
    r.name = $('r-n').value.trim(); r.a = parseAmt($('r-a').value);
    const d = parseInt(String($('r-d').value).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632), 10);
    if (!r.name) { $('r-n').focus(); return toast('اكتب الاسم'); }
    if (!r.a) { $('r-a').focus(); return toast('اكتب مبلغ صحيح'); }
    if (!(d >= 1 && d <= 31)) { $('r-d').focus(); return toast('اختار يوم من 1 لين 31'); }
    r.day = d;
    if (!ex) { const t = todayD(), s = d >= t.getDate() ? t : new Date(t.getFullYear(), t.getMonth() + 1, 1); r.start = s.getFullYear() + '-' + pad(s.getMonth() + 1); }
    closeSheet();
    change(() => { if (ex) Object.assign(ex, r); else S.recurring.push(r); }, 'تم حفظ ' + r.name);
  });
  if (ex) twoTap($('r-del'), () => { closeSheet(); change(() => S.recurring = S.recurring.filter(x => x.id !== id), 'تم حذف ' + ex.name); });
}

function openAnnual(id) {
  const ex = S.annual.find(x => x.id === id);
  const t = todayD(), x = ex ? {...ex} : {id: uid(), name: '', a: 0, m: t.getMonth() + 1, d: 1};
  const dv = ymd(ex ? annualPer(ex).due : new Date(t.getFullYear(), t.getMonth() + 3, 1));
  openSheet(head(ex ? 'تعديل مصروف سنوي' : 'مصروف سنوي جديد') + txtFld('الاسم', 'a-n', x.name, 'مثلاً: تأمين السيارة') + numFld('المبلغ', 'a-a', x.a) + `
    <label class="f"><span>موعده الجاي</span><input id="a-d" type="date" value="${dv}"></label>
    <p>البرنامج يقسم المبلغ على الشهور الباقية لين موعده، ويقول لك في الملخص كم تحوش كل شهر. ويتكرر كل سنة بنفس اليوم.</p>
    <div class="btns"><button class="pri" id="a-save">حفظ</button>${ex ? delBtn('a-del') : ''}</div>`);
  $('a-save').addEventListener('click', () => {
    x.name = $('a-n').value.trim(); x.a = parseAmt($('a-a').value);
    const v = $('a-d').value;
    if (!x.name) { $('a-n').focus(); return toast('اكتب الاسم'); }
    if (!x.a) { $('a-a').focus(); return toast('اكتب مبلغ صحيح'); }
    if (!v) return toast('اختار الموعد');
    const d = parseD(v); x.m = d.getMonth() + 1; x.d = d.getDate();
    closeSheet();
    change(() => { if (ex) Object.assign(ex, x); else S.annual.push(x); }, 'تم حفظ ' + x.name);
  });
  if (ex) twoTap($('a-del'), () => { closeSheet(); change(() => S.annual = S.annual.filter(y => y.id !== id), 'تم حذف ' + ex.name); });
}

function openGoal(id) {
  const ex = S.goals.find(g => g.id === id);
  const g = ex ? {...ex} : {id: uid(), name: '', target: 0, saved: 0};
  openSheet(head(ex ? 'تعديل هدف' : 'هدف جديد') + txtFld('الاسم', 'g-n', g.name, 'مثلاً: سفرة الصيف') + numFld('المبلغ المطلوب', 'g-t', g.target) +
    fld('حوشت لين الحين', 'g-s', g.saved ? amtStr(g.saved) : '', 'class="n" inputmode="decimal" placeholder="0.000"') + `
    <p>المبالغ اللي تحوشها للأهداف ما تنحسب من المصاريف.</p>
    <div class="btns"><button class="pri" id="g-save">حفظ</button>${ex ? delBtn('g-del') : ''}</div>`);
  $('g-save').addEventListener('click', () => {
    g.name = $('g-n').value.trim(); g.target = parseAmt($('g-t').value); g.saved = parseAmt($('g-s').value);
    if (!g.name) { $('g-n').focus(); return toast('اكتب اسم الهدف'); }
    if (!g.target) { $('g-t').focus(); return toast('اكتب المبلغ المطلوب'); }
    closeSheet();
    change(() => { if (ex) Object.assign(ex, g); else S.goals.push(g); }, 'تم حفظ الهدف');
  });
  if (ex) twoTap($('g-del'), () => { closeSheet(); change(() => S.goals = S.goals.filter(x => x.id !== id), 'تم حذف الهدف'); });
}
function openDeposit(id) {
  const g = S.goals.find(x => x.id === id); if (!g) return;
  openSheet(head(esc(g.name)) + `<p>حوشت ${kd(g.saved)} من ${kd(g.target)} د.ك</p>` + numFld('المبلغ', 'd-a', 0) + `
    <div class="btns"><button class="pri" id="d-add">أضف للهدف</button><button class="sec" id="d-sub">سحبت منه</button></div>`);
  $('d-a').focus();
  const go2 = sign => {
    const a = parseAmt($('d-a').value); if (!a) { $('d-a').focus(); return toast('اكتب مبلغ صحيح'); }
    closeSheet();
    change(() => { g.saved = Math.max(0, g.saved + sign * a); }, (sign > 0 ? 'تمت إضافة ' : 'تم سحب ') + kd(a) + ' د.ك');
  };
  $('d-add').addEventListener('click', () => go2(1));
  $('d-sub').addEventListener('click', () => go2(-1));
}

/* ---------- الدخل الإضافي ---------- */
function openIncome(id) {
  const ex = S.incomes.find(x => x.id === id);
  const x = ex ? {...ex} : {id: uid(), a: 0, t: S.incTypes[0].id, d: today(), n: ''};
  if (!S.incTypes.some(t => t.id === x.t)) x.t = S.incTypes[S.incTypes.length - 1].id;
  openSheet(head(ex ? 'تعديل الدخل' : 'دخل جديد') + `<label class="amt ing"><input id="i-a" inputmode="decimal" autocomplete="off" placeholder="0.000" value="${amtStr(x.a)}" aria-label="المبلغ"><span>د.ك</span></label>
    <div class="lbl">النوع</div><div class="tchips" id="i-t">${S.incTypes.map(t => `<button class="tchip${t.id === x.t ? ' on' : ''}" data-id="${esc(t.id)}">${esc(t.icon)} ${esc(t.name)}</button>`).join('')}</div>
    <label class="f"><span>التاريخ</span><input id="i-d" type="date" value="${esc(x.d)}"></label>` + txtFld('ملاحظة', 'i-n', x.n, 'اختياري') + `
    <div class="btns"><button class="pri gbtn" id="i-save">حفظ</button>${ex ? delBtn('i-del') : ''}</div>`);
  if (!ex) setTimeout(() => $('i-a') && $('i-a').focus(), 50);
  pick($('i-t'), '.tchip', () => x.t, v => x.t = v);
  $('i-save').addEventListener('click', () => {
    x.a = parseAmt($('i-a').value); x.d = $('i-d').value; x.n = $('i-n').value.trim();
    if (!x.a) { $('i-a').focus(); return toast('اكتب مبلغ صحيح'); }
    if (!x.d) return toast('اختار التاريخ');
    if (!ex) x.ts = Date.now();
    backSheet();
    change(() => { if (ex) Object.assign(ex, x); else S.incomes.push(x); }, 'تم حفظ دخل +' + kd(x.a) + ' — ' + incT(x.t).name);
  });
  if (ex) twoTap($('i-del'), () => { backSheet(); change(() => S.incomes = S.incomes.filter(y => y.id !== id), 'تم حذف الدخل'); });
}
function openIncomes() {
  const list = S.incomes.slice().sort((a, b) => a.d === b.d ? (b.ts || 0) - (a.ts || 0) : a.d < b.d ? 1 : -1);
  let h = head('الدخل الإضافي'), g = '';
  for (const x of list) {
    const k = x.d.slice(0, 7);
    if (k !== g) { g = k; h += `<div class="dh"><span>${MONTHS[+k.slice(5) - 1]} ${k.slice(0, 4)}</span><span class="good num">+${kd(list.reduce((t, y) => y.d.slice(0, 7) === k ? t + y.a : t, 0))}</span></div>`; }
    h += incRow(x, true);
  }
  if (!list.length) h += '<div class="empty">ما سجلت دخل إضافي للحين</div>';
  h += `<div class="btns"><button class="pri gbtn" id="is-add">+ إضافة دخل</button><button class="sec" id="is-types">أنواع الدخل</button></div>`;
  openSheet(h);
  $('is-add').addEventListener('click', () => nav(() => openIncome()));
  $('is-types').addEventListener('click', () => nav(openIncTypes));
}
function openIncTypes() {
  openSheet(head('أنواع الدخل') + '<div class="set">' + S.incTypes.map(t => `<button class="cr" data-it="${esc(t.id)}"><span class="ie">${esc(t.icon)}</span><span class="nm">${esc(t.name)}</span><span class="chev">‹</span></button>`).join('') +
    '<button class="addrow" data-it="">+ إضافة نوع</button></div>');
  $('sheet').querySelector('.set').addEventListener('click', e => { const b = e.target.closest('[data-it]'); if (b) nav(() => openIncType(b.dataset.it)); });
}
function openIncType(id) {
  const ex = S.incTypes.find(t => t.id === id);
  const t = ex ? {...ex} : {id: uid(), icon: '💰', name: ''};
  openSheet(head(ex ? 'تعديل نوع' : 'نوع جديد') + txtFld('الاسم', 't-n', t.name, 'مثلاً: إيجار شقة') + fld('الإيموجي', 't-i', t.icon, 'maxlength="4" style="text-align:left;font-size:20px"') + `
    <div class="btns"><button class="pri" id="t-save">حفظ</button>${ex && S.incTypes.length > 1 ? delBtn('t-del') : ''}</div>`);
  $('t-save').addEventListener('click', () => {
    t.name = $('t-n').value.trim(); t.icon = $('t-i').value.trim() || '💰';
    if (!t.name) { $('t-n').focus(); return toast('اكتب الاسم'); }
    backSheet();
    change(() => { if (ex) Object.assign(ex, t); else S.incTypes.push(t); }, 'تم حفظ ' + t.name);
  });
  if ($('t-del')) twoTap($('t-del'), () => {
    backSheet();
    change(() => { S.incTypes = S.incTypes.filter(x => x.id !== id); const o = S.incTypes[S.incTypes.length - 1].id; for (const x of S.incomes) if (x.t === id) x.t = o; }, 'تم حذف ' + ex.name);
  });
}
function openPay(id) {
  const ex = S.methods.find(m => m.id === id);
  const m = ex ? {...ex} : {id: uid(), name: ''};
  openSheet(head(ex ? 'تعديل طريقة دفع' : 'طريقة دفع جديدة') + txtFld('الاسم', 'm-n', m.name, 'مثلاً: Apple Pay') + `
    <div class="btns"><button class="pri" id="m-save">حفظ</button>${ex && S.methods.length > 1 ? delBtn('m-del') : ''}</div>`);
  $('m-save').addEventListener('click', () => {
    m.name = $('m-n').value.trim(); if (!m.name) { $('m-n').focus(); return toast('اكتب الاسم'); }
    closeSheet();
    change(() => { if (ex) Object.assign(ex, m); else S.methods.push(m); }, 'تم حفظ ' + m.name);
  });
  if ($('m-del')) twoTap($('m-del'), () => {
    closeSheet();
    change(() => { S.methods = S.methods.filter(x => x.id !== id); if (S.lastP === id) S.lastP = S.methods[0].id; }, 'تم حذف ' + ex.name);
  });
}

function openBackup() {
  const data = JSON.stringify(S);
  openSheet(head('نسخة احتياطية') + `
    <div class="lastb">آخر نسخة نزلتها: <b id="b-last">${esc(fmtFull(S.lastBackup))}</b></div>
    <p>عندك ${S.items.length} مصروف محفوظ. احفظ النسخة بمكان آمن (الواتساب، الملاحظات، أو Google Drive).</p>
    <div class="btns" style="margin-top:0"><button class="pri" id="b-share">مشاركة / حفظ ملف</button><button class="sec" id="b-copy">نسخ كنص</button></div>
    <div class="lbl" style="margin-top:18px">استرجاع نسخة</div>
    <p>الاسترجاع يستبدل كل البيانات اللي على الجوال الحين بالنسخة.</p>
    <textarea id="b-txt" placeholder="الصق النص هني…" aria-label="نص النسخة"></textarea>
    <div class="btns"><button class="sec" id="b-paste">استرجاع من النص</button><label class="sec filebtn" style="flex:1;padding:12px;border-radius:12px;font-weight:700;text-align:center">من ملف<input type="file" id="b-file" accept=".json,application/json,text/plain"></label></div>`);
  const name = 'masarif-' + today() + '.json';
  // يسجل إنه نزّل نسخة عشان يختفي التنبيه لين الشهر الجاي
  const mark = () => { S.lastBackup = today(); save(); render(); if ($('b-last')) $('b-last').textContent = fmtFull(S.lastBackup); };
  $('b-share').addEventListener('click', async () => {
    const file = new File([data], name, {type: 'application/json'});
    try {
      if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({files: [file], title: 'نسخة مصاريفي'}); mark(); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    mark(); toast('تم تنزيل الملف');
  });
  $('b-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(data); toast('تم النسخ، الصقه بالواتساب أو الملاحظات'); }
    catch (e) { $('b-txt').value = data; $('b-txt').select(); toast('انسخ النص من المربع'); }
    mark();
  });
  const restore = txt => {
    let n; try { n = migrate(JSON.parse(txt.trim())); } catch (e) { return toast('النص مو صحيح'); }
    if (!n) return toast('هذي مو نسخة من مصاريفي');
    closeSheet();
    n.lastBackup = today();
    change(() => { S = n; }, 'تم الاسترجاع (' + n.items.length + ' مصروف)');
  };
  twoTap($('b-paste'), () => restore($('b-txt').value));
  $('b-file').addEventListener('change', async e => { const f = e.target.files[0]; if (f) restore(await f.text()); });
}

/* ---------- الباقي لكل الفئات + ملخص الأسبوع + صفحة الفئة ---------- */
const daysTxt = n => n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n <= 10 ? n + ' أيام' : n + ' يوم';
const timesTxt = n => n === 1 ? 'مرة' : n === 2 ? 'مرتين' : n <= 10 ? n + ' مرات' : n + ' مرة';
const ofCat = c => i => cat(i.c).id === c.id;
function openLeft() {
  const t = todayD(), sec = (type, title) => {
    const [a, b] = spanOf(type, t), dl = Math.round((b - t) / 864e5) + 1, cs = S.cats.filter(c => c.type === type);
    if (!cs.length) return '';
    return `<div class="sl"><b>${title}</b><span class="muted">${esc(fmtDM(a))} – ${esc(fmtDM(b))} · باقي ${daysTxt(dl)}</span></div>` + cs.map(c => {
      const sp = sumBy(ymd(a), ymd(b), ofCat(c)), lim = effLim(c, a), left = lim - sp;
      const tail = type === 'w' && c.limit && left > 0 && dl > 1 ? ` · يعني ${K(Math.floor(left / dl))} باليوم` : '';
      return barRow(c, sp, lim, carry(c, a), c.limit ? '' : 'صرفت عليها بدون حد', tail);
    }).join('');
  };
  openSheet(head('شكثر باقي لك؟') + sec('w', 'هالأسبوع') + sec('m', 'هالشهر') + '<p class="muted" style="margin-top:10px">اضغط على أي فئة عشان تشوف تفاصيلها</p>');
}
$('wk').addEventListener('click', () => nav(openLeft));
$('bkb').addEventListener('click', () => nav(openBackup));
$('wk').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nav(openLeft); } });

// يطلع مرة وحدة أول ما يفتح التطبيق بأسبوع جديد (الأسبوع يبدأ السبت)
function checkWeekSum() {
  const cw = wkStart(todayD()), ws = ymd(cw);
  if (S.sumSeen === ws) return;
  const first = S.sumSeen < ws;
  S.sumSeen = ws; save();
  const p = addDays(cw, -7);
  if (first && !sheetOpen && S.items.some(i => i.d >= ymd(p) && i.d <= ymd(addDays(p, 6)))) nav(() => openWeekSum(p));
}
function openWeekSum(ws) {
  const we = addDays(ws, 6), from = ymd(ws), to = ymd(we);
  const lc = S.cats.filter(c => c.type === 'w' && c.limit), all = sumBy(from, to), sp = sumBy(from, to, isW), L = weekLim(ws);
  let h = head('ملخص الأسبوع' + (ymd(addDays(wkStart(todayD()), -7)) === from ? ' اللي فات' : '')) +
    `<div class="muted" style="margin:-6px 2px 10px">${esc(fmtDM(ws))} – ${esc(fmtDM(we))}</div>`;
  if (lc.length) {
    const left = L - sp;
    h += `<div class="hero ${left < 0 ? 'bad-h' : 'good-h'}"><div class="muted">${left < 0 ? 'تعديت مخصص الأسبوع بـ' : 'وفرت من مخصص الأسبوع'}</div>
      <div class="big ${left < 0 ? 'neg' : 'g'}"><span class="num">${kd(Math.abs(left))}</span> <small>د.ك</small></div>
      <div class="bar"><i style="width:${L > 0 ? Math.min(100, sp / L * 100).toFixed(1) : 100}%;--bc:${left < 0 ? 'var(--r)' : 'var(--g)'}"></i></div>
      <div class="muted">صرفت ${K(sp)} من ${K(L)}</div></div>`;
    h += '<div class="lbl">الفئات</div><div class="set">' + lc.map(c => {
      const s = sumBy(from, to, ofCat(c)), lim = effLim(c, ws), ok = s <= lim;
      return `<div class="r" data-catp="${esc(c.id)}"><span class="d"><b class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'}</b>${esc(c.name)}</span>${ok ? `<span class="muted">باقي <b class="num">${kd(lim - s)}</b></span>` : `<span class="over">تعديت <b class="num">${kd(s - lim)}</b></span>`}</div>`;
    }).join('') + '</div>';
  } else {
    h += `<div class="hero"><div class="muted">صرفت هالأسبوع</div><div class="big"><span class="num">${kd(all)}</span> <small>د.ك</small></div></div>`;
  }
  const items = S.items.filter(i => i.d >= from && i.d <= to), byDay = {};
  for (const i of items) byDay[i.d] = (byDay[i.d] || 0) + i.a;
  const rows = [];
  const md = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
  if (md) rows.push(['أكثر يوم صرفت فيه', esc(DAYS[parseD(md[0]).getDay()]) + ' · ' + K(md[1])]);
  const big = items.slice().sort((a, b) => b.a - a.a)[0];
  if (big) rows.push(['أكبر مصروف', esc(big.n || cat(big.c).name) + ' · ' + K(big.a)]);
  if (lc.length) rows.push(['كل مصاريف الأسبوع', K(all)]);
  const pa = addDays(ws, -7), pAll = sumBy(ymd(pa), ymd(addDays(pa, 6)));
  if (pAll > 0) {
    const pct = Math.round((all - pAll) / pAll * 100);
    rows.push(['مقارنة بالأسبوع اللي قبله', pct < 0 ? `<span class="good">↓ أقل بـ ${-pct}%</span>` : pct > 0 ? `<span class="over">↑ أكثر بـ ${pct}%</span>` : '<span class="muted">نفس الشي</span>']);
  }
  if (rows.length) h += '<div class="lbl">سوالف الأسبوع</div><div class="set">' + rows.map(([a, b]) => `<div class="r"><span>${a}</span><span>${b}</span></div>`).join('') + '</div>';
  h += `<div class="btns"><button class="pri" data-x>${ymd(wkStart(todayD())) === ymd(addDays(ws, 7)) ? 'يلا، أسبوع جديد' : 'تمام'}</button></div>`;
  openSheet(h);
}

// صفحة الفئة: مقارنة بالشهر اللي قبل، آخر 6 شهور، كم تكلفك بالسنة، ووين تصرف أكثر
function openCatPage(id) {
  const c = S.cats.find(x => x.id === id); if (!c) return;
  const mine = ofCat(c), first = S.items.reduce((m, i) => !m || i.d < m ? i.d : m, '');
  const per = k => { const [a, b] = perOf(k); return sumBy(ymd(a), ymd(b), mine); };
  const cur = per(0), prev = per(-1);
  let chg = '';
  if (prev > 0) { const pct = Math.round((cur - prev) / prev * 100); chg = pct < 0 ? `<div class="chg good">↓ ${-pct}%</div>` : pct > 0 ? `<div class="chg over">↑ ${pct}%</div>` : '<div class="chg muted">=</div>'; }
  let h = `<h3><span class="d">${backBtn()}<i class="dot" style="--c:${esc(c.color)}"></i>${esc(c.name)}</span><button class="x" data-x aria-label="إغلاق">✕</button></h3>
    <div class="duo"><div><div class="muted">هالشهر</div><b class="num">${kd(cur)}</b></div><div><div class="muted">الشهر اللي قبل</div><b class="num">${kd(prev)}</b></div>${chg}</div>`;
  if (c.type === 'w') {
    const cw = wkStart(todayD()); let t = 0, n = 0;
    for (let k = 1; k <= 4; k++) { const a = addDays(cw, -7 * k); if (first && ymd(addDays(a, 6)) >= first) { t += sumBy(ymd(a), ymd(addDays(a, 6)), mine); n++; } }
    if (n) h += `<div class="muted" style="margin:6px 2px 0">معدلك بالأسبوع ${K(Math.round(t / n))}${c.limit ? ' · المخصص ' + K(c.limit) : ''}</div>`;
  }
  const tr = []; for (let k = 5; k >= 0; k--) { const p = perOf(k * -1); tr.push([perShort(p), sumBy(ymd(p[0]), ymd(p[1]), mine)]); }
  const mx = Math.max(1, ...tr.map(x => x[1]));
  h += '<div class="lbl">آخر 6 شهور</div><div class="trend">' + tr.map(([nm, v], i) => `<div class="tb"><span class="num tv">${shortNum(v)}</span><i style="height:${Math.max(2, v / mx * 100).toFixed(0)}%;background:${i === 5 ? 'var(--y)' : esc(c.color)}"></i><span>${nm}</span></div>`).join('') + '</div>';
  let ys = 0, yn = 0;
  for (let k = 1; k <= 6; k++) { const [a, b] = perOf(-k); if (first && ymd(b) >= first) { ys += sumBy(ymd(a), ymd(b), mine); yn++; } }
  if (yn && ys) h += `<div class="yr"><span>تكلفك بالسنة تقريباً<br><span class="muted">على معدل آخر ${yn === 1 ? 'شهر' : yn === 2 ? 'شهرين' : yn + ' شهور'}</span></span><b><span class="num">${Math.round(ys / yn * 12 / 1000).toLocaleString('en-US')}</span> <small>د.ك</small></b></div>`;
  const from = ymd(perOf(-2)[0]), g = {};
  for (const i of S.items) if (i.d >= from && mine(i)) {
    const k = (i.n || '').trim().toLowerCase();
    (g[k] = g[k] || {n: (i.n || '').trim(), c: 0, a: 0}).c++; g[k].a += i.a;
  }
  const named = Object.entries(g).filter(([k]) => k).map(([, v]) => v).sort((a, b) => b.a - a.a);
  if (named.length) {
    const top = named.slice(0, 5), restN = named.slice(5), none = g[''];
    const rest = restN.reduce((t, v) => ({c: t.c + v.c, a: t.a + v.a}), {c: (none || {}).c || 0, a: (none || {}).a || 0});
    h += '<div class="lbl">وين تصرف أكثر · آخر 3 شهور</div><div class="set">' +
      top.map(v => `<div class="r"><span>${esc(v.n)} <span class="muted">· ${timesTxt(v.c)}</span></span>${K(v.a)}</div>`).join('') +
      (rest.c ? `<div class="r"><span class="muted">${restN.length ? 'الباقي' : 'بدون ملاحظة'} · ${timesTxt(rest.c)}</span>${K(rest.a)}</div>` : '') + '</div>';
  }
  h += `<div class="btns"><button class="sec" id="cp-all">كل مصاريف ${esc(c.name)} ‹</button></div>`;
  openSheet(h);
  $('cp-all').addEventListener('click', () => {
    closeSheet(); S.listMode = 'list'; save(); qcWant = c.id; $('q').value = ''; lOff = 0; go('list');
  });
}
$('stats').addEventListener('click', e => {
  const b = e.target.closest('[data-catp]'); if (b) return nav(() => openCatPage(b.dataset.catp));
  const w = e.target.closest('[data-wsum]'); if (w) nav(() => openWeekSum(parseD(w.dataset.wsum)));
});
$('sheet').addEventListener('click', e => { const b = e.target.closest('[data-catp]'); if (b) nav(() => openCatPage(b.dataset.catp)); });

/* ---------- start ---------- */
// لو انفتح التطبيق بعد منتصف الليل، يحدث "اليوم"
document.addEventListener('visibilitychange', () => { if (!document.hidden && !sheetOpen) { render(); checkWeekSum(); } });
addEventListener('storage', e => { if (e.key === KEY) { try { const n = migrate(JSON.parse(e.newValue)); if (n) { S = n; render(); } } catch (er) {} } });
go('add');
checkWeekSum();

/* ---------- التحديث ---------- */
// النسخة الجديدة تنزل بروحها، ويطلع زر «حدّث» تحت. ما يتغير شي لين ينضغط
if ('serviceWorker' in navigator && isSecureContext) {
  const sw = navigator.serviceWorker, upd = $('upd');
  let reg = null, asked = false, last = Date.now();
  const show = () => { upd.hidden = !(reg && reg.waiting && sw.controller); };
  const follow = w => { if (w) w.addEventListener('statechange', show); };
  sw.register('sw.js').then(r => { reg = r; follow(r.installing); r.addEventListener('updatefound', () => follow(r.installing)); show(); }).catch(() => {});
  sw.addEventListener('controllerchange', () => { if (asked) location.reload(); else show(); });
  upd.addEventListener('click', () => {
    if (asked) return;
    asked = true; upd.lastElementChild.textContent = 'لحظة…';
    if (!reg.waiting) return location.reload();
    reg.waiting.postMessage('update'); setTimeout(() => location.reload(), 6000);
  });
  // التطبيق يتم مفتوح أيام، فيشيّك كل ما ترجع له، مو أكثر من مرة كل 10 دقايق
  document.addEventListener('visibilitychange', () => { if (reg && !document.hidden && Date.now() - last > 6e5) { last = Date.now(); reg.update().catch(() => {}); } });
}
}
