'use strict';
/* =========================================================================
   Gestor JJDDMM — modelo de datos y lógica de torneos
   ========================================================================= */

const STORAGE_KEY = 'gestorJJDDMM.v1';

const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const nextPow2 = n => { let p = 2; while (p < n) p *= 2; return p; };
const shuffle = arr => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const norm = s => (s || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const TYPES = {
  indi:    { label: 'Individual', one: 'Jugador/a', many: 'Jugadores', tabLabel: 'Jugadores' },
  dobles:  { label: 'Dobles',     one: 'Pareja',    many: 'Parejas',   tabLabel: 'Parejas' },
  equipos: { label: 'Equipos',    one: 'Equipo',    many: 'Equipos',   tabLabel: 'Equipos' },
};

const FORMATS = { ko: 'Eliminatoria directa', groups: 'Grupos + eliminatoria' };

const DEFAULT_CATS = {
  indi: [
    ['IM BENJAMÍN', 'BENJAMÍN', 'MASCULINO', 'ko', 15, '9:00'],
    ['IF BENJAMÍN', 'BENJAMÍN', 'FEMENINO', 'ko', 15, '10:30'],
    ['IM ALEVÍN', 'ALEVÍN', 'MASCULINO', 'ko', 21, '11:30'],
    ['IF ALEVÍN', 'ALEVÍN', 'FEMENINO', 'ko', 21, '13:00'],
    ['IM INFANTIL', 'INFANTIL', 'MASCULINO', 'ko', 21, '14:00'],
    ['IF INFANTIL', 'INFANTIL', 'FEMENINO', 'ko', 21, '15:30'],
    ['IM CADETE', 'CADETE', 'MASCULINO', 'ko', 21, '16:30'],
    ['IF CADETE', 'CADETE', 'FEMENINO', 'ko', 21, '16:30'],
  ],
  dobles: [
    ['BENJAMÍN DU', 'BENJAMÍN', 'DOBLES ÚNICO', 'groups', 15, ''],
    ['ALEVÍN DX', 'ALEVÍN', 'DOBLES MIXTO', 'ko', 21, ''],
    ['ALEVÍN DM', 'ALEVÍN', 'DOBLES MASCULINO', 'ko', 21, ''],
    ['ALEVÍN DF', 'ALEVÍN', 'DOBLES FEMENINO', 'ko', 21, ''],
    ['INFANTIL DM', 'INFANTIL', 'DOBLES MASCULINO', 'groups', 21, ''],
    ['INFANTIL DF', 'INFANTIL', 'DOBLES FEMENINO', 'groups', 21, ''],
    ['INFANTIL DX', 'INFANTIL', 'DOBLES MIXTO', 'groups', 21, ''],
    ['CADETE DX', 'CADETE', 'DOBLES MIXTO', 'groups', 21, ''],
    ['CADETE DF', 'CADETE', 'DOBLES FEMENINO', 'groups', 21, ''],
    ['CADETE DM', 'CADETE', 'DOBLES MASCULINO', 'groups', 21, ''],
  ],
  equipos: [
    ['BENJAMÍN', 'BENJAMÍN', 'EQUIPOS', 'groups', 0, '9:00'],
    ['ALEVÍN', 'ALEVÍN', 'EQUIPOS', 'groups', 0, '11:30'],
  ],
};

const ENTIDADES_DEFAULT = [
  ['Esc. Prom.', 'CEIP Arcipreste de Hita', 'Miguel Jiménez'],
  ['Esc. Prom.', 'CEIP Ciudad de Córdoba', 'Miguel Jiménez'],
  ['Esc. Prom.', 'CEIP Felipe II', 'Gemma Cardigonde'],
  ['Esc. Prom.', 'CEIP Francisco Fatou', 'Laura Primo'],
  ['Esc. Prom.', 'CEIP Francisco de Goya', 'Paula Rico'],
  ['Esc. Prom.', 'CEIP Gonzalo de Berceo', 'Cristina Terleira'],
  ['Esc. Prom.', 'CEIP Jaime Balmes', 'Jesús Alfaro'],
  ['Esc. Prom.', 'CEIP Joaquín Turina', 'Miguel Sánchez'],
  ['Esc. Prom.', 'CEIP Jorge Manrique', 'Paula Rico'],
  ['Esc. Prom.', 'CEIP Lepanto', ''],
  ['Esc. Prom.', 'CEIP Lorenzo Luzuriaga', 'Paula Rico'],
  ['Esc. Prom.', 'CEIP Maestro Padilla', 'Miguel Jiménez'],
  ['Esc. Prom.', 'CEIP Martínez Montañés', 'Celia Ibáñez'],
  ['Esc. Prom.', 'CEIP Menéndez Pelayo', 'María José Vázquez'],
  ['Esc. Prom.', 'CEIP Rufino Blanco', 'Gemma Cardigonde'],
  ['Esc. Prom.', 'CEIP San Cristóbal', 'Gemma Cardigonde'],
  ['Esc. Prom.', 'Colegio Luis Feito', ''],
  ['Esc. Prom.', 'Colegio San Rafael', 'Héctor Merlo'],
  ['Esc. Prom.', 'CEIP Tomás Bretón', 'Jesús Alfaro'],
  ['Esc. Prom.', 'CEIP Vázquez de Mella', 'Pedro Hernández'],
  ['Esc. Mun.', 'Barajas', 'Alejandro Baschwitz, Gonzalo Sánchez y Patricia Alfaro'],
  ['Esc. Mun.', 'La Elipa', 'Pedro Hernández'],
  ['Esc. Mun.', 'Marqués de Samaranch', 'Miguel Jiménez'],
  ['Esc. Mun.', 'Pradillo', 'Marcos Maestre, Patricia Alfaro'],
  ['Club', 'Espinillo', 'Isabel Valero'],
  ['Esc. Mun.', 'Hortaleza', 'Eduardo Hernández'],
  ['Escuela', 'Rosa Chacel', 'Eduardo Hernández'],
  ['Club', 'Chamartín', 'Eduardo Hernández'],
  ['Club', 'Gredos San Diego', 'Antonio Gómez'],
  ['Club', 'Bianconero', 'Miguel Jiménez'],
  ['Escuela', 'Colegio Alemán', 'Marcos Maestre'],
  ['IPAFD', 'IES Palomeras', 'Jorge Serres'],
  ['IPAFD', 'IES Francisco Ayala', 'Jorge Serres'],
  ['IPAFD', 'IES Malala Yousefzai', 'Mario Higuera'],
  ['IPAFD', 'IES Manuel Fraga Iribarne', ''],
  ['IPAFD', 'IES Gran Capitán', ''],
  ['Escuela', 'AMIDECU', 'Miguel Jiménez'],
  ['Esc. Mun.', 'Daoíz y Velarde', 'Jorge Serres'],
  ['Esc. Mun.', 'Distrito Retiro', 'Jorge Serres'],
];

function newCategory(type, name, etapa, modalidad, format, puntos, hora) {
  return {
    id: uid(), type, name, etapa: etapa || '', modalidad: modalidad || '',
    format: format || 'ko', puntos: puntos || 21, hora: hora || '',
    qualifiers: 1, entries: [], groups: [], matches: [], bracket: null,
  };
}

function defaultState() {
  const tournaments = {};
  for (const type of Object.keys(DEFAULT_CATS)) {
    tournaments[type] = { categories: DEFAULT_CATS[type].map(c => newCategory(type, ...c)) };
  }
  return {
    version: 1,
    settings: {
      edicion: 46, anio: 2026,
      info: {
        indi: { titulo: 'FINAL DE MADRID INDIVIDUAL', lugar: 'CDM Barajas', fecha: '' },
        dobles: { titulo: 'FINAL DE MADRID DOBLES', lugar: '', fecha: '' },
        equipos: { titulo: 'COMPETICIÓN POR EQUIPOS', lugar: 'CDM Hortaleza', fecha: '' },
      },
    },
    entidades: ENTIDADES_DEFAULT.map(([tipo, nombre, monitor]) => ({ id: uid(), tipo, nombre, monitor })),
    tournaments,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { console.warn('No se pudo leer el guardado', e); }
  return defaultState();
}

function migrate(s) {
  const d = defaultState();
  if (!s || typeof s !== 'object' || !s.tournaments) return d;
  s.settings = Object.assign({}, d.settings, s.settings || {});
  s.settings.info = Object.assign({}, d.settings.info, s.settings.info || {});
  if (!Array.isArray(s.entidades)) s.entidades = d.entidades;
  for (const t of Object.keys(TYPES)) {
    if (!s.tournaments[t]) s.tournaments[t] = d.tournaments[t];
    for (const c of s.tournaments[t].categories) {
      c.type = t;
      c.entries = c.entries || []; c.groups = c.groups || []; c.matches = c.matches || [];
      if (c.qualifiers == null) c.qualifiers = 1;
    }
  }
  return s;
}

function persist(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
  catch (e) { console.warn(e); return false; }
}

/* ---------------------------- Participantes ---------------------------- */

function newEntry(type) {
  if (type === 'equipos') return { id: uid(), teamName: '', entidad: '', players: [], seed: null, baja: false };
  const n = type === 'dobles' ? 2 : 1;
  return { id: uid(), players: Array.from({ length: n }, () => ({ name: '', entidad: '' })), seed: null, baja: false };
}

function getEntry(cat, id) { return cat.entries.find(e => e.id === id); }

function entryName(cat, e) {
  if (!e) return '';
  if (cat.type === 'equipos') return e.teamName || '(equipo sin nombre)';
  const names = e.players.map(p => (p.name || '').trim()).filter(Boolean);
  if (cat.type === 'dobles') return names.join(' / ') || '(pareja sin nombres)';
  return names[0] || '(sin nombre)';
}

function entryEntidad(cat, e) {
  if (!e) return '';
  if (cat.type === 'equipos') return e.entidad || '';
  return [...new Set(e.players.map(p => (p.entidad || '').trim()).filter(Boolean))].join(' / ');
}

/** Líneas para mostrar (dobles: una por jugador con su entidad). */
function entryLines(cat, e) {
  if (!e) return [];
  if (cat.type === 'equipos') return [e.teamName || '(equipo)'];
  return e.players.map(p => (p.name || '?') + (p.entidad ? ` (${p.entidad})` : ''));
}

/* ------------------------------ Resultados ----------------------------- */

/** "21-15 18-21, 21-10" -> [[21,15],[18,21],[21,10]] */
function parseScore(s) {
  if (!s) return null;
  const parts = s.toString().match(/\d+\s*[-–]\s*\d+/g);
  if (!parts) return null;
  return parts.map(p => p.split(/[-–]/).map(x => parseInt(x, 10)));
}
function reverseScore(s) {
  const sets = parseScore(s);
  if (!sets) return s || '';
  return sets.map(([a, b]) => `${b}-${a}`).join(' ');
}
/** Resultado visto desde el ganador (como se apunta en los cuadros: 15-3). */
function winnerScore(m) { return m.winner === 'b' ? reverseScore(m.score) : (m.score || ''); }
function suggestWinner(s) {
  const sets = parseScore(s);
  if (!sets) return null;
  let a = 0, b = 0;
  for (const [x, y] of sets) { if (x > y) a++; else if (y > x) b++; }
  return a > b ? 'a' : b > a ? 'b' : null;
}

/* ------------------------------- Partidos ------------------------------ */

const BYE = { k: 'bye' };
const ENT = id => ({ k: 'entry', id });
const TBD = label => ({ k: 'tbd', label });

const ROUND_NAMES = { 1: 'Final', 2: 'Semifinal', 4: 'Cuartos de final', 8: 'Octavos de final', 16: 'Dieciseisavos de final', 32: '1/32 de final' };

function roundsCount(cat) { return cat.bracket ? Math.log2(cat.bracket.size) : 0; }
function roundName(cat, r) {
  const m = cat.bracket.size / 2 ** (r + 1);
  return ROUND_NAMES[m] || `Ronda ${r + 1}`;
}
function koMatch(cat, r, i) { return cat.matches.find(m => m.phase === 'ko' && m.round === r && m.idx === i); }
function findMatch(cat, id) { return cat.matches.find(m => m.id === id); }

function matchCode(cat, m) {
  if (m.phase === 'ko') return `${roundName(cat, m.round)} · P${m.idx + 1}`;
  if (m.phase === 'group') { const g = cat.groups.find(g => g.id === m.groupId); return g ? g.name : 'Grupo'; }
  const n = cat.matches.filter(x => x.phase === 'consol').indexOf(m) + 1;
  return `Consolación ${n}`;
}

function groupComplete(cat, g) {
  const ms = groupMatches(cat, g);
  return ms.length > 0 && ms.every(m => ['done', 'wo', 'bye'].includes(outcome(cat, m).status));
}

function resolveSlot(cat, slot) {
  if (!slot || slot.bye) return BYE;
  if (slot.entry) return getEntry(cat, slot.entry) ? ENT(slot.entry) : BYE;
  if (slot.group) {
    const g = cat.groups.find(g => g.id === slot.group);
    if (!g) return BYE;
    const label = `${slot.pos}º ${g.name}`;
    if (!groupComplete(cat, g)) return TBD(label);
    const row = standings(cat, g)[slot.pos - 1];
    return row ? ENT(row.id) : BYE;
  }
  return BYE;
}

function slotLabel(cat, slot) {
  if (!slot || slot.bye) return 'bye';
  if (slot.entry) return entryName(cat, getEntry(cat, slot.entry));
  if (slot.group) { const g = cat.groups.find(g => g.id === slot.group); return g ? `${slot.pos}º ${g.name}` : 'bye'; }
  return 'bye';
}

function sides(cat, m) {
  if (m.phase !== 'ko') return [m.a ? ENT(m.a) : TBD('?'), m.b ? ENT(m.b) : TBD('?')];
  if (m.round === 0) return [resolveSlot(cat, cat.bracket.slots[2 * m.idx]), resolveSlot(cat, cat.bracket.slots[2 * m.idx + 1])];
  return [
    outcome(cat, koMatch(cat, m.round - 1, 2 * m.idx)).w,
    outcome(cat, koMatch(cat, m.round - 1, 2 * m.idx + 1)).w,
  ];
}

function isBaja(cat, s) { if (s.k !== 'entry') return false; const e = getEntry(cat, s.id); return !!(e && e.baja); }

/**
 * Estado de un partido.
 * status: 'bye' (pasa directo), 'waiting' (falta rival), 'pending' (por jugar),
 *         'done' (jugado), 'wo' (gana por baja del rival)
 */
function outcome(cat, m) {
  const [A, B] = sides(cat, m);
  const code = matchCode(cat, m);
  if (A.k === 'bye' && B.k === 'bye') return { A, B, w: BYE, l: BYE, status: 'bye' };
  if (A.k === 'bye') return { A, B, w: B, l: BYE, status: 'bye' };
  if (B.k === 'bye') return { A, B, w: A, l: BYE, status: 'bye' };
  if (A.k === 'tbd' || B.k === 'tbd') return { A, B, w: TBD('Ganador ' + code), l: TBD('Perdedor ' + code), status: 'waiting' };
  if (m.winner) return m.winner === 'a' ? { A, B, w: A, l: B, status: m.wo ? 'wo' : 'done' } : { A, B, w: B, l: A, status: m.wo ? 'wo' : 'done' };
  const ba = isBaja(cat, A), bb = isBaja(cat, B);
  if (ba && bb) return { A, B, w: BYE, l: BYE, status: 'bye' };
  if (ba) return { A, B, w: B, l: A, status: 'wo' };
  if (bb) return { A, B, w: A, l: B, status: 'wo' };
  return { A, B, w: TBD('Ganador ' + code), l: TBD('Perdedor ' + code), status: 'pending' };
}

/** Partidos posteriores (cuadro) que ya tienen resultado y se verían afectados. */
function downstreamWithResults(cat, m) {
  const out = [];
  let cur = m;
  while (cur && cur.phase === 'ko' && cur.round < roundsCount(cat) - 1) {
    const p = koMatch(cat, cur.round + 1, cur.idx >> 1);
    if (p && p.winner) out.push(p);
    cur = p;
  }
  return out;
}
function clearDownstream(cat, m) {
  for (const p of downstreamWithResults(cat, m)) { p.winner = null; p.score = ''; p.wo = false; }
}

function setResult(cat, m, { winner, score, wo }) {
  if (m.winner && m.winner !== winner) clearDownstream(cat, m);
  m.winner = winner; m.score = score || ''; m.wo = !!wo; m.playing = false; m.doneAt = Date.now();
}
function clearResult(cat, m) {
  clearDownstream(cat, m);
  m.winner = null; m.score = ''; m.wo = false; m.doneAt = null;
}

/* -------------------------------- Grupos -------------------------------- */

function groupMatches(cat, g) { return cat.matches.filter(m => m.phase === 'group' && m.groupId === g.id); }

function roundRobin(ids) {
  const a = ids.slice();
  if (a.length % 2) a.push(null);
  const n = a.length, out = [];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; if (x && y) out.push([x, y]); }
    a.splice(1, 0, a.pop());
  }
  return out;
}

