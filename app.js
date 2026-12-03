'use strict';
{
/* ================= Grundlagen ================= */
const SB_URL = 'https://cbidgnvmewfuhsxjxrol.supabase.co';
const SB_KEY = 'sb_publishable_nztJvoLG3eXGLSZptRL-ig_UDToyzMt'; // öffentlicher Key – Schutz läuft über Row Level Security
const KEY = 'gymlog-v1';
const TABS = ['heute', 'essen', 'kalender', 'stats', 'plan'];

const $ = s => document.querySelector(s);
const sc = () => document.getElementById('sc');
const scrollTop = y => { const e = sc(); if (e) e.scrollTop = y; };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const kg = v => nf.format(Math.round(v));
const num = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : 0; };
const r1 = v => Math.round(v * 10) / 10;
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const mins = s => Math.round(s / 60);
const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(x); };
const hhmm = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const mondayOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -((x.getDay() + 6) % 7)); };
const isoWeek = d => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y) / 864e5 + 1) / 7); };
const COLORS = [['Rot', '#d7322a'], ['Blau', '#1f5fd1'], ['Gelb', '#d29b00'], ['Grün', '#2e9e5b'], ['Lila', '#7a4fd1'], ['Orange', '#e0701f'], ['Grau', '#5b6470']];

/* ================= Datenmodell ================= */
function defaults() {
  const catalog = {}, mk = gs => gs.map(([g, ex]) => ({ name: g, ex: ex.map(([n, s, f]) => { const id = uid(); catalog[id] = { id, name: n, group: g, bw: f === 'bw', db: f === 'db' }; return { id, sets: s }; }) }));
  const w = {
    push: { name: 'Push', emoji: '🏋️', color: '#d7322a', inRot: true, groups: mk([['Brust', [['Brustpresse', 2], ['Schrägbankdrücken', 2], ['Dips', 2, 'bw'], ['Flies', 2]]], ['Schulter', [['Seitheben', 2]]], ['Trizeps', [['Seilzug breit', 2], ['Seilzug einarmig', 2]]]]) },
    pull: { name: 'Pull', emoji: '🏋️', color: '#1f5fd1', inRot: true, groups: mk([['Rücken', [['Latzug eng', 2], ['Rudern', 2], ['Latzug breit', 2], ['Überzüge', 2], ['Good Mornings', 2]]], ['Hintere Schulter', [['Kurzhantel', 2, 'db']]], ['Bizeps', [['Curls', 2], ['Hammer Curls', 2]]]]) },
    beine: { name: 'Beine', emoji: '🏋️', color: '#d29b00', inRot: true, groups: mk([['Beine', [['Kniebeugen', 2], ['Beinstrecker', 2], ['Beinbeuger', 2], ['Waden', 2]]], ['Bauch', [['Bauch', 3]]]]) }
  };
  return { v: 2, catalog, plan: { order: ['push', 'pull', 'push', 'pull', 'beine'], w }, settings: { bw: null, goals: { kcal: 2500, p: 150, c: 250, f: 80 } },
    sessions: [], food: [], favorites: [], active: null, lastPos: -1, outbox: [], stateAt: 0 };
}
function migrate(s) {
  if (!s || !s.plan) return defaults();
  if (s.v === 2) return s;
  // v1 → v2: Übungen in einen Katalog überführen, Trainings bekommen Farbe/Rotation
  const catalog = {}, colors = { push: '#d7322a', pull: '#1f5fd1', beine: '#d29b00' };
  for (const t in s.plan.w) {
    const w = s.plan.w[t];
    w.color = w.color || colors[t] || '#5b6470'; w.inRot = s.plan.order.includes(t);
    w.groups = w.groups.map(g => ({ name: g.name, ex: g.ex.map(e => { catalog[e.id] = { id: e.id, name: e.name, group: g.name, bw: !!e.bw, db: false }; return { id: e.id, sets: e.sets }; }) }));
  }
  if (s.active) s.active.entries.forEach(e => { e.sets.forEach(x => x.db = false); });
  return { v: 2, catalog, plan: s.plan, settings: { bw: s.bw ?? null, goals: { kcal: 2500, p: 150, c: 250, f: 80 } },
    sessions: (s.sessions || []).map(x => ({ ...x, typeName: s.plan.w[x.type]?.name || x.type })), food: [], favorites: [], active: s.active || null,
    lastPos: s.lastPos ?? -1, lastBackup: s.lastBackup, outbox: [], stateAt: s.updatedAt || Date.now() };
}
function loadLocal() { try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch (e) { } return null; }
const EMOJIS = ['🏋️', '💪', '🔥', '🚀', '⚡', '🥊', '🦍', '🪝', '⛓️', '🎯', '🐻', '🧲', '🦿', '🍗', '🏔️', '🐘', '🦘', '🌋', '🤸', '🏆', '⭐', '💥', '🩵', '🖤', '☀️', '🧘'];
function normalize() { for (const t in S.plan.w) if (!S.plan.w[t].emoji) S.plan.w[t].emoji = '🏋️'; }
let S = migrate(loadLocal()); normalize();
let tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'heute';
const ui = { pickOther: false, force: false, addEx: null, confirmEnd: false, calMonth: null, selDay: null, statMonth: null, del: null, imp: false, msg: '',
  editEx: null, swap: null, newType: false, foodDay: null, addFood: false, foodQ: '', foodRes: null, foodBusy: false, foodErr: '', pick: null, manual: false, goals: false,
  otpEmail: '', authMsg: '', authBusy: false };
let syncTxt = 'Gespeichert auf diesem Handy';

function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { syncTxt = 'Speichern fehlgeschlagen – bitte Backup machen'; } }
function touchState() { S.stateAt = Date.now(); queue({ t: 'state' }); }
function setSync(t) { syncTxt = t; const el = $('#sync'); if (el) el.textContent = t; }

const W = t => S.plan.w[t];
const types = () => Object.keys(S.plan.w);
const tName = t => W(t)?.name || S.sessions.find(s => s.type === t)?.typeName || t;
const tColor = t => W(t)?.color || '#5b6470';
const cv = t => `--c:${tColor(t)}`;
const cat = id => S.catalog[id];
const exName = (id, fb) => cat(id)?.name || fb || 'Übung';
const allEx = t => W(t).groups.flatMap(g => g.ex.map(e => ({ ...cat(e.id), id: e.id, sets: e.sets, group: g.name })));
const inPlan = id => types().some(t => W(t).groups.some(g => g.ex.some(e => e.id === id)));
const nextPos = () => S.plan.order.length ? (S.lastPos + 1) % S.plan.order.length : -1;
const setVol = s => ((s.bw ? (s.bwk ?? S.settings.bw ?? 0) : 0) + (+s.w || 0)) * (s.db ? 2 : 1) * (+s.r || 0);
const sessVol = s => s.entries.reduce((a, e) => a + e.sets.reduce((b, x) => b + setVol(x), 0), 0);
const fmtSet = x => (x.bw ? ('KG' + (+x.w ? ' +' + nf.format(x.w) : '')) : (x.db ? '2× ' : '') + nf.format(+x.w || 0) + ' kg') + ' × ' + (x.r || 0);
function lastSets(exId) { for (let i = S.sessions.length - 1; i >= 0; i--) { const e = S.sessions[i].entries.find(e => e.exId === exId); if (e && e.sets.length) return e.sets; } return null; }
function restSuggested() { const d = new Set(S.sessions.map(s => s.date)), t = new Date(); if (d.has(ymd(t))) return false; return d.has(ymd(addDays(t, -1))) && d.has(ymd(addDays(t, -2))); }
function rebuildOrder() {
  const base = S.plan.order.filter(t => W(t) && W(t).inRot);
  types().forEach(t => { if (W(t).inRot && !base.includes(t)) base.push(t); });
  S.plan.order = base;
  const last = [...S.sessions].reverse().find(s => base.includes(s.type));
  if (!last) S.lastPos = -1; else if (base[S.lastPos] !== last.type) S.lastPos = base.indexOf(last.type);
}

/* ================= Supabase-Sync (offline-first) ================= */
let sb = null, session = null, syncBusy = false, syncT = null;
function queue(op) {
  S.outbox = (S.outbox || []).filter(o => !(o.t === op.t && o.id === op.id));
  S.outbox.push(op); scheduleSync();
}
function scheduleSync() { clearTimeout(syncT); syncT = setTimeout(() => syncNow(false), 1500); }
function initSupabase() {
  try {
    if (!window.supabase || !window.supabase.createClient) return;
    sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'gymlog-auth', detectSessionInUrl: false } });
    sb.auth.getSession().then(({ data }) => { session = data.session; if (session) { setSync('Angemeldet – synchronisiere …'); syncNow(true); } else render(); });
    sb.auth.onAuthStateChange((ev, s) => { session = s; if (ev === 'SIGNED_OUT') { setSync('Abgemeldet – Daten nur auf diesem Handy'); render(); } });
  } catch (e) { console.warn(e); }
}
addEventListener('online', () => syncNow(false));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(false); });

const toWorkoutRow = (s, user_id) => ({ id: s.id, user_id, type: s.type, type_name: s.typeName || tName(s.type), pos: s.pos ?? -1, workout_date: s.date,
  started_at: new Date(s.start).toISOString(), ended_at: new Date(s.end).toISOString(), duration_sec: s.dur });
const toSetRows = (s, user_id) => s.entries.flatMap(e => e.sets.map((x, i) => ({ workout_id: s.id, user_id, exercise_id: e.exId, exercise_name: exName(e.exId, e.name),
  muscle_group: cat(e.exId)?.group || e.group || null, set_no: i + 1, weight_kg: +x.w || 0, reps: +x.r || 0, bodyweight: !!x.bw, bodyweight_kg: x.bw ? (x.bwk ?? null) : null, dumbbell: !!x.db })));
const toFoodRow = (f, user_id) => ({ id: f.id, user_id, entry_date: f.date, eaten_at: new Date(f.at).toISOString(), name: f.name, brand: f.brand || null, amount_g: f.unit === 'g' ? f.qty : null,
  kcal: r1(f.kcal), protein_g: r1(f.p), carbs_g: r1(f.c), fat_g: r1(f.f), off_code: f.code || null });

