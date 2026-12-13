'use strict';
const C = window.TomoCore;
const LS_KEY = 'tomoatomo_v1', LS_BACKUP = 'tomoatomo_v1_backup';
let state = load();
let searchOrigin = '', currentId = null, deferredInstall = null;

function load() {
  for (const key of [LS_KEY, LS_BACKUP]) {
    try { const raw = localStorage.getItem(key); if (raw) { const d = JSON.parse(raw);
      const s = C.sanitizeBackup(d); if (s.valid) return { series: s.series }; } } catch (e) {}
  }
  return { series: [] };
}
function save() {
  const payload = JSON.stringify({ app: 'tomo-a-tomo', version: 1, exportedAt: new Date().toISOString(), series: state.series });
  try { const prev = localStorage.getItem(LS_KEY); if (prev) localStorage.setItem(LS_BACKUP, prev); } catch (e) {}
  localStorage.setItem(LS_KEY, payload);
}
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.add('hidden'), 2600); }
const flag = o => ({JP:'🇯🇵',KR:'🇰🇷',CN:'🇨🇳',TW:'🇨🇳'}[o] || '🌍');
const statusEs = s => ({RELEASING:'En curso',FINISHED:'Terminada',HIATUS:'En pausa',CANCELLED:'Cancelada',
  NOT_YET_RELEASED:'Sin estrenar','Publishing':'En curso','Finished':'Terminada','On Hiatus':'En pausa'}[s] || s || '');

/* ---------- Navegación ---------- */
document.querySelectorAll('.bottom button').forEach(b => b.onclick = () => show(b.dataset.view));
document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) show(g.dataset.goto); });
function show(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  $('#view-' + view).classList.remove('hidden');
  document.querySelectorAll('.bottom button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  if (view === 'summary') renderSummary();
  window.scrollTo(0, 0);
}

/* ---------- Biblioteca ---------- */
['libSearch','libFilter','libSort'].forEach(id => $('#' + id).addEventListener('input', renderLibrary));
function renderLibrary() {
  const q = $('#libSearch').value.toLowerCase(), f = $('#libFilter').value, sort = $('#libSort').value;
  let list = state.series.filter(s => {
    if (q && !s.title.toLowerCase().includes(q)) return false;
    const st = C.seriesStats(s);
    if (f === 'wishlist') return s.wishlist;
    if (['JP','KR','CN'].includes(f)) return s.origin === f || (f === 'CN' && s.origin === 'TW');
    if (f === 'incomplete') return !s.wishlist && st.pending > 0;
    if (f === 'unread') return !s.wishlist && st.unreadOwned > 0;
    if (f === 'complete') return !s.wishlist && st.complete;
    return true;
  });
  list.sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title)
    : sort === 'progress' ? C.seriesStats(b).pctOwned - C.seriesStats(a).pctOwned
    : sort === 'owned' ? C.seriesStats(b).owned - C.seriesStats(a).owned
    : b.updatedAt - a.updatedAt);
  $('#libraryEmpty').classList.toggle('hidden', state.series.length > 0);
  $('#libraryGrid').innerHTML = list.map(s => { const st = C.seriesStats(s); return `
    <button class="card" data-open="${esc(s.id)}">
      <img src="${esc(s.cover)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <div class="body"><span class="badge">${flag(s.origin)} ${C.originLabel(s.origin)}</span>
      ${s.wishlist ? '<span class="badge">⭐ Deseo</span>' : ''}
      <h3>${esc(s.title)}</h3>
      <div class="bar"><i style="width:${st.pctOwned}%"></i></div>
      <small>${st.owned}/${st.total} tomos · ${st.read} leídos</small></div>
    </button>`; }).join('');
  document.querySelectorAll('[data-open]').forEach(el => el.onclick = () => openDetail(el.dataset.open));
}

