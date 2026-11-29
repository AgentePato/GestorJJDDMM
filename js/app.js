'use strict';
/* =========================================================================
   Gestor JJDDMM — interfaz
   ========================================================================= */

let state = loadState();
const view = {
  tour: 'indi',
  tab: 'jugadores',
  cat: { indi: null, dobles: null, equipos: null },
  jf: { cat: 'all', q: '' },
  pf: { cat: 'all', estado: 'pend', q: '' },
  editSlots: false,
};
try { Object.assign(view, JSON.parse(localStorage.getItem('gestorJJDDMM.view') || '{}'), { editSlots: false }); } catch (e) { /* sin vista guardada */ }

const $ = sel => document.querySelector(sel);
const esc = s => (s == null ? '' : String(s)).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const T = () => state.tournaments[view.tour];
const findCat = id => { for (const t of Object.values(state.tournaments)) { const c = t.categories.find(c => c.id === id); if (c) return c; } return null; };

function curCat() {
  const cats = T().categories;
  let c = cats.find(c => c.id === view.cat[view.tour]);
  if (!c && cats.length) { c = cats[0]; view.cat[view.tour] = c.id; }
  return c || null;
}

let saveTimer = null;
function save() {
  if (!persist(state)) toast('⚠️ No se ha podido guardar en este navegador. Descarga una copia de seguridad.', 'error');
  try { localStorage.setItem('gestorJJDDMM.view', JSON.stringify(view)); } catch (e) { /* no pasa nada */ }
  const el = $('#saved'); if (el) { el.textContent = 'Guardado ' + new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); }
}
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 300); }
function commit() { save(); render(); }

function toast(msg, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 3200);
  setTimeout(() => t.remove(), 3700);
}

/* ------------------------------- Modal --------------------------------- */

function openModal(html, onMount) {
  closeModal();
  const wrap = document.createElement('div');
  wrap.className = 'modal-back';
  wrap.id = 'modal';
  wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  wrap.addEventListener('mousedown', e => { if (e.target === wrap) closeModal(); });
  document.body.appendChild(wrap);
  const first = wrap.querySelector('[autofocus]') || wrap.querySelector('input,select,textarea,button');
  if (first) setTimeout(() => first.focus(), 30);
  if (onMount) onMount(wrap.querySelector('.modal'));
}
function closeModal() { const m = $('#modal'); if (m) m.remove(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

/* ------------------------------- Render -------------------------------- */

function render() {
  const app = $('#app');
  const scrollY = window.scrollY;
  const tabs = view.tour === 'ajustes' ? '' : `
    <nav class="subtabs">
      ${[['jugadores', TYPES[view.tour].tabLabel], ['cuadros', view.tour === 'equipos' ? 'Grupos y cuadros' : 'Cuadros'], ['partidos', 'Partidos']]
        .map(([k, l]) => `<button class="subtab ${view.tab === k ? 'on' : ''}" data-act="tab" data-k="${k}">${l}${k === 'partidos' ? pendingBadge() : ''}</button>`).join('')}
      <span class="grow"></span>
      <button class="btn primary" data-act="export">⬇ Exportar a Excel</button>
    </nav>`;
  let body = '';
  if (view.tour === 'ajustes') body = renderAjustes();
  else if (view.tab === 'jugadores') body = renderJugadores();
  else if (view.tab === 'cuadros') body = renderCuadros();
  else body = renderPartidos();
  app.innerHTML = `
    <header class="top">
      <div class="brand">🏸 Gestor JJDDMM <small>${esc(state.settings.edicion)}º Juegos Deportivos Municipales · ${esc(state.settings.anio)}</small></div>
      <nav class="tabs">
        ${Object.entries(TYPES).map(([k, t]) => `<button class="tab ${view.tour === k ? 'on' : ''}" data-act="tour" data-k="${k}">${t.label}</button>`).join('')}
        <button class="tab ${view.tour === 'ajustes' ? 'on' : ''}" data-act="tour" data-k="ajustes">⚙ Ajustes</button>
      </nav>
      <span id="saved" class="saved"></span>
    </header>
    ${tabs}
    <main>${body}</main>`;
  window.scrollTo(0, scrollY);
}

function pendingBadge() {
  let n = 0;
  for (const c of T().categories) for (const m of c.matches) if (outcome(c, m).status === 'pending') n++;
  return n ? ` <span class="badge">${n}</span>` : '';
}

function catOptions(selected, withAll = true) {
  return (withAll ? `<option value="all">Todas las categorías</option>` : '') +
    T().categories.map(c => `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${esc(c.name)} (${c.entries.length})</option>`).join('');
}

function entidadDatalist() {
  const names = new Set(state.entidades.map(e => e.nombre));
  for (const t of Object.values(state.tournaments)) for (const c of t.categories) for (const e of c.entries) {
    (e.players || []).forEach(p => p && p.entidad && names.add(p.entidad));
    if (e.entidad) names.add(e.entidad);
  }
  return `<datalist id="dl-entidades">${[...names].sort((a, b) => a.localeCompare(b, 'es')).map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;
}

/* ------------------------------ Jugadores ------------------------------ */

function renderJugadores() {
  const type = view.tour;
  const cats = T().categories.filter(c => view.jf.cat === 'all' || c.id === view.jf.cat);
  const q = norm(view.jf.q);
  const head = type === 'dobles'
    ? '<th>#</th><th>Jugador/a 1</th><th>Entidad 1</th><th>Jugador/a 2</th><th>Entidad 2</th>'
    : type === 'equipos'
      ? '<th>#</th><th>Equipo</th><th>Entidad</th><th>Jugadores (separados por comas)</th>'
      : '<th>#</th><th>Nombre</th><th>Entidad</th>';
  const sections = cats.map(cat => {
    const st = entryStats(cat);
    const placed = placedEntryIds(cat);
    const rows = cat.entries.map((e, i) => {
      const txt = norm(entryName(cat, e) + ' ' + entryEntidad(cat, e) + ' ' + (e.players || []).join(' '));
      if (q && !txt.includes(q)) return '';
      const s = st[e.id];
      const warn = s.eliminated && s.played + s.pending < 2 && !e.baja;
      const d = `data-cat="${cat.id}" data-id="${e.id}"`;
      let cells;
      if (type === 'dobles') {
        cells = [0, 1].map(k => `
          <td><input data-f="entry" data-k="name${k}" ${d} value="${esc(e.players[k].name)}" placeholder="Nombre y apellido"></td>
          <td><input data-f="entry" data-k="ent${k}" ${d} value="${esc(e.players[k].entidad)}" list="dl-entidades" placeholder="Entidad"></td>`).join('');
      } else if (type === 'equipos') {
        cells = `
          <td><input data-f="entry" data-k="team" ${d} value="${esc(e.teamName)}" placeholder="Ej.: Rufino Blanco 1"></td>
          <td><input data-f="entry" data-k="entidad" ${d} value="${esc(e.entidad)}" list="dl-entidades" placeholder="Entidad"></td>
          <td><input data-f="entry" data-k="players" ${d} value="${esc((e.players || []).join(', '))}" placeholder="Jugador 1, Jugador 2, Jugador 3"></td>`;
      } else {
        cells = `
          <td><input data-f="entry" data-k="name0" ${d} value="${esc(e.players[0].name)}" placeholder="Nombre y apellido"></td>
          <td><input data-f="entry" data-k="ent0" ${d} value="${esc(e.players[0].entidad)}" list="dl-entidades" placeholder="Entidad"></td>`;
      }
      return `<tr class="${e.baja ? 'is-baja' : ''}">
        <td class="num">${i + 1}</td>${cells}
        <td><input class="seed" type="number" min="1" data-f="entry" data-k="seed" ${d} value="${e.seed || ''}" title="Cabeza de serie"></td>
        <td class="c"><input type="checkbox" data-f="entry" data-k="baja" ${d} ${e.baja ? 'checked' : ''}></td>
        <td class="c">${placed.has(e.id) ? '✔' : '<span class="muted" title="Todavía no está en el cuadro ni en un grupo">—</span>'}</td>
        <td class="c ${warn ? 'warn' : ''}" title="${warn ? 'Eliminado/a con menos de 2 partidos: necesita consolación' : ''}">${s.played}${s.pending ? ` <small class="muted">(+${s.pending})</small>` : ''}${warn ? ' ⚠' : ''}</td>
        <td><select data-f="entry" data-k="move" ${d} title="Mover a otra categoría">
          ${T().categories.map(c => `<option value="${c.id}" ${c.id === cat.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select></td>
        <td><button class="icon danger" data-act="del-entry" ${d} title="Eliminar">✕</button></td>
      </tr>`;
    }).join('');
    return `<section class="card">
      <div class="card-head">
        <h3>${esc(cat.name)} <span class="muted">· ${cat.entries.length} ${TYPES[type].many.toLowerCase()} · ${FORMATS[cat.format]}</span></h3>
        <span class="grow"></span>
        <button class="btn" data-act="add-entry" data-cat="${cat.id}">+ Añadir ${TYPES[type].one.toLowerCase()}</button>
        <button class="btn" data-act="paste-open" data-cat="${cat.id}">📋 Pegar lista</button>
      </div>
      ${cat.entries.length ? `<div class="table-wrap"><table class="grid">
        <thead><tr>${head}<th title="Cabeza de serie">C.S.</th><th>Baja</th><th title="Colocado en cuadro/grupo">En cuadro</th><th title="Partidos jugados (+ pendientes)">PJ</th><th>Categoría</th><th></th></tr></thead>
        <tbody>${rows}</tbody></table></div>` : `<p class="empty">Todavía no hay ${TYPES[type].many.toLowerCase()} en esta categoría. Añádelos uno a uno o pega una lista desde Excel.</p>`}
    </section>`;
  }).join('');

  return `${entidadDatalist()}
    <div class="toolbar">
      <select data-f="jf-cat">${catOptions(view.jf.cat)}</select>
      <input type="search" data-f="jf-q" placeholder="Buscar por nombre o entidad…" value="${esc(view.jf.q)}">
      <span class="grow"></span>
      ${type === 'dobles' ? '<button class="btn" data-act="swap-open">⇄ Intercambiar jugadores entre parejas</button>' : ''}
      <button class="btn" data-act="cats-open">Categorías…</button>
    </div>
    <p class="hint">Los cambios se guardan solos. Si alguien no viene, marca <b>Baja</b>: su rival pasa automáticamente. Puedes editar nombres y parejas en cualquier momento, también con el cuadro ya hecho.</p>
    ${sections || '<p class="empty">No hay categorías. Crea una en «Categorías…».</p>'}`;
}