async function pull(uidv) {
  const pending = new Set(S.outbox.map(o => o.t + ':' + (o.id || '')));
  const st = await sb.from('app_state').select('*').eq('user_id', uidv).maybeSingle();
  if (st.error) throw st.error;
  const rs = st.data;
  if (rs && rs.plan && rs.plan.w && Date.parse(rs.updated_at) > (S.stateAt || 0) && !pending.has('state:')) {
    S.plan = rs.plan; normalize(); S.catalog = rs.catalog || {}; S.settings = { ...S.settings, ...(rs.settings || {}) }; S.favorites = rs.favorites || []; S.lastPos = rs.last_pos ?? -1; S.stateAt = Date.parse(rs.updated_at);
  } else if (!rs || !pending.has('state:')) queue({ t: 'state' });

  const wq = await sb.from('workouts').select('*, workout_sets(*)').eq('user_id', uidv).order('started_at');
  if (wq.error) throw wq.error;
  const local = new Map(S.sessions.map(s => [s.id, s])), remoteIds = new Set();
  for (const w of wq.data) {
    remoteIds.add(w.id);
    if (local.has(w.id) || pending.has('delW:' + w.id)) continue;
    const byEx = []; [...w.workout_sets].sort((a, b) => a.id - b.id).forEach(x => {
      let e = byEx.find(e => e.exId === x.exercise_id); if (!e) byEx.push(e = { exId: x.exercise_id, name: x.exercise_name, group: x.muscle_group, sets: [] });
      e.sets.push({ w: +x.weight_kg, r: x.reps, bw: x.bodyweight, db: x.dumbbell, ...(x.bodyweight ? { bwk: x.bodyweight_kg == null ? 0 : +x.bodyweight_kg } : {}) });
    });
    S.sessions.push({ id: w.id, type: w.type, typeName: w.type_name, pos: w.pos, date: w.workout_date, start: Date.parse(w.started_at), end: Date.parse(w.ended_at), dur: w.duration_sec, entries: byEx });
  }
  S.sessions.forEach(s => { if (!remoteIds.has(s.id) && !pending.has('upW:' + s.id)) queue({ t: 'upW', id: s.id }); });
  S.sessions.sort((a, b) => a.start - b.start);

  const fq = await sb.from('food_entries').select('*').eq('user_id', uidv);
  if (fq.error) throw fq.error;
  const lf = new Set(S.food.map(f => f.id)), rf = new Set();
  for (const f of fq.data) {
    rf.add(f.id);
    if (lf.has(f.id) || pending.has('delF:' + f.id)) continue;
    S.food.push({ id: f.id, date: f.entry_date, at: Date.parse(f.eaten_at), name: f.name, brand: f.brand, unit: f.amount_g != null ? 'g' : 'portion', qty: f.amount_g != null ? +f.amount_g : 1,
      kcal: +f.kcal, p: +f.protein_g, c: +f.carbs_g, f: +f.fat_g, code: f.off_code });
  }
  S.food.forEach(f => { if (!rf.has(f.id) && !pending.has('upF:' + f.id)) queue({ t: 'upF', id: f.id }); });
  clearTimeout(syncT);
}
async function flush(uidv) {
  while (S.outbox.length) {
    const op = S.outbox[0]; let r;
    if (op.t === 'state') {
      r = await sb.from('app_state').upsert({ user_id: uidv, plan: S.plan, catalog: S.catalog, settings: S.settings, favorites: S.favorites, bodyweight_kg: S.settings.bw, last_pos: S.lastPos, updated_at: new Date(S.stateAt || Date.now()).toISOString() });
    } else if (op.t === 'upW') {
      const s = S.sessions.find(x => x.id === op.id);
      if (s) {
        r = await sb.from('workouts').upsert(toWorkoutRow(s, uidv)); if (r.error) throw r.error;
        r = await sb.from('workout_sets').delete().eq('workout_id', s.id); if (r.error) throw r.error;
        const rows = toSetRows(s, uidv); if (rows.length) r = await sb.from('workout_sets').insert(rows);
      }
    } else if (op.t === 'delW') r = await sb.from('workouts').delete().eq('id', op.id);
    else if (op.t === 'upF') { const f = S.food.find(x => x.id === op.id); if (f) r = await sb.from('food_entries').upsert(toFoodRow(f, uidv)); }
    else if (op.t === 'delF') r = await sb.from('food_entries').delete().eq('id', op.id);
    if (r && r.error) throw r.error;
    S.outbox.shift(); persist();
  }
}
async function syncNow(full) {
  if (!sb || !session || syncBusy) return;
  if (!navigator.onLine) { setSync('Offline – ' + S.outbox.length + ' Änderung(en) warten auf Sync'); return; }
  syncBusy = true; setSync('Synchronisiere …');
  try {
    const u = session.user.id;
    if (full || !S.syncedFor || S.syncedFor !== u) { await pull(u); S.syncedFor = u; }
    await flush(u);
    S.lastSync = Date.now(); persist(); setSync('In der Cloud gesichert · ' + hhmm(S.lastSync));
    if (full) render();
  } catch (e) { console.warn(e); persist(); setSync('Sync fehlgeschlagen – neuer Versuch beim nächsten Öffnen'); }
  finally { syncBusy = false; }
}

/* ================= Ansicht: Heute / Training ================= */
const tEmoji = t => W(t)?.emoji || '🏋️';
const textOn = hex => { const n = parseInt(String(hex).slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 165 ? '#1d1a10' : '#ffffff'; };
function plates(cur) { return `<div class="rot" aria-label="Rotation">${S.plan.order.map((t, i) => `<div class="plate ${i === cur ? 'big' : 'dim'}" style="${cv(t)}" title="${esc(tName(t))}">${esc(tEmoji(t))}</div>`).join('')}</div>`; }
const WEEK_GOAL = 5;
// stärkster Satz einer Übung (nach Gewicht, bei Körpergewicht nach Zusatzgewicht + Wdh.)
const bestSet = sets => sets.reduce((b, x) => (!b || (+x.w > +b.w) || (+x.w === +b.w && +x.r > +b.r)) ? x : b, null);
const better = (a, b) => (+a.w > +b.w) || (+a.w === +b.w && +a.r > +b.r);
function prevEntry(exId, beforeIdx) { for (let i = beforeIdx - 1; i >= 0; i--) { const e = S.sessions[i].entries.find(e => e.exId === exId); if (e && e.sets.length) return e; } return null; }
function improvedCount(si) {
  const s = S.sessions[si]; if (!s) return null; let n = 0, of = 0;
  s.entries.forEach(e => { const p = prevEntry(e.exId, si); if (!p) return; of++; const a = bestSet(e.sets), b = bestSet(p.sets); const ra = e.sets.reduce((x, y) => x + (+y.r || 0), 0), rb = p.sets.reduce((x, y) => x + (+y.r || 0), 0); if (better(a, b) || (+a.w === +b.w && ra > rb)) n++; });
  return of ? { n, of } : null;
}
function weekPRs() {
  const mon = ymd(mondayOf(new Date())), out = [];
  S.sessions.forEach((s, si) => { if (s.date < mon) return; s.entries.forEach(e => {
    const a = bestSet(e.sets); let prev = null; for (let i = si - 1; i >= 0; i--) { const pe = S.sessions[i].entries.find(x => x.exId === e.exId); if (pe && pe.sets.length) { const b = bestSet(pe.sets); if (!prev || better(b, prev)) prev = b; } }
    if (prev && better(a, prev)) out.push({ exId: e.exId, name: e.name, set: a, prev, date: s.date });
  }); });
  return out;
}
function streak() {
  const cnt = {}; S.sessions.forEach(s => { const k = ymd(mondayOf(parseYmd(s.date))); cnt[k] = (cnt[k] || 0) + 1; });
  let w = mondayOf(new Date()), n = (cnt[ymd(w)] || 0) >= WEEK_GOAL ? 1 : 0; w = addDays(w, -7);
  while ((cnt[ymd(w)] || 0) >= WEEK_GOAL) { n++; w = addDays(w, -7); }
  return n;
}
// Wochenvorschau: erledigt / geplant (Rotation + Ruhetag-Regel) / Ruhetag
function weekPlan() {
  const today = new Date(), todayK = ymd(today), mon = mondayOf(today), byDay = {};
  S.sessions.forEach(s => (byDay[s.date] = byDay[s.date] || []).push(s));
  const trained = k => !!byDay[k]; let pos = nextPos(); const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(mon, i), k = ymd(d), past = k < todayK;
    if (byDay[k]) { days.push({ d, k, kind: 'done', t: byDay[k][0].type, n: byDay[k].length }); continue; }
    if (past || pos < 0) { days.push({ d, k, kind: 'rest' }); continue; }
    const p1 = ymd(addDays(d, -1)), p2 = ymd(addDays(d, -2));
    const t1 = trained(p1) || days.some(x => x.k === p1 && x.kind === 'plan'), t2 = trained(p2) || days.some(x => x.k === p2 && x.kind === 'plan');
    if (t1 && t2 && !(k === todayK && ui.force)) days.push({ d, k, kind: 'rest' });
    else { days.push({ d, k, kind: 'plan', t: S.plan.order[pos] }); pos = (pos + 1) % S.plan.order.length; }
  }
  return days;
}
function plannedFor(k) { const d = weekPlan().find(x => x.k === k); return d && d.kind === 'plan' ? d.t : null; }