/* ---------- Catálogo: AniList → Jikan → MangaDex ---------- */
async function searchAniList(q, origin) {
  const query = `query($search:String,$country:CountryCode){Page(page:1,perPage:20){
    media(search:$search,type:MANGA,countryOfOrigin:$country,sort:SEARCH_MATCH){
      id idMal title{romaji english native} countryOfOrigin format status volumes chapters
      description(asHtml:false) coverImage{large} genres averageScore startDate{year}
      staff(perPage:3){edges{node{name{full}}}}}}}`;
  const r = await fetch('https://graphql.anilist.co', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ query, variables: { search: q, country: origin || undefined } }) });
  if (!r.ok) throw new Error('AniList ' + r.status);
  const d = await r.json();
  return (d.data?.Page?.media || []).filter(m => m.format !== 'NOVEL').map(m => ({
    source: 'anilist', sourceId: m.id, title: m.title.english || m.title.romaji,
    originalTitle: m.title.native || '', origin: m.countryOfOrigin || 'JP',
    cover: m.coverImage?.large || '', synopsis: (m.description || '').replace(/<[^>]+>/g, ''),
    status: m.status, totalVolumes: m.volumes || 0, chapters: m.chapters,
    genres: m.genres || [], score: m.averageScore ? m.averageScore / 10 : null,
    year: m.startDate?.year, authors: (m.staff?.edges || []).map(e => e.node.name.full) }));
}
async function searchJikan(q, origin) {
  const type = { JP: 'manga', KR: 'manhwa', CN: 'manhua' }[origin];
  const url = 'https://api.jikan.moe/v4/manga?limit=20&order_by=members&sort=desc&q=' + encodeURIComponent(q)
    + (type ? '&type=' + type : '');
  const r = await fetch(url); if (!r.ok) throw new Error('Jikan ' + r.status);
  const d = await r.json();
  return (d.data || []).map(m => ({
    source: 'jikan', sourceId: m.mal_id, title: m.title_english || m.title, originalTitle: m.title_japanese || '',
    origin: m.type === 'Manhwa' ? 'KR' : m.type === 'Manhua' ? 'CN' : 'JP',
    cover: m.images?.jpg?.large_image_url || '', synopsis: m.synopsis || '', status: m.status,
    totalVolumes: m.volumes || 0, chapters: m.chapters, genres: (m.genres || []).map(g => g.name),
    score: m.score, year: m.published?.prop?.from?.year, authors: (m.authors || []).map(a => a.name) }));
}
async function searchMangaDex(q, origin) {
  const lang = { JP: 'ja', KR: 'ko', CN: 'zh' }[origin];
  let url = 'https://api.mangadex.org/manga?limit=20&includes[]=cover_art&order[relevance]=desc&title=' + encodeURIComponent(q);
  if (lang) url += '&originalLanguage[]=' + lang;
  const r = await fetch(url); if (!r.ok) throw new Error('MangaDex ' + r.status);
  const d = await r.json();
  return (d.data || []).map(m => { const a = m.attributes;
    const cover = (m.relationships || []).find(x => x.type === 'cover_art');
    const titles = a.altTitles || [];
    const en = titles.find(t => t.en)?.en || a.title.en || Object.values(a.title)[0];
    return { source: 'mangadex', sourceId: m.id, title: en, originalTitle: '',
      origin: { ja: 'JP', ko: 'KR', zh: 'CN', 'zh-hk': 'CN' }[a.originalLanguage] || 'JP',
      cover: cover ? `https://uploads.mangadex.org/covers/${m.id}/${cover.attributes.fileName}.256.jpg` : '',
      synopsis: a.description?.en || a.description?.es || '', status: a.status === 'completed' ? 'FINISHED' : 'RELEASING',
      totalVolumes: parseInt(a.lastVolume) || 0, chapters: parseInt(a.lastChapter) || null,
      genres: (a.tags || []).filter(t => t.attributes.group === 'genre').map(t => t.attributes.name.en),
      score: null, year: a.year, authors: [] }; });
}
let lastResults = [];
$('#originChips').addEventListener('click', e => { const b = e.target.closest('[data-origin]'); if (!b) return;
  searchOrigin = b.dataset.origin;
  document.querySelectorAll('#originChips .chip').forEach(c => c.classList.toggle('active', c === b)); });