/** Ajusta los partidos del grupo a sus integrantes (conserva los ya existentes). */
function syncGroupMatches(cat, g) {
  const ids = new Set(g.entryIds);
  cat.matches = cat.matches.filter(m => !(m.phase === 'group' && m.groupId === g.id && (!ids.has(m.a) || !ids.has(m.b))));
  const existing = groupMatches(cat, g);
  for (const [x, y] of roundRobin(g.entryIds)) {
    if (!existing.some(m => (m.a === x && m.b === y) || (m.a === y && m.b === x))) {
      cat.matches.push({ id: uid(), phase: 'group', groupId: g.id, a: x, b: y, score: '', winner: null, wo: false, pista: g.pista || '', playing: false });
    }
  }
}

function generateGroups(cat, size) {
  const active = cat.entries.filter(e => !e.baja);
  const ng = Math.max(1, Math.ceil(active.length / size));
  const seeded = active.filter(e => e.seed).sort((a, b) => a.seed - b.seed);
  const rest = shuffle(active.filter(e => !e.seed));
  const groups = Array.from({ length: ng }, (_, i) => ({ id: uid(), name: `Grupo ${i + 1}`, entryIds: [], pista: '', manualOrder: null }));
  seeded.forEach((e, i) => groups[i % ng].entryIds.push(e.id));
  for (const e of rest) {
    const ent = norm(entryEntidad(cat, e));
    let best = null;
    for (const g of groups) {
      const same = ent ? g.entryIds.filter(id => norm(entryEntidad(cat, getEntry(cat, id))) === ent).length : 0;
      const score = g.entryIds.length * 100 + same;
      if (!best || score < best.score) best = { g, score };
    }
    best.g.entryIds.push(e.id);
  }
  cat.groups = groups;
  cat.matches = cat.matches.filter(m => m.phase !== 'group');
  groups.forEach(g => syncGroupMatches(cat, g));
}

