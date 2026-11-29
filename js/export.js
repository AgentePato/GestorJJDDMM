'use strict';
/* =========================================================================
   Exportación a Excel (.xlsx) con el formato de los cuadros de JJDDMM
   ========================================================================= */

const XL = {
  title: { bold: true, size: 14 },
  bold: { bold: true },
  head: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E7F5' } },
  win: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2F0D9' } },
  thin: { style: 'thin', color: { argb: 'FF555555' } },
};

function tourTitle(state, type) {
  const s = state.settings;
  return `${s.edicion} JJDDMM - ${s.info[type].titulo} ${s.anio}`;
}

function fileName(state, type) {
  const a = state.settings.anio;
  if (type === 'indi') return `CUADROS DE JUEGO JJDDMM FINAL INDIVIDUAL ${a}.xlsx`;
  if (type === 'dobles') return `CUADROS DE JUEGO JJDDMM FINAL DOBLES ${a}.xlsx`;
  return `CUADROS DE JUEGO TORNEO POR EQUIPOS ${a}.xlsx`;
}

function safeSheetName(name, used) {
  let base = (name || 'Hoja').replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31).trim() || 'Hoja';
  let n = base, i = 2;
  while (used.has(n.toLowerCase())) { n = `${base.slice(0, 28)} ${i++}`; }
  used.add(n.toLowerCase());
  return n;
}

function addBorder(cell, side) { cell.border = Object.assign({}, cell.border || {}, { [side]: XL.thin }); }

function setCell(ws, r, c, value, opts = {}) {
  const cell = ws.getCell(r, c);
  cell.value = value;
  if (opts.font) cell.font = opts.font;
  if (opts.fill) cell.fill = opts.fill;
  if (opts.align) cell.alignment = opts.align;
  if (opts.border) opts.border.forEach(s => addBorder(cell, s));
  return cell;
}

function sheetHeader(ws, state, type, cat, subtitle) {
  setCell(ws, 2, 3, tourTitle(state, type), { font: XL.title });
  if (type === 'equipos') {
    setCell(ws, 4, 4, 'CATEGORÍA', { font: XL.bold });
    setCell(ws, 5, 4, cat.etapa || cat.name, { font: XL.bold });
  } else {
    setCell(ws, 4, 4, cat.etapa || cat.name, { font: XL.bold });
    setCell(ws, 5, 4, cat.modalidad || '', { font: XL.bold });
  }
  setCell(ws, 7, 4, subtitle, { font: XL.bold });
}

/** Texto de un lado del partido (puede ocupar 1 o 2 líneas). */
function sideLines(cat, s) {
  if (s.k === 'entry') {
    const e = getEntry(cat, s.id);
    const lines = entryLines(cat, e);
    if (e && e.baja) lines[lines.length - 1] += ' BAJA';
    if (e && e.seed) lines[0] = `(${e.seed}) ` + lines[0];
    return lines;
  }
  if (s.k === 'bye') return ['bye'];
  return [s.label || ''];
}