$('#searchForm').onsubmit = async e => { e.preventDefault();
  const q = $('#searchInput').value.trim(); if (!q) return;
  $('#searchStatus').textContent = 'Buscando…'; $('#searchResults').innerHTML = '';
  const sources = [['AniList', searchAniList], ['Jikan', searchJikan], ['MangaDex', searchMangaDex]];
  for (const [name, fn] of sources) {
    try { lastResults = await fn(q, searchOrigin);
      if (lastResults.length) { $('#searchStatus').textContent = `${lastResults.length} resultados · fuente: ${name}`; break; }
    } catch (err) { console.warn(name, err); }
  }
  if (!lastResults.length) $('#searchStatus').textContent = 'Sin resultados. Prueba otro título o añádela a mano abajo.';
  renderResults();
};
function renderResults() {
  $('#searchResults').innerHTML = lastResults.map((m, i) => {
    const owned = state.series.some(s => s.source === m.source && String(s.sourceId) === String(m.sourceId));
    return `<div class="result"><img src="${esc(m.cover)}" alt="" loading="lazy">
      <div style="flex:1"><span class="badge">${flag(m.origin)} ${C.originLabel(m.origin)}</span>
      <span class="badge">${esc(statusEs(m.status))}</span>
      ${m.totalVolumes ? `<span class="badge">${m.totalVolumes} tomos</span>` : '<span class="badge">tomos por confirmar</span>'}
      <h3>${esc(m.title)}</h3><p>${esc(m.synopsis)}</p>
      <div class="row">
        <button class="primary" data-add="${i}" ${owned ? 'disabled' : ''}>${owned ? 'Ya está en tu estantería' : 'Añadir colección'}</button>
        <button data-wish="${i}">⭐ Deseo</button>
      </div></div></div>`; }).join('');
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addSeries(lastResults[+b.dataset.add], false));
  document.querySelectorAll('[data-wish]').forEach(b => b.onclick = () => addSeries(lastResults[+b.dataset.wish], true));
}
function addSeries(data, wishlist) {
  const s = C.sanitizeSeries({ ...data, id: data.source + '-' + data.sourceId, wishlist,
    totalVolumes: data.totalVolumes || 0, volumes: [] });
  if (!s.totalVolumes) { const n = prompt(`¿Cuántos tomos tiene «${s.title}» publicados? Puedes cambiarlo luego.`, '1');
    s.totalVolumes = Math.max(0, parseInt(n) || 0); C.ensureVolumes(s); }
  state.series.unshift(s); save(); renderLibrary(); renderResults();
  toast(wishlist ? '⭐ Añadida a deseos' : '📚 Añadida a tu estantería');
  if (!wishlist) openDetail(s.id);
}
$('#manualForm').onsubmit = e => { e.preventDefault();
  const fd = new FormData(e.target);
  const s = C.sanitizeSeries({ title: fd.get('title'), origin: fd.get('origin'),
    totalVolumes: +fd.get('totalVolumes') || 0, cover: fd.get('cover'), synopsis: fd.get('synopsis'), source: 'manual' });
  state.series.unshift(s); save(); renderLibrary(); e.target.reset(); openDetail(s.id);
};