function standings(cat, g) {
  const rows = g.entryIds.filter(id => getEntry(cat, id)).map(id => ({ id, pj: 0, pg: 0, pp: 0, sf: 0, sc: 0, pf: 0, pc: 0 }));
  const by = Object.fromEntries(rows.map(r => [r.id, r]));
  const results = [];
  for (const m of groupMatches(cat, g)) {
    const o = outcome(cat, m);
    if (o.status !== 'done' && o.status !== 'wo') continue;
    const w = by[o.w.id], l = by[o.l.id];
    if (!w || !l) continue;
    w.pj++; l.pj++; w.pg++; l.pp++;
    results.push([o.w.id, o.l.id]);
    if (o.status === 'done') {
      const sets = parseScore(m.score);
      if (sets) {
        const ra = by[m.a], rb = by[m.b];
        for (const [x, y] of sets) {
          ra.pf += x; ra.pc += y; rb.pf += y; rb.pc += x;
          if (x > y) { ra.sf++; rb.sc++; } else if (y > x) { rb.sf++; ra.sc++; }
        }
      }
    }
  }
  const tiedCount = {};
  rows.forEach(r => { tiedCount[r.pg] = (tiedCount[r.pg] || 0) + 1; });
  const h2h = (p, q) => {
    if (tiedCount[p.pg] !== 2) return 0;
    if (results.some(([w, l]) => w === p.id && l === q.id)) return -1;
    if (results.some(([w, l]) => w === q.id && l === p.id)) return 1;
    return 0;
  };
  rows.sort((p, q) => q.pg - p.pg || h2h(p, q) || (q.sf - q.sc) - (p.sf - p.sc) || (q.pf - q.pc) - (p.pf - p.pc));
  if (g.manualOrder && g.manualOrder.length === rows.length && rows.every(r => g.manualOrder.includes(r.id))) {
    rows.sort((p, q) => g.manualOrder.indexOf(p.id) - g.manualOrder.indexOf(q.id));
  }
  return rows;
}