function viewHeute() {
  if (S.active) return viewTrain();
  const now = new Date(), todayK = ymd(now), pos = nextPos(), t = pos >= 0 ? S.plan.order[pos] : types()[0], done = S.sessions.filter(s => s.date === todayK);
  let h = `<div class="top"><span>${WD[now.getDay()]}, ${now.getDate()}. ${MON[now.getMonth()]}</span><button class="gear" data-act="goPlan" aria-label="Einstellungen und Plan">⚙︎</button></div><h1 style="font-size:36px">Diese Woche</h1>`;
  const wp = weekPlan(), WDS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  h += `<div class="week" role="list">${wp.map((x, i) => `<button class="wd ${x.k === todayK ? 'today' : ''}" data-act="openDay" data-k="${x.k}" aria-label="${WD[x.d.getDay()]} ${x.d.getDate()}.: ${x.kind === 'done' ? 'erledigt ' + esc(tName(x.t)) : x.kind === 'plan' ? 'geplant ' + esc(tName(x.t)) : 'Ruhetag'}"><span class="wl">${WDS[i]}</span><span class="pl ${x.kind}" style="${x.t ? cv(x.t) : ''}">${x.kind === 'rest' ? '' : esc(tEmoji(x.t))}${x.n > 1 ? `<i class="cnt">${x.n}</i>` : ''}</span></button>`).join('')}</div>
  <p class="sub" style="margin:2px 0 0;font-size:12px">Volle Scheibe = erledigt · Rand = geplant · antippen öffnet den Kalender</p>`;
  if (!t) return h + '<div class="banner">Noch kein Training angelegt. Tippe oben rechts auf ⚙︎.</div>';

  // Trainingskarte
  const col = tColor(t), fg = textOn(col);
  const lastOfT = [...S.sessions].reverse().find(s => s.type === t);
  const strong = lastOfT ? lastOfT.entries.map(e => ({ e, b: bestSet(e.sets) })).filter(x => x.b).sort((a, b) => setVol(b.b) - setVol(a.b))[0] : null;
  const durs = S.sessions.filter(s => s.type === t).map(s => s.dur), avg = durs.length ? mins(durs.reduce((a, b) => a + b, 0) / durs.length) : null;
  const nEx = allEx(t).length, nSets = allEx(t).reduce((a, e) => a + e.sets, 0);
  if (done.length) {
    const s = done[done.length - 1], ic = improvedCount(S.sessions.indexOf(s));
    h += `<div class="hero" style="background:${tColor(s.type)};color:${textOn(tColor(s.type))}"><p class="k">Heute erledigt ✓</p><p class="n">${esc(tEmoji(s.type))} ${esc(tName(s.type))}</p><p>${mins(s.dur)} min${ic ? ` · ${ic.n} von ${ic.of} Übungen gesteigert` : ''}</p><p style="margin-top:8px">Als Nächstes: <b>${esc(tEmoji(t))} ${esc(tName(t))}</b></p></div><p style="text-align:center;margin:6px 0 0"><button class="ghost" data-act="other">Noch ein Training starten</button></p>`;
  } else if (restSuggested() && !ui.force) {
    h += `<div class="hero" style="background:var(--panel);color:var(--ink)"><p class="k">Heute</p><p class="n">😴 Ruhetag</p><p>Du hast die letzten zwei Tage trainiert. Als Nächstes kommt ${esc(tEmoji(t))} ${esc(tName(t))}.</p><button class="hbtn" style="background:var(--ink);color:var(--bg)" data-act="force">Trotzdem trainieren</button></div>`;
  } else {
    h += `<div class="hero" style="background:${col};color:${fg}"><p class="k">Heute dran</p><p class="n">${esc(tEmoji(t))} ${esc(tName(t))}</p><p>${nEx} Übungen · ${nSets} Sätze${avg ? ' · ca. ' + avg + ' min' : ''}</p>${strong ? `<p>Stärkster Satz letztes Mal: ${esc(exName(strong.e.exId, strong.e.name))} ${esc(fmtSet(strong.b))}</p>` : `<p>Erstes ${esc(tName(t))}-Training – los geht’s</p>`}
    <button class="hbtn" style="background:${fg};color:${col}" data-act="start" data-t="${esc(t)}" data-pos="${pos}">Training starten</button></div>
    <p style="text-align:center;margin:6px 0 0"><button class="ghost" data-act="other">Anderes Training wählen</button>${ui.showEx ? '' : ` · <button class="ghost" data-act="showEx">Übungen ansehen</button>`}</p>`;
    if (ui.showEx) h += W(t).groups.map(g => `<div class="grp">${esc(g.name)}</div>` + g.ex.map(e => { const l = lastSets(e.id); return `<div class="row"><span>${esc(exName(e.id))}</span><span class="r">${l ? esc(fmtSet(bestSet(l))) : e.sets + ' Sätze'}</span></div>`; }).join('')).join('');
  }
  if (ui.pickOther) h += `<div class="modal"><b>Welches Training?</b><div class="chips" style="margin-top:8px">${types().map(k => `<button data-act="startType" data-t="${esc(k)}" style="box-shadow:inset 0 -4px 0 ${tColor(k)}">${esc(tEmoji(k))} ${esc(tName(k))}</button>`).join('')}</div></div>`;

  // Kennzahlen
  const mon = ymd(mondayOf(now)), wk = S.sessions.filter(s => s.date >= mon).length, li = S.sessions.length - 1, ic = improvedCount(li), st = streak();
  h += `<div class="kpis" style="margin-top:16px"><div class="kpi"><small>Trainings</small><b>${wk} / ${WEEK_GOAL}</b><small>diese Woche</small></div><div class="kpi"><small>Gesteigert</small><b>${ic ? ic.n + ' / ' + ic.of : '–'}</b><small>${ic ? 'letztes Training' : 'ab 2. Training'}</small></div><div class="kpi"><small>Serie</small><b>${st} Wo.</b><small>mit ${WEEK_GOAL}+ Trainings</small></div></div>`;

  // Essen
  const fs = foodSum(S.food.filter(f => f.date === todayK)), G = S.settings.goals, pct = Math.min(100, Math.round(fs.kcal / Math.max(1, G.kcal) * 100));
  h += `<button class="fcard" data-act="goEssen"><span class="ring" style="--p:${pct}"><span>${kg(fs.kcal)}</span></span><span style="flex:1;text-align:left"><b>Essen heute</b><br><span class="sub">${fs.kcal <= G.kcal ? 'noch ' + kg(G.kcal - fs.kcal) + ' kcal' : kg(fs.kcal - G.kcal) + ' kcal drüber'}</span>
  <span class="mm">${[['E', 'p', '#1f5fd1'], ['K', 'c', '#d29b00'], ['F', 'f', '#d7322a']].map(([n, k, c]) => `<span>${n} ${kg(fs[k])}/${kg(G[k])}<span class="bar" style="--c:${c}"><i style="width:${Math.min(100, Math.round(fs[k] / Math.max(1, G[k]) * 100))}%"></i></span></span>`).join('')}</span></span></button>`;

  // Bestleistungen
  const prs = weekPRs();
  h += `<div class="card"><p class="sub" style="font-size:12px">Bestleistungen diese Woche</p>${prs.length ? prs.slice(-4).reverse().map(p => `<div class="row" style="padding:7px 0"><span>🏆 ${esc(exName(p.exId, p.name))}</span><span class="r">${esc(fmtSet(p.set))}<br><span style="font-size:12px">vorher ${esc(fmtSet(p.prev))}</span></span></div>`).join('') + (prs.length > 4 ? `<p class="sub">+ ${prs.length - 4} weitere</p>` : '') : `<p style="margin:4px 0 0">Noch keine diese Woche – beim nächsten Training mehr Gewicht oder Wiederholungen schaffen.</p>`}</div>`;
  return h;
}

function swapPanel(ei) {
  const A = S.active, used = new Set(A.entries.map(e => e.exId)), cur = A.entries[ei];
  const list = Object.values(S.catalog).filter(c => !used.has(c.id)).sort((a, b) => (a.group || '').localeCompare(b.group || '') || a.name.localeCompare(b.name));
  let g0 = null, h = `<div class="modal"><b>${esc(exName(cur.exId))} tauschen – nur für dieses Training</b><div class="pick" style="margin-top:6px">`;
  list.forEach(c => { if (c.group !== g0) { h += `<div class="grp">${esc(c.group || 'Ohne Gruppe')}</div>`; g0 = c.group; } h += `<button data-act="doSwap" data-e="${ei}" data-id="${esc(c.id)}"><span>${esc(c.name)}</span><small>${c.db ? 'Kurzhantel' : c.bw ? 'Körpergewicht' : ''}</small></button>`; });
  if (!list.length) h += '<p class="sub">Keine weiteren Übungen im Katalog.</p>';
  h += `</div><form class="form" data-form="swapNew" data-e="${ei}"><label class="sub" for="swNew">Oder neue Übung</label><div class="two"><input id="swNew" name="n" placeholder="z. B. Butterfly" required><button type="submit">Tauschen</button></div></form><div class="btns"><button data-act="cancelSwap">Abbrechen</button></div></div>`;
  return h;
}

function viewTrain() {
  const A = S.active, el = (Date.now() - A.start) / 1000;
  let h = `<div class="top"><span>${esc(tName(A.type))} läuft</span><span>seit ${hhmm(A.start)}</span></div><div class="timer" id="tm">${clock(el)}</div>`;
  let g0 = '';
  A.entries.forEach((e, ei) => {
    if (e.group !== g0) { h += `<div class="grp">${esc(e.group)}</div>`; g0 = e.group; }
    const l = lastSets(e.exId), c = cat(e.exId) || {}, bw = e.sets.some(s => s.bw), db = e.sets.some(s => s.db);
    h += `<div class="card c" style="${cv(A.type)}"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><h3>${esc(exName(e.exId, e.name))}</h3><button class="ghost" data-act="swap" data-e="${ei}" style="min-height:32px">Tauschen</button></div>`;
    if (e.swappedFrom) h += `<div class="last">statt ${esc(exName(e.swappedFrom))}</div>`;
    h += `<div class="tags"><button class="tg ${bw ? 'on' : ''}" data-act="bw" data-e="${ei}" aria-pressed="${bw}">Körpergewicht</button><button class="tg ${db ? 'on' : ''}" data-act="db" data-e="${ei}" aria-pressed="${db}">Kurzhantel ×2</button></div>`;
    h += `<div class="last">${l ? 'Letztes Mal: ' + esc(l.map(fmtSet).join(', ')) : 'Noch keine Werte'}</div>`;
    e.sets.forEach((s, si) => {
      h += `<div class="set ${s.done ? 'done' : ''}"><span class="n">${si + 1}</span>
      <div class="step"><button data-act="w" data-e="${ei}" data-s="${si}" data-d="-${s.db ? 1 : 2.5}" aria-label="Gewicht minus">−</button><input inputmode="decimal" data-f="w" data-e="${ei}" data-s="${si}" value="${esc(s.w)}" aria-label="${s.bw ? 'Zusatzgewicht' : s.db ? 'Gewicht pro Hantel' : 'Gewicht'} Satz ${si + 1}"><span class="unit">${s.bw ? '+kg' : s.db ? 'kg/H' : 'kg'}</span><button data-act="w" data-e="${ei}" data-s="${si}" data-d="${s.db ? 1 : 2.5}" aria-label="Gewicht plus">+</button></div>
      <div class="step"><button data-act="r" data-e="${ei}" data-s="${si}" data-d="-1" aria-label="Wiederholungen minus">−</button><input inputmode="numeric" data-f="r" data-e="${ei}" data-s="${si}" value="${esc(s.r)}" aria-label="Wiederholungen Satz ${si + 1}"><span class="unit">×</span><button data-act="r" data-e="${ei}" data-s="${si}" data-d="1" aria-label="Wiederholungen plus">+</button></div>
      <button class="chk ${s.done ? 'on' : ''}" data-act="done" data-e="${ei}" data-s="${si}" aria-label="Satz ${si + 1} erledigt" aria-pressed="${!!s.done}">✓</button></div>`;
    });
    h += `<button class="ghost" data-act="addSet" data-e="${ei}">+ Satz</button>`;
    if (ui.swap === ei) h += swapPanel(ei);
    h += `</div>`;
  });
  h += ui.addEx === A.type ? addExForm(A.type) : `<p><button data-act="addEx" data-t="${esc(A.type)}" style="width:100%">+ Übung hinzufügen</button></p>`;
  if (ui.confirmEnd) {
    const n = A.entries.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0);
    h += `<div class="modal"><b>Training beenden?</b><p class="sub">${clock(el)} · ${n} erledigte Sätze. Nur abgehakte Sätze werden gespeichert.</p><div class="btns"><button data-act="cancelEnd">Weiter</button><button class="pri sm" data-act="finish">Speichern</button></div><p style="text-align:center;margin:8px 0 0"><button class="ghost danger" data-act="discard">${ui.del === 'active' ? 'Wirklich verwerfen?' : 'Training verwerfen'}</button></p></div>`;
  } else h += `<div style="margin-top:14px"><button class="pri" data-act="end">Training beenden</button></div>`;
  return h;
}