/* ---------- Ficha y tomos ---------- */
$('#detailClose').onclick = () => { $('#detail').classList.add('hidden'); currentId = null; renderLibrary(); };
function openDetail(id) { currentId = id; renderDetail(); $('#detail').classList.remove('hidden'); $('#detail').scrollTop = 0; }
function current() { return state.series.find(s => s.id === currentId); }
function renderDetail() {
  const s = current(); if (!s) return;
  const st = C.seriesStats(s), miss = C.nextMissing(s), unread = C.nextUnread(s);
  $('#detailBody').innerHTML = `<div class="detail-inner">
    <div class="detail-head"><img src="${esc(s.cover)}" alt="" onerror="this.style.visibility='hidden'">
      <div><span class="badge">${flag(s.origin)} ${C.originLabel(s.origin)}</span>
      <span class="badge">${esc(statusEs(s.status))}</span>
      ${s.year ? `<span class="badge">${s.year}</span>` : ''}${s.score ? `<span class="badge">★ ${s.score}</span>` : ''}
      <h2 style="margin:8px 0">${esc(s.title)}</h2>
      ${s.originalTitle ? `<p class="muted">${esc(s.originalTitle)}</p>` : ''}
      ${s.authors.length ? `<p class="muted">✍️ ${esc(s.authors.join(', '))}</p>` : ''}
      <p>${s.genres.map(g => `<span class="badge">${esc(g)}</span>`).join(' ')}</p>
      <div class="stars">${[1,2,3,4,5].map(n => `<button data-star="${n}" class="${s.rating >= n ? 'on' : ''}">★</button>`).join('')}</div>
      </div></div>
    <p>${esc(s.synopsis) || 'Sin sinopsis todavía.'}</p>
    <div class="bar"><i style="width:${st.pctOwned}%"></i></div>
    <p><b>${st.owned}/${st.total}</b> tomos obtenidos (${st.pctOwned}%) · <b>${st.read}</b> leídos
    ${miss ? `· te falta el <b>${miss}</b>` : ''}${unread ? `· siguiente por leer: <b>${unread}</b>` : ''}
    ${st.complete ? '· 🏆 ¡Colección completa!' : ''}</p>
    <div class="legend"><span class="badge st0">Sin marcar</span><span class="badge st1">Obtenido</span>
    <span class="badge st2">Obtenido y leído</span><span class="muted">Toca un tomo para cambiarlo</span></div>
    <div class="volumes">${s.volumes.map((v, i) =>
      `<button class="vol st${v}" data-vol="${i}">${i + 1}<small>${['—','tengo','leído'][v]}</small></button>`).join('')}</div>
    ${s.extras.length ? `<h3>Especiales y extras</h3><div class="volumes">${s.extras.map((e, i) =>
      `<button class="vol st${e.state}" data-extra="${i}" title="${esc(e.name)}">✦<small>${esc(e.name)}</small></button>`).join('')}</div>` : ''}
    <div class="rangebox">
      <label>Desde el tomo<input id="rangeFrom" type="number" min="1" value="1"></label>
      <label>Hasta el tomo<input id="rangeTo" type="number" min="1" value="${s.volumes.length}"></label>
      <label>Marcar como<select id="rangeState"><option value="1">Obtenidos</option>
        <option value="2">Obtenidos y leídos</option><option value="0">Sin marcar</option></select></label>
      <button class="primary" id="rangeApply">Aplicar rango</button>
    </div>
    <div class="row">
      <label style="flex:1">Total de tomos publicados<input id="totalInput" type="number" min="0" max="2000" value="${s.totalVolumes}"></label>
      <label style="flex:1">Precio por tomo (€)<input id="priceInput" type="number" min="0" step="0.01" value="${s.pricePerVolume || ''}"></label>
    </div>
    <div class="row" style="margin-top:10px">
      <button id="addExtra">➕ Añadir especial/extra</button>
      <button id="toggleWish">${s.wishlist ? '📚 Mover a mi estantería' : '⭐ Mover a deseos'}</button>
      <button id="deleteSeries">🗑️ Eliminar serie</button>
    </div>
    <label style="display:block;margin-top:14px">Tu nota<textarea id="noteInput" rows="3"
      placeholder="Edición, editorial, dónde lo compras…">${esc(s.note)}</textarea></label>
  </div>`;
  const touch = () => { s.updatedAt = Date.now(); save(); renderDetail(); };
  document.querySelectorAll('[data-vol]').forEach(b => b.onclick = () => {
    const i = +b.dataset.vol; s.volumes[i] = C.cycleState(s.volumes[i]);
    if (s.volumes[i] === 2) s.lastReadAt = Date.now(); touch(); });
  document.querySelectorAll('[data-extra]').forEach(b => b.onclick = () => {
    const e = s.extras[+b.dataset.extra]; e.state = C.cycleState(e.state);
    if (e.state === 2) s.lastReadAt = Date.now(); touch(); });
  document.querySelectorAll('[data-star]').forEach(b => b.onclick = () => { s.rating = +b.dataset.star; touch(); });
  $('#rangeApply').onclick = () => { C.applyRange(s, +$('#rangeFrom').value, +$('#rangeTo').value, +$('#rangeState').value);
    if (+$('#rangeState').value === 2) s.lastReadAt = Date.now(); touch(); toast('Rango aplicado'); };
  $('#totalInput').onchange = e => { s.totalVolumes = Math.max(0, parseInt(e.target.value) || 0); C.ensureVolumes(s); touch(); };
  $('#priceInput').onchange = e => { s.pricePerVolume = Math.max(0, parseFloat(e.target.value) || 0); save(); };
  $('#noteInput').onchange = e => { s.note = e.target.value; save(); };
  $('#addExtra').onclick = () => { const name = prompt('Nombre del especial (ej. «Guía oficial», «Tomo 0»)');
    if (name) { s.extras.push({ name, state: 0 }); touch(); } };
  $('#toggleWish').onclick = () => { s.wishlist = !s.wishlist; touch(); };
  $('#deleteSeries').onclick = () => { if (confirm(`¿Eliminar «${s.title}» de tu colección?`)) {
    state.series = state.series.filter(x => x.id !== s.id); save();
    $('#detail').classList.add('hidden'); renderLibrary(); toast('Serie eliminada'); } };
}