/* ------------------------------- Cuadros -------------------------------- */

function seedOrder(size) {
  // Igual que en los cuadros de JJDDMM: el 1 arriba, el 2 abajo del todo, 3 y 4 en el centro…
  let order = [1, 2];
  while (order.length < size) {
    const n = order.length * 2;
    order = order.flatMap((s, i) => (i % 2 === 0 ? [s, n + 1 - s] : [n + 1 - s, s]));
  }
  return order; // order[posición] = nº de cabeza de serie
}

function clashScore(cat, slots) {
  const ent = s => s && s.entry ? norm(entryEntidad(cat, getEntry(cat, s.entry))) : '';
  let score = 0;
  for (let i = 0; i < slots.length; i += 2) {
    const a = ent(slots[i]), b = ent(slots[i + 1]);
    if (a && a === b) score += 10;
  }
  for (let i = 0; i < slots.length; i += 4) {
    const es = slots.slice(i, i + 4).map(ent).filter(Boolean);
    score += es.length - new Set(es).size;
  }
  return score;
}

/** seeded: fichas en orden de cabeza de serie; others: resto (se sortean). */
function buildSlots(cat, seeded, others, avoidClubs = true) {
  const total = seeded.length + others.length;
  const size = nextPow2(Math.max(2, total));
  const order = seedOrder(size);
  const posOf = {}; order.forEach((s, p) => { posOf[s] = p; });
  const slots = new Array(size).fill(undefined);
  seeded.forEach((t, k) => { slots[posOf[k + 1]] = t; });
  const byes = size - total;
  for (let k = 1; k <= byes; k++) slots[posOf[k] ^ 1] = { bye: true };
  const free = slots.map((s, i) => (s === undefined ? i : -1)).filter(i => i >= 0);
  let best = null, bestScore = Infinity;
  const tries = avoidClubs ? 400 : 1;
  for (let t = 0; t < tries; t++) {
    const sh = shuffle(others);
    const trial = slots.slice();
    free.forEach((p, i) => { trial[p] = sh[i]; });
    const sc = avoidClubs ? clashScore(cat, trial) : 0;
    if (sc < bestScore) { best = trial; bestScore = sc; if (sc === 0) break; }
  }
  return best.map(s => s || { bye: true });
}