function writeGroup(ws, cat, g, r) {
  const h = cat.type === 'dobles' ? 2 : 1;
  const ids = g.entryIds.filter(id => getEntry(cat, id));
  const n = ids.length;
  const clsCol = 3 + n;
  setCell(ws, r, 2, g.name.toUpperCase(), { font: XL.bold, fill: XL.head });
  setCell(ws, r, clsCol, 'CLASIFICACIÓN', { font: XL.bold, fill: XL.head });
  if (g.pista) setCell(ws, r, clsCol + 1, `Pista ${g.pista}`);
  setCell(ws, r + 1, 2, cat.type === 'equipos' ? 'EQUIPOS' : 'JUGADORES', { font: XL.bold });
  ids.forEach((id, j) => {
    const lines = entryLines(cat, getEntry(cat, id));
    lines.forEach((t, k) => setCell(ws, r + 1 + k, 3 + j, t, { font: XL.bold, border: k === lines.length - 1 ? ['bottom'] : [] }));
  });
  const start = r + 1 + h;
  const ms = groupMatches(cat, g);
  ids.forEach((id, i) => {
    const e = getEntry(cat, id);
    const lines = entryLines(cat, e);
    lines.forEach((t, k) => setCell(ws, start + i * h + k, 2, t + (e.baja && k === lines.length - 1 ? ' BAJA' : ''), { font: XL.bold, border: k === lines.length - 1 ? ['bottom'] : [] }));
    for (let j = i + 1; j < n; j++) {
      const m = ms.find(x => (x.a === id && x.b === ids[j]) || (x.b === id && x.a === ids[j]));
      if (!m) continue;
      const o = outcome(cat, m);
      let txt = '';
      if (o.status === 'done') txt = m.a === id ? m.score : reverseScore(m.score);
      else if (o.status === 'wo') txt = o.w.id === id ? 'W.O. (gana)' : 'W.O. (pierde)';
      if (o.status === 'done' && !txt) txt = o.w.id === id ? 'Gana' : 'Pierde';
      setCell(ws, start + i * h, 3 + j, txt, { align: { horizontal: 'center' } });
    }
  });
  const complete = groupComplete(cat, g);
  const st = standings(cat, g);
  let rr = r + 1;
  st.forEach((row, i) => {
    const lines = entryLines(cat, getEntry(cat, row.id));
    lines.forEach((t, k) => {
      setCell(ws, rr, clsCol, (k === 0 ? `${i + 1}º ` : '') + t, { fill: complete && i < (cat.qualifiers || 1) ? XL.win : undefined });
      rr++;
    });
  });
  if (!complete) setCell(ws, rr, clsCol, '(provisional)', { font: { italic: true, color: { argb: 'FF888888' } } });
  return Math.max(start + n * h, rr + 1);
}

function writeBracket(ws, cat, startRow) {
  const size = cat.bracket.size, R = roundsCount(cat);
  const h = cat.type === 'dobles' ? 2 : 1;
  const H = 2 * h;
  setCell(ws, startRow, 2, cat.type === 'equipos' ? '' : 'Entidad', { font: XL.bold, fill: XL.head });
  for (let r = 0; r < R; r++) setCell(ws, startRow, 3 + r, roundName(cat, r), { font: XL.bold, fill: XL.head });
  const gan = cat.type === 'dobles' ? 'Ganadores' : /F$|FEMENINO/i.test(cat.modalidad || '') ? 'Ganadora' : 'Ganador';
  setCell(ws, startRow, 3 + R, cat.type === 'equipos' ? 'Ganador' : gan, { font: XL.bold, fill: XL.head });

  const base = startRow + 2;
  const pos = [[]];
  for (let i = 0; i < size; i++) pos[0][i] = base + i * H;
  for (let r = 1; r <= R; r++) {
    pos[r] = [];
    for (let j = 0; j < size / 2 ** r; j++) pos[r][j] = Math.floor((pos[r - 1][2 * j] + pos[r - 1][2 * j + 1]) / 2);
  }

  // Ronda inicial
  for (let i = 0; i < size; i++) {
    const slot = cat.bracket.slots[i];
    const s = resolveSlot(cat, slot);
    const lines = sideLines(cat, s);
    setCell(ws, pos[0][i], 1, i + 1, { align: { horizontal: 'right' } });
    if (s.k === 'entry' && cat.type !== 'equipos') {
      const e = getEntry(cat, s.id);
      if (cat.type === 'dobles') e.players.forEach((p, k) => setCell(ws, pos[0][i] + k, 2, p.entidad || ''));
      else setCell(ws, pos[0][i], 2, entryEntidad(cat, e));
    }
    lines.forEach((t, k) => setCell(ws, pos[0][i] + k, 3, t, { border: k === lines.length - 1 ? ['bottom'] : [] }));
  }

  // Rondas siguientes: ganador del partido (r-1, j) en la columna r, resultado debajo
  for (let r = 1; r <= R; r++) {
    const col = 3 + r;
    for (let j = 0; j < size / 2 ** r; j++) {
      const m = koMatch(cat, r - 1, j);
      const o = outcome(cat, m);
      const row = pos[r][j];
      if (o.w.k === 'entry') {
        const lines = sideLines(cat, o.w).map(t => t.replace(/ BAJA$/, ''));
        lines.forEach((t, k) => setCell(ws, row + k, col, t, { font: r === R ? XL.bold : undefined, border: k === lines.length - 1 ? ['bottom'] : [] }));
      } else {
        for (let k = 0; k < h; k++) setCell(ws, row + k, col, '', { border: k === h - 1 ? ['bottom'] : [] });
      }
      if (o.status === 'done' && m.score) setCell(ws, row + h, col, winnerScore(m), { align: { horizontal: 'center' } });
      else if (o.status === 'wo') setCell(ws, row + h, col, 'W.O.', { align: { horizontal: 'center' } });
      // Línea vertical que une a los dos rivales
      const top = pos[r - 1][2 * j] + h - 1, bot = pos[r - 1][2 * j + 1] + h - 1;
      for (let y = top + 1; y <= bot; y++) addBorder(ws.getCell(y, col - 1), 'right');
    }
  }
  return pos[0][size - 1] + H;
}