function addExForm(t) {
  const gs = W(t).groups, inT = new Set(allEx(t).map(e => e.id));
  const opts = Object.values(S.catalog).filter(c => !inT.has(c.id)).sort((a, b) => a.name.localeCompare(b.name));
  return `<form class="modal form" data-form="ex" data-t="${esc(t)}"><b>Übung zu ${esc(tName(t))} hinzufügen</b>
  <label class="sub" for="axCat">Aus dem Katalog</label><select id="axCat" name="cat"><option value="">– neue Übung anlegen –</option>${opts.map(c => `<option value="${esc(c.id)}">${esc(c.name)}${c.group ? ' (' + esc(c.group) + ')' : ''}</option>`).join('')}</select>
  <input name="n" placeholder="Name der neuen Übung, z. B. Butterfly" aria-label="Name der neuen Übung">
  <div class="two"><select name="g" aria-label="Gruppe">${gs.map((g, i) => `<option value="${i}">${esc(g.name)}</option>`).join('')}<option value="new">Neue Gruppe …</option></select><input name="s" inputmode="numeric" value="2" aria-label="Sätze"></div>
  <input name="ng" placeholder="Name der neuen Gruppe (nur bei „Neue Gruppe“)" aria-label="Neue Gruppe">
  <label class="chkl"><input type="checkbox" name="bw"> Körpergewicht</label><label class="chkl"><input type="checkbox" name="db"> Kurzhantel (Gewicht pro Hantel, Volumen ×2)</label>
  <p class="sub">Wird dauerhaft in den Plan übernommen.</p><div class="btns"><button type="button" data-act="cancelAdd">Abbrechen</button><button type="submit" class="pri sm">Hinzufügen</button></div></form>`;
}

/* ================= Ansicht: Essen ================= */
const foodSum = list => list.reduce((a, f) => ({ kcal: a.kcal + f.kcal, p: a.p + f.p, c: a.c + f.c, f: a.f + f.f }), { kcal: 0, p: 0, c: 0, f: 0 });
const calc = (base, unit, qty) => { const k = unit === 'g' ? qty / 100 : qty; return { kcal: base.kcal * k, p: base.p * k, c: base.c * k, f: base.f * k }; };
function recentFoods() {
  const seen = new Set(), out = [];
  for (let i = S.food.length - 1; i >= 0 && out.length < 8; i--) { const f = S.food[i], k = f.name + '|' + (f.brand || ''); if (seen.has(k) || !f.base) continue; seen.add(k); out.push(f); }
  return out;
}
function pickItemBtn(kind, i, name, brand, sub) { return `<button data-act="pickFood" data-k="${kind}" data-i="${i}"><span>${esc(name)}${brand ? ` <span class="sub">· ${esc(brand)}</span>` : ''}</span><small>${esc(sub)}</small></button>`; }

function viewEssen() {
  const day = ui.foodDay || ymd(new Date()), d = parseYmd(day), list = S.food.filter(f => f.date === day).sort((a, b) => a.at - b.at), sum = foodSum(list), G = S.settings.goals;
  const isToday = day === ymd(new Date());
  let h = `<h1>Essen</h1><div class="mnav"><button data-act="fday" data-d="-1" aria-label="Voriger Tag">‹</button><h2 style="margin:0;font-size:22px">${isToday ? 'Heute' : WD[d.getDay()] + ', ' + d.getDate() + '. ' + MON[d.getMonth()]}</h2><button data-act="fday" data-d="1" aria-label="Nächster Tag">›</button></div>`;
  const rest = G.kcal - sum.kcal;
  h += `<div class="banner"><div style="display:flex;justify-content:space-between;align-items:flex-end;gap:10px;flex-wrap:wrap"><div><span class="big">${kg(sum.kcal)}</span> <span class="sub">/ ${kg(G.kcal)} kcal</span></div><span class="sub">${rest >= 0 ? 'noch ' + kg(rest) + ' kcal' : kg(-rest) + ' kcal drüber'}</span></div><div class="bar ${sum.kcal > G.kcal ? 'over' : ''}" style="height:10px"><i style="width:${Math.min(100, Math.round(sum.kcal / Math.max(1, G.kcal) * 100))}%"></i></div>
  <div class="macro">${[['Eiweiß', 'p', '#1f5fd1'], ['Kohlenhydrate', 'c', '#d29b00'], ['Fett', 'f', '#d7322a']].map(([n, k, col]) => `<div>${n}<br><b>${kg(sum[k])}</b> <span class="sub">/ ${kg(G[k])} g</span><div class="bar" style="--c:${col}"><i style="width:${Math.min(100, Math.round(sum[k] / Math.max(1, G[k]) * 100))}%"></i></div></div>`).join('')}</div>
  <p style="margin:8px 0 0"><button class="ghost" data-act="goals">${ui.goals ? 'Ziele schließen' : 'Ziele anpassen'}</button></p>`;
  if (ui.goals) h += `<form class="form" data-form="goals"><div class="four"><div><label for="gk">kcal</label><input id="gk" name="kcal" inputmode="numeric" value="${G.kcal}"></div><div><label for="gp">Eiweiß g</label><input id="gp" name="p" inputmode="numeric" value="${G.p}"></div><div><label for="gc">Kohlenh. g</label><input id="gc" name="c" inputmode="numeric" value="${G.c}"></div><div><label for="gf">Fett g</label><input id="gf" name="f" inputmode="numeric" value="${G.f}"></div></div><button type="submit">Ziele speichern</button></form>`;
  h += `</div>`;
  if (!ui.addFood) h += `<button class="pri" data-act="addFood">+ Lebensmittel</button>`;
  else h += foodAddPanel();
  h += list.length ? `<h2>Einträge</h2>` + list.map(f => `<div class="fe"><span>${esc(f.name)}${f.brand ? ` <span class="sub">· ${esc(f.brand)}</span>` : ''}<br><span class="sub">${f.unit === 'g' ? kg(f.qty) + ' g' : nf.format(f.qty) + ' Portion' + (f.qty === 1 ? '' : 'en')} · E ${kg(f.p)} · K ${kg(f.c)} · F ${kg(f.f)} · ${hhmm(f.at)}</span></span><span class="k">${kg(f.kcal)}</span><button class="ghost danger" data-act="delFood" data-id="${esc(f.id)}" aria-label="${esc(f.name)} löschen">${ui.del === f.id ? 'Sicher?' : '✕'}</button></div>`).join('')
    : `<p class="empty">${isToday ? 'Heute noch nichts eingetragen.' : 'An diesem Tag nichts eingetragen.'}</p>`;
  return h;
}

function foodAddPanel() {
  let h = `<div class="modal">`;
  if (ui.pick) {
    const p = ui.pick, v = calc(p.base, p.unit, p.qty), fav = S.favorites.some(x => x.name === p.name && (x.brand || '') === (p.brand || ''));
    h += `<b>${esc(p.name)}</b>${p.brand ? `<p class="sub">${esc(p.brand)}</p>` : ''}<p class="sub">${p.unit === 'g' ? 'pro 100 g' : 'pro Portion'}: ${kg(p.base.kcal)} kcal · E ${nf.format(r1(p.base.p))} · K ${nf.format(r1(p.base.c))} · F ${nf.format(r1(p.base.f))}</p>
    <form class="form" data-form="addPick"><label class="sub" for="pq">${p.unit === 'g' ? 'Menge in Gramm' : 'Anzahl Portionen'}</label><div class="step" style="max-width:220px"><button type="button" data-act="pq" data-d="${p.unit === 'g' ? -10 : -0.5}" aria-label="weniger">−</button><input id="pq" name="q" inputmode="decimal" value="${esc(p.qty)}"><span class="unit">${p.unit === 'g' ? 'g' : 'Port.'}</span><button type="button" data-act="pq" data-d="${p.unit === 'g' ? 10 : 0.5}" aria-label="mehr">+</button></div>
    <p style="margin:4px 0"><b class="big" style="font-size:32px" id="pk">${kg(v.kcal)}</b> kcal <span class="sub" id="pm">· E ${kg(v.p)} g · K ${kg(v.c)} g · F ${kg(v.f)} g</span></p>
    <div class="btns"><button type="button" data-act="backPick">Zurück</button><button type="button" data-act="favPick">${fav ? '★ Favorit' : '☆ Favorit'}</button><button type="submit" class="pri sm">Eintragen</button></div></form>`;
  } else if (ui.manual) {
    h += `<b>Selbst eintragen</b><form class="form" data-form="manual"><input name="n" placeholder="Name, z. B. Proteinshake" required aria-label="Name"><label class="chkl"><input type="radio" name="u" value="portion" checked> Werte pro Portion</label><label class="chkl"><input type="radio" name="u" value="g"> Werte pro 100 g</label>
    <div class="four"><div><label for="mk">kcal</label><input id="mk" name="kcal" inputmode="decimal" required></div><div><label for="mp">Eiweiß</label><input id="mp" name="p" inputmode="decimal"></div><div><label for="mc">Kohlenh.</label><input id="mc" name="c" inputmode="decimal"></div><div><label for="mf">Fett</label><input id="mf" name="f" inputmode="decimal"></div></div>
    <div class="btns"><button type="button" data-act="cancelManual">Zurück</button><button type="submit" class="pri sm">Weiter</button></div></form>`;
  } else {
    h += `<form class="form" data-form="foodSearch" style="margin-top:0"><div class="two"><input name="q" value="${esc(ui.foodQ)}" placeholder="Produkt suchen, z. B. Skyr" aria-label="Produkt suchen" enterkeyhint="search"><button type="submit">Suchen</button></div></form>`;
    if (ui.foodBusy) h += `<p class="sub" style="margin-top:10px">Suche läuft …</p>`;
    if (ui.foodErr) h += `<p class="sub danger" style="margin-top:10px">${esc(ui.foodErr)}</p>`;
    if (ui.foodRes) h += ui.foodRes.length ? `<div class="grp">Suchergebnisse · Open Food Facts</div><div class="pick">${ui.foodRes.map((r, i) => pickItemBtn('res', i, r.name, r.brand, kg(r.base.kcal) + ' kcal/100 g')).join('')}</div>` : `<p class="sub" style="margin-top:10px">Nichts gefunden. Versuch einen anderen Begriff oder trag es selbst ein.</p>`;
    if (S.favorites.length) h += `<div class="grp">Favoriten</div><div class="pick">${S.favorites.map((f, i) => pickItemBtn('fav', i, f.name, f.brand, f.unit === 'g' ? kg(f.qty) + ' g' : nf.format(f.qty) + ' Port.')).join('')}</div>`;
    const rec = recentFoods(); if (rec.length) h += `<div class="grp">Zuletzt gegessen</div><div class="pick">${rec.map((f, i) => pickItemBtn('rec', i, f.name, f.brand, f.unit === 'g' ? kg(f.qty) + ' g' : nf.format(f.qty) + ' Port.')).join('')}</div>`;
    h += `<div class="btns"><button data-act="manual">Selbst eintragen</button><button data-act="closeFood">Schließen</button></div>`;
  }
  return h + `</div>`;
}