function createKoMatches(cat, size) {
  cat.matches = cat.matches.filter(m => m.phase !== 'ko');
  const R = Math.log2(size);
  for (let r = 0; r < R; r++) {
    const n = size / 2 ** (r + 1);
    for (let i = 0; i < n; i++) cat.matches.push({ id: uid(), phase: 'ko', round: r, idx: i, score: '', winner: null, wo: false, pista: '', playing: false });
  }
}

function generateDraw(cat, avoidClubs = true) {
  const active = cat.entries.filter(e => !e.baja);
  const seeded = active.filter(e => e.seed).sort((a, b) => a.seed - b.seed).map(e => ({ entry: e.id }));
  const others = active.filter(e => !e.seed).map(e => ({ entry: e.id }));
  const slots = buildSlots(cat, seeded, others, avoidClubs);
  cat.bracket = { size: slots.length, slots };
  createKoMatches(cat, slots.length);
}

function generateFinalFromGroups(cat) {
  const q = Math.max(1, cat.qualifiers || 1);
  const seeded = [];
  for (let pos = 1; pos <= q; pos++) {
    const gs = pos % 2 === 1 ? cat.groups : cat.groups.slice().reverse();
    for (const g of gs) if (g.entryIds.length >= pos) seeded.push({ group: g.id, pos });
  }
  const slots = buildSlots(cat, seeded, [], false);
  cat.bracket = { size: slots.length, slots };
  createKoMatches(cat, slots.length);
}