function writeConsol(ws, cat, r) {
  const ms = cat.matches.filter(m => m.phase === 'consol');
  if (!ms.length) return r;
  setCell(ws, r, 2, 'PARTIDOS DE CONSOLACIÓN', { font: XL.bold });
  r += 1;
  ['Partido', TYPES[cat.type].one + ' A', TYPES[cat.type].one + ' B', 'Resultado', 'Ganador', 'Pista'].forEach((t, i) =>
    setCell(ws, r, 2 + i, t, { font: XL.bold, fill: XL.head, border: ['bottom'] }));
  r++;
  ms.forEach((m, i) => {
    const o = outcome(cat, m);
    const nm = s => (s.k === 'entry' ? entryName(cat, getEntry(cat, s.id)) : '');
    const res = o.status === 'done' ? winnerScore(m) : o.status === 'wo' ? 'W.O.' : '';
    const vals = [`Consolación ${i + 1}`, nm(o.A), nm(o.B), res, ['done', 'wo'].includes(o.status) ? nm(o.w) : '', m.pista || ''];
    vals.forEach((v, k) => setCell(ws, r, 2 + k, v, { border: ['bottom'] }));
    r++;
  });
  return r + 1;
}

function writeCategorySheet(wb, state, type, cat, used) {
  const ws = wb.addWorksheet(safeSheetName(cat.name, used), { views: [{ showGridLines: false }] });
  ws.getColumn(1).width = 5;
  ws.getColumn(2).width = cat.type === 'equipos' ? 26 : 22;
  for (let c = 3; c <= 14; c++) ws.getColumn(c).width = cat.type === 'dobles' ? 30 : 24;
  const hasGroups = cat.format === 'groups' && cat.groups.length;
  sheetHeader(ws, state, type, cat, hasGroups ? 'FASE DE GRUPOS' : 'CUADRO DE JUEGO');
  let r = 9;
  if (hasGroups) {
    for (const g of cat.groups) r = writeGroup(ws, cat, g, r) + 1;
    r += 2;
  }
  if (cat.bracket) {
    if (hasGroups) { setCell(ws, r, 4, 'CUADRO DE JUEGO', { font: XL.bold }); r += 3; }
    else r = 10;
    r = writeBracket(ws, cat, r) + 2;
  } else if (!hasGroups) {
    setCell(ws, 10, 2, 'Cuadro sin generar todavía.');
    r = 12;
  }
  writeConsol(ws, cat, r);
}

function writeHorarios(wb, state, type, used) {
  const ws = wb.addWorksheet(safeSheetName('HORARIOS', used), { views: [{ showGridLines: false }] });
  const info = state.settings.info[type];
  ws.getColumn(1).width = 30; ws.getColumn(2).width = 22; ws.getColumn(3).width = 30;
  setCell(ws, 1, 1, `${type === 'equipos' ? '' : 'FASE FINAL '}${state.settings.edicion}º JUEGOS DEPORTIVOS MUNICIPALES`, { font: XL.title });
  setCell(ws, 3, 1, `${info.titulo} ${state.settings.anio}`, { font: XL.title });
  if (info.lugar) setCell(ws, 5, 1, 'Lugar:', { font: XL.bold }), setCell(ws, 5, 2, info.lugar);
  if (info.fecha) {
    const [y, mo, d] = info.fecha.split('-').map(Number);
    setCell(ws, 6, 1, 'Fecha:', { font: XL.bold });
    const c = setCell(ws, 6, 2, new Date(Date.UTC(y, mo - 1, d)));
    c.numFmt = 'dd/mm/yyyy';
  }
  setCell(ws, 8, 1, 'HORARIOS POR CATEGORÍAS', { font: XL.bold });
  ['Categoría', 'Modalidad', 'Comienzo'].forEach((t, i) => setCell(ws, 9, 1 + i, t, { font: XL.bold, fill: XL.head, border: ['bottom'] }));
  let r = 10;
  for (const c of state.tournaments[type].categories) {
    setCell(ws, r, 1, c.etapa || c.name, { border: ['bottom'] });
    setCell(ws, r, 2, c.modalidad || '', { border: ['bottom'] });
    setCell(ws, r, 3, c.hora ? `${c.hora} H*` : '', { border: ['bottom'] });
    r++;
  }
  setCell(ws, r + 1, 1, '*HAY QUE ESTAR AL MENOS 15 MIN ANTES DE LA HORA DE COMIENZO. SE RUEGA PUNTUALIDAD', { font: { italic: true } });
}