async function offSearch(q) {
  const fields = 'code,product_name,product_name_de,brands,nutriments,serving_quantity';
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
  const map = arr => (arr || []).map(p => {
    const n = p.nutriments || {}; let k = n['energy-kcal_100g']; if (k == null && n['energy_100g'] != null) k = n['energy_100g'] / 4.184;
    const name = p.product_name_de || p.product_name; const brand = Array.isArray(p.brands) ? p.brands.join(', ') : p.brands;
    return name && k != null ? { name: String(name).trim(), brand: brand ? String(brand).split(',')[0].trim() : '', code: p.code, unit: 'g', qty: +p.serving_quantity > 0 ? Math.round(+p.serving_quantity) : 100,
      base: { kcal: +k, p: +(n.proteins_100g || 0), c: +(n.carbohydrates_100g || 0), f: +(n.fat_100g || 0) } } : null;
  }).filter(Boolean);
  try {
    try {
      const r = await fetch('https://search.openfoodfacts.org/search?q=' + encodeURIComponent(q) + '&page_size=25&langs=de&fields=' + fields, { signal: ctl.signal });
      if (!r.ok) throw new Error('http'); const j = await r.json(); const res = map(j.hits); if (res.length) return res;
    } catch (e) { if (ctl.signal.aborted) throw e; }
    const r2 = await fetch('https://world.openfoodfacts.org/cgi/search.pl?search_terms=' + encodeURIComponent(q) + '&search_simple=1&action=process&json=1&page_size=25&lc=de&cc=de&fields=' + fields, { signal: ctl.signal });
    const j2 = await r2.json(); return map(j2.products);
  } finally { clearTimeout(to); }
}

/* ================= Ansicht: Kalender ================= */
function viewKalender() {
  const now = new Date(), [y, mo] = ui.calMonth || [now.getFullYear(), now.getMonth()];
  const first = new Date(y, mo, 1), start = mondayOf(first), byDay = {};
  S.sessions.forEach(s => (byDay[s.date] = byDay[s.date] || []).push(s));
  let h = `<div class="top"><button class="ghost" data-act="goHeute" style="padding:0;min-height:36px">‹ Zurück</button></div><h1>Kalender</h1><div class="mnav"><button data-act="cal" data-d="-1" aria-label="Voriger Monat">‹</button><h2 style="margin:0">${MON[mo]} ${y}</h2><button data-act="cal" data-d="1" aria-label="Nächster Monat">›</button></div><div class="cal">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(d => `<div class="h">${d}</div>`).join('')}`;
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i); if (i >= 35 && d.getMonth() !== mo) break; const k = ymd(d), ss = byDay[k] || [];
    h += d.getMonth() !== mo ? '<div></div>' : `<button class="${k === ymd(now) ? 'today' : ''} ${k === ui.selDay ? 'sel' : ''}" data-act="day" data-k="${k}" aria-label="${d.getDate()}. ${MON[mo]}${ss.length ? ', ' + esc(ss.map(s => tName(s.type)).join(', ')) : ''}">${d.getDate()}<span style="display:flex;gap:2px;min-height:9px">${ss.map(s => `<i class="dot" style="${cv(s.type)}"></i>`).join('')}</span></button>`;
  }
  h += `</div><p class="sub" style="margin-top:8px">${types().map(t => `<i class="dot" style="${cv(t)}"></i> ${esc(tEmoji(t))} ${esc(tName(t))}`).join(' &nbsp; ')}</p>`;
  if (ui.selDay) {
    const ss = byDay[ui.selDay] || [], d = parseYmd(ui.selDay), fs = foodSum(S.food.filter(f => f.date === ui.selDay));
    h += `<h2>${WD[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}</h2>`;
    if (fs.kcal) h += `<p class="sub">Gegessen: ${kg(fs.kcal)} kcal · E ${kg(fs.p)} g · K ${kg(fs.c)} g · F ${kg(fs.f)} g</p>`;
    const pt = !ss.length && ui.selDay >= ymd(new Date()) ? plannedFor(ui.selDay) : null;
    if (pt) h += `<div class="card c" style="${cv(pt)}"><h3>Geplant: ${esc(tEmoji(pt))} ${esc(tName(pt))}</h3>${allEx(pt).map(e => `<div class="row"><span>${esc(e.name)}</span><span class="r">${e.sets} Sätze</span></div>`).join('')}</div>`;
    else h += ss.length ? ss.map(s => `<div class="card c" style="${cv(s.type)}"><div style="display:flex;justify-content:space-between;gap:8px"><h3>${esc(tName(s.type))}</h3><span class="sub">${mins(s.dur)} min · ${kg(sessVol(s))} kg</span></div>${s.entries.map(e => `<div class="row"><span>${esc(exName(e.exId, e.name))}</span><span class="r" style="white-space:normal">${esc(e.sets.map(fmtSet).join(', '))}</span></div>`).join('')}<button class="ghost danger" data-act="delS" data-id="${esc(s.id)}">${ui.del === s.id ? 'Wirklich löschen?' : 'Training löschen'}</button></div>`).join('') : '<p class="empty">An diesem Tag kein Training.</p>';
  }
  return h;
}

/* ================= Ansicht: Auswertung ================= */
function weekAgg() {
  const A = {};
  S.sessions.forEach(s => {
    const k = ymd(mondayOf(parseYmd(s.date))), w = A[k] = A[k] || { n: 0, vol: 0, dur: 0, ex: {} }; w.n++; w.dur += s.dur;
    s.entries.forEach(e => { const x = w.ex[e.exId] = w.ex[e.exId] || { vol: 0, reps: 0 }; e.sets.forEach(st => { const v = setVol(st); x.vol += v; x.reps += +st.r || 0; w.vol += v; }); });
  });
  return A;
}
const delta = (a, b) => b > 0 ? Math.round((a - b) / b * 100) : null;
const dTxt = p => p == null ? '<span class="sub">–</span>' : `<span class="${p > 0 ? 'up' : p < 0 ? 'down' : ''}">${p > 0 ? '+' : ''}${p} %</span>`;

function viewStats() {
  const now = new Date(), [y, mo] = ui.statMonth || [now.getFullYear(), now.getMonth()];
  const inM = (ds, yy, mm) => { const d = parseYmd(ds); return d.getFullYear() === yy && d.getMonth() === mm; };
  const p = new Date(y, mo - 1, 1), ms = S.sessions.filter(s => inM(s.date, y, mo)), pm = S.sessions.filter(s => inM(s.date, p.getFullYear(), p.getMonth()));
  const vol = ms.reduce((a, s) => a + sessVol(s), 0), pvol = pm.reduce((a, s) => a + sessVol(s), 0);
  const fdays = {}; S.food.filter(f => inM(f.date, y, mo)).forEach(f => fdays[f.date] = (fdays[f.date] || 0) + f.kcal); const fd = Object.values(fdays);
  let h = `<h1>Auswertung</h1><div class="mnav"><button data-act="stat" data-d="-1" aria-label="Voriger Monat">‹</button><h2 style="margin:0">${MON[mo]} ${y}</h2><button data-act="stat" data-d="1" aria-label="Nächster Monat">›</button></div>`;
  h += `<div class="kpis"><div class="kpi"><small>Trainings</small><b>${ms.length}</b></div><div class="kpi"><small>Ø Dauer</small><b>${ms.length ? mins(ms.reduce((a, s) => a + s.dur, 0) / ms.length) : 0} min</b></div><div class="kpi"><small>Volumen</small><b>${vol >= 1e4 ? nf.format(Math.round(vol / 100) / 10) + ' t' : kg(vol) + ' kg'}</b><small>${pvol ? dTxt(delta(vol, pvol)) + ' zum Vormonat' : ''}</small></div></div>`;
  if (fd.length) h += `<p class="sub" style="margin-top:10px">Ernährung: Ø ${kg(fd.reduce((a, b) => a + b, 0) / fd.length)} kcal an ${fd.length} Tag${fd.length === 1 ? '' : 'en'} mit Einträgen (Ziel ${kg(S.settings.goals.kcal)})</p>`;
  if (!ms.length) return h + '<p class="empty">In diesem Monat noch kein Training gespeichert. Sobald du ein Training beendest, erscheint hier die Auswertung.</p>';
  const agg = weekAgg(), weeks = [...new Set(ms.map(s => ymd(mondayOf(parseYmd(s.date)))))].sort(), maxV = Math.max(...weeks.map(k => agg[k].vol), 1);
  h += `<h2>Pro Woche</h2>` + weeks.map(k => { const w = agg[k], pw = agg[ymd(addDays(parseYmd(k), -7))]; return `<div class="wk"><span><b>KW ${isoWeek(parseYmd(k))}</b><br><span class="sub">${w.n}× · ${mins(w.dur / w.n)} min</span></span><div><div class="bar"><i style="width:${Math.round(w.vol / maxV * 100)}%"></i></div></div><span class="v">${kg(w.vol)} kg<br>${dTxt(pw ? delta(w.vol, pw.vol) : null)}</span></div>`; }).join('');
  h += `<h2>Pro Übung</h2><p class="sub">Balken = Volumen je Woche (Kurzhantel ×2; reine Körpergewichtsübungen ohne eingetragenes Körpergewicht: Wiederholungen). Prozent = letzte Woche mit Training gegenüber der Woche davor.</p>`;
  const shown = new Set();
  const rowFor = (id, t) => {
    const pts = weeks.map(k => agg[k].ex[id]).map(x => x ? (x.vol || x.reps) : 0); if (!pts.some(v => v)) return '';
    shown.add(id); const useReps = weeks.every(k => !agg[k].ex[id] || !agg[k].ex[id].vol), mx = Math.max(...pts, 1);
    const hist = Object.keys(agg).sort().filter(k => agg[k].ex[id]).map(k => useReps ? agg[k].ex[id].reps : agg[k].ex[id].vol), pc = hist.length > 1 ? delta(hist[hist.length - 1], hist[hist.length - 2]) : null;
    return `<div class="ex" style="${cv(t)}"><span>${esc(exName(id))}<br><span class="sub">${useReps ? pts.reduce((a, b) => a + b, 0) + ' Wdh. im Monat' : kg(pts.reduce((a, b) => a + b, 0)) + ' kg im Monat'}</span></span><div class="mini">${pts.map(v => `<i style="height:${Math.max(4, Math.round(v / mx * 100))}%"></i>`).join('')}</div><span class="d">${dTxt(pc)}</span></div>`;
  };
  for (const t of types()) { const rows = allEx(t).filter(e => !shown.has(e.id)).map(e => rowFor(e.id, t)).join(''); if (rows) h += `<div class="grp">${esc(tName(t))}</div>` + rows; }
  const other = [...new Set(ms.flatMap(s => s.entries.map(e => e.exId)))].filter(id => !shown.has(id)).map(id => rowFor(id, 'x')).join('');
  if (other) h += `<div class="grp">Sonstige (getauscht oder nicht mehr im Plan)</div>` + other;
  return h;
}