function deleteBracket(cat) {
  cat.bracket = null;
  cat.matches = cat.matches.filter(m => m.phase !== 'ko');
}

function placedEntryIds(cat) {
  const s = new Set();
  if (cat.bracket) cat.bracket.slots.forEach(sl => { if (sl && sl.entry) s.add(sl.entry); });
  cat.groups.forEach(g => g.entryIds.forEach(id => s.add(id)));
  return s;
}

/* ----------------------------- Consolación ------------------------------ */

/** Por participante: partidos jugados, pendientes y si está eliminado. */
function entryStats(cat) {
  const st = {};
  cat.entries.forEach(e => { st[e.id] = { played: 0, pending: 0, eliminated: false, elimRound: 99, elimIdx: 0 }; });
  for (const m of cat.matches) {
    const o = outcome(cat, m);
    const ids = [o.A, o.B].filter(s => s.k === 'entry').map(s => s.id);
    if (o.status === 'done') ids.forEach(id => st[id] && st[id].played++);
    if (o.status === 'pending') ids.forEach(id => st[id] && st[id].pending++);
    if (m.phase === 'ko' && (o.status === 'done' || o.status === 'wo') && o.l.k === 'entry' && st[o.l.id]) {
      Object.assign(st[o.l.id], { eliminated: true, elimRound: m.round, elimIdx: m.idx });
    }
  }
  if (cat.format === 'groups') {
    const inBracket = new Set();
    if (cat.bracket) cat.bracket.slots.forEach(sl => { const r = resolveSlot(cat, sl); if (r.k === 'entry') inBracket.add(r.id); });
    for (const g of cat.groups) {
      if (!groupComplete(cat, g)) continue;
      const order = standings(cat, g);
      order.forEach((r, i) => {
        const qualified = cat.bracket ? inBracket.has(r.id) : i < (cat.qualifiers || 1);
        if (!qualified && st[r.id]) Object.assign(st[r.id], { eliminated: true, elimRound: -1, elimIdx: cat.groups.indexOf(g) });
      });
    }
  }
  return st;
}