function onEntryField(el) {
  const cat = findCat(el.dataset.cat);
  const e = getEntry(cat, el.dataset.id);
  if (!e) return;
  const k = el.dataset.k;
  if (k === 'move') {
    const to = findCat(el.value);
    if (entryInUse(cat, e.id)) {
      toast('No se puede mover: ya está en un cuadro o grupo de esta categoría. Quítalo primero del cuadro.', 'error');
      el.value = cat.id; return;
    }
    cat.entries = cat.entries.filter(x => x.id !== e.id);
    to.entries.push(e);
    toast(`Movido a ${to.name}`);
    return commit();
  }
  if (k === 'baja') { e.baja = el.checked; return commit(); }
  if (k === 'seed') { const v = parseInt(el.value, 10); e.seed = v > 0 ? v : null; return saveSoon(); }
  if (k === 'team') e.teamName = el.value;
  else if (k === 'entidad') e.entidad = el.value;
  else if (k === 'players') e.players = el.value.split(',').map(s => s.trim()).filter(Boolean);
  else if (k.startsWith('name')) e.players[+k.slice(4)].name = el.value;
  else if (k.startsWith('ent')) e.players[+k.slice(3)].entidad = el.value;
  saveSoon();
}

function parsePerson(cell) {
  const m = (cell || '').match(/^\s*(?:\(\d+\)\s*)?(.*?)\s*\(([^)]*)\)\s*$/);
  return m ? { name: m[1].trim(), entidad: m[2].trim() } : { name: (cell || '').trim(), entidad: '' };
}

function openPaste(catId) {
  const cat = findCat(catId);
  const hint = cat.type === 'dobles'
    ? 'Una pareja por línea. Vale copiar de Excel: <code>Nombre 1 ⇥ Entidad 1 ⇥ Nombre 2 ⇥ Entidad 2</code> o <code>Nombre 1 (Entidad) ⇥ Nombre 2 (Entidad)</code>.'
    : cat.type === 'equipos'
      ? 'Un equipo por línea: <code>Equipo ⇥ Entidad ⇥ Jugador 1, Jugador 2…</code>'
      : 'Una persona por línea: <code>Nombre ⇥ Entidad</code> o <code>Nombre (Entidad)</code>. Opcional: una 3ª columna con el nº de cabeza de serie.';
  openModal(`
    <h2>Pegar lista en ${esc(cat.name)}</h2>
    <p class="hint">${hint} También se puede separar con «;».</p>
    <textarea id="paste-text" rows="12" autofocus placeholder="Pega aquí…"></textarea>
    <div class="modal-actions"><button class="btn" data-act="modal-close">Cancelar</button><button class="btn primary" id="paste-ok">Añadir</button></div>`,
  m => {
    m.querySelector('#paste-ok').onclick = () => {
      const lines = m.querySelector('#paste-text').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      let n = 0;
      for (const line of lines) {
        const cells = line.split(/\t|;/).map(s => s.trim());
        const e = newEntry(cat.type);
        if (cat.type === 'equipos') {
          e.teamName = cells[0] || ''; e.entidad = cells[1] || '';
          e.players = cells.slice(2).join(',').split(',').map(s => s.trim()).filter(Boolean);
        } else if (cat.type === 'dobles') {
          const nonEmpty = cells.filter(Boolean);
          if (nonEmpty.length <= 2) { e.players = [parsePerson(nonEmpty[0]), parsePerson(nonEmpty[1])]; }
          else { e.players = [{ name: cells[0] || '', entidad: cells[1] || '' }, { name: cells[2] || '', entidad: cells[3] || '' }]; }
        } else {
          if (cells.length === 1) e.players = [parsePerson(cells[0])];
          else { e.players = [{ name: cells[0], entidad: cells[1] || '' }]; const s = parseInt(cells[2], 10); if (s > 0) e.seed = s; }
        }
        cat.entries.push(e); n++;
      }
      closeModal(); toast(`${n} añadidos a ${cat.name}`); commit();
    };
  });
}