/* ---------- Resumen ---------- */
function renderSummary() {
  const s = C.summary(state.series);
  const card = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
  $('#summaryCards').innerHTML =
    card(s.series, 'series en tu estantería') + card(s.owned, 'tomos obtenidos') +
    card(s.read, 'tomos leídos') + card(s.pending, 'tomos que te faltan') +
    card(s.unreadOwned, 'en casa sin leer') + card(s.pctOwned + '%', 'de la colección') +
    card(s.completeSeries, 'series completas 🏆') + card(s.wishlist, 'en deseos ⭐') +
    (s.spent ? card(s.spent.toFixed(2) + ' €', 'invertido (estimado)') : '');
  $('#summaryOrigins').innerHTML = '<h3>Por origen</h3>' + Object.entries(s.byOrigin).map(([o, v]) =>
    `<div class="result"><div><h3>${o}</h3><p>${v.series} series · ${v.owned}/${v.total} tomos · ${v.read} leídos</p>
     <div class="bar"><i style="width:${v.total ? Math.round(v.owned / v.total * 100) : 0}%"></i></div></div></div>`).join('');
  $('#lastRead').innerHTML = s.lastRead.length ? s.lastRead.map(x =>
    `<div class="result"><img src="${esc(x.cover)}" alt=""><div><h3>${esc(x.title)}</h3>
     <p>Última lectura: ${new Date(x.at).toLocaleDateString('es-ES')}</p></div></div>`).join('')
    : '<p class="muted">Marca un tomo como leído y aparecerá aquí.</p>';
  const shop = state.series.filter(x => !x.wishlist && C.nextMissing(x))
    .map(x => ({ x, n: C.nextMissing(x) })).slice(0, 10);
  $('#shoppingList').innerHTML = shop.length ? shop.map(({ x, n }) =>
    `<div class="result"><img src="${esc(x.cover)}" alt=""><div><h3>${esc(x.title)}</h3>
     <p>Te falta el tomo <b>${n}</b></p></div></div>`).join('')
    : '<p class="muted">No te falta ningún tomo de lo que sigues. 🎉</p>';
}

/* ---------- Copia de seguridad ---------- */
$('#exportBtn').onclick = () => {
  const blob = new Blob([JSON.stringify({ app: 'tomo-a-tomo', version: 1,
    exportedAt: new Date().toISOString(), series: state.series }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'tomo-a-tomo-copia.json'; a.click(); URL.revokeObjectURL(a.href);
  $('#backupStatus').textContent = 'Copia exportada con ' + state.series.length + ' series.';
};
$('#importFile').onchange = async e => { const f = e.target.files[0]; if (!f) return;
  try { const data = JSON.parse(await f.text()); const s = C.sanitizeBackup(data);
    if (!s.valid) throw new Error('formato');
    if (!confirm(`La copia trae ${s.series.length} series. ¿Sustituir tu colección actual?`)) return;
    state.series = s.series; save(); renderLibrary(); toast('Copia importada');
  } catch (err) { toast('Ese archivo no es una copia válida'); } };

/* ---------- PWA ---------- */
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e;
  $('#installBtn').classList.remove('hidden'); });
$('#installBtn').onclick = async () => { if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; } };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

renderLibrary();