function writeMonitores(wb, state, type, used) {
  const ws = wb.addWorksheet(safeSheetName(type === 'equipos' ? 'Escuelas y Monitores' : 'MONITORES', used), { views: [{ showGridLines: false }] });
  ws.getColumn(1).width = 14; ws.getColumn(2).width = 34; ws.getColumn(3).width = 48;
  setCell(ws, 1, 1, 'MONITORES DE LAS ESCUELAS PARTICIPANTES EN LA COMPETICIÓN', { font: XL.title });
  ['ENTIDAD', 'NOMBRE', 'MONITOR/A'].forEach((t, i) => setCell(ws, 3, 1 + i, t, { font: XL.bold, fill: XL.head, border: ['bottom'] }));
  state.entidades.forEach((e, i) => {
    [e.tipo, e.nombre, e.monitor].forEach((v, k) => setCell(ws, 4 + i, 1 + k, v || '', { border: ['bottom'] }));
  });
}

function writeJugadores(wb, state, type, used) {
  const ws = wb.addWorksheet(safeSheetName(TYPES[type].many.toUpperCase(), used), { views: [{ showGridLines: false }] });
  const cols = type === 'dobles'
    ? ['Categoría', 'Nº', 'Jugador/a 1', 'Entidad 1', 'Jugador/a 2', 'Entidad 2', 'Cabeza de serie', 'Baja', 'Partidos jugados']
    : type === 'equipos'
      ? ['Categoría', 'Nº', 'Equipo', 'Entidad', 'Jugadores', 'Cabeza de serie', 'Baja', 'Partidos jugados']
      : ['Categoría', 'Nº', 'Nombre', 'Entidad', 'Cabeza de serie', 'Baja', 'Partidos jugados'];
  cols.forEach((t, i) => { setCell(ws, 1, 1 + i, t, { font: XL.bold, fill: XL.head, border: ['bottom'] }); ws.getColumn(1 + i).width = i === 1 ? 6 : 24; });
  let r = 2;
  for (const cat of state.tournaments[type].categories) {
    const st = entryStats(cat);
    cat.entries.forEach((e, i) => {
      let vals;
      if (type === 'dobles') vals = [cat.name, i + 1, e.players[0].name, e.players[0].entidad, e.players[1].name, e.players[1].entidad];
      else if (type === 'equipos') vals = [cat.name, i + 1, e.teamName, e.entidad, (e.players || []).join(', ')];
      else vals = [cat.name, i + 1, e.players[0].name, e.players[0].entidad];
      vals.push(e.seed || '', e.baja ? 'BAJA' : '', st[e.id].played);
      vals.forEach((v, k) => setCell(ws, r, 1 + k, v));
      r++;
    });
  }
}

async function exportTournament(state, type) {
  if (typeof ExcelJS === 'undefined') throw new Error('No se ha cargado la librería de Excel (vendor/exceljs.min.js).');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Gestor JJDDMM';
  wb.created = new Date();
  const used = new Set();
  writeHorarios(wb, state, type, used);
  writeMonitores(wb, state, type, used);
  writeJugadores(wb, state, type, used);
  for (const cat of state.tournaments[type].categories) writeCategorySheet(wb, state, type, cat, used);
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  downloadBlob(blob, fileName(state, type));
}

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