function openSwap() {
  const opts = [];
  for (const cat of T().categories) cat.entries.forEach(e => e.players.forEach((p, k) => {
    opts.push(`<option value="${cat.id}|${e.id}|${k}">${esc(cat.name)} — ${esc(p.name || '(vacío)')} (pareja con ${esc(e.players[1 - k].name || '—')})</option>`);
  }));
  openModal(`
    <h2>Intercambiar jugadores entre parejas</h2>
    <p class="hint">Elige dos jugadores y se cambian de pareja. Las parejas conservan su sitio en el cuadro.</p>
    <label>Jugador/a A<select id="sw-a">${opts.join('')}</select></label>
    <label>Jugador/a B<select id="sw-b">${opts.join('')}</select></label>
    <div class="modal-actions"><button class="btn" data-act="modal-close">Cancelar</button><button class="btn primary" id="sw-ok">Intercambiar</button></div>`,
  m => {
    m.querySelector('#sw-ok').onclick = () => {
      const [ca, ea, ka] = m.querySelector('#sw-a').value.split('|');
      const [cb, eb, kb] = m.querySelector('#sw-b').value.split('|');
      const A = getEntry(findCat(ca), ea), B = getEntry(findCat(cb), eb);
      if (A === B && ka === kb) return toast('Elige dos jugadores distintos', 'error');
      const tmp = A.players[+ka]; A.players[+ka] = B.players[+kb]; B.players[+kb] = tmp;
      closeModal(); toast('Jugadores intercambiados'); commit();
    };
  });
}