/* ================= Ansicht: Plan ================= */
function editExForm(id) {
  const c = cat(id);
  return `<form class="modal form" data-form="editEx" data-id="${esc(id)}"><b>Übung bearbeiten</b><label class="sub" for="eName">Name</label><input id="eName" name="n" value="${esc(c.name)}" required>
  <label class="sub" for="eGrp">Kategorie im Katalog</label><input id="eGrp" name="g" value="${esc(c.group || '')}">
  <label class="chkl"><input type="checkbox" name="bw" ${c.bw ? 'checked' : ''}> Körpergewicht (Feld = Zusatzgewicht)</label><label class="chkl"><input type="checkbox" name="db" ${c.db ? 'checked' : ''}> Kurzhantel (Gewicht pro Hantel, Volumen ×2)</label>
  <p class="sub">Der neue Name gilt überall, auch im Verlauf.</p><div class="btns"><button type="button" data-act="cancelEdit">Abbrechen</button><button type="submit" class="pri sm">Speichern</button></div></form>`;
}
function typeEditor(t) {
  const w = W(t), custom = !['push', 'pull', 'beine'].includes(t);
  let h = `<div class="top"><button class="ghost" data-act="backTypes" style="padding:0;min-height:36px">‹ Alle Trainings</button></div>
  <h1 class="inline" style="gap:12px"><button class="emo big" data-act="emoji" data-t="${esc(t)}" style="${cv(t)}" aria-label="Emoji für ${esc(w.name)} ändern">${esc(tEmoji(t))}</button>${esc(w.name)}</h1>`;
  if (ui.emoji === t) h += `<div class="modal"><b>Emoji wählen</b><div class="emogrid">${EMOJIS.map(e => `<button data-act="setEmoji" data-t="${esc(t)}" data-e="${e}">${e}</button>`).join('')}</div><form class="form two" data-form="emoji" data-t="${esc(t)}"><input name="e" maxlength="8" placeholder="Eigenes Emoji eintippen" aria-label="Eigenes Emoji"><button type="submit">Übernehmen</button></form></div>`;
  h += `<form class="form" data-form="typeMeta" data-t="${esc(t)}"><div class="two"><input name="n" value="${esc(w.name)}" required aria-label="Name des Trainings"><button type="submit">Speichern</button></div><div class="swatches">${COLORS.map(([n, c]) => `<label style="--c:${c}" title="${n}"><input type="radio" name="c" value="${c}" ${w.color === c ? 'checked' : ''} aria-label="${n}"></label>`).join('')}</div></form>
  <label class="chkl" style="margin-top:8px"><input type="checkbox" data-act="inRot" data-t="${esc(t)}" ${w.inRot ? 'checked' : ''}> In der Rotation</label>`;
  w.groups.forEach((g, gi) => {
    h += `<div class="grp">${esc(g.name)}</div>` + g.ex.map((e, xi) => {
      const c = cat(e.id) || { name: '?' };
      return `<div class="row"><span><button class="edit-name" data-act="editEx" data-id="${esc(e.id)}">${esc(c.name)}</button>${c.bw ? ' <span class="sub">· KG</span>' : ''}${c.db ? ' <span class="sub">· KH ×2</span>' : ''}</span><span style="display:flex;gap:4px;align-items:center"><span class="step" style="width:108px"><button data-act="ps" data-t="${esc(t)}" data-g="${gi}" data-x="${xi}" data-d="-1" aria-label="Weniger Sätze">−</button><input readonly value="${e.sets}" aria-label="Sätze"><span class="unit">S.</span><button data-act="ps" data-t="${esc(t)}" data-g="${gi}" data-x="${xi}" data-d="1" aria-label="Mehr Sätze">+</button></span><button class="ghost danger" data-act="delEx" data-t="${esc(t)}" data-g="${gi}" data-x="${xi}" aria-label="${esc(c.name)} aus ${esc(w.name)} entfernen">${ui.del === t + gi + ':' + xi ? 'Sicher?' : '✕'}</button></span></div>${ui.editEx === e.id ? editExForm(e.id) : ''}`;
    }).join('');
  });
  if (!w.groups.length) h += `<p class="sub" style="margin-top:12px">Noch keine Übungen.</p>`;
  h += ui.addEx === t && !S.active ? addExForm(t) : `<p><button data-act="addEx" data-t="${esc(t)}" style="width:100%">+ Übung hinzufügen</button></p>`;
  if (custom) h += `<p style="text-align:center"><button class="ghost danger" data-act="delType" data-t="${esc(t)}">${ui.del === 'type:' + t ? 'Training wirklich löschen?' : 'Training löschen'}</button></p>`;
  return h;
}
function viewPlan() {
  if (ui.editType && W(ui.editType)) return typeEditor(ui.editType);
  let h = `<div class="top"><button class="ghost" data-act="goHeute" style="padding:0;min-height:36px">‹ Zurück</button></div><h1>Einstellungen</h1><h2>Trainings</h2><p class="sub">Antippen zum Bearbeiten. Die Rotation schlägt immer das nächste Training nach dem zuletzt erledigten vor.</p>${plates(nextPos())}`;
  h += `<div class="tiles">${types().map(t => `<button class="tile" data-act="openType" data-t="${esc(t)}" style="${cv(t)}"><span class="te">${esc(tEmoji(t))}</span><b>${esc(tName(t))}</b><span class="sub">${allEx(t).length} Übungen</span><span class="tr">${W(t).inRot ? 'In Rotation' : 'Extra'}</span></button>`).join('')}<button class="tile add" data-act="newType"><span class="te">＋</span><b>Neues Training</b></button></div>`;
  if (ui.newType) h += `<form class="modal form" data-form="newType"><b>Neues Training</b><input name="n" placeholder="Name, z. B. Calisthenics" required aria-label="Name"><div class="two"><span class="sub" style="align-self:center">Emoji (optional)</span><input name="em" maxlength="8" placeholder="⭐" aria-label="Emoji"></div><span class="sub">Farbe</span><div class="swatches">${COLORS.map(([n, c], i) => `<label style="--c:${c}" title="${n}"><input type="radio" name="c" value="${c}" ${i === 3 ? 'checked' : ''} aria-label="${n}"></label>`).join('')}</div><label class="chkl"><input type="checkbox" name="rot"> In die Rotation aufnehmen</label><p class="sub">Ohne Rotation startest du es über „Anderes Training wählen“.</p><div class="btns"><button type="button" data-act="cancelType">Abbrechen</button><button type="submit" class="pri sm">Anlegen</button></div></form>`;

  const unused = Object.values(S.catalog).filter(c => !inPlan(c.id)).sort((a, b) => a.name.localeCompare(b.name));
  if (unused.length) h += `<h2>Weitere Übungen im Katalog</h2><p class="sub">Nicht im Plan, aber zum Tauschen im Training verfügbar.</p>` + unused.map(c => `<div class="row"><button class="edit-name" data-act="editEx" data-id="${esc(c.id)}">${esc(c.name)}</button><span class="r">${esc(c.group || '')}</span></div>${ui.editEx === c.id ? editExForm(c.id) : ''}`).join('');

  h += `<h2>Körpergewicht</h2><p class="sub">Wird bei Übungen mit „Körpergewicht“ ins Volumen eingerechnet.</p><form class="form two" data-form="bw"><input name="bw" inputmode="decimal" placeholder="z. B. 80" value="${S.settings.bw ?? ''}" aria-label="Körpergewicht in kg"><button type="submit">Speichern</button></form>`;
  h += viewAccount();
  const ba = S.lastBackup ? Math.floor((Date.now() - S.lastBackup) / 864e5) : null;
  h += `<h2>Backup</h2><p class="sub">${session ? 'Zusätzlich zur Cloud kannst du ein Backup als Datei speichern.' : 'Ohne Konto liegen deine Daten nur auf diesem Handy. Speichere ab und zu ein Backup, z. B. in iCloud Drive.'} ${ba == null ? 'Noch kein Backup gemacht.' : 'Letztes Backup: ' + (ba === 0 ? 'heute' : 'vor ' + ba + ' Tag' + (ba === 1 ? '' : 'en')) + '.'}</p><div class="btns"><button data-act="dl">Backup speichern</button><button data-act="imp">Backup laden</button></div><p style="margin:6px 0 0"><button class="ghost" data-act="exp">Stattdessen als Text kopieren</button></p>${ui.msg ? `<p class="sub">${esc(ui.msg)}</p>` : ''}`;
  if (ui.imp) h += `<div class="modal form"><label class="sub" for="impFile">Backup-Datei wählen</label><input type="file" id="impFile" accept="application/json,.json" style="padding-top:9px"><label class="sub" for="impTxt">… oder Text einfügen</label><textarea id="impTxt" placeholder="Backup-Text hier einfügen"></textarea><button data-act="doImp">${ui.del === 'imp' ? 'Wirklich überschreiben?' : 'Importieren (ersetzt alles)'}</button></div>`;
  return h;
}
function viewAccount() {
  let h = `<h2>Konto & Cloud-Sync</h2>`;
  if (!sb) return h + `<p class="sub">Sync nicht verfügbar (Bibliothek nicht geladen). Prüfe die Internetverbindung und öffne die App neu.</p>`;
  if (session) {
    h += `<p class="sub">Angemeldet als <b>${esc(session.user.email)}</b>. ${S.lastSync ? 'Zuletzt synchronisiert: ' + new Date(S.lastSync).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + '.' : ''}${S.outbox.length ? ' ' + S.outbox.length + ' Änderung(en) warten.' : ''}</p><div class="btns"><button data-act="syncNow">Jetzt synchronisieren</button><button data-act="logout">${ui.del === 'logout' ? 'Wirklich abmelden?' : 'Abmelden'}</button></div>`;
  } else {
    h += `<p class="sub">Melde dich mit E-Mail und Passwort an. Danach werden Trainings und Essen automatisch in deiner Supabase-Datenbank gesichert. Beim ersten Mal auf „Registrieren“ tippen.</p>
    <form class="form" data-form="login"><input name="email" type="email" autocomplete="username" placeholder="deine@mail.de" required aria-label="E-Mail" value="${esc(ui.loginEmail || '')}"><input name="pw" type="password" value="${esc(ui.loginPw || '')}" autocomplete="current-password" placeholder="Passwort (mind. 6 Zeichen)" minlength="6" required aria-label="Passwort">
    <div class="btns" style="margin-top:0"><button type="submit" value="signup" ${ui.authBusy ? 'disabled' : ''}>Registrieren</button><button type="submit" value="login" class="pri sm" ${ui.authBusy ? 'disabled' : ''}>Anmelden</button></div></form>`;
  }
  if (ui.authMsg) h += `<p class="sub">${esc(ui.authMsg)}</p>`;
  return h;
}