/** Participantes eliminados que aún no llegan a 2 partidos. */
function consolNeeded(cat) {
  const st = entryStats(cat);
  return cat.entries
    .filter(e => !e.baja && st[e.id].eliminated && st[e.id].played + st[e.id].pending < 2)
    .sort((a, b) => st[a.id].elimRound - st[b.id].elimRound || st[a.id].elimIdx - st[b.id].elimIdx)
    .map(e => ({ entry: e, stats: st[e.id] }));
}

function addConsolMatch(cat, a, b) {
  cat.matches.push({ id: uid(), phase: 'consol', a, b, score: '', winner: null, wo: false, pista: '', playing: false });
}

function autoConsol(cat) {
  const list = consolNeeded(cat);
  let created = 0;
  for (let i = 0; i + 1 < list.length; i += 2) { addConsolMatch(cat, list[i].entry.id, list[i + 1].entry.id); created++; }
  return { created, leftover: list.length % 2 ? list[list.length - 1].entry : null };
}

/* ------------------------- Operaciones de datos ------------------------- */

function removeEntry(cat, id) {
  cat.entries = cat.entries.filter(e => e.id !== id);
  if (cat.bracket) cat.bracket.slots = cat.bracket.slots.map(s => (s && s.entry === id ? { bye: true } : s));
  cat.groups.forEach(g => { g.entryIds = g.entryIds.filter(x => x !== id); if (g.manualOrder) g.manualOrder = null; });
  cat.matches = cat.matches.filter(m => m.phase === 'ko' || (m.a !== id && m.b !== id));
}

function entryInUse(cat, id) {
  return placedEntryIds(cat).has(id) || cat.matches.some(m => m.a === id || m.b === id);
}