function openCats() {
  const rows = T().categories.map((c, i) => `
    <tr>
      <td><input data-f="cat" data-id="${c.id}" data-k="name" value="${esc(c.name)}"></td>
      <td><input data-f="cat" data-id="${c.id}" data-k="etapa" value="${esc(c.etapa)}"></td>
      <td><input data-f="cat" data-id="${c.id}" data-k="modalidad" value="${esc(c.modalidad)}"></td>
      <td><select data-f="cat" data-id="${c.id}" data-k="format">${Object.entries(FORMATS).map(([k, l]) => `<option value="${k}" ${c.format === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
      <td><input data-f="cat" data-id="${c.id}" data-k="hora" value="${esc(c.hora)}" style="width:5em" placeholder="9:00"></td>
      <td class="nowrap">
        <button class="icon" data-act="cat-up" data-id="${c.id}" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="icon danger" data-act="cat-del" data-id="${c.id}" title="Eliminar categoría">✕</button>
      </td>
    </tr>`).join('');
  openModal(`
    <h2>Categorías de ${TYPES[view.tour].label}</h2>
    <div class="table-wrap"><table class="grid">
      <thead><tr><th>Nombre (hoja Excel)</th><th>Categoría</th><th>Modalidad</th><th>Formato</th><th>Hora</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <div class="modal-actions"><button class="btn" data-act="cat-add">+ Nueva categoría</button><span class="grow"></span><button class="btn primary" data-act="cats-done">Hecho</button></div>`);
}

/* ------------------------------- Cuadros -------------------------------- */

function sideHTML(cat, s, isWinner, slotIdx) {
  if (view.editSlots && slotIdx != null) return slotSelect(cat, slotIdx);
  if (s.k === 'bye') return `<div class="side bye">bye</div>`;
  if (s.k === 'tbd') return `<div class="side tbd">${esc(s.label)}</div>`;
  const e = getEntry(cat, s.id);
  const lines = cat.type === 'dobles' ? e.players.map(p => esc(p.name || '?')).join('<br>') : esc(entryName(cat, e));
  return `<div class="side ${isWinner ? 'win' : ''} ${e.baja ? 'baja' : ''}">
    <span class="nm">${e.seed ? `<b class="seedtag">${e.seed}</b> ` : ''}${lines}${e.baja ? ' <em>BAJA</em>' : ''}</span>
    <span class="ent">${esc(entryEntidad(cat, e))}</span></div>`;
}

function slotSelect(cat, i) {
  const cur = cat.bracket.slots[i] || { bye: true };
  const val = cur.entry ? 'e:' + cur.entry : cur.group ? `g:${cur.group}:${cur.pos}` : 'bye';
  const placed = placedEntryIds(cat);
  let opts = `<option value="bye" ${val === 'bye' ? 'selected' : ''}>— bye —</option>`;
  if (cat.format === 'groups' && cat.groups.length) {
    opts += '<optgroup label="Clasificados de grupo">' + cat.groups.flatMap(g => [1, 2, 3].filter(p => p <= g.entryIds.length).map(p => {
      const v = `g:${g.id}:${p}`; return `<option value="${v}" ${v === val ? 'selected' : ''}>${p}º ${esc(g.name)}</option>`;
    })).join('') + '</optgroup>';
  }
  opts += `<optgroup label="${TYPES[cat.type].many}">` + cat.entries.map(e => {
    const v = 'e:' + e.id; const used = placed.has(e.id) && v !== val && !cat.groups.length;
    return `<option value="${v}" ${v === val ? 'selected' : ''}>${used ? '• ' : ''}${esc(entryName(cat, e))}${e.entidad || entryEntidad(cat, e) ? ' — ' + esc(entryEntidad(cat, e)) : ''}</option>`;
  }).join('') + '</optgroup>';
  return `<select class="slotsel" data-f="slot" data-cat="${cat.id}" data-i="${i}">${opts}</select>`;
}

function matchCard(cat, m) {
  const o = outcome(cat, m);
  const slotA = m.phase === 'ko' && m.round === 0 ? 2 * m.idx : null;
  const wA = (o.status === 'done' || o.status === 'wo') && o.w === o.A;
  const wB = (o.status === 'done' || o.status === 'wo') && o.w === o.B;
  const clickable = !view.editSlots && o.A.k === 'entry' && o.B.k === 'entry';
  const meta = o.status === 'done' ? `<span class="score">${esc(winnerScore(m) || 'Jugado')}</span>`
    : o.status === 'wo' ? '<span class="score">W.O.</span>'
    : o.status === 'pending' ? `<span class="st pend">${m.playing ? '▶ En juego' : 'Pendiente'}${m.pista ? ' · Pista ' + esc(m.pista) : ''}</span>`
    : '';
  return `<div class="match st-${o.status} ${m.playing ? 'playing' : ''} ${clickable ? 'click' : ''}" ${clickable ? `data-act="open-match" data-cat="${cat.id}" data-m="${m.id}"` : ''}>
    ${sideHTML(cat, o.A, wA, slotA)}
    ${sideHTML(cat, o.B, wB, slotA != null ? slotA + 1 : null)}
    ${meta ? `<div class="meta">${meta}</div>` : ''}
  </div>`;
}

function renderBracket(cat) {
  const R = roundsCount(cat);
  let cols = '';
  for (let r = 0; r < R; r++) {
    const ms = cat.matches.filter(m => m.phase === 'ko' && m.round === r).sort((a, b) => a.idx - b.idx);
    cols += `<div class="round"><div class="round-title">${roundName(cat, r)}</div><div class="round-body">${ms.map(m => matchCard(cat, m)).join('')}</div></div>`;
  }
  const fin = koMatch(cat, R - 1, 0);
  const champ = fin ? outcome(cat, fin) : null;
  const champName = champ && (champ.status === 'done' || champ.status === 'wo' || champ.status === 'bye') && champ.w.k === 'entry' ? entryName(cat, getEntry(cat, champ.w.id)) : '';
  cols += `<div class="round champ"><div class="round-title">🏆 Campeón</div><div class="round-body"><div class="champ-box">${champName ? esc(champName) : '<span class="muted">—</span>'}</div></div></div>`;
  return `<div class="bracket-scroll"><div class="bracket">${cols}</div></div>`;
}

function renderGroups(cat) {
  const placed = placedEntryIds(cat);
  const loose = cat.entries.filter(e => !placed.has(e.id) && !e.baja);
  return `<div class="groups">${cat.groups.map((g, gi) => {
    const st = standings(cat, g);
    const complete = groupComplete(cat, g);
    const ms = groupMatches(cat, g);
    const stRows = st.map((r, i) => {
      const e = getEntry(cat, r.id);
      return `<tr class="${complete && i < (cat.qualifiers || 1) ? 'qual' : ''} ${e.baja ? 'is-baja' : ''}">
        <td class="num">${i + 1}º</td>
        <td>${cat.type === 'dobles' ? e.players.map(p => esc(p.name)).join('<br>') : esc(entryName(cat, e))}<div class="ent">${esc(entryEntidad(cat, e))}</div></td>
        <td class="c">${r.pj}</td><td class="c">${r.pg}</td><td class="c">${r.pf - r.pc > 0 ? '+' : ''}${r.pf - r.pc}</td>
        <td class="nowrap">${complete ? `<button class="icon" data-act="grp-up" data-cat="${cat.id}" data-g="${g.id}" data-id="${r.id}" ${i === 0 ? 'disabled' : ''} title="Subir (desempate manual)">↑</button>` : ''}
        <button class="icon danger" data-act="grp-remove" data-cat="${cat.id}" data-g="${g.id}" data-id="${r.id}" title="Quitar del grupo">✕</button></td>
      </tr>`;
    }).join('');
    const mRows = ms.map(m => {
      const o = outcome(cat, m);
      const nm = s => esc(entryName(cat, getEntry(cat, s.id)));
      const res = o.status === 'done' ? `<b>${esc(winnerScore(m) || '✔')}</b>` : o.status === 'wo' ? 'W.O.' : m.playing ? '▶ En juego' : '<span class="muted">pendiente</span>';
      return `<li class="click" data-act="open-match" data-cat="${cat.id}" data-m="${m.id}">
        <span class="${o.w === o.A ? 'b' : ''}">${nm(o.A)}</span> <span class="vs">vs</span> <span class="${o.w === o.B ? 'b' : ''}">${nm(o.B)}</span>
        <span class="grow"></span>${res}</li>`;
    }).join('');
    return `<div class="group card">
      <div class="card-head"><h3>${esc(g.name)}</h3>${complete ? '<span class="pill ok">Terminado</span>' : ''}<span class="grow"></span>
        <label class="inline">Pista <input class="pista" data-f="grp-pista" data-cat="${cat.id}" data-g="${g.id}" value="${esc(g.pista)}"></label></div>
      <table class="grid compact"><thead><tr><th></th><th>${TYPES[cat.type].one}</th><th>PJ</th><th>PG</th><th title="Diferencia de puntos/juegos">Dif</th><th></th></tr></thead><tbody>${stRows}</tbody></table>
      <ul class="mlist">${mRows}</ul>
      ${loose.length ? `<select data-f="grp-add" data-cat="${cat.id}" data-g="${g.id}"><option value="">+ Añadir al grupo…</option>${loose.map(e => `<option value="${e.id}">${esc(entryName(cat, e))}</option>`).join('')}</select>` : ''}
    </div>`;
  }).join('')}</div>`;
}

function renderConsol(cat) {
  const need = consolNeeded(cat);
  const cms = cat.matches.filter(m => m.phase === 'consol');
  const opts = cat.entries.filter(e => !e.baja).map(e => `<option value="${e.id}">${esc(entryName(cat, e))}</option>`).join('');
  return `<section class="card consol">
    <div class="card-head"><h3>Partidos de consolación</h3><span class="muted">Mínimo 2 partidos por ${TYPES[cat.type].one.toLowerCase()}</span><span class="grow"></span>
      ${need.length >= 2 ? `<button class="btn primary" data-act="consol-auto" data-cat="${cat.id}">Crear consolación automática (${Math.floor(need.length / 2)})</button>` : ''}
    </div>
    ${need.length ? `<div class="alert">⚠ Eliminados con menos de 2 partidos: ${need.map(n => `<b>${esc(entryName(cat, n.entry))}</b> <small>(${n.stats.played} jugado${n.stats.played === 1 ? '' : 's'})</small>`).join(', ')}
      ${need.length % 2 ? '<br><small>Queda un número impar: crea un partido manual con alguien que ya haya jugado 2.</small>' : ''}</div>`
      : '<p class="hint">Nadie eliminado se ha quedado con menos de 2 partidos por ahora.</p>'}
    ${cms.length ? `<div class="consol-list">${cms.map(m => `<div class="consol-item">${matchCard(cat, m)}<button class="icon danger" data-act="consol-del" data-cat="${cat.id}" data-m="${m.id}" title="Eliminar partido">✕</button></div>`).join('')}</div>` : ''}
    <div class="row-form">
      <select id="cm-a-${cat.id}"><option value="">${TYPES[cat.type].one} A…</option>${opts}</select>
      <span>vs</span>
      <select id="cm-b-${cat.id}"><option value="">${TYPES[cat.type].one} B…</option>${opts}</select>
      <button class="btn" data-act="consol-add" data-cat="${cat.id}">+ Partido manual</button>
    </div>
  </section>`;
}

function renderCuadros() {
  const cat = curCat();
  if (!cat) return '<p class="empty">No hay categorías.</p>';
  const pills = T().categories.map(c => {
    const pend = c.matches.filter(m => outcome(c, m).status === 'pending').length;
    return `<button class="pill-btn ${c.id === cat.id ? 'on' : ''}" data-act="selcat" data-id="${c.id}">${esc(c.name)}${pend ? ` <span class="badge">${pend}</span>` : ''}</button>`;
  }).join('');
  const active = cat.entries.filter(e => !e.baja).length;
  const placed = placedEntryIds(cat);
  const loose = cat.entries.filter(e => !placed.has(e.id) && !e.baja);
  let main = '';

  if (cat.format === 'groups') {
    if (!cat.groups.length) {
      main = `<section class="card"><h3>Fase de grupos</h3>
        <p>${active} ${TYPES[cat.type].many.toLowerCase()} activos. Las cabezas de serie van a grupos distintos y se intenta no repetir entidad en el mismo grupo.</p>
        <div class="row-form"><label class="inline">${TYPES[cat.type].many} por grupo <input type="number" id="gsize" min="2" max="8" value="${cat.type === 'equipos' ? 3 : 3}"></label>
        <button class="btn primary" data-act="gen-groups" data-cat="${cat.id}" ${active < 2 ? 'disabled' : ''}>Generar grupos</button></div></section>`;
    } else {
      main = `<div class="section-head"><h3>Fase de grupos</h3><span class="grow"></span>
          <button class="btn" data-act="add-group" data-cat="${cat.id}">+ Grupo</button>
          <button class="btn danger-o" data-act="del-groups" data-cat="${cat.id}">Rehacer grupos</button></div>
        ${loose.length ? `<div class="alert">Sin grupo: ${loose.map(e => esc(entryName(cat, e))).join(', ')}. Añádelos con el desplegable de cada grupo.</div>` : ''}
        ${renderGroups(cat)}
        <div class="section-head"><h3>Cuadro final</h3><span class="grow"></span>
          <label class="inline">Pasan por grupo <select data-f="qualifiers" data-cat="${cat.id}">${[1, 2, 3].map(n => `<option ${cat.qualifiers === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          ${cat.bracket
            ? `<button class="btn ${view.editSlots ? 'primary' : ''}" data-act="toggle-edit">${view.editSlots ? '✔ Terminar edición' : '✎ Editar posiciones'}</button>
               <button class="btn danger-o" data-act="del-bracket" data-cat="${cat.id}">Rehacer cuadro</button>`
            : `<button class="btn primary" data-act="gen-final" data-cat="${cat.id}">Generar cuadro final</button>`}
        </div>
        ${cat.bracket ? (view.editSlots ? '<p class="hint">Elige en cada hueco quién va: un clasificado de grupo (p. ej. «2º Grupo 3» para un mejor segundo), una pareja concreta o «bye».</p>' : '') + renderBracket(cat) : '<p class="hint">Cuando quieras (aunque no hayan terminado los grupos), genera el cuadro: se rellenará solo con los clasificados al terminar cada grupo.</p>'}`;
    }
  } else {
    if (!cat.bracket) {
      main = `<section class="card"><h3>Cuadro de eliminatoria</h3>
        <p>${active} ${TYPES[cat.type].many.toLowerCase()} activos → cuadro de ${active >= 2 ? nextPow2(active) : '—'} con ${active >= 2 ? nextPow2(active) - active : 0} byes.
        Las cabezas de serie (columna C.S. en ${TYPES[cat.type].tabLabel}) se colocan en su sitio y los byes van para ellas.</p>
        <label class="check"><input type="checkbox" id="avoid" checked> Evitar que se crucen en primera ronda los de la misma entidad</label>
        <div class="row-form"><button class="btn primary" data-act="gen-draw" data-cat="${cat.id}" ${active < 2 ? 'disabled' : ''}>Generar cuadro</button></div></section>`;
    } else {
      main = `<div class="section-head"><h3>Cuadro de juego</h3><span class="grow"></span>
          <button class="btn ${view.editSlots ? 'primary' : ''}" data-act="toggle-edit">${view.editSlots ? '✔ Terminar edición' : '✎ Editar posiciones'}</button>
          <button class="btn danger-o" data-act="del-bracket" data-cat="${cat.id}">Rehacer cuadro</button></div>
        ${loose.length ? `<div class="alert">Sin colocar en el cuadro: ${loose.map(e => `<b>${esc(entryName(cat, e))}</b>`).join(', ')}. Pulsa «Editar posiciones» y ponlos en un hueco con bye.</div>` : ''}
        ${view.editSlots ? '<p class="hint">Cambia quién ocupa cada hueco de la primera ronda. Si cambias un hueco con resultado, ese resultado se borra.</p>' : ''}
        ${renderBracket(cat)}`;
    }
  }
  return `<div class="pills">${pills}</div>
    <div class="cat-title"><h2>${esc(cat.name)}</h2><span class="muted">${esc(cat.etapa)} · ${esc(cat.modalidad)} · ${FORMATS[cat.format]}</span></div>
    ${main}
    ${(cat.bracket || cat.groups.length) ? renderConsol(cat) : ''}`;
}

/* ------------------------------- Partidos ------------------------------- */

function renderPartidos() {
  const cats = T().categories.filter(c => view.pf.cat === 'all' || c.id === view.pf.cat);
  const q = norm(view.pf.q);
  const rows = [];
  let waiting = 0;
  const counts = { pend: 0, play: 0, done: 0 };
  cats.forEach((cat, ci) => {
    for (const m of cat.matches) {
      const o = outcome(cat, m);
      if (o.status === 'waiting') { waiting++; continue; }
      if (o.status === 'bye') continue;
      const kind = o.status === 'pending' ? (m.playing ? 'play' : 'pend') : 'done';
      counts[kind]++;
      if (view.pf.estado === 'pend' && kind === 'done') continue;
      if (view.pf.estado === 'play' && kind !== 'play') continue;
      if (view.pf.estado === 'done' && kind !== 'done') continue;
      const A = getEntry(cat, o.A.id), B = getEntry(cat, o.B.id);
      if (q && !norm(entryName(cat, A) + ' ' + entryName(cat, B) + ' ' + entryEntidad(cat, A) + ' ' + entryEntidad(cat, B) + ' ' + m.pista).includes(q)) continue;
      const order = m.phase === 'group' ? -1 : m.phase === 'ko' ? m.round : 50;
      rows.push({ cat, m, o, A, B, kind, sort: [kind === 'play' ? 0 : kind === 'pend' ? 1 : 2, ci, order, m.idx || 0] });
    }
  });
  rows.sort((x, y) => { for (let i = 0; i < 4; i++) if (x.sort[i] !== y.sort[i]) return x.sort[i] - y.sort[i]; return 0; });

  const who = (cat, e, win) => `<div class="who ${win ? 'b' : ''}">${cat.type === 'dobles' ? e.players.map(p => esc(p.name)).join(' / ') : esc(entryName(cat, e))}<small>${esc(entryEntidad(cat, e))}</small></div>`;
  const list = rows.map(({ cat, m, o, A, B, kind }) => `
    <tr class="k-${kind}">
      <td><b>${esc(cat.name)}</b><div class="muted small">${esc(m.phase === 'consol' ? '🔄 ' + matchCode(cat, m) : matchCode(cat, m))}</div></td>
      <td>${who(cat, A, kind === 'done' && o.w === o.A)}</td>
      <td class="vs">vs</td>
      <td>${who(cat, B, kind === 'done' && o.w === o.B)}</td>
      <td><input class="pista" placeholder="Pista" data-f="m-pista" data-cat="${cat.id}" data-m="${m.id}" value="${esc(m.pista)}" ${kind === 'done' ? 'disabled' : ''}></td>
      <td class="nowrap">${kind === 'done'
        ? `<span class="score">${o.status === 'wo' ? 'W.O.' : esc(winnerScore(m) || 'Jugado')}</span>`
        : `<button class="btn sm ${kind === 'play' ? 'playing-btn' : ''}" data-act="toggle-play" data-cat="${cat.id}" data-m="${m.id}">${kind === 'play' ? '▶ En juego' : 'Llamar a pista'}</button>`}
        <button class="btn sm primary" data-act="open-match" data-cat="${cat.id}" data-m="${m.id}">${kind === 'done' ? 'Editar' : 'Resultado'}</button></td>
    </tr>`).join('');

  const consolWarn = T().categories.map(c => ({ c, n: consolNeeded(c).length })).filter(x => x.n);
  return `
    <div class="toolbar">
      <select data-f="pf-cat">${catOptions(view.pf.cat)}</select>
      <div class="seg">
        ${[['pend', `Por jugar (${counts.pend + counts.play})`], ['play', `En juego (${counts.play})`], ['done', `Jugados (${counts.done})`], ['all', 'Todos']]
          .map(([k, l]) => `<button class="${view.pf.estado === k ? 'on' : ''}" data-act="pf-estado" data-k="${k}">${l}</button>`).join('')}
      </div>
      <input type="search" data-f="pf-q" placeholder="Buscar nombre, entidad o pista…" value="${esc(view.pf.q)}">
    </div>
    ${consolWarn.length ? `<div class="alert">⚠ Faltan partidos de consolación en: ${consolWarn.map(x => `<a href="#" data-act="goto-cat" data-id="${x.c.id}">${esc(x.c.name)} (${x.n})</a>`).join(', ')}</div>` : ''}
    ${waiting ? `<p class="hint">Además hay ${waiting} partido${waiting === 1 ? '' : 's'} esperando a que se conozca el rival.</p>` : ''}
    ${rows.length ? `<div class="table-wrap"><table class="grid matches"><thead><tr><th>Categoría / ronda</th><th>${TYPES[view.tour].one} A</th><th></th><th>${TYPES[view.tour].one} B</th><th>Pista</th><th></th></tr></thead><tbody>${list}</tbody></table></div>`
      : `<p class="empty">${view.pf.estado === 'done' ? 'Todavía no hay partidos jugados.' : 'No hay partidos pendientes con los dos rivales definidos. Genera los cuadros o grupos en la pestaña de cuadros.'}</p>`}`;
}

/* ---------------------------- Diálogo resultado ---------------------------- */

function openMatch(catId, mId) {
  const cat = findCat(catId);
  const m = findMatch(cat, mId);
  const o = outcome(cat, m);
  if (o.A.k !== 'entry' || o.B.k !== 'entry') return toast('Este partido todavía no tiene los dos rivales.');
  const A = getEntry(cat, o.A.id), B = getEntry(cat, o.B.id);
  const pts = cat.puntos ? `${cat.puntos}-${Math.max(0, cat.puntos - 6)}` : '2-1';
  const sideBtn = (k, e) => `<button class="pick ${m.winner === k ? 'on' : ''}" data-k="${k}">
    <span class="nm">${cat.type === 'dobles' ? e.players.map(p => esc(p.name)).join('<br>') : esc(entryName(cat, e))}</span>
    <span class="ent">${esc(entryEntidad(cat, e))}</span></button>`;
  openModal(`
    <h2>${esc(cat.name)} · ${esc(matchCode(cat, m))}</h2>
    <p class="hint">Escribe el resultado desde el punto de vista del de la izquierda (p. ej. <code>${pts}</code>${cat.type === 'equipos' ? '' : ' o varios sets: <code>21-15 18-21 21-10</code>'}). El ganador se marca solo; también puedes pulsarlo.</p>
    <div class="picks">${sideBtn('a', A)}<span class="vs">vs</span>${sideBtn('b', B)}</div>
    <label>Resultado <input id="r-score" value="${esc(m.score)}" placeholder="${pts}" autofocus autocomplete="off"></label>
    <div class="row-form">
      <label class="inline">Pista <input id="r-pista" class="pista" value="${esc(m.pista)}"></label>
      <label class="check"><input type="checkbox" id="r-wo" ${m.wo ? 'checked' : ''}> No presentado / W.O. (no cuenta como partido jugado)</label>
    </div>
    <div class="modal-actions">
      ${m.winner ? '<button class="btn danger-o" id="r-clear">Borrar resultado</button>' : ''}
      <span class="grow"></span>
      <button class="btn" data-act="modal-close">Cancelar</button>
      <button class="btn primary" id="r-ok">Guardar</button>
    </div>`,
  el => {
    let winner = m.winner;
    const picks = el.querySelectorAll('.pick');
    const paint = () => picks.forEach(p => p.classList.toggle('on', p.dataset.k === winner));
    picks.forEach(p => { p.onclick = () => { winner = p.dataset.k; paint(); }; });
    const score = el.querySelector('#r-score');
    score.oninput = () => { const w = suggestWinner(score.value); if (w) { winner = w; paint(); } };
    score.onkeydown = e => { if (e.key === 'Enter') el.querySelector('#r-ok').click(); };
    el.querySelector('#r-ok').onclick = () => {
      if (!winner) return toast('Indica quién ha ganado (pulsa su nombre).', 'error');
      const down = m.winner && m.winner !== winner ? downstreamWithResults(cat, m) : [];
      if (down.length && !confirm(`Cambiar el ganador borrará ${down.length} resultado(s) posteriores del cuadro. ¿Seguir?`)) return;
      m.pista = el.querySelector('#r-pista').value.trim();
      setResult(cat, m, { winner, score: score.value.trim(), wo: el.querySelector('#r-wo').checked });
      closeModal(); commit();
      toast('Resultado guardado');
    };
    const clr = el.querySelector('#r-clear');
    if (clr) clr.onclick = () => {
      const down = downstreamWithResults(cat, m);
      if (!confirm(down.length ? `Se borrará este resultado y ${down.length} posterior(es) del cuadro. ¿Seguir?` : '¿Borrar el resultado de este partido?')) return;
      clearResult(cat, m); closeModal(); commit();
    };
  });
}

/* -------------------------------- Ajustes -------------------------------- */

function renderAjustes() {
  const s = state.settings;
  const info = Object.entries(TYPES).map(([k, t]) => `
    <tr><td><b>${t.label}</b></td>
      <td><input data-f="set-info" data-t="${k}" data-k="titulo" value="${esc(s.info[k].titulo)}"></td>
      <td><input data-f="set-info" data-t="${k}" data-k="lugar" value="${esc(s.info[k].lugar)}"></td>
      <td><input type="date" data-f="set-info" data-t="${k}" data-k="fecha" value="${esc(s.info[k].fecha)}"></td></tr>`).join('');
  const ents = state.entidades.map(e => `
    <tr><td><input data-f="ent" data-id="${e.id}" data-k="tipo" value="${esc(e.tipo)}" style="width:8em"></td>
      <td><input data-f="ent" data-id="${e.id}" data-k="nombre" value="${esc(e.nombre)}"></td>
      <td><input data-f="ent" data-id="${e.id}" data-k="monitor" value="${esc(e.monitor)}"></td>
      <td><button class="icon danger" data-act="ent-del" data-id="${e.id}">✕</button></td></tr>`).join('');
  return `
    <section class="card"><h3>Datos de la competición</h3>
      <div class="row-form">
        <label class="inline">Edición <input type="number" data-f="set" data-k="edicion" value="${esc(s.edicion)}" style="width:5em"></label>
        <label class="inline">Año <input type="number" data-f="set" data-k="anio" value="${esc(s.anio)}" style="width:6em"></label>
      </div>
      <p class="hint">Título que sale en cada hoja del Excel: «${esc(s.edicion)} JJDDMM - <i>título</i> ${esc(s.anio)}».</p>
      <div class="table-wrap"><table class="grid"><thead><tr><th>Torneo</th><th>Título</th><th>Lugar</th><th>Fecha</th></tr></thead><tbody>${info}</tbody></table></div>
    </section>
    <section class="card"><h3>Copia de seguridad</h3>
      <p>Los datos se guardan automáticamente <b>en este navegador</b>. Descarga una copia de vez en cuando (y siempre antes de cambiar de ordenador o borrar el historial).</p>
      <div class="row-form">
        <button class="btn primary" data-act="backup-save">⬇ Descargar copia (.json)</button>
        <label class="btn">⬆ Cargar copia… <input type="file" accept=".json,application/json" data-f="backup-load" hidden></label>
        <span class="grow"></span>
        <button class="btn" data-act="demo">Rellenar con datos de prueba</button>
        <button class="btn danger-o" data-act="reset">Borrar todo y empezar de cero</button>
      </div>
    </section>
    <section class="card"><div class="card-head"><h3>Entidades y monitores</h3><span class="grow"></span><button class="btn" data-act="ent-add">+ Añadir entidad</button></div>
      <p class="hint">Se usan para autocompletar la entidad de los jugadores y para la hoja MONITORES del Excel.</p>
      <div class="table-wrap"><table class="grid"><thead><tr><th>Tipo</th><th>Nombre</th><th>Monitor/a</th><th></th></tr></thead><tbody>${ents}</tbody></table></div>
    </section>`;
}

function loadDemo() {
  const nombres = ['Lucas', 'Hugo', 'Martín', 'Leo', 'Mateo', 'Daniel', 'Pablo', 'Álex', 'Lucía', 'Sofía', 'Martina', 'María', 'Julia', 'Paula', 'Valeria', 'Emma', 'Olivia', 'Alba', 'Irene', 'Carla'];
  const apellidos = ['García', 'Martínez', 'López', 'Sánchez', 'Pérez', 'Gómez', 'Fernández', 'Ruiz', 'Díaz', 'Moreno', 'Álvarez', 'Romero', 'Navarro', 'Torres'];
  const ents = state.entidades.slice(0, 25).map(e => e.nombre.replace(/^CEIP |^Colegio /, ''));
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const person = () => ({ name: `${rnd(nombres)} ${rnd(apellidos)}`, entidad: rnd(ents) });
  const sizes = { indi: [13, 9, 20, 11], dobles: [10, 7, 6, 5], equipos: [9, 8] };
  for (const [type, t] of Object.entries(state.tournaments)) {
    t.categories.forEach((cat, i) => {
      if (cat.entries.length) return;
      const n = sizes[type][i % sizes[type].length];
      for (let k = 0; k < n; k++) {
        const e = newEntry(type);
        if (type === 'equipos') { const en = rnd(ents); e.teamName = `${en} ${k + 1}`; e.entidad = en; e.players = [person().name, person().name, person().name]; }
        else e.players = e.players.map(person);
        if (k < 2) e.seed = k + 1;
        cat.entries.push(e);
      }
    });
  }
}

/* ------------------------------- Eventos -------------------------------- */

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const cat = el.dataset.cat ? findCat(el.dataset.cat) : null;
  if (el.tagName === 'A') e.preventDefault();
  switch (act) {
    case 'tour': view.tour = el.dataset.k; view.editSlots = false; if (view.tour !== 'ajustes') { view.jf.cat = 'all'; view.pf.cat = 'all'; } return commit();
    case 'tab': view.tab = el.dataset.k; view.editSlots = false; return commit();
    case 'selcat': view.cat[view.tour] = el.dataset.id; view.editSlots = false; return commit();
    case 'goto-cat': view.cat[view.tour] = el.dataset.id; view.tab = 'cuadros'; return commit();
    case 'modal-close': return closeModal();
    case 'export': {
      el.disabled = true; el.textContent = 'Generando…';
      try { await exportTournament(state, view.tour); toast('Excel descargado'); }
      catch (err) { console.error(err); toast('Error al exportar: ' + err.message, 'error'); }
      return render();
    }
    case 'add-entry': {
      cat.entries.push(newEntry(cat.type));
      commit();
      const inputs = document.querySelectorAll(`input[data-cat="${cat.id}"][data-f="entry"]:not([type])`);
      const tr = [...inputs].pop() && [...inputs].pop().closest('tr');
      if (tr) tr.querySelector('input').focus();
      return;
    }
    case 'del-entry': {
      const en = getEntry(cat, el.dataset.id);
      const msg = entryInUse(cat, en.id)
        ? `«${entryName(cat, en)}» ya está en el cuadro o en un grupo. Si no va a jugar es mejor marcar «Baja». ¿Eliminar igualmente?`
        : `¿Eliminar «${entryName(cat, en)}»?`;
      if (!confirm(msg)) return;
      removeEntry(cat, en.id); return commit();
    }
    case 'paste-open': return openPaste(cat.id);
    case 'swap-open': return openSwap();
    case 'cats-open': return openCats();
    case 'cat-add': { T().categories.push(newCategory(view.tour, 'NUEVA CATEGORÍA', '', '', 'ko', 21, '')); save(); return openCats(); }
    case 'cat-up': { const cs = T().categories; const i = cs.findIndex(c => c.id === el.dataset.id); [cs[i - 1], cs[i]] = [cs[i], cs[i - 1]]; save(); return openCats(); }
    case 'cat-del': {
      const c = findCat(el.dataset.id);
      if (!confirm(`¿Eliminar la categoría «${c.name}»${c.entries.length ? ` con sus ${c.entries.length} inscritos y resultados` : ''}?`)) return;
      T().categories = T().categories.filter(x => x !== c); save(); return openCats();
    }
    case 'cats-done': closeModal(); return commit();
    case 'gen-draw': generateDraw(cat, $('#avoid') ? $('#avoid').checked : true); toast('Cuadro generado'); return commit();
    case 'gen-groups': { const n = Math.max(2, parseInt($('#gsize').value, 10) || 3); generateGroups(cat, n); toast(`${cat.groups.length} grupos generados`); return commit(); }
    case 'add-group': cat.groups.push({ id: uid(), name: `Grupo ${cat.groups.length + 1}`, entryIds: [], pista: '', manualOrder: null }); return commit();
    case 'del-groups':
      if (!confirm('Se borrarán los grupos, sus resultados y el cuadro final. ¿Seguir?')) return;
      cat.groups = []; cat.matches = cat.matches.filter(m => m.phase === 'consol'); deleteBracket(cat); return commit();
    case 'gen-final': generateFinalFromGroups(cat); toast('Cuadro final generado'); return commit();
    case 'del-bracket':
      if (!confirm('Se borrará el cuadro con todos sus resultados. ¿Seguir?')) return;
      deleteBracket(cat); view.editSlots = false; return commit();
    case 'toggle-edit': view.editSlots = !view.editSlots; return commit();
    case 'open-match': return openMatch(el.dataset.cat, el.dataset.m);
    case 'toggle-play': { const m = findMatch(cat, el.dataset.m); m.playing = !m.playing; return commit(); }
    case 'pf-estado': view.pf.estado = el.dataset.k; return commit();
    case 'grp-up': {
      const g = cat.groups.find(g => g.id === el.dataset.g);
      const order = standings(cat, g).map(r => r.id);
      const i = order.indexOf(el.dataset.id);
      [order[i - 1], order[i]] = [order[i], order[i - 1]];
      g.manualOrder = order; return commit();
    }
    case 'grp-remove': {
      const g = cat.groups.find(g => g.id === el.dataset.g);
      const played = groupMatches(cat, g).some(m => (m.a === el.dataset.id || m.b === el.dataset.id) && m.winner);
      if (!confirm(played ? 'Tiene partidos jugados en el grupo; se borrarán. ¿Quitar del grupo?' : '¿Quitar del grupo?')) return;
      g.entryIds = g.entryIds.filter(x => x !== el.dataset.id); g.manualOrder = null; syncGroupMatches(cat, g); return commit();
    }
    case 'consol-auto': { const r = autoConsol(cat); toast(`${r.created} partido(s) de consolación creados${r.leftover ? ` · sin pareja: ${entryName(cat, r.leftover)}` : ''}`); return commit(); }
    case 'consol-add': {
      const a = $(`#cm-a-${cat.id}`).value, b = $(`#cm-b-${cat.id}`).value;
      if (!a || !b || a === b) return toast('Elige dos participantes distintos', 'error');
      addConsolMatch(cat, a, b); return commit();
    }
    case 'consol-del': {
      const m = findMatch(cat, el.dataset.m);
      if (m.winner && !confirm('Este partido ya tiene resultado. ¿Eliminarlo?')) return;
      cat.matches = cat.matches.filter(x => x !== m); return commit();
    }
    case 'backup-save': {
      const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
      const d = new Date();
      downloadBlob(blob, `gestor-jjddmm-copia-${d.toISOString().slice(0, 10)}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.json`);
      return;
    }
    case 'demo': if (!confirm('Se añadirán participantes inventados a las categorías que estén vacías. ¿Seguir?')) return; loadDemo(); toast('Datos de prueba cargados'); return commit();
    case 'reset':
      if (prompt('Se borrarán TODOS los datos de este navegador. Escribe BORRAR para confirmar.') !== 'BORRAR') return;
      state = defaultState(); toast('Datos borrados'); return commit();
    case 'ent-add': state.entidades.push({ id: uid(), tipo: '', nombre: '', monitor: '' }); return commit();
    case 'ent-del': state.entidades = state.entidades.filter(x => x.id !== el.dataset.id); return commit();
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  const f = el.dataset && el.dataset.f;
  if (!f) return;
  if (f === 'entry' && el.type !== 'checkbox' && el.tagName !== 'SELECT') return onEntryField(el);
  if (f === 'jf-q' || f === 'pf-q') {
    view[f.slice(0, 2)].q = el.value;
    clearTimeout(window._qT);
    window._qT = setTimeout(() => { render(); const i = document.querySelector(`[data-f="${f}"]`); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250);
    return;
  }
  if (f === 'm-pista') { const c = findCat(el.dataset.cat); findMatch(c, el.dataset.m).pista = el.value; return saveSoon(); }
  if (f === 'grp-pista') {
    const c = findCat(el.dataset.cat); const g = c.groups.find(g => g.id === el.dataset.g);
    const old = g.pista; g.pista = el.value;
    groupMatches(c, g).forEach(m => { if (!m.pista || m.pista === old) m.pista = el.value; });
    return saveSoon();
  }
  if (f === 'cat' && el.tagName === 'INPUT') { const c = findCat(el.dataset.id); c[el.dataset.k] = el.value; return saveSoon(); }
  if (f === 'set') { state.settings[el.dataset.k] = el.value; return saveSoon(); }
  if (f === 'set-info') { state.settings.info[el.dataset.t][el.dataset.k] = el.value; return saveSoon(); }
  if (f === 'ent') { const en = state.entidades.find(x => x.id === el.dataset.id); en[el.dataset.k] = el.value; return saveSoon(); }
});

document.addEventListener('change', e => {
  const el = e.target;
  const f = el.dataset && el.dataset.f;
  if (!f) return;
  if (f === 'entry' && (el.type === 'checkbox' || el.tagName === 'SELECT' || el.dataset.k === 'seed')) return onEntryField(el);
  if (f === 'entry') return save();
  if (f === 'jf-cat') { view.jf.cat = el.value; return commit(); }
  if (f === 'pf-cat') { view.pf.cat = el.value; return commit(); }
  if (f === 'qualifiers') { const c = findCat(el.dataset.cat); c.qualifiers = +el.value; return commit(); }
  if (f === 'cat' && el.tagName === 'SELECT') {
    const c = findCat(el.dataset.id);
    if ((c.bracket || c.groups.length) && !confirm('Cambiar el formato no borra lo ya generado, pero conviene rehacer el cuadro. ¿Cambiar?')) { el.value = c.format; return; }
    c.format = el.value; return save();
  }
  if (f === 'slot') {
    const c = findCat(el.dataset.cat); const i = +el.dataset.i;
    const v = el.value;
    const m = koMatch(c, 0, i >> 1);
    if (m.winner) {
      if (!confirm('Ese partido ya tiene resultado; se borrará (y los posteriores que dependan de él). ¿Seguir?')) return render();
      clearResult(c, m);
    }
    if (v === 'bye') c.bracket.slots[i] = { bye: true };
    else if (v.startsWith('e:')) {
      const id = v.slice(2);
      if (!c.groups.length) {
        const j = c.bracket.slots.findIndex((s, k) => k !== i && s && s.entry === id);
        if (j >= 0) {
          const mj = koMatch(c, 0, j >> 1);
          if (mj.winner) clearResult(c, mj);
          c.bracket.slots[j] = c.bracket.slots[i] || { bye: true }; // intercambio
          toast('Se han intercambiado las posiciones');
        }
      }
      c.bracket.slots[i] = { entry: id };
    } else { const [, g, p] = v.split(':'); c.bracket.slots[i] = { group: g, pos: +p }; }
    return commit();
  }
  if (f === 'grp-add' && el.value) {
    const c = findCat(el.dataset.cat); const g = c.groups.find(g => g.id === el.dataset.g);
    g.entryIds.push(el.value); g.manualOrder = null; syncGroupMatches(c, g); return commit();
  }
  if (f === 'backup-load' && el.files[0]) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = migrate(JSON.parse(r.result));
        if (!confirm('Se sustituirán los datos actuales por los de la copia. ¿Seguir?')) return;
        state = data; toast('Copia cargada'); commit();
      } catch (err) { toast('El archivo no es una copia válida', 'error'); }
    };
    r.readAsText(el.files[0]);
  }
  if (['set', 'set-info', 'ent', 'cat', 'm-pista', 'grp-pista'].includes(f)) save();
});

window.addEventListener('beforeunload', () => { clearTimeout(saveTimer); persist(state); });

render();
save();