/* ================= Rendern & Aktionen ================= */
let tmI = null;
function render() {
  const v = { heute: viewHeute, essen: viewEssen, kalender: viewKalender, stats: viewStats, plan: viewPlan }[tab]();
  $('#app').innerHTML = v + `<p class="sync" id="sync">${esc(syncTxt)}</p>`;
  const hl = tab === 'kalender' || tab === 'plan' ? 'heute' : tab;
  document.querySelectorAll('#tabs button').forEach(b => { if (b.dataset.tab === hl) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  clearInterval(tmI); if (S.active && tab === 'heute') tmI = setInterval(() => { const e = $('#tm'); if (e) e.textContent = clock((Date.now() - S.active.start) / 1000); }, 1000);
}
function rerender() { const y = sc().scrollTop; render(); scrollTop(y); }
function go(t) { tab = t; Object.assign(ui, { addEx: null, del: null, imp: false, msg: '', editEx: null, swap: null, newType: false, emoji: null, showEx: false, pickOther: false, editType: null }); history.replaceState(null, '', '#' + t); render(); scrollTop(0); }

function buildSets(exId, n) {
  const c = cat(exId) || {}, l = lastSets(exId);
  return Array.from({ length: n }, (_, i) => { const p = l ? (l[i] || l[l.length - 1]) : null; return { w: p ? p.w : (c.bw ? 0 : c.db ? 10 : 20), r: p ? p.r : 10, bw: !!c.bw, db: !!c.db, done: false }; });
}
function startTraining(t, pos) {
  S.active = { pos, type: t, start: Date.now(), entries: allEx(t).map(e => ({ exId: e.id, name: e.name, group: e.group, sets: buildSets(e.id, e.sets) })) };
  ui.pickOther = false; ui.force = false; persist(); tab = 'heute'; render(); scrollTop(0);
}
function finish() {
  const A = S.active, end = Date.now();
  const entries = A.entries.map(e => ({ exId: e.exId, name: exName(e.exId, e.name), group: e.group, sets: e.sets.filter(s => s.done).map(s => ({ w: +s.w || 0, r: +s.r || 0, bw: !!s.bw, db: !!s.db, ...(s.bw ? { bwk: S.settings.bw || 0 } : {}) })) })).filter(e => e.sets.length);
  const s = { id: uid(), type: A.type, typeName: tName(A.type), pos: A.pos, date: ymd(new Date(A.start)), start: A.start, end, dur: Math.round((end - A.start) / 1000), entries };
  S.sessions.push(s); if (A.pos >= 0 && S.plan.order[A.pos] === A.type) { S.lastPos = A.pos; touchState(); }
  S.active = null; ui.confirmEnd = false; queue({ t: 'upW', id: s.id }); persist(); render(); scrollTop(0);
}
function setFlag(exId, key, on) {
  const c = cat(exId); if (c) { c[key] = on; if (on) c[key === 'bw' ? 'db' : 'bw'] = false; touchState(); }
}
function downloadBackup() {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'gym-logbuch-backup-' + ymd(new Date()) + '.json'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000); S.lastBackup = Date.now(); persist();
}
function addFoodEntry(p) {
  const v = calc(p.base, p.unit, p.qty), day = ui.foodDay || ymd(new Date()), now = new Date(), at = day === ymd(now) ? now.getTime() : parseYmd(day).getTime() + 12 * 36e5;
  const f = { id: uid(), date: day, at, name: p.name, brand: p.brand || '', unit: p.unit, qty: p.qty, base: p.base, code: p.code || null, ...v };
  S.food.push(f); queue({ t: 'upF', id: f.id }); persist();
  Object.assign(ui, { pick: null, addFood: false, foodRes: null, foodQ: '', manual: false });
}

document.addEventListener('click', async ev => {
  const tb = ev.target.closest('#tabs button'); if (tb) return go(tb.dataset.tab);
  const b = ev.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT') return;
  const a = b.dataset.act, A = S.active, ei = +b.dataset.e, si = +b.dataset.s, t = b.dataset.t;
  if (!['delS', 'delEx', 'discard', 'doImp', 'delFood', 'delType', 'logout'].includes(a)) ui.del = null;
  switch (a) {
    case 'start': startTraining(t, +b.dataset.pos); return;
    case 'goPlan': go('plan'); return;
    case 'goEssen': go('essen'); return;
    case 'goHeute': go('heute'); return;
    case 'openDay': { const d = parseYmd(b.dataset.k); go('kalender'); ui.calMonth = [d.getFullYear(), d.getMonth()]; ui.selDay = b.dataset.k; render(); return; }
    case 'showEx': ui.showEx = true; break;
    case 'emoji': ui.emoji = ui.emoji === t ? null : t; break;
    case 'setEmoji': W(t).emoji = b.dataset.e; ui.emoji = null; touchState(); persist(); break;
    case 'other': ui.pickOther = !ui.pickOther; break;
    case 'force': ui.force = true; break;
    case 'startType': { const o = S.plan.order, np = nextPos(); let p = -1; for (let i = 0; i < o.length; i++) { const q = (np + i) % o.length; if (o[q] === t) { p = q; break; } } startTraining(t, p); return; }
    case 'w': { const s = A.entries[ei].sets[si]; s.w = Math.max(0, r1((+s.w || 0) + (+b.dataset.d))); persist(); break; }
    case 'r': { const s = A.entries[ei].sets[si]; s.r = Math.max(0, (+s.r || 0) + (+b.dataset.d)); persist(); break; }
    case 'done': { const s = A.entries[ei].sets[si]; s.done = !s.done; persist(); break; }
    case 'bw': case 'db': { const e = A.entries[ei], on = !e.sets.some(s => s[a]), other = a === 'bw' ? 'db' : 'bw'; e.sets.forEach(s => { s[a] = on; if (on) s[other] = false; if (a === 'bw' && on) s.w = 0; }); setFlag(e.exId, a, on); persist(); break; }
    case 'addSet': { const e = A.entries[ei], l = e.sets[e.sets.length - 1] || { w: 0, r: 10 }; e.sets.push({ w: l.w, r: l.r, bw: !!l.bw, db: !!l.db, done: false }); persist(); break; }
    case 'swap': ui.swap = ui.swap === ei ? null : ei; break;
    case 'cancelSwap': ui.swap = null; break;
    case 'doSwap': { const e = A.entries[ei]; e.swappedFrom = e.swappedFrom || e.exId; e.exId = b.dataset.id; e.name = exName(e.exId); e.sets = buildSets(e.exId, e.sets.length); ui.swap = null; persist(); break; }
    case 'addEx': ui.addEx = t; break;
    case 'cancelAdd': ui.addEx = null; break;
    case 'end': ui.confirmEnd = true; break;
    case 'cancelEnd': ui.confirmEnd = false; break;
    case 'finish': finish(); return;
    case 'discard': if (ui.del === 'active') { S.active = null; ui.confirmEnd = false; ui.del = null; persist(); } else ui.del = 'active'; break;
    case 'cal': case 'stat': { const k = a === 'cal' ? 'calMonth' : 'statMonth', n = new Date(), [y, m] = ui[k] || [n.getFullYear(), n.getMonth()], d = new Date(y, m + (+b.dataset.d), 1); ui[k] = [d.getFullYear(), d.getMonth()]; ui.selDay = null; break; }
    case 'day': ui.selDay = ui.selDay === b.dataset.k ? null : b.dataset.k; break;
    case 'delS': if (ui.del === b.dataset.id) { S.sessions = S.sessions.filter(s => s.id !== b.dataset.id); queue({ t: 'delW', id: b.dataset.id }); ui.del = null; persist(); } else ui.del = b.dataset.id; break;
    case 'ps': { const e = W(t).groups[+b.dataset.g].ex[+b.dataset.x]; e.sets = Math.max(1, Math.min(10, e.sets + (+b.dataset.d))); touchState(); persist(); break; }
    case 'delEx': { const key = t + b.dataset.g + ':' + b.dataset.x; if (ui.del === key) { const g = W(t).groups[+b.dataset.g]; g.ex.splice(+b.dataset.x, 1); W(t).groups = W(t).groups.filter(x => x.ex.length); ui.del = null; touchState(); persist(); } else ui.del = key; break; }
    case 'editEx': ui.editEx = ui.editEx === b.dataset.id ? null : b.dataset.id; break;
    case 'cancelEdit': ui.editEx = null; break;
    case 'newType': ui.newType = !ui.newType; break;
    case 'openType': ui.editType = t; ui.addEx = null; ui.editEx = null; ui.emoji = null; scrollTop(0); break;
    case 'backTypes': ui.editType = null; ui.addEx = null; ui.editEx = null; ui.emoji = null; render(); scrollTop(0); return;
    case 'cancelType': ui.newType = false; break;
    case 'delType': if (S.active && S.active.type === t) { ui.msg = ''; ui.del = null; break; }
      if (ui.del === 'type:' + t) { delete S.plan.w[t]; rebuildOrder(); ui.del = null; ui.editType = null; touchState(); persist(); } else ui.del = 'type:' + t; break;
    case 'dl': try { downloadBackup(); ui.msg = 'Backup-Datei erstellt.'; } catch (e) { ui.msg = 'Download nicht möglich – nutze „als Text kopieren“.'; } break;
    case 'exp': try { await navigator.clipboard.writeText(JSON.stringify(S)); S.lastBackup = Date.now(); persist(); ui.msg = 'Backup in die Zwischenablage kopiert.'; } catch (e) { ui.msg = 'Kopieren nicht möglich.'; } break;
    case 'imp': ui.imp = !ui.imp; break;
    case 'doImp': {
      const fi = $('#impFile'); let txt = ($('#impTxt') || {}).value || ''; if (fi && fi.files && fi.files[0]) txt = await fi.files[0].text();
      if (ui.del !== 'imp') { ui.del = 'imp'; rerender(); $('#impTxt').value = txt; return; }
      try { const n = migrate(JSON.parse(txt)); if (!n.plan || !n.sessions) throw 0; n.outbox = []; S = n; touchState(); S.sessions.forEach(s => queue({ t: 'upW', id: s.id })); S.food.forEach(f => queue({ t: 'upF', id: f.id })); ui.imp = false; ui.del = null; ui.msg = 'Backup importiert.'; persist(); }
      catch (e) { ui.del = null; ui.msg = 'Das Backup konnte nicht gelesen werden.'; }
      break;
    }
    // Essen
    case 'fday': { const d = addDays(parseYmd(ui.foodDay || ymd(new Date())), +b.dataset.d); ui.foodDay = ymd(d); break; }
    case 'goals': ui.goals = !ui.goals; break;
    case 'addFood': ui.addFood = true; break;
    case 'closeFood': Object.assign(ui, { addFood: false, foodRes: null, foodErr: '', pick: null, manual: false }); break;
    case 'manual': ui.manual = true; break;
    case 'cancelManual': ui.manual = false; break;
    case 'pickFood': { const k = b.dataset.k, i = +b.dataset.i, src = k === 'res' ? ui.foodRes[i] : k === 'fav' ? S.favorites[i] : recentFoods()[i]; ui.pick = { name: src.name, brand: src.brand, code: src.code, unit: src.unit, qty: src.qty, base: { ...src.base } }; break; }
    case 'backPick': ui.pick = null; break;
    case 'pq': { const inp = $('#pq'); ui.pick.qty = Math.max(0, r1(num(inp.value) + (+b.dataset.d))); break; }
    case 'favPick': {
      const p = ui.pick, inp = $('#pq'); if (inp) p.qty = num(inp.value) || p.qty;
      const i = S.favorites.findIndex(x => x.name === p.name && (x.brand || '') === (p.brand || ''));
      if (i >= 0) S.favorites.splice(i, 1); else S.favorites.push({ id: uid(), name: p.name, brand: p.brand || '', code: p.code || null, unit: p.unit, qty: p.qty, base: p.base });
      touchState(); persist(); break;
    }
    case 'delFood': if (ui.del === b.dataset.id) { S.food = S.food.filter(f => f.id !== b.dataset.id); queue({ t: 'delF', id: b.dataset.id }); ui.del = null; persist(); } else ui.del = b.dataset.id; break;
    // Konto
    case 'syncNow': await syncNow(true); break;
    case 'logout': if (ui.del === 'logout') { ui.del = null; await sb.auth.signOut(); S.syncedFor = null; persist(); ui.authMsg = 'Abgemeldet. Deine Daten bleiben auf diesem Handy.'; } else ui.del = 'logout'; break;
  }
  rerender();
});
document.addEventListener('change', ev => {
  const i = ev.target;
  if (i.dataset.act === 'inRot') { const t = i.dataset.t; W(t).inRot = i.checked; rebuildOrder(); touchState(); persist(); rerender(); return; }
  if (i.name === 'c' && i.closest('form[data-form=typeMeta]')) { const t = i.closest('form').dataset.t; W(t).color = i.value; touchState(); persist(); rerender(); return; }
  if (i.dataset.f && S.active) { const s = S.active.entries[+i.dataset.e].sets[+i.dataset.s]; const v = num(i.value); s[i.dataset.f] = v >= 0 ? v : 0; persist(); }
});
document.addEventListener('input', ev => {
  if (ev.target.id === 'pq' && ui.pick) { ui.pick.qty = num(ev.target.value); const v = calc(ui.pick.base, ui.pick.unit, ui.pick.qty); const k = $('#pk'), m = $('#pm'); if (k) k.textContent = kg(v.kcal); if (m) m.textContent = `· E ${kg(v.p)} g · K ${kg(v.c)} g · F ${kg(v.f)} g`; }
});
document.addEventListener('submit', async ev => {
  const f = ev.target, kind = f.dataset.form; if (!kind) return; ev.preventDefault();
  const fd = new FormData(f), val = k => String(fd.get(k) || '').trim();
  if (kind === 'ex') {
    const t = f.dataset.t, sets = Math.max(1, Math.min(10, parseInt(fd.get('s')) || 2)); let id = val('cat');
    if (!id) { const name = val('n'); if (!name) { f.querySelector('[name=n]').focus(); return; } id = uid(); S.catalog[id] = { id, name, group: '', bw: !!fd.get('bw'), db: !!fd.get('db') && !fd.get('bw') }; }
    let gi = fd.get('g'); if (gi === 'new' || !W(t).groups.length) { W(t).groups.push({ name: val('ng') || 'Übungen', ex: [] }); gi = W(t).groups.length - 1; }
    const g = W(t).groups[+gi]; if (!S.catalog[id].group) S.catalog[id].group = g.name; g.ex.push({ id, sets });
    if (S.active && S.active.type === t) { const l = S.active.entries; let at = l.map(e => e.group).lastIndexOf(g.name); at = at < 0 ? l.length : at + 1; l.splice(at, 0, { exId: id, name: exName(id), group: g.name, sets: buildSets(id, sets) }); }
    ui.addEx = null; touchState(); persist();
  } else if (kind === 'editEx') {
    const c = cat(f.dataset.id); c.name = val('n') || c.name; c.group = val('g'); c.bw = !!fd.get('bw'); c.db = !!fd.get('db') && !c.bw; ui.editEx = null; touchState(); persist();
  } else if (kind === 'swapNew') {
    const name = val('n'); if (!name) return; const e = S.active.entries[+f.dataset.e], id = uid();
    S.catalog[id] = { id, name, group: e.group || '', bw: false, db: false }; e.swappedFrom = e.swappedFrom || e.exId; e.exId = id; e.name = name; e.sets = buildSets(id, e.sets.length); ui.swap = null; touchState(); persist();
  } else if (kind === 'newType') {
    const name = val('n'); if (!name) return; const k = 'c' + uid();
    S.plan.w[k] = { name, emoji: val('em') || '⭐', color: val('c') || '#2e9e5b', inRot: !!fd.get('rot'), groups: [] }; rebuildOrder(); ui.newType = false; ui.editType = k; ui.addEx = k; touchState(); persist();
  } else if (kind === 'typeMeta') {
    const w = W(f.dataset.t); w.name = val('n') || w.name; w.color = val('c') || w.color; touchState(); persist();
  } else if (kind === 'emoji') {
    const e = val('e'); if (e) { W(f.dataset.t).emoji = e; ui.emoji = null; touchState(); persist(); }
  } else if (kind === 'bw') {
    const v = num(fd.get('bw')); S.settings.bw = v > 0 ? v : null; ui.msg = S.settings.bw ? 'Körpergewicht gespeichert.' : 'Körpergewicht entfernt.'; touchState(); persist();
  } else if (kind === 'goals') {
    const G = S.settings.goals; ['kcal', 'p', 'c', 'f'].forEach(k => { const v = num(fd.get(k)); if (v > 0) G[k] = Math.round(v); }); ui.goals = false; touchState(); persist();
  } else if (kind === 'foodSearch') {
    const q = val('q'); if (q.length < 2) return; ui.foodQ = q; ui.foodBusy = true; ui.foodErr = ''; ui.foodRes = null; rerender();
    try { ui.foodRes = await offSearch(q); } catch (e) { ui.foodErr = navigator.onLine ? 'Die Suche hat nicht geantwortet. Versuch es gleich nochmal oder trag es selbst ein.' : 'Ohne Internet geht die Suche nicht – nutze Favoriten oder trag es selbst ein.'; }
    ui.foodBusy = false;
  } else if (kind === 'addPick') {
    ui.pick.qty = num(fd.get('q')); if (!(ui.pick.qty > 0)) return; addFoodEntry(ui.pick);
  } else if (kind === 'manual') {
    const u = val('u') === 'g' ? 'g' : 'portion';
    ui.pick = { name: val('n'), brand: '', unit: u, qty: u === 'g' ? 100 : 1, base: { kcal: num(fd.get('kcal')), p: num(fd.get('p')), c: num(fd.get('c')), f: num(fd.get('f')) } }; ui.manual = false;
  } else if (kind === 'login') {
    const mode = ev.submitter && ev.submitter.value === 'signup' ? 'signup' : 'login', email = val('email'), password = String(fd.get('pw') || '');
    ui.loginEmail = email; ui.loginPw = password;
    ui.authBusy = true; ui.authMsg = ''; rerender();
    const { data, error } = mode === 'signup' ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
    ui.authBusy = false;
    if (error) ui.authMsg = (mode === 'signup' ? 'Registrierung fehlgeschlagen: ' : 'Anmeldung fehlgeschlagen: ') + (/invalid login/i.test(error.message) ? 'E-Mail oder Passwort falsch.' : error.message);
    else if (!data.session) ui.authMsg = 'Konto angelegt, aber Supabase verlangt noch eine E-Mail-Bestätigung. Schalte unter Authentication → Sign In / Providers → Email „Confirm email“ aus und tippe dann auf „Anmelden“.';
    else { session = data.session; ui.loginPw = ''; ui.authMsg = 'Angemeldet. Deine Daten werden jetzt hochgeladen.'; rerender(); await syncNow(true); }
  }
  rerender();
});
addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TABS.includes(t) && t !== tab) { tab = t; render(); } });

async function boot() {
  persist(); render();
  try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (e) { }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  initSupabase();
}
boot();
}
