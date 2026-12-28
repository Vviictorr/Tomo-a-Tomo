'use strict';
const C = window.TomoCore;
const LS_KEY='tomoatomo_v1', LS_BACKUP='tomoatomo_v1_backup';
const LS_SETTINGS='tomoatomo_settings_v1', LS_TRANS='tomoatomo_translations_v1', LS_EDITIONS='tomoatomo_editions_v1';
let localOwner='', pendingSeries=null, navOpenId=null;
let state=load();
localOwner=state.ownerUid||'';
if(localOwner){pendingSeries=state.series;state={series:[]};}
else state={series:state.series};
let settings=loadSettings();
let searchOrigin='', currentId=null, deferredInstall=null, lastResults=[], wantedEdition=null;
let shelfTab='all'; // pestaña de la estantería, se guarda con la navegación
let scannerStream=null,scannerTimer=null,highlightVol=null,undoComplete=null;
const icon=n=>`<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* Portadas: cadena de respaldo entre fuentes */
const COVER_PLACEHOLDER='data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" fill="#ecebff"/><rect x="38" y="52" width="124" height="196" rx="10" fill="#ff8a66"/><rect x="54" y="72" width="92" height="70" rx="6" fill="#5a54d1"/><circle cx="100" cy="107" r="20" fill="#ffffff"/><rect x="58" y="166" width="84" height="12" rx="6" fill="#5a54d1"/><rect x="70" y="190" width="60" height="10" rx="5" fill="#5a54d1"/></svg>');
function fixCoverUrl(u){
 u=String(u||'').trim(); if(!u)return'';
 // MangaBaka: la plantilla cdn.mangabaka.org/plain/w300/<b64>.jpg devuelve 404;
 // el segmento es la URL real codificada en base64.
 const m=u.match(/cdn\.mangabaka\.org\/plain\/w\d+\/([A-Za-z0-9+/=_-]+?)(?:\.[a-z]+)?$/i);
 if(m){try{let b=m[1].replace(/-/g,'+').replace(/_/g,'/');while(b.length%4)b+='=';const raw=atob(b);if(/^https?:\/\//.test(raw))return raw;}catch(e){}}
 return u.replace(/^http:\/\//,'https://');
}
function coverList(){
 const out=[];
 for(const a of arguments){const arr=Array.isArray(a)?a:[a];
  for(const u of arr){const f=fixCoverUrl(u);if(f&&!out.includes(f))out.push(f);}}
 // cdn.mangabaka.org es inalcanzable desde la red de Víctor: solo como
 // último candidato, nunca la portada de la que dependa la app.
 return out.filter(u=>!/cdn\.mangabaka\.org/.test(u))
   .concat(out.filter(u=>/cdn\.mangabaka\.org/.test(u)));
}
window.imgFallback=function(el){
 let list=[];try{list=JSON.parse(el.dataset.fallbacks||'[]');}catch(e){}
 while(list.length){const next=list.shift();if(next&&next!==el.src){el.dataset.fallbacks=JSON.stringify(list);el.src=next;return;}}
 el.onerror=null;el.src=COVER_PLACEHOLDER;
};
function imgTag(candidates,alt,attrs){
 const list=coverList(candidates);
 const first=list[0]||COVER_PLACEHOLDER;
 return `<img src="${esc(first)}" data-fallbacks="${esc(JSON.stringify(list.slice(1)))}" alt="${esc(alt||'')}" loading="lazy" referrerpolicy="no-referrer" onerror="imgFallback(this)"${attrs?' '+attrs:''}>`;
}
const seriesCovers=s=>coverList(s.cover,s.coverCandidates);
function editionPlaceholder(title,editionName){
 const t=esc(String(title||'').slice(0,26)),e=esc(String(editionName||'Edición').slice(0,30));
 return 'data:image/svg+xml;utf8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" fill="#ecebff"/><rect x="34" y="44" width="132" height="212" rx="10" fill="#ffffff"/><rect x="50" y="66" width="100" height="86" rx="6" fill="#5a54d1"/><circle cx="100" cy="109" r="22" fill="#ffffff"/><text x="100" y="182" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#5a54d1">${t}</text><text x="100" y="208" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#5a54d1">${e}</text></svg>`);
}
// Portada de la EDICIÓN elegida: nunca la genérica japonesa en una edición
// especial. Si aún no hay portada exacta localizada, placeholder con el
// nombre de la edición mientras la reparación automática la busca.
function displayCovers(s){
 // Portada de la colección: la exacta del tomo 1 de ESTA edición o
 // ficha con el nombre de la edición. Nunca la genérica ni la de otra
 // edición (v2.13: la normal de One Piece enseñaba la del 3 en 1).
 if(s.source==='manual')return seriesCovers(s);
 const exact=coverList(s.volumeCoverKind?.[1]==='edition'?
  (s.volumeCoverCandidates?.[1]||s.volumeCovers?.[1]):'');
 if(exact.length)return exact;
 // Sin la del tomo 1, la exacta más baja de ESTA edición antes que
 // ficha (v2.15: Boruto solo tenía la del 4 y la colección salía sin
 // portada). En la rejilla cada tomo sigue con la suya o su ficha.
 const nums=Object.keys(s.volumeCoverKind||{}).map(Number)
  .filter(n=>s.volumeCoverKind[n]==='edition').sort((a,b)=>a-b);
 if(nums.length)return coverList(s.volumeCoverCandidates?.[nums[0]]||s.volumeCovers?.[nums[0]]);
 return [editionPlaceholder(s.title,s.editionName)];
}
function volumePlaceholder(title,editionName,n){
 const t=esc(String(title||'').slice(0,26)),e=esc(String(editionName||'').slice(0,30));
 return 'data:image/svg+xml;utf8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" fill="#ecebff"/><rect x="34" y="44" width="132" height="212" rx="10" fill="#ffffff"/><text x="100" y="150" text-anchor="middle" font-family="sans-serif" font-size="64" font-weight="800" fill="#5a54d1">${n}</text><text x="100" y="196" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#5a54d1">${t}</text><text x="100" y="220" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#5a54d1">${e}</text></svg>`);
}
// Portada de un tomo: solo la exacta de su edición y número. Si no se
// localizó, ficha numerada; nunca la genérica ni la de otra edición
// disfrazada (Víctor: «portadas de todo menos de lo que tiene que ser»).
function volumeCandidates(s,n){
 const kind=s.volumeCoverKind?.[n];
 if(kind==='edition')return coverList(s.volumeCoverCandidates?.[n],s.volumeCovers?.[n]);
 if(kind)return[volumePlaceholder(s.title,s.editionName,n)];
 return coverList(s.volumeCoverCandidates?.[n],s.volumeCovers?.[n],
   volumePlaceholder(s.title,s.editionName,n));
}

/* Dueño de la colección guardada en ESTE dispositivo: '' = invitado
 * (sin cuenta) o el uid de la cuenta a la que pertenece. v2.18, como
 * pidió Víctor: el progreso de una cuenta solo se ve con esa cuenta
 * iniciada. Al cerrar sesión se sube todo a la nube y se limpia la
 * copia local; sin sesión la estantería sale vacía (o con lo que el
 * invitado añada por su cuenta, que se fusiona al entrar). */
function load(){for(const k of[LS_KEY,LS_BACKUP]){try{const r=localStorage.getItem(k);if(r){const raw=JSON.parse(r);const s=C.sanitizeBackup(raw);if(s.valid){s.series.forEach(x=>{x.cover=fixCoverUrl(x.cover);x.coverCandidates=coverList(x.coverCandidates,x.cover);x.editionCover=fixCoverUrl(x.editionCover);x.editionCoverCandidates=coverList(x.editionCoverCandidates,x.editionCover);if(x.volumeCovers)for(const k in x.volumeCovers)x.volumeCovers[k]=fixCoverUrl(x.volumeCovers[k]);if(x.volumeCoverCandidates)for(const k in x.volumeCoverCandidates)x.volumeCoverCandidates[k]=coverList(x.volumeCoverCandidates[k]);});return{series:s.series,ownerUid:String(raw.ownerUid||'')};}}}catch(e){}}return{series:[],ownerUid:''};}
function save(){
 // Mientras se confirma si la cuenta sigue iniciada, la copia local
 // de esa cuenta está apartada: no se pisa ni se sube una colección
 // a medias. Lo que se añada en ese rato se fusiona al confirmar.
 if(pendingSeries)return;
 const p=JSON.stringify({app:'tomo-a-tomo',version:2,exportedAt:new Date().toISOString(),ownerUid:localOwner,series:state.series});
 try{const prev=localStorage.getItem(LS_KEY);if(prev)localStorage.setItem(LS_BACKUP,prev);}catch(e){}
 try{localStorage.setItem(LS_KEY,p);}
 catch(e){ // almacenamiento lleno: sacrificar cachés (se regeneran) y reintentar
  [LS_SEARCH,LS_BOOKS,LS_EDITIONS,LS_TRANS,LS_TRENDING].forEach(k=>{try{localStorage.removeItem(k);}catch(_){}});
  try{localStorage.setItem(LS_KEY,p);}
  catch(_){try{localStorage.removeItem(LS_BACKUP);localStorage.setItem(LS_KEY,p);}
   catch(__){toast('No se pudo guardar: almacenamiento del navegador lleno. Exporta una copia en Ajustes.');}}}
 if(window.TomoCloud)TomoCloud.push(state.series);}
// Limpia la colección del dispositivo tras cerrar sesión (la nube ya
// quedó al día, o Víctor aceptó cerrar de todos modos). Deja una
// estantería de invitado vacía y sin respaldo de la cuenta anterior.
function clearLocalCollection(){
 pendingSeries=null;state.series=[];localOwner='';
 if(currentId||!$('#detail').classList.contains('hidden'))closeDetail();
 currentId=null;navOpenId=null;
 try{localStorage.removeItem(LS_KEY);localStorage.removeItem(LS_BACKUP);
  localStorage.setItem(LS_KEY,JSON.stringify({app:'tomo-a-tomo',version:2,
   exportedAt:new Date().toISOString(),ownerUid:'',series:[]}));
  localStorage.removeItem(LS_BACKUP);}catch(e){}
 settings.authDismissed=false;saveSettings();
 renderLibrary();
 if(!$('#view-summary').classList.contains('hidden'))renderSummary();
 if(!$('#view-missing').classList.contains('hidden'))renderMissing();
}
function loadSettings(){try{return Object.assign({contentLang:'es',askedLang:false,googleKey:''},JSON.parse(localStorage.getItem(LS_SETTINGS)||'{}'));}catch(e){return{contentLang:'es',askedLang:false,googleKey:''};}}
function saveSettings(){try{localStorage.setItem(LS_SETTINGS,JSON.stringify(settings));}catch(e){}}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.add('hidden'),2800);}
const originBadge=o=>`<span class="badge">${C.originLabel(o)} · ${esc(o||'JP')}</span>`;
const statusEs=s=>({RELEASING:'En curso',FINISHED:'Terminada',HIATUS:'En pausa',CANCELLED:'Cancelada',NOT_YET_RELEASED:'Sin estrenar',releasing:'En curso',completed:'Terminada',hiatus:'En pausa',cancelled:'Cancelada','Publishing':'En curso','Finished':'Terminada','On Hiatus':'En pausa',current:'En curso',finished:'Terminada'}[s]||s||'');
async function fetchJson(url,opts={},timeout=9000){const ctl=new AbortController();const h=setTimeout(()=>ctl.abort(),timeout);
 const ext=opts._signal;delete opts._signal;
 const onAbort=()=>ctl.abort();
 if(ext){if(ext.aborted)ctl.abort();else ext.addEventListener('abort',onAbort,{once:true});}
 try{const r=await fetch(url,{...opts,signal:ctl.signal});
  if(!r.ok){const e=new Error(r.status);e.status=r.status;
   e.retryAfter=Number(r.headers.get('retry-after'))||0;throw e;}
  return await r.json();}
 finally{clearTimeout(h);if(ext)ext.removeEventListener('abort',onAbort);}}

/* ---------- Idioma del contenido (sinopsis; títulos nunca) ---------- */
function transCache(){try{return JSON.parse(localStorage.getItem(LS_TRANS)||'{}');}catch(e){return{};}}
async function translateSynopsis(text){
 const lang=settings.contentLang||'es';
 if(!text||lang==='en')return{text,translated:false};
 const key=lang+':'+C.hashText(text);const cache=transCache();
 if(cache[key])return{text:cache[key],translated:true,cached:true};
 try{
  const chunks=C.chunkText(text,450);let out=[];
  for(const ch of chunks){
   const d=await fetchJson('https://api.mymemory.translated.net/get?q='+encodeURIComponent(ch)+'&langpair=en|'+encodeURIComponent(lang),{},12000);
   const t=d?.responseData?.translatedText||'';
   if(!t||/MYMEMORY WARNING|QUOTA|INVALID/i.test(t)||Number(d.responseStatus)>=400)throw new Error('quota');
   out.push(t);
  }
  const joined=out.join(' ');cache[key]=joined;
  const keys=Object.keys(cache);if(keys.length>120)delete cache[keys[0]];
  try{localStorage.setItem(LS_TRANS,JSON.stringify(cache));}catch(e){}
  return{text:joined,translated:true};
 }catch(e){return{text,translated:false,failed:true};}
}
async function synopsisHtml(text,id){
 if(!text)return '<p>Sin sinopsis todavía.</p>';
 const lang=settings.contentLang||'es';
 if(lang==='en')return `<p>${esc(text)}</p>`;
 return `<p id="${id}">${esc(text)}</p><p class="muted" id="${id}-note">Traduciendo sinopsis…</p>
 <details class="original"><summary>Ver sinopsis original</summary><p>${esc(text)}</p></details>`;
}
async function fillSynopsis(text,id){
 if(!text||(settings.contentLang||'es')==='en')return;
 const r=await translateSynopsis(text);const el=document.getElementById(id),note=document.getElementById(id+'-note');
 if(!el)return;
 if(r.translated){el.textContent=r.text;if(note)note.textContent='Sinopsis traducida automáticamente.';}
 else if(note)note.textContent='No se pudo traducir ahora (límite gratuito); se muestra el original.';
}
function askLanguage(){
 if(settings.askedLang)return;
 openModal(`<h2>${icon('globe')} Idioma de las sinopsis</h2>
 <p>La interfaz es en español y los títulos de las series nunca se traducen. Solo se traduce la sinopsis, y puedes cambiarlo luego en Ajustes.</p>
 <div class="langopts">
 <button data-lang="es"><b>Español</b></button>
 <button data-lang="ca"><b>Català</b></button>
 <button data-lang="en"><b>English</b> — original, sin traducir</button>
 <button data-lang="pt"><b>Português</b></button></div>`);
 document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{settings.contentLang=b.dataset.lang;settings.askedLang=true;saveSettings();syncSettings();closeModal();toast('Idioma guardado');});
}

/* ---------- Modal genérico ---------- */
// Capas con historial: el botón atrás del móvil cierra primero el modal y
// luego la ficha, en vez de salir de la app. Escape hace lo mismo.
let overlayEntries=0,suppressPop=0;
function overlayOpened(){overlayEntries++;try{history.pushState({tomoOverlay:overlayEntries},'');}catch(e){}}
function overlayClosedByUi(){if(overlayEntries>0){overlayEntries--;suppressPop++;try{history.back();}catch(e){suppressPop--;}}}
function openModal(html){const wasHidden=$('#modal').classList.contains('hidden');
 $('#modalBody').innerHTML=html;$('#modal').classList.remove('hidden');if(wasHidden)overlayOpened();}
let editionSeq=0;
function closeModal(){stopScanner();const wasOpen=!$('#modal').classList.contains('hidden');
 editionSeq++;$('#modal').classList.add('hidden');if(wasOpen)overlayClosedByUi();}
function closeDetail(){highlightVol=null;undoComplete=null;const wasOpen=!$('#detail').classList.contains('hidden');
 $('#detail').classList.add('hidden');currentId=null;saveNav();renderLibrary();
 if(wasOpen)overlayClosedByUi();}
window.addEventListener('popstate',()=>{
 if(suppressPop>0){suppressPop--;return;}
 if(overlayEntries>0)overlayEntries--;
 if(!$('#modal').classList.contains('hidden')){stopScanner();editionSeq++;$('#modal').classList.add('hidden');}
 else if(!$('#detail').classList.contains('hidden')){
  $('#detail').classList.add('hidden');currentId=null;saveNav();renderLibrary();}});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;
 if(!$('#modal').classList.contains('hidden'))closeModal();
 else if(!$('#detail').classList.contains('hidden'))closeDetail();});
$('#modalClose').onclick=closeModal;
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal();});

/* ---------- Navegación ---------- */
document.querySelectorAll('.bottom button').forEach(b=>b.onclick=()=>show(b.dataset.view));
document.addEventListener('click',e=>{const g=e.target.closest('[data-goto]');if(g)show(g.dataset.goto);});
const LS_NAV='tomoatomo_nav_v1';
function saveNav(){try{localStorage.setItem(LS_NAV,JSON.stringify(
 {view:document.querySelector('.bottom button.active')?.dataset.view||'library',openId:currentId,shelfTab}));}catch(e){}}
function show(view){document.querySelectorAll('.view').forEach(v=>v.classList.add('hidden'));
 $('#view-'+view).classList.remove('hidden');
 document.querySelectorAll('.bottom button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 if(view==='summary')renderSummary();
 if(view==='missing')renderMissing();
 if(view==='search'&&!$('#trendingBox').innerHTML)loadTrending();
 window.scrollTo(0,0);saveNav();}

/* ---------- Biblioteca ---------- */
['libSearch','libFilter','libSort'].forEach(id=>$('#'+id).addEventListener('input',renderLibrary));
// Pestañas de la estantería como en BingeTracker (v2.21), con las
// definiciones de Víctor (v2.22, ajustes v2.23): son filtros y pueden
// solaparse, salvo En proceso y Terminadas. En proceso = algún tomo
// obtenido y no todos; Terminadas = todos obtenidos (sin importar si
// están leídos); Sin empezar = ningún tomo obtenido; Leyendo = alguno
// leído sin terminar de leer; Leído = todos leídos. Sin empezar va
// arriba y Todos abajo (v2.23), pero el seleccionado por defecto sigue
// siendo Todos (shelfTab arranca en 'all' y solo lo cambia la pestaña
// guardada de la navegación).
// La clasificación se deriva de los marcados (shelfCategories en
// core.js), sin campos nuevos. La lista de deseos ya no existe en la
// interfaz (Sin empezar cumple esa función); el campo wishlist de los
// datos guardados se conserva intacto y esas series se ven como las
// demás. La pestaña elegida se conserva al recargar y al volver de una
// ficha (va en la navegación guardada).
const SHELF_TABS=[
 {key:'not-started',title:'Sin empezar',badge:'SIN EMPEZAR',empty:'Nada sin empezar: de todo lo de tu estantería tienes algún tomo.'},
 {key:'started',title:'En proceso',badge:'EN PROCESO',empty:'Ninguna colección en proceso: marca un tomo como obtenido y aparecerá aquí.'},
 {key:'finished',title:'Terminadas',badge:'TERMINADA',empty:'Aún no tienes ninguna colección completa.'},
 {key:'all',title:'Todos',empty:'Tu estantería está vacía.'},
 {key:'reading',title:'Leyendo',badge:'LEYENDO',empty:'No estás leyendo ninguna serie ahora mismo.'},
 {key:'read',title:'Leído',badge:'LEÍDO',empty:'Aún no te has terminado de leer ninguna serie.'}];
const shelfBadge=key=>(SHELF_TABS.find(t=>t.key===key)||{}).badge||'';
// En Todos la insignia es la categoría más avanzada de la serie.
const BADGE_PRIORITY=['read','finished','reading','started','not-started'];
function libraryCard(s,cats){const st=C.seriesStats(s);
 const section=shelfTab!=='all'&&cats.includes(shelfTab)?shelfTab
  :(BADGE_PRIORITY.find(k=>cats.includes(k))||'');
 const badge=shelfBadge(section);return `
  <button class="card" data-open="${esc(s.id)}"><span class="card-cover">${imgTag(displayCovers(s),"")}
  ${badge?`<span class="status-badge st-${section}">${badge}</span>`:''}</span>
  <div class="body">${originBadge(s.origin)}
  <h3>${esc(s.title)}</h3>${s.editionName?`<div class="edition">${esc(s.editionName)}</div>`:''}
  <div class="bar"><i style="width:${st.pctOwned}%"></i></div>
  <small>${s.totalVolumes?st.owned+'/'+st.total+' tomos · '+st.read+' leídos'+(st.complete?' · completa':''):'Tomos por confirmar en las fuentes · '+st.read+' leídos'}</small></div></button>`;}
function renderLibrary(){
 const q=$('#libSearch').value.toLowerCase(),f=$('#libFilter').value,sort=$('#libSort').value;
 // Categorías de cada serie antes de seriesStats/nextUnread:
 // ensureVolumes puede inflar un total desconocido hasta el tomo marcado
 // más alto y una serie con total por confirmar parecería terminada.
 const catsOf=new Map(state.series.map(s=>[s.id,C.shelfCategories(s)]));
 const cont=state.series.filter(s=>C.nextUnread(s)).slice(0,8);
 $('#continueBox').innerHTML=cont.length?`<h3>${icon('book')} Continuar leyendo</h3><div class="continue">`+
  cont.map(s=>`<button class="cont" data-open="${esc(s.id)}">${imgTag(volumeCandidates(s,C.nextUnread(s)),"")}
  <span><b>${esc(s.title)}</b><br><small>Siguiente: tomo ${C.nextUnread(s)}${s.editionName?' · '+esc(s.editionName):''}</small></span></button>`).join('')+'</div>':'';
 // Buscador, filtro y orden se aplican dentro de la pestaña elegida; los
 // contadores de las pestañas cuentan lo que coincide con la búsqueda y
 // el filtro, para ver de un vistazo dónde está cada resultado.
 let list=state.series.filter(s=>{if(q&&!s.title.toLowerCase().includes(q))return false;const st=C.seriesStats(s);
  if(['JP','KR','CN'].includes(f))return s.origin===f||(f==='CN'&&s.origin==='TW');
  if(f==='incomplete')return st.pending>0;
  if(f==='unread')return st.unreadOwned>0;
  if(f==='complete')return st.complete;return true;});
 list.sort((a,b)=>sort==='title'?a.title.localeCompare(b.title):sort==='progress'?C.seriesStats(b).pctOwned-C.seriesStats(a).pctOwned:sort==='owned'?C.seriesStats(b).owned-C.seriesStats(a).owned:b.updatedAt-a.updatedAt);
 const counts={all:list.length};
 for(const s of list)for(const k of catsOf.get(s.id))counts[k]=(counts[k]||0)+1;
 const tabsBox=$('#shelfTabs');
 tabsBox.innerHTML=SHELF_TABS.map(t=>`<button type="button" role="tab" data-shelf-tab="${t.key}"
   aria-selected="${shelfTab===t.key}" aria-label="${t.title}, ${counts[t.key]||0} series" class="shelf-tab${shelfTab===t.key?' active':''}">${t.title}<span class="shelf-tab-count">${counts[t.key]||0}</span></button>`).join('');
 document.querySelectorAll('[data-shelf-tab]').forEach(b=>b.onclick=()=>{
  shelfTab=b.dataset.shelfTab;saveNav();renderLibrary();
  const act=document.querySelector('[data-shelf-tab].active');
  if(act)act.focus({preventScroll:true});});
 const visible=shelfTab==='all'?list:list.filter(s=>catsOf.get(s.id).includes(shelfTab));
 $('#libraryEmpty').classList.toggle('hidden',state.series.length>0);
 const searching=!!q||f!=='all';
 $('#libraryGrid').innerHTML=!state.series.length?'':(visible.length
  ?`<p class="shelf-count">${visible.length} serie${visible.length===1?'':'s'}</p>
    <div class="grid">${visible.map(s=>libraryCard(s,catsOf.get(s.id))).join('')}</div>`
  :`<p class="muted">${searching?'Ninguna serie coincide con la búsqueda o el filtro en este apartado.'
    :(SHELF_TABS.find(t=>t.key===shelfTab)||{}).empty||''}</p>`);
 document.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>openDetail(el.dataset.open));
}

/* ---------- Fuentes de catálogo ---------- */
const bakaCovers=c=>coverList(c?.x250?.x1||c?.x250,c?.x350,c?.x250?.x2,c?.x150?.x1||c?.x150,c?.raw?.url||c?.raw);
async function searchMangaBaka(q,signal){
 // v2: ~21 KB frente a ~300 KB de v1 (tags/relationships enormes). Con v1
 // la respuesta no llegaba en el navegador de Víctor (timeout/rate-limit:
 // búsqueda 30/min, ráfaga 5) y el selector salía solo con libros.
 const d=await fetchJson('https://api.mangabaka.org/v2/series/search?q='+encodeURIComponent(q)+'&limit=10',{_signal:signal},3500);
 return (d.data||[]).filter(m=>['manga','manhwa','manhua'].includes(m.type)).map(m=>{
  const titles=m.titles||[];
  const pick=langs=>{for(const l of langs){const t=titles.find(x=>x.language===l&&x.is_primary)||titles.find(x=>x.language===l);if(t)return t.title;}return '';};
  return {
  source:'mangabaka',sourceId:m.id,title:m.title||pick(['en','es','ja-Latn'])||pick(titles.map(t=>t.language)),
  originalTitle:m.native_title||pick(['ja','ko','zh']),
  origin:m.type==='manhwa'?'KR':m.type==='manhua'?'CN':'JP',
  cover:bakaCovers(m.cover)[0]||'',coverCandidates:bakaCovers(m.cover),
  synopsis:(m.description||'').replace(/<[^>]+>/g,''),status:m.status,
  totalVolumes:parseInt(m.final_volume)||0,chapters:parseInt(m.total_chapters)||null,
  genres:(m.genres||[]).map(g=>typeof g==='string'?g:g.name).filter(Boolean),
  score:m.rating?Math.round(m.rating)/10:null,year:m.year||(m.published?.start_date?Number(String(m.published.start_date).slice(0,4)):null),
  authors:[...new Set([...(m.authors||[]),...(m.artists||[])].map(a=>typeof a==='string'?a:a.name).filter(Boolean))].slice(0,4),
  publishers:m.publishers||[]};});
}
async function matchMangaBaka(q){
 const d=await fetchJson('https://api.mangabaka.org/v2/series/match?q='+encodeURIComponent(q),{},3500);
 const list=(d.data||[]).filter(m=>['manga','manhwa','manhua'].includes(m.type));
 if(!list.length)return[];
 // reutiliza el mapeo de search sobre la respuesta ya descargada
 const keep=window.__bakaMatch;window.__bakaMatch=list;
 const mapped=list.map(m=>{const titles=m.titles||[];
  const pick=langs=>{for(const l of langs){const t=titles.find(x=>x.language===l&&x.is_primary)||titles.find(x=>x.language===l);if(t)return t.title;}return '';};
  return{source:'mangabaka',sourceId:m.id,title:m.title||pick(['en','es','ja-Latn']),
   origin:m.type==='manhwa'?'KR':m.type==='manhua'?'CN':'JP',
   cover:bakaCovers(m.cover)[0]||'',coverCandidates:bakaCovers(m.cover),
   synopsis:(m.description||'').replace(/<[^>]+>/g,''),status:m.status,
   totalVolumes:parseInt(m.final_volume)||0,publishers:m.publishers||[]};});
 window.__bakaMatch=keep;return mapped;
}
async function searchAniList(q,origin,signal){
 const query=`query($search:String,$country:CountryCode){Page(page:1,perPage:15){media(search:$search,type:MANGA,countryOfOrigin:$country,sort:SEARCH_MATCH){id title{romaji english native} countryOfOrigin format status volumes chapters description(asHtml:false) coverImage{large} genres averageScore startDate{year} staff(perPage:3){edges{node{name{full}}}}}}}`;
 const d=await fetchJson('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables:{search:q,country:origin||undefined}}),_signal:signal},4000);
 return (d.data?.Page?.media||[]).filter(m=>m.format!=='NOVEL').map(m=>({source:'anilist',sourceId:m.id,
  title:m.title.english||m.title.romaji,originalTitle:m.title.native||'',origin:m.countryOfOrigin||'JP',
  cover:m.coverImage?.large||'',synopsis:(m.description||'').replace(/<[^>]+>/g,''),status:m.status,
  totalVolumes:m.volumes||0,chapters:m.chapters,genres:m.genres||[],score:m.averageScore?m.averageScore/10:null,
  year:m.startDate?.year,authors:(m.staff?.edges||[]).map(e=>e.node.name.full)}));
}
async function searchJikan(q,origin,signal){
 const type={JP:'manga',KR:'manhwa',CN:'manhua'}[origin];
 let d;try{d=await fetchJson('https://api.tenrai.org/v1/manga?limit=15&order_by=members&sort=desc&q='+encodeURIComponent(q)+(type?'&type='+type:''),{_signal:signal},4000);}
 catch(e){d=await fetchJson('https://api.jikan.moe/v4/manga?limit=15&order_by=members&sort=desc&q='+encodeURIComponent(q)+(type?'&type='+type:''),{_signal:signal},5000);}
 return (d.data||[]).map(m=>({source:'jikan',sourceId:m.mal_id,title:m.title_english||m.title,originalTitle:m.title_japanese||'',
  origin:m.type==='Manhwa'?'KR':m.type==='Manhua'?'CN':'JP',cover:m.images?.jpg?.large_image_url||'',
  synopsis:m.synopsis||'',status:m.status,totalVolumes:m.volumes||0,chapters:m.chapters,
  genres:(m.genres||[]).map(g=>g.name),score:m.score,year:m.published?.prop?.from?.year,authors:(m.authors||[]).map(a=>a.name)}));
}
async function searchMangaDex(q,origin,signal){
 const lang={JP:'ja',KR:'ko',CN:'zh'}[origin];
 let url='https://api.mangadex.org/manga?limit=15&includes[]=cover_art&includes[]=author&order[relevance]=desc&title='+encodeURIComponent(q);
 if(lang)url+='&originalLanguage[]='+lang;
 const d=await fetchJson(url,{_signal:signal},4000);
 return (d.data||[]).map(m=>{const a=m.attributes;const cover=(m.relationships||[]).find(x=>x.type==='cover_art');
  const en=(a.altTitles||[]).find(t=>t.en)?.en||a.title.en||Object.values(a.title)[0];
  return{source:'mangadex',sourceId:m.id,title:en,originalTitle:'',origin:{ja:'JP',ko:'KR',zh:'CN','zh-hk':'CN'}[a.originalLanguage]||'JP',
  cover:cover?`https://uploads.mangadex.org/covers/${m.id}/${cover.attributes.fileName}.256.jpg`:'',
  synopsis:a.description?.en||a.description?.es||'',status:a.status==='completed'?'FINISHED':'RELEASING',
  totalVolumes:parseInt(a.lastVolume)||0,chapters:parseInt(a.lastChapter)||null,
  genres:(a.tags||[]).filter(t=>t.attributes.group==='genre').map(t=>t.attributes.name.en),score:null,year:a.year,
  authors:(m.relationships||[]).filter(x=>x.type==='author').map(x=>x.attributes?.name).filter(Boolean)};});
}
async function searchKitsu(q,signal){
 const d=await fetchJson('https://kitsu.io/api/edge/manga?filter[text]='+encodeURIComponent(q)+'&page[limit]=10',
  {headers:{'Accept':'application/vnd.api+json'},_signal:signal},4000);
 return (d.data||[]).map(m=>{const a=m.attributes;return{source:'kitsu',sourceId:m.id,
  title:a.canonicalTitle||a.titles?.en||a.titles?.en_jp,originalTitle:a.titles?.ja_jp||'',
  origin:a.mangaType==='manhwa'?'KR':a.mangaType==='manhua'?'CN':'JP',
  cover:a.posterImage?.medium||a.posterImage?.small||'',synopsis:a.synopsis||'',status:a.status,
  totalVolumes:a.volumeCount||0,chapters:a.chapterCount,genres:[],score:a.averageRating?Number(a.averageRating)/10:null,
  year:a.startDate?Number(String(a.startDate).slice(0,4)):null,authors:[]};});
}
async function searchOpenLibraryBooks(q,limit,extra){
 const fields='key,title,subtitle,publisher,first_publish_year,cover_i,isbn,language,author_name,number_of_pages_median';
 const d=await fetchJson('https://openlibrary.org/search.json?limit='+(limit||100)+'&fields='+fields+(extra||'')+'&q='+encodeURIComponent(q),{},8000);
 return (d.docs||[]).map(doc=>({source:'openlibrary',title:doc.title,subtitle:doc.subtitle||'',
  publisher:(doc.publisher||[])[0]||'',publishers:doc.publisher||[],year:doc.first_publish_year,
  cover:doc.cover_i?`https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`:'',
  coverCandidates:doc.cover_i?[`https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`]:[],
  coverId:doc.cover_i||null,
  isbn:(doc.isbn||[]).find(x=>String(x).length===13)||(doc.isbn||[])[0]||'',
  isbns:doc.isbn||[],pages:doc.number_of_pages_median||0,
  languages:doc.language||[],authors:doc.author_name||[],key:doc.key}));
}
async function searchGoogleBooks(q){
 if(!settings.googleKey)return[];
 const d=await fetchJson('https://www.googleapis.com/books/v1/volumes?maxResults=40&printType=books&q='+
  encodeURIComponent(q)+'&key='+encodeURIComponent(settings.googleKey));
 return (d.items||[]).map(it=>{const v=it.volumeInfo||{};return{source:'googlebooks',title:v.title||'',subtitle:v.subtitle||'',
  publisher:v.publisher||'',publishers:v.publisher?[v.publisher]:[],year:v.publishedDate?Number(String(v.publishedDate).slice(0,4)):null,
  cover:(v.imageLinks?.thumbnail||'').replace(/^http:/,'https:'),
  isbn:(v.industryIdentifiers||[]).find(x=>x.type==='ISBN_13')?.identifier||(v.industryIdentifiers||[])[0]?.identifier||'',
  languages:v.language?[v.language]:[],authors:v.authors||[],synopsis:v.description||''};});
}
function mergeResults(groups){
 const map=new Map();
 for(const list of groups)for(const m of list){
  if(!m.title)continue;
  // «Fairy Tail+» no es «Fairy Tail»: normalizeTitle se come el + y la
  // serie exacta desaparecía pisada por el spin-off (v2.14).
  const k=C.normalizeTitle(m.title)+(/\+/.test(m.title)?'+':'')+'|'+(m.origin||'JP');
  const prev=map.get(k);
  if(!prev){map.set(k,{...m,coverCandidates:coverList(m.coverCandidates,m.cover),sources:[m.source],sourceIds:{[m.source]:m.sourceId}});continue;}
  prev.sources.push(m.source);prev.sourceIds[m.source]=m.sourceId;
  if(m._localExact)prev._localExact=true;
  if(m._shelfId&&!prev._shelfId)prev._shelfId=m._shelfId;
  if(!/[a-záéíóúñ]/.test(prev.title)&&/[a-záéíóúñ]/.test(m.title))prev.title=m.title;
  prev.coverCandidates=coverList(prev.coverCandidates,m.coverCandidates,m.cover);if(!prev.cover&&m.cover)prev.cover=m.cover;
  if((m.synopsis||'').length>(prev.synopsis||'').length)prev.synopsis=m.synopsis;
  if(!prev.totalVolumes&&m.totalVolumes)prev.totalVolumes=m.totalVolumes;
  if((m.publishers?.length||0)>(prev.publishers?.length||0))prev.publishers=m.publishers;
  if(!prev.score&&m.score)prev.score=m.score;
  if(!prev.authors?.length&&m.authors?.length)prev.authors=m.authors;
  if(!prev.genres?.length&&m.genres?.length)prev.genres=m.genres;
  // Título original y autores: llaves para encontrar la obra en catálogos
  // de libros cuando se registra bajo el título japonés (v2.15).
  if(!prev.originalTitle&&m.originalTitle)prev.originalTitle=m.originalTitle;
  if(m.originalTitle&&/[a-z]/i.test(m.originalTitle)&&!/[a-z]/i.test(prev.originalTitle||''))
   prev.originalTitle=m.originalTitle;
 }
 return [...map.values()];
}
let searchSeq=0,searchTimer=null,searchAbort=null;
const searchCache=new Map(); // consulta -> {at,groups}
const LS_SEARCH='tomoatomo_search_v1';
try{const saved=JSON.parse(localStorage.getItem(LS_SEARCH)||'{}');
 for(const k in saved)if(Date.now()-saved[k].at<24*3600*1000)searchCache.set(k,saved[k]);}catch(e){}
function persistSearchCache(){try{const out={};let n=0;
 for(const[k,v]of[...searchCache].reverse()){if(n++>=10)break;out[k]=v;}
 localStorage.setItem(LS_SEARCH,JSON.stringify(out));}catch(e){}}
const SOURCE_NAMES={local:'índice local',shelf:'tu estantería',mangabaka:'MangaBaka',
 anilist:'AniList',jikan:'Jikan',kitsu:'Kitsu',mangadex:'MangaDex',openlibrary:'Open Library'};
// Búsqueda v3.0: primero lo local (tu estantería + índice empaquetado en
// la web, coincidencia exacta de título), que sale al instante y sin
// depender de ningún dominio externo. Las fuentes externas van en
// segundo plano y solo añaden resultados; MangaBaka en vivo ya no se
// espera en la búsqueda (su volcado es el índice local y a Víctor el
// dominio ni le carga): queda como refresco silencioso del selector.
async function localSearch(base){
 const out=[];
 const qn=C.normalizeTitle(base);
 for(const s of state.series){
  if(C.normalizeTitle(s.title).includes(qn)||qn.includes(C.normalizeTitle(s.title)))
   out.push({source:'shelf',sources:['shelf'],sourceId:s.sourceId,sourceIds:s.sourceIds||{},
    title:s.title,originalTitle:s.originalTitle||'',origin:s.origin||'JP',
    cover:displayCovers(s)[0]||'',coverCandidates:displayCovers(s),
    synopsis:s.synopsis||'',status:s.status||'',totalVolumes:s.totalVolumes||0,
    genres:s.genres||[],score:s.score||null,year:s.year||null,authors:s.authors||[],
    publishers:[],_shelfId:s.id});
 }
 const hit=await lookupFallback(base);
 let exact=null;
 if(hit){
  const langs=(hit.publishers||[]).map(p=>String(p.language||'').toLowerCase());
  const origin=langs.includes('ko')?'KR':(langs.includes('zh')||langs.includes('zh-hans'))?'CN':'JP';
  exact={source:'local',sources:['local'],sourceId:hit.sourceId,
   sourceIds:{mangabaka:hit.sourceId},title:hit.title,originalTitle:'',
   origin,cover:'',coverCandidates:[],synopsis:'',status:hit.status,
   totalVolumes:hit.totalVolumes||0,genres:[],score:null,year:null,authors:[],
   publishers:hit.publishers||[],_localExact:true,_fallbackDate:hit.generatedAt||''};
  out.push(exact);
 }
 return{results:out,exact};
}
// Portada del resultado local: la exacta del tomo 1 de la edición en
// español según el índice ISBN, nunca una genérica de otra edición.
async function enrichLocalCover(m,seq){
 try{
  await Promise.all([loadIsbnIndex(),loadGeneratedIsbn(m)]);
  if(seq!==searchSeq)return;
  const eds=C.parsePublisherEditions(m.publishers||[])
   .filter(e=>e.language==='es').sort((a,b)=>(a.editionKey==='standard'?0:1)-(b.editionKey==='standard'?0:1));
  for(const e of eds){
   const entry=isbnIndexEntry(m.title,e,m);
   const isbn=entry&&entry.volumes&&(entry.volumes[1]||
    entry.volumes[Math.min(...Object.keys(entry.volumes).map(Number))]);
   if(isbn){m.coverCandidates=isbnCoverChain(isbn);m.cover=m.coverCandidates[0];break;}
  }
  if(m.cover)renderResults();
 }catch(e){}
}
async function doSearch(q){
 const seq=++searchSeq;
 if(searchAbort)searchAbort.abort();
 searchAbort=new AbortController();
 const signal=searchAbort.signal;
 wantedEdition=C.detectEdition(q);
 const base=C.stripEditionWords(q)||q;
 const cacheKey=C.normalizeTitle(base)+'|'+searchOrigin;
 $('#trendingBox').innerHTML='';
 const order=['local','shelf','mangabaka','kitsu','anilist','jikan'];
 const external=['kitsu','anilist','jikan'];
 const groups={};let done=0,ok=0,localDone=false,exactLocal=false;const failed=[];
 const renderProgress=()=>{
  if(seq!==searchSeq)return;
  lastResults=mergeResults(order.filter(k=>groups[k]).map(k=>groups[k]));
  const bn=C.normalizeTitle(base);
  lastResults.sort((a,b)=>
   ((b._localExact||C.normalizeTitle(b.title)===bn)?1:0)-
   ((a._localExact||C.normalizeTitle(a.title)===bn)?1:0)||
   ((b._shelfId?1:0)-(a._shelfId?1:0)));
  if(searchOrigin)lastResults=lastResults.filter(m=>m.origin===searchOrigin||(searchOrigin==='CN'&&m.origin==='TW'));
  const pending=external.length-done;
  const exactNote=exactLocal?' · coincidencia exacta del índice local':'';
  $('#searchStatus').textContent=lastResults.length?
   `${lastResults.length} ${lastResults.length===1?'serie':'series'}${exactNote}${pending?' · resultados parciales, buscando en '+pending+' fuente'+(pending>1?'s':'')+' más…':' · respondió '+ok+' de '+external.length+' fuentes externas'+(failed.length?' (sin respuesta: '+failed.join(', ')+')':'')}${wantedEdition?' · edición buscada: '+wantedEdition.label:''}`:
   (!localDone||pending?'Buscando en el índice local y las fuentes…'
     :'Sin resultados: ni el índice local ni las fuentes tienen esa serie con ese título. Prueba otro título o añádela a mano abajo.');
  renderResults();
 };
 const cached=searchCache.get(cacheKey);
 if(cached&&Date.now()-cached.at<24*3600*1000){
  Object.assign(groups,cached.groups);
  exactLocal=!!(groups.local&&groups.local.some(m=>m._localExact));
  localDone=true;done=external.length;ok=external.filter(k=>groups[k]).length;
  renderProgress();
  if(Date.now()-cached.at<6*3600*1000){prefetchEditions();return;}
  done=0;ok=0;failed.length=0; // se enseña la caché y se refresca por detrás
 }
 renderProgress();
 const localJob=localSearch(base).then(({results,exact})=>{
  if(seq!==searchSeq)return;
  localDone=true;exactLocal=!!exact;
  groups.local=results.filter(m=>m.source==='local');
  groups.shelf=results.filter(m=>m.source==='shelf');
  renderProgress();
  if(exact&&!exact.cover)enrichLocalCover(exact,seq);
 },()=>{if(seq===searchSeq){localDone=true;renderProgress();}});
 const jobs=[
  ['kitsu',searchKitsu(base,signal)],
  ['anilist',searchAniList(base,searchOrigin,signal)],
  ['jikan',searchJikan(base,searchOrigin,signal)]];
 const extJobs=jobs.map(([name,promise])=>promise.then(list=>{
   if(seq!==searchSeq)return;
   groups[name]=list;done++;ok++;renderProgress();
  },()=>{if(seq!==searchSeq)return;done++;failed.push(SOURCE_NAMES[name]||name);renderProgress();}));
 await Promise.allSettled([localJob,...extJobs]);
 if(seq!==searchSeq)return;
 if(ok||exactLocal)searchCache.set(cacheKey,{at:Date.now(),groups:{...groups}});
 if(searchCache.size>30)searchCache.delete(searchCache.keys().next().value);
 persistSearchCache();
 prefetchEditions();
 renderProgress();
}
$('#originChips').addEventListener('click',e=>{const b=e.target.closest('[data-origin]');if(!b)return;
 searchOrigin=b.dataset.origin;document.querySelectorAll('#originChips .chip').forEach(c=>c.classList.toggle('active',c===b));
 const q=$('#searchInput').value.trim();if(q)doSearch(q);});
$('#searchForm').onsubmit=e=>{e.preventDefault();const q=$('#searchInput').value.trim();if(q)doSearch(q);};
$('#searchInput').addEventListener('input',e=>{clearTimeout(searchTimer);const q=e.target.value.trim();
 if(!q){searchSeq++;lastResults=[];$('#searchResults').innerHTML='';
  $('#searchStatus').textContent='';if(!$('#trendingBox').innerHTML)loadTrending();return;}
 if(q.length<3){$('#searchStatus').textContent='Escribe al menos 3 letras…';return;}
 searchTimer=setTimeout(()=>doSearch(q),200);});
const LS_TRENDING='tomoatomo_trending_v1';
async function loadTrending(){
 const render=items=>{
  $('#trendingBox').innerHTML=`<h3>${icon('flame')} Tendencias y populares</h3><div class="trend">`+
   items.map(m=>`<button class="tcard" data-trend="${esc(m.title)}">${imgTag([m.cover,...(m.coverCandidates||[])],"")}<span>${esc(m.title)}</span></button>`).join('')+'</div>';
  document.querySelectorAll('[data-trend]').forEach(b=>b.onclick=()=>{$('#searchInput').value=b.dataset.trend;doSearch(b.dataset.trend);});
 };
 let cached=null;
 try{cached=JSON.parse(localStorage.getItem(LS_TRENDING)||'null');}catch(e){}
 if(cached&&cached.items&&cached.items.length){
  render(cached.items); // al instante, sin esperar a la red
  if(Date.now()-cached.at<24*3600*1000)return;
 }else $('#trendingBox').innerHTML=`<h3>${icon('flame')} Tendencias</h3><p class="muted">Cargando…</p>`;
 try{
  const d=await fetchJson('https://api.tenrai.org/v1/top/manga?limit=12&filter=bypopularity',{},4000);
  const items=(d.data||[]).map(m=>({title:m.title_english||m.title,cover:m.images?.jpg?.large_image_url||''}))
   .filter(m=>m.title);
  if(items.length){
   try{localStorage.setItem(LS_TRENDING,JSON.stringify({at:Date.now(),items}));}catch(e){}
   if(!$('#searchInput').value.trim())render(items);
   return;
  }
 }catch(e){}
 if(!cached||!cached.items||!cached.items.length){
  // Sin red: títulos populares sin portada, buscables en el índice local.
  render(['One Piece','Naruto','Solo Leveling','Berserk','Jujutsu Kaisen','Chainsaw Man','Fairy Tail','Kaiju No. 8']
   .map(title=>({title,cover:''})));
 }
}
let prefetchTimer=null;
function prefetchEditions(){
 clearTimeout(prefetchTimer);
 const q=C.normalizeTitle(C.stripEditionWords($('#searchInput').value.trim()));
 const exact=lastResults.find(m=>m._localExact||C.normalizeTitle(m.title)===q);
 const targets=[...new Set([exact,lastResults[0]].filter(Boolean))];
 if(!targets.length)return;
 prefetchTimer=setTimeout(()=>{ // sin prisa y sin gastar límite si sigue escribiendo
  for(const top of targets){
   if(!(booksCacheHit(top.title)&&!booksCachePartial(top.title)))bookEditions(top.title,top.origin,null,top).catch(()=>{});
  }
 },600);
}
function renderResults(){
 $('#searchResults').innerHTML=lastResults.map((m,i)=>{
  const editions=C.parsePublisherEditions(m.publishers||[]);
  const edBadges=[...new Set(editions.filter(e=>e.editionKey!=='standard').map(e=>e.format))];
  const esEds=editions.filter(e=>e.language==='es');
  return `<div class="result">${imgTag([m.cover,...(m.coverCandidates||[])],"")}
  <div style="flex:1">${originBadge(m.origin)}${m.status?`<span class="badge">${esc(statusEs(m.status))}</span>`:''}
  ${m.totalVolumes?`<span class="badge">serie: ${m.totalVolumes} ${m.totalVolumes===1?'tomo':'tomos'}</span>`:''}
  ${m._localExact?`<span class="badge st2">${icon('check')} exacta · índice local</span>`:''}
  ${m._shelfId?`<span class="badge st1">${icon('bookmark')} en tu estantería</span>`:''}
  ${edBadges.map(x=>`<span class="badge st1">${icon('layers')} ${esc(x)}</span>`).join('')}
  <h3>${esc(m.title)}</h3>${m.synopsis?`<p>${esc(m.synopsis)}</p>`:
   esEds.length?`<p>Ediciones en español conocidas: ${esc(esEds.map(e=>e.name+(e.totalVolumes?' ('+e.totalVolumes+' tomos)':'')).join(' · '))}</p>`:''}
  <p class="sources">Fuentes: ${esc([...new Set(m.sources||[m.source])].map(x=>SOURCE_NAMES[x]||x).join(', '))}${editions.length?' · '+editions.length+(editions.length===1?' edición conocida':' ediciones conocidas'):''}</p>
  <div class="row"><button class="primary" data-add="${i}">${icon('plus')} Añadir colección</button>
  ${m._shelfId?`<button data-open-shelf="${esc(m._shelfId)}">${icon('book')} Abrir mi ficha</button>`:''}</div></div></div>`;}).join('');
 document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>chooseEdition(lastResults[+b.dataset.add]));
 document.querySelectorAll('[data-open-shelf]').forEach(b=>b.onclick=()=>openDetail(b.dataset.openShelf));
}


/* ---------- Escaneo y búsqueda por ISBN (v3.0) ---------- */
// El ISBN identifica edición y tomo exactos o no identifica nada: se
// busca en tu estantería (volumeMeta) y en el índice inverso local
// data/isbn-reverse.json (generado de los fragmentos ISBN ya presentes).
// Si un ISBN apunta a varias series (spin-offs que lo comparten en el
// índice) se pide elegir; nunca se abre una edición adivinada.
const EDITION_FORMATS={standard:'Edición normal','3in1':'3 en 1',deluxe:'Deluxe',
 kanzenban:'Kanzenban',wideban:'Wideban / Aizoban',boxset:'Cofre / Box set'};
let isbnReverse=null,isbnReverseJob=null;
function loadIsbnReverse(){
 if(isbnReverse)return Promise.resolve(isbnReverse);
 if(!isbnReverseJob)isbnReverseJob=fetchJson('data/isbn-reverse.json',{},15000)
  .then(d=>{isbnReverse=d;return d;})
  .catch(e=>{isbnReverseJob=null;throw e;}); // fallo no cacheado: se reintenta
 return isbnReverseJob;
}
function recordAcquired(s,n){
 if(!Array.isArray(s.acquiredLog))s.acquiredLog=[];
 if(!s.acquiredLog.some(r=>r.vol===n))s.acquiredLog.push({at:Date.now(),vol:n});
}
function openDetailHighlight(id,n){
 highlightVol={id,n};openDetail(id);
 const el=document.querySelector('[data-volwrap="'+n+'"]');
 if(el)el.scrollIntoView({block:'center',behavior:'smooth'});
}
function stopScanner(){
 if(scannerTimer){clearInterval(scannerTimer);scannerTimer=null;}
 if(scannerStream){scannerStream.getTracks().forEach(t=>t.stop());scannerStream=null;}
}
async function startScanner(statusEl,videoEl){
 const say=m=>{if(statusEl)statusEl.textContent=m;};
 if(!('BarcodeDetector' in window)||!navigator.mediaDevices?.getUserMedia){
  say('Este navegador no puede escanear con la cámara (sin BarcodeDetector). Teclea el ISBN aquí abajo: está junto al código de barras.');
  return;
 }
 let detector;
 try{
  const formats=await BarcodeDetector.getSupportedFormats().catch(()=>['ean_13']);
  detector=new BarcodeDetector({formats:formats.includes('ean_13')?['ean_13']:formats});
 }catch(e){say('No se pudo iniciar el lector de códigos. Teclea el ISBN aquí abajo.');return;}
 try{
  scannerStream=await navigator.mediaDevices.getUserMedia(
   {video:{facingMode:'environment'},audio:false});
 }catch(e){
  say(e&&e.name==='NotAllowedError'
   ?'Permiso de cámara denegado. Puedes teclear el ISBN aquí abajo, sin cámara.'
   :'No se pudo abrir la cámara. Teclea el ISBN aquí abajo.');
  return;
 }
 videoEl.srcObject=scannerStream;videoEl.classList.remove('hidden');
 await videoEl.play().catch(()=>{});
 say('Apunta al código de barras del tomo…');
 scannerTimer=setInterval(async()=>{
  if(!scannerStream)return;
  try{
   const codes=await detector.detect(videoEl);
   for(const c of codes||[]){
    const parsed=C.parseIsbnInput(c.rawValue);
    if(parsed.valid){stopScanner();lookupIsbn(c.rawValue);return;}
   }
  }catch(e){}
 },300);
}
function openIsbnModal(autoStart){
 openModal(`<h2>${icon('barcode')} Escanear tomo por ISBN</h2>
 <p class="muted">El código de barras identifica la edición y el tomo exactos en el índice local de ediciones en español. Si no consta, la app lo dice y no adivina otra edición.</p>
 <video id="scanVideo" class="scan-video hidden" playsinline muted></video>
 <p id="scanStatus" class="muted" role="status"></p>
 <div class="row"><button id="scanStart" class="primary">${icon('camera')} Usar la cámara</button></div>
 <form id="isbnModalForm" class="isbnform" style="margin-top:12px">
  <input id="isbnModalInput" inputmode="numeric" autocomplete="off" placeholder="O teclea el ISBN (978…)" aria-label="ISBN del tomo">
  <button type="submit">Buscar ISBN</button></form>`);
 $('#scanStart').onclick=()=>startScanner($('#scanStatus'),$('#scanVideo'));
 $('#isbnModalForm').onsubmit=e=>{e.preventDefault();
  lookupIsbn($('#isbnModalInput').value,$('#scanStatus'));};
 if(autoStart)startScanner($('#scanStatus'),$('#scanVideo'));
 else $('#isbnModalInput').focus();
}
$('#scanBtn').onclick=()=>openIsbnModal(true);
$('#isbnForm').onsubmit=e=>{e.preventDefault();
 lookupIsbn($('#isbnInput').value,$('#isbnStatus'));};
async function lookupIsbn(raw,statusEl){
 const say=m=>{if(statusEl)statusEl.textContent=m;};
 const parsed=C.parseIsbnInput(raw);
 if(!parsed.valid){
  say(parsed.reason==='control'
   ?'Ese ISBN no pasa el dígito de control: revisa los números, puede faltar o sobrar uno.'
   :'Eso no parece un ISBN: teclea los 13 dígitos del código de barras (o el ISBN-10).');
  return;
 }
 const isbn=parsed.isbn13;
 say('Buscando el ISBN '+isbn+' en el índice local…');
 // 1) Ya en tu estantería con ese ISBN exacto: abrir su ficha.
 for(const s of state.series){
  for(const n of Object.keys(s.volumeMeta||{})){
   if(C.parseIsbnInput(s.volumeMeta[n].isbn).isbn13===isbn){
    closeModal();openDetailHighlight(s.id,+n);
    toast(s.title+' · tomo '+n+' de tu estantería');return;
   }
  }
 }
 // 2) Índice inverso local.
 let rev;
 try{rev=await loadIsbnReverse();}
 catch(e){say('No se pudo cargar el índice ISBN local. Revisa tu conexión y vuelve a intentarlo; no se ha adivinado ninguna edición.');return;}
 const rawCands=(rev.isbns||{})[isbn];
 if(!rawCands||!rawCands.length){
  openModal(`<h2>${icon('barcode')} ISBN ${esc(isbn)}</h2>
  <p class="warn">Este ISBN no consta en el índice local de ediciones en español, así que no se puede identificar la edición con seguridad. No se abre ninguna edición adivinada.</p>
  <div class="row"><button class="primary" id="isbnByTitle">${icon('search')} Buscar por título</button>
  <button id="isbnRetry">Teclear otro ISBN</button></div>`);
  $('#isbnByTitle').onclick=()=>{closeModal();show('search');$('#searchInput').focus();};
  $('#isbnRetry').onclick=()=>openIsbnModal(false);
  return;
 }
 const cands=rawCands.map(c=>({id:c[0],title:c[1],seriesTotal:c[2],
  publisher:rev.publishers[c[3]],language:c[4],editionKey:rev.editionKeys[c[5]],
  volume:c[6],editionMax:c[7]}));
 if(cands.length>1){
  openModal(`<h2>${icon('barcode')} ISBN ${esc(isbn)}</h2>
  <p class="muted">Este ISBN consta asociado a más de una serie en el índice. Elige la tuya; la app no lo adivina.</p>
  ${cands.map((c,i)=>`<button class="edition" data-isbn-cand="${i}">
   ${imgTag(isbnCoverChain(isbn),"")}<span><h4>${esc(c.title)} · tomo ${c.volume}</h4>
   <p>${esc(c.publisher)} · ${esc(EDITION_FORMATS[c.editionKey]||c.editionKey)}</p></span></button>`).join('')}`);
  document.querySelectorAll('[data-isbn-cand]').forEach(b=>
   b.onclick=()=>showIsbnCandidate(cands[+b.dataset.isbnCand],isbn));
  return;
 }
 say('');showIsbnCandidate(cands[0],isbn);
}
function shelfMatchFor(cand){
 const pub=C.normalizeTitle((C.canonicalPublisher(cand.publisher)||{}).name||cand.publisher);
 const sameId=state.series.filter(s=>String(s.sourceIds?.mangabaka||'')===String(cand.id));
 const exact=sameId.find(s=>
  C.normalizeTitle((C.canonicalPublisher(s.publisher)||{}).name||s.publisher||'')===pub&&
  C.editionKeyOf(s)===cand.editionKey);
 return{exact:exact||null,other:sameId.find(s=>s!==exact)||null};
}
function showIsbnCandidate(cand,isbn){
 const format=EDITION_FORMATS[cand.editionKey]||cand.editionKey;
 const editionName=cand.publisher+' · '+format;
 const {exact,other}=shelfMatchFor(cand);
 openModal(`<div class="vol-detail">${imgTag(isbnCoverChain(isbn).map(u=>u.replace('imagessl.casadellibro.com/a/l/t5/','imagessl.casadellibro.com/a/l/t7/')),"Portada del tomo")}
 <div><h2 style="margin:0">${esc(cand.title)}</h2>
 <p><b>Tomo ${cand.volume}</b> · ${esc(editionName)}</p>
 <p class="muted">ISBN ${esc(isbn)} · identificado en el índice local de ediciones en español.</p>
 ${exact?'<p>Esta edición ya está en tu estantería.</p>':''}
 ${other&&!exact?`<p class="muted">Tienes otra edición de esta serie en tu estantería (${esc(other.editionName||'sin edición')}); esta es distinta.</p>`:''}
 </div></div>
 <div class="row" style="margin-top:14px">
 ${exact?`<button class="primary" id="isbnOpen">${icon('book')} Abrir mi ficha · tomo ${cand.volume}</button>`
  :`<button class="primary" id="isbnAdd">${icon('plus')} Añadir esta edición y marcar el tomo ${cand.volume} obtenido</button>`}
 <button id="isbnEditions">${icon('layers')} Ver todas las ediciones</button></div>`);
 const buildM=async()=>{
  const m={source:'local',sources:['local'],sourceId:cand.id,
   sourceIds:{mangabaka:cand.id},title:cand.title,originalTitle:'',origin:'JP',
   cover:isbnCoverChain(isbn)[0]||'',coverCandidates:isbnCoverChain(isbn),
   synopsis:'',status:'',totalVolumes:cand.seriesTotal||0,genres:[],score:null,
   year:null,authors:[],publishers:[{name:cand.publisher,language:cand.language||'es',note:''}]};
  const hit=await lookupFallback(cand.title).catch(()=>null);
  if(hit&&String(hit.sourceId)===String(cand.id)){
   m.publishers=hit.publishers;m.totalVolumes=hit.totalVolumes||m.totalVolumes;
   m.status=hit.status;m._fallbackDate=hit.generatedAt||'';
  }
  return m;
 };
 const openBtn=$('#isbnOpen');
 if(openBtn)openBtn.onclick=()=>{closeModal();openDetailHighlight(exact.id,cand.volume);};
 $('#isbnEditions').onclick=async()=>{
  wantedEdition={key:cand.editionKey,label:format};
  chooseEdition(await buildM());
 };
 const addBtn=$('#isbnAdd');
 if(addBtn)addBtn.onclick=async()=>{
  addBtn.disabled=true;addBtn.textContent='Añadiendo…';
  const m=await buildM();
  const per={standard:1,'3in1':3,deluxe:3,kanzenban:2,wideban:2}[cand.editionKey]||1;
  let edition=C.parsePublisherEditions(m.publishers).find(e=>
   C.normalizeTitle((C.canonicalPublisher(e.publisher)||{}).name||e.publisher)===
    C.normalizeTitle((C.canonicalPublisher(cand.publisher)||{}).name||cand.publisher)&&
   e.editionKey===cand.editionKey);
  if(!edition)edition={name:editionName,publisher:cand.publisher,
   language:cand.language||'es',format,editionKey:cand.editionKey,
   volumesPerBook:per,totalVolumes:0,note:'Identificada por ISBN',source:'isbn-index'};
  edition={...edition,name:editionName,publisher:cand.publisher,
   language:cand.language||edition.language||'es',editionKey:cand.editionKey,
   volumesPerBook:per};
  // Total de la edición: el de la fuente o, como mínimo, el tomo más
  // alto con ISBN conocido de esta edición. Serie terminada: el total
  // de la serie manda (normal) o su reparto en libros (3 en 1 = 72/3).
  edition.totalVolumes=Math.max(edition.totalVolumes||0,cand.editionMax||0,cand.volume);
  if(/finish|complet/i.test(m.status||'')&&m.totalVolumes){
   edition.totalVolumes=per>1?Math.max(edition.totalVolumes,Math.ceil(m.totalVolumes/per))
    :Math.max(edition.totalVolumes,m.totalVolumes);
  }
  const s=await addSeries(m,edition,[]);
  if(s){
   if(s.volumes[cand.volume-1]===0||s.volumes[cand.volume-1]===undefined){
    C.ensureVolumes(s);s.volumes[cand.volume-1]=Math.max(1,s.volumes[cand.volume-1]||0);
    recordAcquired(s,cand.volume);s.updatedAt=Date.now();save();
   }
   openDetailHighlight(s.id,cand.volume);
   toast(cand.title+' · tomo '+cand.volume+' marcado como obtenido');
  }
 };
}

/* ---------- Ediciones y portadas por tomo ---------- */
function langRank(l){l=String(l||'').toLowerCase();
 if(l==='es')return 0;if(l.startsWith('es'))return 1;if(l==='ca')return 2;if(l==='en')return 3;return 4;}
const LS_BOOKS='tomoatomo_books_v3'; // v3: obras bajo título japonés/variantes (v2.15)
function booksCache(){try{return JSON.parse(localStorage.getItem(LS_BOOKS)||'{}');}catch(e){return{};}}
function booksCacheHit(title){const h=booksCache()[C.normalizeTitle(title)];
 return h&&Date.now()-h.at<7*24*3600*1000&&h.books&&h.books.length?h.books:null;}
function booksCachePartial(title){const h=booksCache()[C.normalizeTitle(title)];
 return !!(h&&h.partial&&Date.now()-h.at<7*24*3600*1000);}
function writeBooksCache(key,books,partial){
 try{const c=booksCache();
  c[key]={at:Date.now(),partial:!!partial,
   books:books.slice(0,400).map(b=>({...b,coverCandidates:(b.coverCandidates||[]).slice(0,2)}))};
  const keys=Object.keys(c);if(keys.length>25)delete c[keys[0]];
  localStorage.setItem(LS_BOOKS,JSON.stringify(c));}catch(e){}}
const bookJobs=new Map(); // título -> promesa en curso (precarga y selector comparten)
function bookEditions(title,origin,onStage,m){
 const key=C.normalizeTitle(title);
 const cached=booksCacheHit(title);
 if(cached&&!booksCachePartial(title)){if(onStage)onStage(cached,true);return Promise.resolve(cached);}
 if(bookJobs.has(key)){const job=bookJobs.get(key);
  if(onStage)job.then(b=>onStage(b,true),()=>{});return job;}
 // Variantes («Kaiju 8», «Haikyu», «Frieren») y título original: Open
 // Library registra muchas obras bajo el título japonés («怪獣8号 1») y
 // la edición española vive dentro de editions.json (v2.15).
 const variants=C.titleVariantStrings(title)
  .filter(v=>v&&v!==C.normalizeTitle(title));
 const original=(m&&m.originalTitle)||'';
 const stage1=[title,title+' omnibus',title+' 3 en 1',
  'title:"'+title+'" publisher:"Planeta Cómic"',
  ...variants.map(v=>'title:"'+v+'" publisher:"Planeta Cómic"')];
 const origLang={JP:'jpn',KR:'kor',CN:'chi'}[origin]||'jpn';
 const stage2=[title+' deluxe',title+' Jump Remix',title+' edición integral',
  ...['Norma Editorial','Norma','Ivrea','Panini','Milky Way','Distrito Manga','ECC','VIZ','Glénat']
   .map(p=>'title:"'+title+'" publisher:"'+p+'"'),
  ...variants.flatMap(v=>['Norma','Ivrea','Panini','Milky Way']
   .map(p=>'title:"'+v+'" publisher:"'+p+'"')),
  ...(original&&C.normalizeTitle(original)!==C.normalizeTitle(title)
   ?['title:"'+original+'"','title:"'+original+'" language:spa']:[]),
  'title:"'+title+'" publisher:"Planeta" language:spa',
  // Techo de la serie: tomos recientes en idioma original (One Piece 114)
  {q:'title:"'+title+'" language:'+origLang,extra:'&sort=new'}];
 const seen=new Set();let books=[];
 const firstTokens=[C.normalizeTitle(C.stripEditionWords(title)).split(' ').slice(0,2).join(' '),
  ...C.titleVariants(title).map(v=>v.slice(0,2).join(' '))].filter(Boolean);
 const add=list=>{books=books.concat(list
  .filter(b=>!/color walk|art ?book|guide ?book|data ?book|fan ?book|illustration/i.test(b.title+' '+(b.subtitle||'')))
  .filter(b=>{
   const norm=C.normalizeTitle(b.title+' '+(b.subtitle||''));
   if(firstTokens.some(t=>norm.includes(t)))return true;
   // Obra registrada bajo el título japonés/coreano/chino: se conserva
   // si tiene nº de tomo y alguna editorial conocida; la validación
   // estricta de la edición concreta se hace en editions.json.
   if(/[぀-ヿ一-鿿가-힯]/.test(b.title||'')&&
      C.parseBookVolume(b.title,b.subtitle).volumeNumber&&
      (b.publishers||[]).some(p=>C.canonicalPublisher(p)))return true;
   return false;})
  .filter(b=>{const k=C.normalizeTitle(b.title)+'|'+(b.publisher||'')+'|'+(b.isbn||'');
   if(seen.has(k))return false;seen.add(k);return true;}));};
 let anyOlOk=false;
 const launch=(queries,pubLimit,genLimit)=>queries.flatMap(item=>{
  const q=typeof item==='string'?item:item.q,extra=typeof item==='string'?'':item.extra;
  return [searchOpenLibraryBooks(q,/publisher:/.test(q)?pubLimit:genLimit,extra).then(list=>{anyOlOk=true;add(list);},()=>{}),
   searchGoogleBooks(q).then(add,()=>{})];});
 const job=(async()=>{
  if(cached){books=cached.slice();
   books.forEach(b=>seen.add(C.normalizeTitle(b.title)+'|'+(b.publisher||'')+'|'+(b.isbn||'')));
   if(onStage)onStage(books,false); // caché parcial al instante
   await Promise.allSettled(launch(stage2,200,60));
  }else{
   // Todas las consultas a la vez (antes tanda2 esperaba a tanda1 y el
   // selector «completo» tardaba ~5 s); se pinta en cuanto llega la
   // tanda clave y se completa por detrás.
   const p1=launch(stage1,200,60),p2=launch(stage2,200,60);
   await Promise.allSettled(p1);
   if(anyOlOk)writeBooksCache(key,books,true); // si cierra ahora, ya hay algo guardado
   if(onStage)onStage(books,false); // selector útil ya, sin esperar al resto
   await Promise.allSettled(p2);
  }
  // Si Open Library no respondió ni una vez NO se cachea el vacío: antes
  // quedaba guardado 7 días y el selector salía pobre aunque volviera la red.
  if(anyOlOk)writeBooksCache(key,books,false);
  if(onStage)onStage(books,true,anyOlOk||books.length>0);
  return books;
 })();
 bookJobs.set(key,job);
 job.finally(()=>bookJobs.delete(key));
 return job;
}
// Libros exactos de esta edición y número (título serie+número, editorial
// e idioma únicos que coinciden). Sin este rigor entraban Color Walk,
// Party, Episode A y registros agregados con portada de otra edición.
function booksForEdition(books,edition,seriesTitle){
 return (books||[]).filter(b=>C.exactVolumeBook(b,seriesTitle,edition));
}
function editionCoverFromBooks(books,edition,seriesTitle){
 const exact=booksForEdition(books,edition,seriesTitle)
  .map(b=>({b,n:C.exactVolumeBook(b,seriesTitle,edition)}))
  .filter(x=>x.n&&x.b.cover)
  .sort((a,b)=>a.n-b.n);
 return exact.length?[exact[0].b.cover]:[];
}
function editionCache(){try{return JSON.parse(localStorage.getItem(LS_EDITIONS)||'{}');}catch(e){return{};}}
function cacheEditions(m){
 if(!m.publishers?.length)return;
 try{const c=editionCache();c[C.normalizeTitle(m.title)]={at:Date.now(),publishers:m.publishers,
  totalVolumes:m.totalVolumes||0,status:m.status||'',sourceId:m.sourceIds?.mangabaka||null,
  cover:m.cover||'',coverCandidates:m.coverCandidates||[]};
  const keys=Object.keys(c);if(keys.length>60)delete c[keys[0]];
  localStorage.setItem(LS_EDITIONS,JSON.stringify(c));}catch(e){}
}
function applyEditionCache(m){
 const hit=editionCache()[C.normalizeTitle(m.title)];
 if(!hit||Date.now()-hit.at>7*24*3600*1000)return false;
 if(!m.publishers?.length)m.publishers=hit.publishers||[];
 if(!m.totalVolumes)m.totalVolumes=hit.totalVolumes||0;
 if(!m.status)m.status=hit.status;
 if(hit.sourceId)m.sourceIds={...(m.sourceIds||{}),mangabaka:hit.sourceId};
 m.coverCandidates=coverList(m.coverCandidates,hit.coverCandidates,hit.cover);
 if(!m.cover)m.cover=hit.cover||'';
 return !!(m.publishers&&m.publishers.length);
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Índice de ediciones empaquetado en la propia web (data/): volcado de
   MangaBaka filtrado a lo mínimo, TODAS las series, en fragmentos.
   mangabaka.org y api.mangabaka.org son inalcanzables desde la red de
   Víctor (ni wifi ni datos, Brave y Chrome), así que la app no puede
   depender de ese dominio: consulta dos fragmentos de GitHub Pages.
   Datos MangaBaka CC BY-NC-SA 4.0, fecha en data/meta.json. */
const FALLBACK_SHARDS=128;
const fnv1a=str=>{let h=0x811c9dc5;for(let i=0;i<str.length;i++){
 h^=str.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h;};
const shardName=(prefix,n)=>'data/'+prefix+'-'+String(n).padStart(3,'0')+'.json';
const fallbackCache=new Map();
let fallbackMeta=null;
async function lookupFallback(title){
 const key=C.normalizeTitle(title);
 if(fallbackCache.has(key))return fallbackCache.get(key);
 const job=(async()=>{
  try{
   if(!fallbackMeta)fallbackMeta=await fetchJson('data/meta.json',{},8000).catch(()=>null);
   const idx=await fetchJson(shardName('index',fnv1a(key)%FALLBACK_SHARDS),{},8000);
   const id=idx[key]||idx[C.normalizeTitle(C.stripEditionWords(title))];
   if(!id)return null;
   const entries=await fetchJson(shardName('series',id%FALLBACK_SHARDS),{},8000);
   const e=entries[String(id)];
   if(!e)return null;
   // Defensa ante índices viejos en caché: si la serie localizada es
   // un spin-off (Gaiden, Side Stories…) y la consulta no lo pide, no
   // es esta serie: su total/editoriales envenenaban la principal
   // (Fairy Tail 63 -> 1 por su Gaiden de 1 tomo).
   const hitNorm=C.normalizeTitle(e[0]);
   if(hitNorm!==key&&/\b(gaiden|side stor|spin[- ]?off|doujinshi)\b/.test(hitNorm)&&
      !/\b(gaiden|side stor|spin[- ]?off|doujinshi)\b/.test(key))return null;
   return{title:e[0],totalVolumes:e[1]||0,status:e[2]||'',sourceId:id,
    publishers:(e[3]||[]).map(p=>({name:p[0],language:p[1]||'',note:p[2]||''})),
    generatedAt:fallbackMeta?fallbackMeta.generatedAt:''};
  }catch(e){fallbackCache.delete(key);return null;} // fallo de red: reintentar luego, no cachear
 })();
 fallbackCache.set(key,job);
 return job;
}
function applyFallback(m,hit){
 if(!hit)return false;
 const seen=new Set((m.publishers||[]).map(x=>C.normalizeTitle(x.name)+'|'+(x.language||'')));
 m.publishers=[...(m.publishers||[]),...hit.publishers
   .filter(x=>!seen.has(C.normalizeTitle(x.name)+'|'+(x.language||'')))];
 if(!m.totalVolumes)m.totalVolumes=hit.totalVolumes||0;
 if(!m.status)m.status=hit.status;
 m.sourceIds={...(m.sourceIds||{}),mangabaka:hit.sourceId};
 m._fallbackDate=hit.generatedAt||'';
 return !!(m.publishers&&m.publishers.length);
}

/* Portadas exactas por ISBN (data/isbn-covers.json, en la propia web):
   Casa del Libro sirve la portada exacta de cada tomo a partir de su
   ISBN en castellano, sin marca de agua y con 404 limpio si no existe;
   Open Library por ISBN queda de reserva y la ficha numerada al final.
   Los 3 en 1 apenas constan en Open Library (One Piece 3/15, Naruto
   6/24 en v2.11); con ISBN verificado: One Piece 15/15, Naruto 17/24
   (18-24 aún sin ISBN ni producto). Índice extensible a más ediciones
   españolas sin tocar la lógica. */
let isbnIndex=null,isbnIndexJob=null,isbnIndexFailed=false;
function loadIsbnIndex(){
 if(isbnIndex)return Promise.resolve(isbnIndex);
 // Un fallo de red no se cachea como «índice vacío» para toda la
 // sesión (v2.20): la siguiente llamada reintenta.
 if(!isbnIndexJob)isbnIndexJob=fetchJson('data/isbn-covers.json',{},8000)
  .then(d=>{isbnIndex=(d&&Array.isArray(d.editions))?d.editions:[];
   isbnIndexFailed=false;return isbnIndex;})
  .catch(()=>{isbnIndexJob=null;isbnIndexFailed=true;return[];});
 return isbnIndexJob;
}
function validIsbn13(raw){
 const isbn=String(raw||'').replace(/[^0-9Xx]/g,'');
 if(!/^\d{13}$/.test(isbn))return '';
 let sum=0;for(let i=0;i<12;i++)sum+=Number(isbn[i])*(i%2?3:1);
 return (10-(sum%10))%10===Number(isbn[12])?isbn:'';
}
const casaDelLibroCover=isbn=>{const v=validIsbn13(isbn);
 return v?`https://imagessl.casadellibro.com/a/l/t5/${v.slice(-2)}/${v}.jpg`:'';};
const openLibraryIsbnCover=isbn=>{const v=validIsbn13(isbn);
 return v?`https://covers.openlibrary.org/b/isbn/${v}-L.jpg?default=false`:'';};
const isbnCoverChain=isbn=>[casaDelLibroCover(isbn),openLibraryIsbnCover(isbn)].filter(Boolean);
// ISBN español (prefijo 97884/97913) con dígito de control válido: solo
// esos se usan para construir portadas fuera del índice propio.
const spanishIsbn=isbn=>{const v=validIsbn13(isbn);
 return /^(97884|97913)/.test(v)?v:'';};
// Índice ISBN amplio generado fuera de línea (v2.15): ediciones en
// español de TodosTusLibros/CEGAL validadas tomo a tomo, en fragmentos
// data/isbn-XXX.json por id MangaBaka % 128. Open Library no tiene los
// ISBN de muchas ediciones españolas recientes (Kaiju solo 1-6, Haikyu
// 18/45) y TodosTusLibros no tiene CORS para consultarlo en vivo; la
// app descarga solo el fragmento de la serie (~pocos KB, cacheado).
const isbnShardCache=new Map(),isbnShardJobs=new Map(),isbnShardFailed=new Set();
async function loadGeneratedIsbn(m){
 const id=m&&m.sourceIds&&m.sourceIds.mangabaka;
 if(!id)return null;
 if(isbnShardCache.has(id))return isbnShardCache.get(id);
 const shard=Number(id)%128;
 if(!isbnShardJobs.has(shard))isbnShardJobs.set(shard,
  fetchJson('data/isbn-'+String(shard).padStart(3,'0')+'.json',{},8000)
   .then(d=>({ok:true,data:d||{}}))
   .catch(()=>({ok:false,data:{}})));
 const res=await isbnShardJobs.get(shard);
 if(!res.ok){
  // Fallo de red al bajar el fragmento: NO se cachea como «sin ISBN»
  // (v2.20, Boruto se quedó sin ninguna portada tras la reparación
  // v2.19). Se olvida el trabajo para reintentar en la siguiente
  // apertura y se marca el fallo para no degradar portadas guardadas.
  isbnShardJobs.delete(shard);isbnShardFailed.add(id);return null;
 }
 isbnShardFailed.delete(id);
 const editions=(res.data&&res.data[String(id)])||null;
 isbnShardCache.set(id,editions);
 return editions;
}
// Emparejamiento de edición guardada ↔ índice (v3.2). Las colecciones
// guardadas por versiones y fuentes distintas traen el idioma como
// «es», «es-ES», «spa» o «spanish», la editorial completa o corta y la
// clave como «standard» o «tankobon»; comparar en crudo dejaba series
// enteras sin portada exacta ni precio normal (Solo Leveling y Fairy
// Tail sin precio en v3.1, Boruto sí). Se normaliza antes de comparar,
// sin aflojar lo que distingue ediciones: editorial, formato e idioma
// siguen teniendo que concordar.
function normLangCode(raw){
 const l=String(raw||'').toLowerCase().trim().replace(/_/g,'-');
 if(!l)return '';
 const map={spa:'es',spanish:'es',espanol:'es','es-es':'es',cat:'ca',catalan:'ca',
  catala:'ca',eng:'en',english:'en',jpn:'ja',kor:'ko',chi:'zh',zho:'zh','pt-br':'pt-br'};
 if(map[l])return map[l];
 // Región que no cambia el idioma de la edición (es-ES, en-US…): fuera.
 // es-la se conserva: es otra edición y solo casa con es donde ya casaba.
 return l==='es-la'?'es-la':l.split('-')[0];
}
function langEntryMatches(savedLang,entryLang){
 const lang=normLangCode(savedLang),entry=normLangCode(entryLang);
 if(!lang||!entry)return true;
 return lang===entry||(lang==='es-la'&&entry==='es');
}
function publisherEntryMatches(savedPub,entryPub){
 const want=C.normalizeTitle((C.canonicalPublisher(savedPub)||{}).name||savedPub||'');
 const pub=C.normalizeTitle((C.canonicalPublisher(entryPub)||{}).name||entryPub||'');
 if(!want||!pub)return true;
 // Completa o corta («Milky» / «Milky Way Ediciones»), pero por token
 // entero: «Ivrea Argentina» no casa con «Ivrea España» ni «Panini
 // Manga México» con «Panini Manga España».
 return pub===want||pub.startsWith(want+' ')||want.startsWith(pub+' ');
}
function editionEntryMatches(edition,e,recopilatorias){
 if(!publisherEntryMatches(edition.publisher,e.publisher))return false;
 const wantKey=C.editionKeyOf(edition);
 const sameKey=e.editionKey===wantKey||
  (recopilatorias.includes(e.editionKey)&&recopilatorias.includes(wantKey));
 if(!sameKey)return false;
 return langEntryMatches(edition.language,e.language);
}
function generatedIsbnEntry(m,edition){
 const id=m&&m.sourceIds&&m.sourceIds.mangabaka;
 const list=id?isbnShardCache.get(id):null;
 if(!list||!edition)return null;
 return list.find(e=>editionEntryMatches(edition,e,
  ['deluxe','3in1','kanzenban']))||null;
}
function isbnIndexEntry(title,edition,m){
 if(!edition)return null;
 const generated=generatedIsbnEntry(m,edition);
 if(!isbnIndex)return generated;
 const wantTitle=C.normalizeTitle(title);
 const curated=isbnIndex.find(e=>{
  const titles=[e.title,...(e.aliases||[])].map(t=>C.normalizeTitle(t));
  if(!titles.includes(wantTitle))return false;
  return editionEntryMatches(edition,e,['deluxe','3in1']);})||null;
 // Unión de ambos índices, curado manda: el generado de una serie mal
 // emparejada (Gaiden de Fairy Tail, Norma con 4 ISBN) pisaba al curado
 // de 63 y la serie reañadida salía con solo 4 portadas.
 if(generated&&curated)return{...generated,...curated,
  volumes:{...(generated.volumes||{}),...(curated.volumes||{})}};
 return curated||generated;
}
/* Precios normales por tomo (v3.1): PVP de cada ISBN según
   TodosTusLibros/CEGAL, generado fuera de línea en fragmentos
   data/precios-XXX.json por id MangaBaka % 128, como el índice ISBN.
   Es por tomo concreto, no por edición: dentro de una misma colección
   los precios pueden diferir (subidas con los años) y cada tomo lleva
   el suyo. Las ediciones curadas llevan sus precios en el propio
   isbn-covers.json (campo prices). El precio normal solo rellena
   tomos sin precio propio ni habitual puesto por Víctor; nunca pisa
   uno suyo y no se guarda en sus datos: vive en este mapa en memoria. */
const priceShardCache=new Map(),priceShardJobs=new Map();
const catalogBySeriesId=new Map(),catalogAttempted=new Set();
async function loadGeneratedPrices(m){
 const id=m&&m.sourceIds&&m.sourceIds.mangabaka;
 if(!id)return null;
 if(priceShardCache.has(id))return priceShardCache.get(id);
 const shard=Number(id)%128;
 if(!priceShardJobs.has(shard))priceShardJobs.set(shard,
  fetchJson('data/precios-'+String(shard).padStart(3,'0')+'.json',{},8000)
   .then(d=>({ok:true,data:d||{}}))
   .catch(()=>({ok:false,data:{}})));
 const res=await priceShardJobs.get(shard);
 if(!res.ok){priceShardJobs.delete(shard);return null;} // reintentar luego, no cachear el fallo
 const editions=(res.data&&res.data[String(id)])||null;
 priceShardCache.set(id,editions);
 return editions;
}
function priceEntryFor(s){
 const edition={publisher:s.publisher,editionKey:s.editionKey,
  editionName:s.editionName,language:s.editionLanguage};
 const id=s.sourceIds&&s.sourceIds.mangabaka;
 const list=id?priceShardCache.get(id):null;
 let generated=list?list.find(e=>editionEntryMatches(edition,e,
  ['deluxe','3in1','kanzenban']))||null:null;
 if(!generated&&list){
  // Rescate seguro solo para precios (no portadas): si de esta serie
  // solo consta UNA edición de esa editorial e idioma en el índice,
  // es esa aunque la clave de formato guardada difiera (p. ej.
  // «deluxe» en una serie a color cuya edición es la normal). Con
  // dos o más candidatas no se adivina.
  const cands=list.filter(e=>publisherEntryMatches(edition.publisher,e.publisher)&&
   langEntryMatches(edition.language,e.language));
  if(cands.length===1)generated=cands[0];
 }
 let curated=isbnIndexEntry(s.title,edition,s);
 if(!(curated&&curated.prices)&&isbnIndex){
  const wantTitle=C.normalizeTitle(s.title);
  const cands=isbnIndex.filter(e=>
   [e.title,...(e.aliases||[])].map(t=>C.normalizeTitle(t)).includes(wantTitle)&&
   publisherEntryMatches(edition.publisher,e.publisher)&&
   langEntryMatches(edition.language,e.language)&&e.prices);
  if(cands.length===1)curated=cands[0];
 }
 const prices={...((generated&&generated.prices)||{}),
  ...((curated&&curated.prices)||{})};
 return Object.keys(prices).length?prices:null;
}
function catalogFor(s){
 if(!s)return null;
 if(catalogBySeriesId.has(s.id))return catalogBySeriesId.get(s.id);
 const prices=priceEntryFor(s);
 if(prices)catalogBySeriesId.set(s.id,prices);
 return prices;
}
// Descarga los fragmentos de precios de estas series (solo los que
// falten) y avisa una vez si llegó algo nuevo, para repintar.
async function ensureCatalogPrices(list,rerender){
 const todo=(list||[]).filter(s=>s&&!catalogAttempted.has(s.id));
 if(!todo.length)return;
 todo.forEach(s=>catalogAttempted.add(s.id));
 await loadIsbnIndex();
 const results=await Promise.all(todo.map(s=>loadGeneratedPrices(s)));
 let changed=false;
 todo.forEach((s,i)=>{
  if((results[i]===null&&s.sourceIds&&s.sourceIds.mangabaka)||isbnIndexFailed)
   catalogAttempted.delete(s.id); // fallo de red: reintentar en la próxima apertura
  const before=catalogBySeriesId.get(s.id);
  const prices=priceEntryFor(s);
  if(prices&&prices!==before){catalogBySeriesId.set(s.id,prices);changed=true;}
 });
 if(changed&&rerender)rerender();
}
// MangaBaka en vivo cuando responde; si no, índice empaquetado. Una sola
// llamada en curso por serie y caché negativa: nada de gastar cuota con
// precargas ni reintentos automáticos (límite 30/min, ráfaga 5; si hay
// 429 se respeta Retry-After y no se reintenta en esta sesión).
const bakaJobs=new Map(),bakaFailAt=new Map();
// Refresco en vivo de MangaBaka en segundo plano: si el índice local ya
// dio ediciones, nadie espera a un dominio que a Víctor ni le carga; si
// el vivo responde y aporta, se actualiza y se avisa con onUpdate.
async function liveMangaBaka(m,onUpdate){
 const key=C.normalizeTitle(m.title);
 if(Date.now()-(bakaFailAt.get(key)||0)<15*60*1000)return false;
 try{
  let found=[],searchOk=false;
  try{found=await searchMangaBaka(m.title);searchOk=true;}
  catch(e){bakaFailAt.set(key,Date.now()+(e.status===429?(e.retryAfter||60)*1000:0));}
  if(searchOk&&!found.some(x=>x.publishers?.length)){
   try{const viaMatch=await matchMangaBaka(m.title);
    if(viaMatch.some(x=>x.publishers?.length))found=viaMatch;}catch(e){}
  }
  const exact=found.find(x=>C.normalizeTitle(x.title)===C.normalizeTitle(m.title))
   ||found.find(x=>C.normalizeTitle(C.stripEditionWords(x.title))===C.normalizeTitle(C.stripEditionWords(m.title)));
  if(exact&&exact.publishers?.length){
   m.publishers=exact.publishers; // datos en vivo sustituyen al índice
   if(exact.totalVolumes)m.totalVolumes=exact.totalVolumes;
   if(exact.status)m.status=exact.status;
   m.sourceIds={...(m.sourceIds||{}),mangabaka:exact.sourceId};
   m.coverCandidates=coverList(exact.coverCandidates,m.coverCandidates);
   if(!m.cover)m.cover=exact.cover;
   delete m._fallbackDate;
   cacheEditions(m);
   if(onUpdate)onUpdate();
   return true;
  }
 }catch(e){}
 return false;
}
async function ensureMangaBaka(m,force,onUpdate){
 const rich=()=>{const parsed=C.parsePublisherEditions(m.publishers||[]);
  return parsed.length&&parsed.some(e=>e.editionKey==='standard')&&m.totalVolumes;};
 if(rich()&&!m._fallbackDate){cacheEditions(m);return true;}
 applyEditionCache(m);
 if(rich()&&!m._fallbackDate)return true;
 const key=C.normalizeTitle(m.title);
 if(bakaJobs.has(key))return bakaJobs.get(key);
 const job=(async()=>{
  // Primero el índice local: totales exactos al instante aunque el
  // dominio de MangaBaka sea inalcanzable.
  const hit=await lookupFallback(m.title);
  if(hit)applyFallback(m,hit);
  if(m.publishers&&m.publishers.length&&!force){
   liveMangaBaka(m,onUpdate).catch(()=>{}); // segundo plano, sin bloquear
   return true;
  }
  await liveMangaBaka(m,onUpdate);
  return !!(m.publishers&&m.publishers.length);
 })();
 bakaJobs.set(key,job);
 job.finally(()=>bakaJobs.delete(key));
 return job;
}
async function chooseEdition(m){
 // Selector PROGRESIVO: se abre al instante con lo ya conocido (caché o
 // editoriales de la búsqueda) y se completa según responden MangaBaka y
 // los catálogos de libros, en paralelo. Antes esperaba en serie a
 // MangaBaka (con reintentos) y después a 11 consultas de libros.
 applyEditionCache(m);
 const seq=++editionSeq;
 let books=booksCacheHit(m.title)||[];
 let bakaDone=false,bakaOk=!!(m.publishers&&m.publishers.length),booksDone=!!books.length,booksOk=true;
 let closed=false,opened=false;
 const render=()=>{
  if(seq!==editionSeq)return; // un selector viejo no pisa al nuevo
  // OJO: en la primera pasada el modal aún está oculto porque todavía no
  // se ha abierto; tratarlo como «cerrado por el usuario» dejaba el botón
  // Añadir sin hacer nada (fallo v2.8: solo abría si el modal de idioma
  // seguía abierto). Solo es cierre si ya se había abierto.
  if(closed)return;
  if(opened&&$('#modal').classList.contains('hidden')){closed=true;return;}
  m.ceilingVolumes=C.seriesCeilingFromBooks(books,m.title);
  let editions=C.mergeEditions(C.parsePublisherEditions(m.publishers||[]),
    C.editionsFromBooks(books,m.title),m);
  // Ediciones del índice ISBN generado que no constan en las fuentes
  // (Dandadan consta Norma en MangaBaka y en España es Ivrea): se
  // añaden al selector con sus tomos localizados, sin ocultar ninguna.
  const generatedId=m.sourceIds&&m.sourceIds.mangabaka;
  if(generatedId&&!isbnShardCache.has(generatedId))
   loadGeneratedIsbn(m).then(()=>render());
  const generatedList=generatedId?isbnShardCache.get(generatedId):null;
  if(generatedList)for(const ge of generatedList){
   const pub=C.normalizeTitle((C.canonicalPublisher(ge.publisher)||{}).name||ge.publisher||'');
   const exists=editions.some(e=>e.editionKey===ge.editionKey&&
    C.normalizeTitle((C.canonicalPublisher(e.publisher)||{}).name||e.publisher||'')===pub&&
    (!e.language||e.language==='es'));
   if(exists)continue;
   const format={standard:'Edición normal','3in1':'3 en 1',deluxe:'Deluxe',
    kanzenban:'Kanzenban',wideban:'Wideban / Aizoban'}[ge.editionKey]||'Edición normal';
   const maxVol=Object.keys(ge.volumes||{}).reduce((a,n)=>Math.max(a,+n||0),0);
   editions.push({name:ge.publisher+' · '+format,publisher:ge.publisher,
    language:'es',format,editionKey:ge.editionKey,
    volumesPerBook:ge.editionKey==='3in1'?3:ge.editionKey==='kanzenban'?2:1,
    totalVolumes:maxVol,note:'Detectada en catálogos de libros en español',
    source:'isbn-index',cover:'',coverCandidates:[]});
  }
  editions.forEach(e=>{if(!e.coverCandidates?.length){
    e.coverCandidates=editionCoverFromBooks(books,e,m.title);e.cover=e.coverCandidates[0]||'';}
   const isbnEntry=isbnIndexEntry(m.title,e,m);
   if(isbnEntry&&isbnEntry.volumes){
    const indexMax=Object.keys(isbnEntry.volumes).reduce((a,n)=>Math.max(a,+n||0),0);
    if(indexMax>(e.totalVolumes||0)){e.totalVolumes=indexMax;e.exactTotal=true;}
    if(isbnEntry.volumes[1]){
     // ISBN verificado manda sobre cualquier portada de catálogo.
     e.coverCandidates=coverList(isbnCoverChain(isbnEntry.volumes[1]),e.coverCandidates);
     e.cover=e.coverCandidates[0]||'';}}});
  const groups=C.groupEditions(editions,wantedEdition);
  const flat=groups.flatMap(g=>g.editions);
  const langName=l=>({es:'Español','es-la':'Español (Latinoamérica)',ca:'Català',en:'English',ja:'Japonés',ko:'Coreano',zh:'Chino'}[String(l||'').toLowerCase()]||l||'');
  const matchW=e=>wantedEdition&&(e.editionKey===wantedEdition.key||(['deluxe','3in1'].includes(e.editionKey)&&['deluxe','3in1'].includes(wantedEdition.key)));
  const edBtn=e=>{const i=flat.indexOf(e);return `<button class="edition ${matchW(e)?'recommended':''}" data-ed="${i}">
   ${imgTag(coverList(e.coverCandidates,e.cover,editionPlaceholder(m.title,e.name)),"")}<span>
   <h4>${esc(e.name)}${matchW(e)?' · la edición que buscabas':''}</h4>
   <p>${e.totalVolumes?((e.source==='mangabaka'||e.exactTotal)?e.totalVolumes+(e.totalVolumes===1?' tomo':' tomos'):e.inferredTotal?e.totalVolumes+' tomos según el techo de la serie en catálogos ('+(e.localizedMax||e.localizedVolumes||0)+' localizados de esta edición)':'Al menos '+e.totalVolumes+' tomos localizados en catálogos; total por confirmar'):'Tomos por confirmar en las fuentes'}${e.language?' · '+esc(langName(e.language)):''}
   ${e.volumesPerBook>1?' · cada libro reúne '+e.volumesPerBook+' tomos':''}</p>
   ${e.note?`<p>${esc(e.note)}</p>`:''}</span></button>`;};
  const searching=!bakaDone||!booksDone;
  openModal(`<h2>${icon('layers')} Elige edición</h2><p><b>${esc(m.title)}</b>
  ${wantedEdition?`· buscabas <b>${esc(wantedEdition.label)}</b>`:''}</p>
  ${searching?`<p class="muted">Buscando más ediciones en las fuentes… (${flat.length} de momento, puedes elegir ya)</p>`
   :bakaOk?`<p class="muted">${flat.length} ${flat.length===1?'edición conocida':'ediciones conocidas'} en las fuentes, agrupadas por idioma.${m._fallbackDate?' Ediciones del índice guardado en esta web el '+esc(m._fallbackDate)+' (no depende de que mangabaka.org responda).':''}${booksOk?'':' Los catálogos de libros no respondieron: puede faltar alguna edición o portada.'} El número de tomos lo dan las bases de datos según la edición; si la serie sigue, la app lo actualiza sola.</p>`
   :`<p class="warn">Ni MangaBaka ni su copia guardada en la web han dado ediciones de esta serie. ${flat.length===1?'Esta edición sale':'Estas '+flat.length+' ediciones salen'} de catálogos de libros y los totales pueden quedarse cortos. <button id="retryEditions">Reintentar</button></p>`}
  ${groups.map(g=>`<h3 class="ed-group">${esc(g.label)} <small>(${g.editions.length})</small></h3>`+
    g.editions.map(edBtn).join('')).join('')}`);
  opened=true;
  const card=document.querySelector('.modal-card');
  if(card&&render._scroll)card.scrollTop=render._scroll;
  if(card)card.onscroll=()=>{render._scroll=card.scrollTop;};
  document.querySelectorAll('[data-ed]').forEach(b=>b.onclick=()=>{closed=true;addSeries(m,flat[+b.dataset.ed],books);});
  const retry=document.getElementById('retryEditions');
  if(retry)retry.onclick=()=>{bakaFailAt.delete(C.normalizeTitle(m.title));chooseEdition(m);};
 };
 render();
 loadIsbnIndex().then(()=>render());
 loadGeneratedIsbn(m).then(()=>render());
 const jobs=[];
 // Siempre: índice empaquetado al instante + MangaBaka en vivo si llega.
 jobs.push(ensureMangaBaka(m,false,()=>render()).then(ok=>{bakaOk=ok;})
  .catch(()=>{}).finally(()=>{bakaDone=true;render();}));
 if(!booksDone)jobs.push(bookEditions(m.title,m.origin,(b,done,ok)=>{books=b;if(done){booksDone=true;booksOk=ok!==false;}render();},m).catch(()=>{booksDone=true;booksOk=false;render();}));
 render();
 await Promise.allSettled(jobs);
}
async function mangaDexIdFor(m){
 if(m.sourceIds?.mangadex)return m.sourceIds.mangadex;
 if(m.source==='mangadex')return m.sourceId;
 try{const r=await searchMangaDex(m.title,m.origin);
  const exact=r.find(x=>C.normalizeTitle(x.title)===C.normalizeTitle(m.title))||r[0];
  return exact?.sourceId||null;}catch(e){return null;}
}
async function fetchMangaDexCovers(id){
 const covers={};let offset=0;
 for(let page=0;page<4;page++){
  const d=await fetchJson(`https://api.mangadex.org/cover?manga[]=${id}&limit=100&offset=${offset}&order[volume]=asc`);
  for(const c of d.data||[]){const v=parseInt(c.attributes.volume);if(!v)continue;
   const loc=c.attributes.locale||'';
   const rank={'es':0,'es-la':1,'en':2,'ja':3,'ko':3,'zh':3}[loc]??4;
   if(!covers[v]||rank<covers[v].rank)covers[v]={rank,url:`https://uploads.mangadex.org/covers/${id}/${c.attributes.fileName}.256.jpg`};}
  offset+=100;if(offset>=(d.total||0))break;
 }
 const out={};for(const[k,v]of Object.entries(covers))out[k]=v.url;return out;
}
// Consultas extra a catálogos cuando faltan tomos de ESTA edición
// (v2.14, método ISBN general): por editorial e idioma, con caché
// propia de 7 días. Si Open Library no responde no se cachea nada
// (caché envenenada de v2.10); si responde vacío, solo 1 día.
const LS_BOOKS_EXTRA='tomoatomo_books_extra_v2'; // v2: variantes/original/autor (v2.15)
async function extraBooksForEdition(m,edition){
 const pub=(C.canonicalPublisher(edition.publisher)||{}).name||edition.publisher||'';
 if(!pub)return[];
 const key=C.normalizeTitle(m.title)+'|'+C.normalizeTitle(pub)+'|'+(edition.language||'');
 try{const c=JSON.parse(localStorage.getItem(LS_BOOKS_EXTRA)||'{}');
  const h=c[key];
  if(h&&Date.now()-h.at<(h.books&&h.books.length?7:1)*24*3600*1000)return h.books||[];
 }catch(e){}
 const short=pub.replace(/\s+(Editorial|Cómic|Comics|Manga España|España|Ediciones)$/i,'');
 const langQ={es:'spa','es-la':'spa',ca:'cat',en:'eng'}[String(edition.language||'').toLowerCase()];
 // Todas las variantes de título, el original y el autor con la editorial:
 // la obra puede estar registrada como «怪獣8号 1» (Kaiju), «ハイキュー!! 1»
 // (Haikyu) o con el título traducido en la edición española (v2.15).
 const titles=[...new Set([m.title,...C.titleVariantStrings(m.title),
  ...(m.originalTitle?[m.originalTitle]:[])])].filter(Boolean);
 const author=(m.authors||[]).find(a=>a&&a.length>3);
 const queries=[...new Set([
  ...titles.flatMap(t=>['title:"'+t+'" publisher:"'+pub+'"',
   'title:"'+t+'" publisher:"'+short+'"'+(langQ?' language:'+langQ:'')]),
  ...(author?['author:"'+author+'" publisher:"'+short+'"',
   'author:"'+author+'" publisher:"'+pub+'"']:[]),
  '"'+m.title+'" "'+short+'"',
  ...(langQ?['title:"'+m.title+'" language:'+langQ]:[])])];
 let anyOk=false;const out=[];const seen=new Set();
 await Promise.allSettled(queries.map(q=>
  searchOpenLibraryBooks(q,200).then(list=>{anyOk=true;
   for(const b of list){
    if(/color walk|art ?book|guide ?book|data ?book|fan ?book|illustration/i.test(b.title+' '+(b.subtitle||'')))continue;
    const k=C.normalizeTitle(b.title)+'|'+(b.publisher||'')+'|'+(b.isbn||'');
    if(seen.has(k))continue;seen.add(k);out.push(b);}
  },()=>{})));
 if(anyOk)try{const c=JSON.parse(localStorage.getItem(LS_BOOKS_EXTRA)||'{}');
  c[key]={at:Date.now(),books:out.slice(0,400)};
  const keys=Object.keys(c);if(keys.length>25)delete c[keys[0]];
  localStorage.setItem(LS_BOOKS_EXTRA,JSON.stringify(c));}catch(e){}
 return out;
}
async function buildVolumeData(m,edition,books){
 const covers={},candidates={},kind={},meta={},validatedIsbns={};
 const per=edition.volumesPerBook||1;
 books=(books||[]).slice();
 // ¿Cuántos tomos ya tienen vía de portada (exacta, ISBN o índice)?
 // Si faltan, consultas extra por editorial antes de construir.
 await Promise.all([loadIsbnIndex(),loadGeneratedIsbn(m)]);
 const indexEntry0=isbnIndexEntry(m.title,edition,m);
 const covered=new Set(Object.keys((indexEntry0&&indexEntry0.volumes)||{}).map(Number));
 for(const b of books){const n=C.exactVolumeBook(b,m.title,edition,true);
  if(n)covered.add(n);}
 const wantTotal=edition.totalVolumes||0;
 if(wantTotal&&covered.size<wantTotal){
  const extra=await extraBooksForEdition(m,edition);
  const seen=new Set(books.map(b=>C.normalizeTitle(b.title)+'|'+(b.publisher||'')+'|'+(b.isbn||'')));
  for(const b of extra){const k=C.normalizeTitle(b.title)+'|'+(b.publisher||'')+'|'+(b.isbn||'');
   if(!seen.has(k)){seen.add(k);books.push(b);}}
 }
 // 1) Libros exactos de ESTA edición y número: portada exacta. Y, en
 // general, ISBN español único validado de libros exactos o casi
 // exactos sin idioma (looseIsbn: todo lo demás concuerda) para la
 // cadena por ISBN.
 const exactBooks=booksForEdition(books,edition,m.title);
 for(const b of exactBooks){const n=C.exactVolumeBook(b,m.title,edition);if(!n)continue;
  if(b.cover&&!candidates[n]){
   candidates[n]=[b.cover];covers[n]=b.cover;kind[n]='edition';}
  const isbn=C.uniqueSpanishIsbn(b);
  if(isbn&&!validatedIsbns[n])validatedIsbns[n]=isbn;
  if(!meta[n]||!meta[n].isbn)meta[n]={title:b.title,isbn:isbn||b.isbn||'',
   publisher:edition.publisher,year:b.year||null,source:b.source};}
 for(const b of books){
  const n=C.exactVolumeBook(b,m.title,edition,true);
  if(!n||validatedIsbns[n])continue;
  const isbn=C.uniqueSpanishIsbn(b);
  if(isbn)validatedIsbns[n]=isbn;
 }
 // 2) Obras agregadas de Open Library («ONE PIECE 103» con 7 editoriales):
 // su cover_i es de otra edición, pero editions.json trae la edición de
 // cada editorial con su portada e ISBN. Se valida editorial+idioma.
 const langCode={es:'spa','es-la':'spa',ca:'cat',en:'eng',ja:'jpn',ko:'kor',
  zh:'chi',fr:'fre',de:'ger',pt:'por','pt-br':'por',it:'ita',tr:'tur'}
  [String(edition.language||'').toLowerCase()];
 const wantPub=C.normalizeTitle((C.canonicalPublisher(edition.publisher)||{}).name||edition.publisher||'');
 const works=new Map();
 for(const b of books||[]){
  const p=C.parseBookVolume(b.title,b.subtitle);
  const vn=p.volumeNumber;
  // Tomo ya cubierto por el índice ISBN verificado o por ISBN general
  // validado: no gastar consultas a editions.json (apertura rápida).
  if(!b.key||!vn||validatedIsbns[vn]||
     (indexEntry0&&indexEntry0.volumes&&indexEntry0.volumes[vn]))continue;
  const sameFormat=edition.editionKey==='standard'?!p.edition:
   (p.edition&&(p.edition.key===edition.editionKey||
    (['deluxe','3in1'].includes(p.edition.key)&&['deluxe','3in1'].includes(edition.editionKey))));
  if(!sameFormat)continue;
  // Causa general v2.15: la obra de Open Library suele estar registrada
  // bajo el título japonés («怪獣8号 1», «ハイキュー!! 1») con editoriales
  // e idiomas AGREGADOS de todas sus ediciones; exigir título de serie e
  // idioma en ese registro dejaba fuera la edición española entera,
  // aunque dentro de editions.json constara con su ISBN. Ahora la obra
  // solo tiene que ser plausible (editorial de la edición entre las
  // agregadas o ISBN español en el registro) y la validación estricta
  // se hace sobre la edición concreta de editions.json.
  const pubs=(b.publishers||[]).map(pub=>{
   const c=C.canonicalPublisher(pub);return C.normalizeTitle(c?c.name:pub);});
  const hasSpanishIsbn=(b.isbns||[]).some(x=>spanishIsbn(x));
  if(wantPub&&!pubs.includes(wantPub)&&!hasSpanishIsbn)continue;
  // Hasta 4 obras por tomo: la primera puede ser un registro pobre y
  // otra traer la edición buena con ISBN (v2.14).
  const arr=works.get(vn)||[];
  if(arr.length<4&&!arr.includes(b.key))arr.push(b.key);
  works.set(vn,arr);
 }
 const workNums=[...works.keys()].slice(0,200);
 const langKey=String(edition.language||'').toLowerCase();
 for(let i=0;i<workNums.length;i+=8){
  await Promise.allSettled(workNums.slice(i,i+8).map(async n=>{
   // Mejor edición concreta entre TODAS las obras del tomo, no la
   // primera que aparezca: así una obra de spin-off no pisa a la buena.
   let best=null;
   for(const workKey of works.get(n)){
   let d;try{d=await fetchJson('https://openlibrary.org'+workKey+'/editions.json?limit=100',{},8000);}
   catch(e){continue;}
   // Validación estricta (v2.13/v2.15): editorial única coincidente,
   // idioma POSITIVO declarado y coincidente o (sin idioma) ISBN
   // español único + páginas compatibles con el formato, sin
   // marcadores de otro idioma, formato y total de edición
   // coincidentes. «Naruto Català» cae por marcador y el 3 en 1 català
   // de One Piece por sus 592 páginas en edición normal.
   for(const e of d.entries||[]){
    const hasCover=!!(e.covers&&e.covers.length&&e.covers[0]>=0);
    const pubs=(e.publishers||[]).map(pub=>{
     const c=C.canonicalPublisher(pub);return C.normalizeTitle(c?c.name:pub);});
    if(!pubs.length||(wantPub&&!pubs.every(p=>p===wantPub)))continue;
    const langs=(e.languages||[]).map(l=>String(l.key||'').split('/').pop());
    const isbn=C.uniqueSpanishIsbn({isbns:e.isbn_13||[]})||((e.isbn_13||[])[0]||'');
    const pages=Number(e.number_of_pages)||0;
    const langOk=!!langCode&&langs.includes(langCode);
    const looseOk=!langs.length&&['es','es-la','ca'].includes(langKey)&&
     !!C.uniqueSpanishIsbn({isbns:e.isbn_13||[]})&&pages>0&&
     !(edition.editionKey==='standard'&&pages>400)&&
     !((edition.volumesPerBook||1)>1&&pages<350);
    if(langCode&&!langOk&&!looseOk)continue;
    if(langs.length&&langCode&&langs.some(l=>l!==langCode))continue;
    if(['es','es-la','ca'].includes(langKey)&&isbn&&!/^(97884|97913)/.test(isbn))continue;
    // Sin portada en Open Library también vale si el ISBN concuerda:
    // Casa del Libro la sirve por ISBN (v2.14).
    if(!hasCover&&!C.uniqueSpanishIsbn({isbns:e.isbn_13||[]}))continue;
    const parsed=C.parseBookVolume(e.title,e.subtitle);
    if(parsed.volumeNumber&&parsed.volumeNumber!==n)continue;
    if(parsed.editionTotal&&edition.totalVolumes&&parsed.editionTotal!==edition.totalVolumes)continue;
    const sameFormat=edition.editionKey==='standard'?!parsed.edition:
     (parsed.edition&&(parsed.edition.key===edition.editionKey||
      (['deluxe','3in1'].includes(parsed.edition.key)&&['deluxe','3in1'].includes(edition.editionKey))));
    if(!sameFormat)continue;
    const titleNorm=C.normalizeTitle((e.title||'')+' '+(e.subtitle||''));
    if((langKey==='es'||langKey==='es-la')&&/\b(catala|catalan)\b/.test(titleNorm))continue;
    if(langKey==='ca'&&/\b(castellano|espanol|espanola)\b/.test(titleNorm))continue;
    if(langKey&&langKey!=='en'&&/\benglish edition\b/.test(titleNorm))continue;
    if(pages&&edition.editionKey==='standard'&&pages>400)continue;
    if(pages&&(edition.volumesPerBook||1)>1&&pages<350)continue;
    // Título de la edición: exacto/tokens puntúa alto; traducido sin
    // tokens comunes («Ataque a los titanes») solo vale dentro de la
    // misma obra y con todo lo demás estricto; spin-off («Kaiju 8
    // Side B», «Color Walk») nunca es el tomo normal.
    const titleClass=C.entryTitleMatch(m.title,e.title,e.subtitle,n);
    if(titleClass==='spinoff')continue;
    let score=titleClass==='exact'?10:titleClass==='tokens'?8:0;
    if(langOk)score+=6;
    if(spanishIsbn(isbn))score+=4;
    if(hasCover)score+=2;
    if(pages)score+=1;
    if(parsed.volumeNumber===n)score+=2;
    if(!best||score>best.score)best={e,score,hasCover};
   }
   }
   if(best){
    const entry=best.e;
    const entryIsbn=C.uniqueSpanishIsbn({isbns:entry.isbn_13||[]});
    if(entryIsbn&&!validatedIsbns[n])validatedIsbns[n]=entryIsbn;
    if(best.hasCover&&!candidates[n]){
     const url='https://covers.openlibrary.org/b/id/'+entry.covers[0]+'-M.jpg';
     candidates[n]=[url];covers[n]=url;kind[n]='edition';}
    if(!meta[n]||!meta[n].isbn)meta[n]={title:entry.title||'',
     isbn:entryIsbn||(entry.isbn_13||[])[0]||'',
     publisher:edition.publisher,
     year:entry.publish_date?Number(String(entry.publish_date).slice(-4))||null:null,
     source:'openlibrary'};
   }
  }));
 }
 // 3) Portadas por ISBN (método general v2.14): índice propio
 // verificado e ISBN español validado de catálogos para esa edición y
 // número. Cadena: Casa del Libro por ISBN -> Open Library por ISBN ->
 // exacta de catálogo validada -> ficha numerada. Si Casa del Libro da
 // 404, imgFallback cae a la siguiente sin romper la rejilla.
 const isbnEntry=isbnIndexEntry(m.title,edition,m);
 const indexVolumes=(isbnEntry&&isbnEntry.volumes)||{};
 const isbnNums=new Set([...Object.keys(indexVolumes),...Object.keys(validatedIsbns)]
   .map(n=>parseInt(n,10)).filter(n=>n>0));
 for(const n of isbnNums){
  const isbn=validIsbn13(indexVolumes[n]||validatedIsbns[n]||'');
  if(!isbn)continue;
  const chain=isbnCoverChain(isbn);
  // El ISBN validado manda sobre la portada de catálogo: es exacto por
  // construcción (edición+número+idioma+formato concordando).
  candidates[n]=coverList(chain,candidates[n]);
  covers[n]=chain[0];kind[n]='edition';
  meta[n]={...(meta[n]||{}),isbn,
   publisher:(meta[n]&&meta[n].publisher)||edition.publisher,
   source:(meta[n]&&meta[n].source)||'isbn-index'};
 }
 // Total SOLO de esta edición: cifra de la edición o tomos exactos
 // localizados. Nunca el máximo de libros de otra edición.
 let total=edition.totalVolumes||0;
 // Índice ISBN verificado de esta edición: si la edición venía sin
 // cifra (o con una corta de catálogos), el índice manda en el total.
 const indexMax=Object.keys(indexVolumes).reduce((a,n)=>Math.max(a,+n||0),0);
 if(indexMax>total)total=indexMax;
 if(!total&&edition.editionKey==='standard'&&m.totalVolumes)total=m.totalVolumes;
 if(!total&&exactBooks.length)total=Math.max(...exactBooks.map(b=>C.exactVolumeBook(b,m.title,edition)||0));
 const lowestExact=Object.keys(kind).map(Number)
  .filter(n=>kind[n]==='edition'&&candidates[n]).sort((a,b)=>a-b)[0];
 const editionCoverCandidates=candidates[1]&&kind[1]==='edition'?candidates[1]
  :lowestExact?candidates[lowestExact]
  :editionCoverFromBooks(books,edition,m.title);
 for(let n=1;n<=total;n++){
  if(!candidates[n]){
   // Sin portada exacta localizada: ficha numerada, nunca una equivocada.
   candidates[n]=[volumePlaceholder(m.title,edition.name,n)];
   covers[n]=candidates[n][0];kind[n]='none';
  }
  if(!meta[n])meta[n]={};
  if(per>1)meta[n].contains=`Tomos ${containedRange(n,per)}`;
 }
 return{covers,candidates,kind,meta,total,
  editionCover:editionCoverCandidates[0]||'',editionCoverCandidates};
}
function containedRange(n,per){const a=(n-1)*per+1;return a+'–'+(a+per-1);}
async function addSeries(m,edition,books){
 closeModal();toast('Preparando tomos y portadas…');
 await loadIsbnIndex();await loadGeneratedIsbn(m);
 const vd=await buildVolumeData(m,edition,books);
 const id=(m.sourceIds?.mangabaka?'mangabaka-'+m.sourceIds.mangabaka:m.source+'-'+m.sourceId)+'-'+C.normalizeTitle(edition.name).replace(/\s+/g,'-');
 const existing=state.series.find(s=>s.id===id);
 if(existing){toast('Esa edición ya está en tu estantería');openDetail(id);return existing;}
 const s=C.sanitizeSeries({...m,cover:fixCoverUrl(m.cover),coverCandidates:coverList(m.coverCandidates,m.cover),id,wishlist:false,totalVolumes:vd.total,volumes:[],
  editionName:edition.name,publisher:edition.publisher,editionLanguage:edition.language,editionKey:edition.editionKey,
  editionCover:vd.editionCover,editionCoverCandidates:vd.editionCoverCandidates,
  volumesPerBook:edition.volumesPerBook,volumeCovers:vd.covers,volumeCoverCandidates:vd.candidates,
  volumeCoverKind:vd.kind,volumeMeta:vd.meta,
  sourceIds:m.sourceIds||{[m.source]:m.sourceId},coverCheck:220,lastRefreshAt:Date.now()});
 state.series.unshift(s);save();renderLibrary();renderResults();
 toast('Añadida a tu estantería');
 openDetail(s.id);
 return s;
}
$('#manualForm').onsubmit=e=>{e.preventDefault();const fd=new FormData(e.target);
 const s=C.sanitizeSeries({title:fd.get('title'),origin:fd.get('origin'),totalVolumes:0,
  editionName:fd.get('editionName')||'',cover:fd.get('cover'),synopsis:fd.get('synopsis'),source:'manual'});
 state.series.unshift(s);save();renderLibrary();e.target.reset();openDetail(s.id);
 toast('Añadida a mano: sin tomos conocidos en las fuentes');};

/* ---------- Actualización y reparación automática ---------- */
function needsRepair(s){
 if(!s||s.source==='manual')return false;
 // v2.15: portadas guardadas con validaciones antiguas pueden ser de
 // otra edición/idioma o fichas que el método ISBN general ya resuelve
 // (Boruto 1/20 por título partido en Open Library); se reparan una
 // vez, sin perder marcados.
 if((s.coverCheck||0)<220)return true; // v2.20: repara series sin portadas tras un refresco con fuentes caídas (Boruto 0/20)
 if(!s.totalVolumes)return true;
 if(C.editionKeyOf(s)!=='standard'&&!s.editionCover)return true;
 // Portadas viejas no exactas (genérica, tomo reunido, más cercana):
 // se reparan solas al abrir con el criterio estricto de v2.11.
 for(let n=1;n<=(s.totalVolumes||0);n++){
  const k=s.volumeCoverKind?.[n];
  if(k&&k!=='edition'&&k!=='none')return true;
  if(n<=3&&!s.volumeCoverCandidates?.[n]?.length&&!s.volumeCovers?.[n])return true;
 }
 // Series guardadas antes del índice ISBN: si el índice cubre tomos que
 // aún salen con ficha numerada (o sin la cadena por ISBN), se reparan
 // solas al abrir sin perder marcados.
 const isbnEntry=isbnIndexEntry(s.title,{publisher:s.publisher,
  language:s.editionLanguage,editionKey:C.editionKeyOf(s),editionName:s.editionName},s);
 if(isbnEntry&&isbnEntry.volumes){
  for(const n of Object.keys(isbnEntry.volumes)){
   if(+n>(s.totalVolumes||0))continue;
   const chain=s.volumeCoverCandidates?.[n]||[];
   if(s.volumeCoverKind?.[n]!=='edition'||
      !chain.some(u=>/imagessl\.casadellibro\.com/.test(u)))return true;
  }
 }
 return false;
}
async function refreshSeries(s,manual){
 let changed=false;const before=s.totalVolumes||0;
 try{
  // 1) MangaBaka: total de ESTA edición (editorial+formato+idioma)
  const probe={title:s.title,publishers:[],totalVolumes:0,sourceIds:s.sourceIds||{},cover:s.cover,coverCandidates:s.coverCandidates};
  await ensureMangaBaka(probe);
  // Id envenenado por un mal emparejado antiguo (Gaiden 2774 en vez de
  // Fairy Tail 7983): el índice local por título manda y lo corrige,
  // para que el índice ISBN generado consulte el fragmento bueno.
  s.sourceIds={...(s.sourceIds||{}),...(probe.sourceIds||{})};
  const fbHit=await lookupFallback(s.title);
  if(fbHit&&fbHit.sourceId)s.sourceIds={...(s.sourceIds||{}),mangabaka:fbHit.sourceId};
  let sourceTotal=0;
  { // editoriales del índice empaquetado o de MangaBaka en vivo
   const eds=C.parsePublisherEditions(probe.publishers||[]);
   const format=(eds.find(e=>e.editionKey===C.editionKeyOf(s))||{}).format;
   const match=eds.find(e=>C.normalizeTitle(e.publisher)===C.normalizeTitle(s.publisher)&&
     e.editionKey===C.editionKeyOf(s)&&(!s.editionLanguage||!e.language||e.language===s.editionLanguage))
    ||eds.find(e=>C.normalizeTitle(e.publisher)===C.normalizeTitle(s.publisher)&&e.editionKey===C.editionKeyOf(s))
    ||eds.find(e=>e.name===s.editionName);
   if(match?.totalVolumes)sourceTotal=match.totalVolumes;
   else if(C.editionKeyOf(s)==='standard'&&probe.totalVolumes)sourceTotal=probe.totalVolumes;
  }
  if(sourceTotal){
   const reconciled=C.reconcileTotal(s.totalVolumes,sourceTotal,s.volumes);
   if(reconciled!==s.totalVolumes){s.totalVolumes=reconciled;C.ensureVolumes(s);changed=true;}
  }
  // 2) Libros de la edición + MangaDex: portadas por tomo con cadena
  const edition={name:s.editionName,publisher:s.publisher,language:s.editionLanguage,
   editionKey:C.editionKeyOf(s),volumesPerBook:s.volumesPerBook||1,totalVolumes:s.totalVolumes||0};
  await loadIsbnIndex();await loadGeneratedIsbn(s);
  let books=[],booksOk=false;
  try{books=await bookEditions(s.title,s.origin,(b,done,ok)=>{if(done)booksOk=ok!==false;},s);}catch(e){}
  const vd=await buildVolumeData({...s,sourceIds:s.sourceIds},edition,books);
  // ¿Alguna fuente de portadas falló en este refresco? Si el fragmento
  // ISBN generado o el índice curado no bajaron, o los catálogos no
  // respondieron, la reconstrucción puede salir pobre aunque las
  // portadas guardadas sean exactas: nunca se degradan a ficha por un
  // fallo de red (v2.20, Boruto 19/20 -> 0/20 en la reparación v2.19).
  const bakaId=s.sourceIds&&s.sourceIds.mangabaka;
  const sourcesFailed=isbnIndexFailed||(bakaId&&isbnShardFailed.has(bakaId))||!booksOk;
  const exactOf=kind=>Object.values(kind||{}).filter(k=>k==='edition').length;
  const exactBefore=exactOf(s.volumeCoverKind),exactAfter=exactOf(vd.kind);
  const degraded=sourcesFailed&&exactAfter<exactBefore;
  // El total reconstruido (índice ISBN de la edición incluido) manda
  // al alza: una serie guardada encogida a 1 tomo se repara a sus 63
  // sin perder marcados ni precios. Nunca encoge.
  if(vd.total>(s.totalVolumes||0)){s.totalVolumes=vd.total;C.ensureVolumes(s);changed=true;
   // Al encogerse, los marcados más allá del total se truncaron pero
   // los precios propios sobrevivieron: un tomo con precio puesto es
   // un tomo que tiene, se le devuelve el estado obtenido.
  }
  if((s.totalVolumes||0)>before)
   for(const n of Object.keys(s.volumePrices||{}))
    if(+n>=1&&+n<=s.totalVolumes&&!s.volumes[+n-1])s.volumes[+n-1]=1;
  const isPlaceholder=u=>!u||String(u).startsWith('data:image/svg');
  if(s.editionCover!==vd.editionCover){
   // Con fuentes caídas, una portada de colección exacta guardada no
   // se sustituye por la ficha numerada de una reconstrucción pobre.
   if(!(degraded&&isPlaceholder(vd.editionCover)&&!isPlaceholder(s.editionCover))){
    s.editionCover=vd.editionCover;s.editionCoverCandidates=vd.editionCoverCandidates;changed=true;}}
  s.volumeCovers=s.volumeCovers||{};s.volumeCoverCandidates=s.volumeCoverCandidates||{};s.volumeCoverKind=s.volumeCoverKind||{};
  for(let n=1;n<=(s.totalVolumes||0);n++){
   // Criterio estricto: la portada guardada se sustituye por la exacta
   // o por la ficha numerada; ninguna equivocada sobrevive al refresco
   // con las fuentes respondiendo. Si alguna fuente falló, la exacta
   // guardada se conserva: un fallo de red no borra portadas.
   if(vd.candidates[n]?.length){
    if(degraded&&vd.kind[n]!=='edition'&&s.volumeCoverKind[n]==='edition'&&
       s.volumeCoverCandidates[n]?.length&&!isPlaceholder(s.volumeCoverCandidates[n][0])){
     // conservar la exacta guardada
    }else{
     if(s.volumeCovers[n]!==vd.covers[n]||s.volumeCoverKind[n]!==vd.kind[n])changed=true;
     s.volumeCoverCandidates[n]=vd.candidates[n];s.volumeCovers[n]=vd.covers[n];
     s.volumeCoverKind[n]=vd.kind[n];}}
   if(vd.meta[n]&&Object.keys(vd.meta[n]).length)s.volumeMeta={...(s.volumeMeta||{}),[n]:{...(s.volumeMeta?.[n]||{}),...vd.meta[n]}};
  }
  // coverCheck solo sube si la reconstrucción no salió degradada por
  // fuentes caídas; si no, la serie se repara de nuevo en la siguiente
  // apertura en vez de quedarse sin portadas para siempre.
  if(!degraded)s.coverCheck=220;
 }catch(e){if(manual)toast('No se pudo actualizar ahora');}
 const after=s.totalVolumes||0;
 if(after>before)toast(`Hay ${after-before} tomo${after-before>1?'s':''} nuevo${after-before>1?'s':''} de ${s.title}`);
 else if(manual)toast(after?'Datos al día: '+after+' tomos conocidos':'Aún sin tomos conocidos en las fuentes');
 s.lastRefreshAt=Date.now();save();
 if(currentId===s.id)renderDetail();
 renderLibrary();
 return changed;
}
let repairRunning=false;
const repairAttempted=new Map();
async function repairSavedSeries(){
 if(repairRunning)return;repairRunning=true;
 await loadIsbnIndex();
 for(const s of state.series){await loadGeneratedIsbn(s);
  // Si la reparación salió degradada por fuentes caídas, coverCheck
  // no sube y se reintenta en la siguiente apertura de la app; dentro
  // de la misma sesión no se machaca cada vez que llega la nube.
  if(Date.now()-(repairAttempted.get(s.id)||0)<10*60*1000)continue;
  if(needsRepair(s)){repairAttempted.set(s.id,Date.now());
   try{await refreshSeries(s,false);}catch(e){}
   await sleep(300);}} // ceder el hilo entre series
 repairRunning=false;
}

/* ---------- Ficha y tomos ---------- */
$('#detailClose').onclick=closeDetail;
function openDetail(id){const wasHidden=$('#detail').classList.contains('hidden');
 currentId=id;saveNav();renderDetail();$('#detail').classList.remove('hidden');$('#detail').scrollTop=0;
 if(wasHidden)overlayOpened();
 const s=current();if(!s)return;
 ensureCatalogPrices([s],()=>{if(currentId===id)renderDetail();});
 if(needsRepair(s)||Date.now()-(s.lastRefreshAt||0)>24*3600*1000)refreshSeries(s,false);
 else loadGeneratedIsbn(s).then(()=>{if(currentId===id&&needsRepair(s))refreshSeries(s,false);});}
function current(){return state.series.find(s=>s.id===currentId);}
const stateLabel=v=>['Sin marcar','Obtenido','Obtenido y leído'][v];
const stateIcon=v=>['bookmark','check','book'][v];
const parsePriceEs=v=>{const n=parseFloat(String(v||'').trim().replace(/\s/g,'').replace(',','.'));return isFinite(n)&&n>0?Math.round(n*100)/100:0;};
const fmtEur=n=>Number(n||0).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
const genreEs=g=>({Action:'Acción',Adventure:'Aventura',Comedy:'Comedia',Drama:'Drama',Fantasy:'Fantasía',
 Horror:'Terror',Mystery:'Misterio',Romance:'Romance','Sci-Fi':'Ciencia ficción','Science Fiction':'Ciencia ficción',
 'Slice of Life':'Vida cotidiana',Sports:'Deportes',Supernatural:'Sobrenatural',Thriller:'Suspense',
 Psychological:'Psicológico',Historical:'Histórico',Mecha:'Mecha',Music:'Música',School:'Escolar'}[g]||g);
const kindLabel=k=>({'oferta':'Oferta','segunda-mano':'Segunda mano'}[k]||'');
function renderDetail(){
 const s=current();if(!s)return;
 const st=C.seriesStats(s),miss=C.nextMissing(s),unread=C.nextUnread(s);
 $('#detailBody').innerHTML=`<div class="detail-inner">
 <div class="detail-head">${imgTag(displayCovers(s),"")}
 <div>${originBadge(s.origin)}<span class="badge">${esc(statusEs(s.status))}</span>
 ${s.year?`<span class="badge">${esc(s.year)}</span>`:''}${s.score?`<span class="badge">${icon('star')} ${esc(s.score)}</span>`:''}
 <h2 style="margin:8px 0">${esc(s.title)}</h2>
 ${s.editionName?`<p class="edition" style="color:#5a54d1;font-weight:700">${icon('layers')} ${esc(s.editionName)}</p>`:''}
 ${s.originalTitle&&C.normalizeTitle(s.originalTitle)!==C.normalizeTitle(s.title)?`<p class="muted">${esc(s.originalTitle)}</p>`:''}
 ${s.authors.length?`<p class="muted">${icon('pen')} ${esc(s.authors.join(', '))}</p>`:''}
 <p>${s.genres.map(g=>`<span class="badge">${esc(genreEs(g))}</span>`).join(' ')}</p>
 <div class="stars">${[1,2,3,4,5].map(n=>`<button data-star="${n}" class="${s.rating>=n?'on':''}" aria-label="${n} estrellas">${icon('star')}</button>`).join('')}</div>
 </div></div>
 <div id="synopsisBox"></div>
 <div class="bar"><i style="width:${st.pctOwned}%"></i></div>
 <p>${st.total?`<b>${st.owned}/${st.total}</b> tomos obtenidos (${st.pctOwned}%) · <b>${st.read}</b> leídos`:'<b>Tomos por confirmar</b> en las fuentes todavía'}
 ${miss?`· te falta el <b>${miss}</b>`:''}${unread?`· siguiente por leer: <b>${unread}</b>`:''}
 ${st.complete?`· ${icon('trophy')} ¡Colección completa!`:''}</p>
 ${(()=>{const money=C.seriesSpent(s,catalogFor(s));return money.spent?`<p class="muted">Invertido en esta serie: <b>${fmtEur(money.spent)}</b>${money.saved?` · ahorrado ${fmtEur(money.saved)} en ofertas/segunda mano`:''}</p>`:'';})()}
 <p class="muted">${s.totalVolumes?s.totalVolumes+' tomos conocidos según las fuentes':'Aún no hay tomos conocidos en las fuentes'}.
 Si salen más, la app los añade sola al actualizar.</p>
 <div class="legend"><span class="badge st0">Sin marcar</span><span class="badge st1">Obtenido</span>
 <span class="badge st2">Obtenido y leído</span><span class="muted">Toca la portada para cambiar el estado</span></div>
 ${highlightVol&&highlightVol.id===s.id?`<div class="highlight-banner">${icon('barcode')}
  <span>Tomo <b>${highlightVol.n}</b> buscado por ISBN · ahora: <b>${stateLabel(s.volumes[highlightVol.n-1]||0)}</b></span>
  <button id="highlightCycle">Cambiar estado</button></div>`:''}
 ${undoComplete&&undoComplete.id===s.id?`<div class="highlight-banner">${icon('check')}
  <span>Colección completada.</span><button id="undoCompleteBtn">Deshacer</button></div>`:''}
 <div class="volumes">${s.volumes.map((v,i)=>{const n=i+1;return `
  <div class="volwrap${highlightVol&&highlightVol.id===s.id&&highlightVol.n===n?' vol-highlight':''}" data-volwrap="${n}"><button class="vol st${v}" data-vol="${i}" aria-label="Tomo ${n}, ${stateLabel(v)}">
  ${imgTag(volumeCandidates(s,n),"Portada del tomo "+n)}
  <span class="shade"><span class="num">${n}</span><span class="state">${icon(stateIcon(v))} ${['sin marcar','tengo','leído'][v]}</span>${(()=>{const info=C.volumePriceInfo(s,n,catalogFor(s));return info.price?`<span class="pricebadge">${fmtEur(info.price)}${info.custom&&kindLabel(info.kind)?' · '+kindLabel(info.kind):info.source==='catalogo'?' · normal':info.source==='habitual'?' · habitual':''}</span>`:'';})()}</span></button>
  <button class="info" data-volinfo="${n}" aria-label="Ficha del tomo ${n}">${icon('info')}</button></div>`;}).join('')}</div>
 ${s.extras.length?`<h3>Especiales y extras</h3><div class="volumes">${s.extras.map((e,i)=>`
  <div class="volwrap"><button class="vol st${e.state}" data-extra="${i}"><span class="shade"><span class="num">${icon('spark')}</span>
  <span class="state">${esc(e.name)}</span></span></button></div>`).join('')}</div>`:''}
 <div class="rangebox">
  <label>Desde el tomo<input id="rangeFrom" type="number" min="1" value="1"></label>
  <label>Hasta el tomo<input id="rangeTo" type="number" min="1" value="${s.volumes.length}"></label>
  <label>Marcar como<select id="rangeState"><option value="1">Obtenidos</option><option value="2">Obtenidos y leídos</option><option value="0">Sin marcar</option></select></label>
  <button class="primary" id="rangeApply">Aplicar rango</button></div>
 ${s.volumes.some(v=>v===0)?`<div class="row"><button class="primary" id="completeBtn">${icon('trophy')}
  Completar colección · marcar los ${s.volumes.filter(v=>v===0).length} que faltan como obtenidos</button></div>`:''}
 <div class="row">
  <label style="flex:1">Precio habitual por tomo (€)<input id="priceInput" type="text" inputmode="decimal" value="${s.pricePerVolume?String(s.pricePerVolume).replace('.',','):''}">
  <small class="muted">Si lo dejas vacío, cada tomo usa su precio normal de portada, que puede variar dentro de la colección. Pon aquí un habitual solo si pagas siempre lo mismo (ej. con descuento); el precio propio de un tomo (botón ⓘ) manda sobre todo.</small></label>
 </div>
 ${s.pricePerVolume&&catalogFor(s)?`<div class="row"><button id="dropHabitual">Quitar el habitual y usar el precio normal de cada tomo</button></div>`:''}
 <div class="row" style="margin-top:10px">
  <button id="refreshBtn">${icon('spark')} Actualizar datos y tomos</button>
  <button id="addExtra">${icon('plus')} Añadir especial/extra</button>
  <button id="deleteSeries">${icon('trash')} Eliminar serie</button>
 </div>
 <label style="display:block;margin-top:14px">Tu nota<textarea id="noteInput" rows="3" placeholder="Dónde lo compras, estado de los tomos…">${esc(s.note)}</textarea></label>
 </div>`;
 synopsisHtml(s.synopsis,'synopsisText').then(html=>{const box=$('#synopsisBox');if(box){box.innerHTML=html;fillSynopsis(s.synopsis,'synopsisText');}});
 const touch=()=>{s.updatedAt=Date.now();save();renderDetail();renderLibrary();};
 const setVol=(i,val)=>{const prev=s.volumes[i];s.volumes[i]=val;
   if(prev===0&&val>=1)recordAcquired(s,i+1);
   if(val===0&&Array.isArray(s.acquiredLog))s.acquiredLog=s.acquiredLog.filter(r=>r.vol!==i+1);
   if(val===2&&prev!==2){s.lastReadAt=Date.now();
   s.readLog=[...(s.readLog||[]).filter(r=>r.vol!==i+1),{at:Date.now(),vol:i+1}].slice(-500);}touch();};
 document.querySelectorAll('[data-vol]').forEach(b=>b.onclick=()=>{const i=+b.dataset.vol;setVol(i,C.cycleState(s.volumes[i]));});
 document.querySelectorAll('[data-volinfo]').forEach(b=>b.onclick=()=>openVolume(s,+b.dataset.volinfo,setVol));
 document.querySelectorAll('[data-extra]').forEach(b=>b.onclick=()=>{const e=s.extras[+b.dataset.extra];
  e.state=C.cycleState(e.state);if(e.state===2)s.lastReadAt=Date.now();touch();});
 document.querySelectorAll('[data-star]').forEach(b=>b.onclick=()=>{s.rating=s.rating===+b.dataset.star?0:+b.dataset.star;touch();});
 $('#rangeApply').onclick=()=>{const from=parseInt($('#rangeFrom').value,10),to=parseInt($('#rangeTo').value,10),
   val=+$('#rangeState').value;
  if(!isFinite(from)||!isFinite(to)||from<1||to<1||from>s.volumes.length||to>s.volumes.length){
   toast('Rango no válido: escribe tomos entre 1 y '+s.volumes.length);return;}
  const a=Math.min(from,to),b=Math.max(from,to);
  if(val===2){s.lastReadAt=Date.now();
   for(let n=a;n<=b;n++)if(s.volumes[n-1]!==2)
    s.readLog=[...(s.readLog||[]).filter(r=>r.vol!==n),{at:Date.now(),vol:n}].slice(-500);}
  for(let n=a;n<=b;n++){if(s.volumes[n-1]===0&&val>=1)recordAcquired(s,n);
   if(val===0&&Array.isArray(s.acquiredLog))s.acquiredLog=s.acquiredLog.filter(r=>r.vol!==n);}
  C.applyRange(s,from,to,val);touch();toast('Rango aplicado: tomos '+a+'–'+b);};
 const completeBtn=$('#completeBtn');
 if(completeBtn)completeBtn.onclick=()=>{
  const missing=s.volumes.filter(v=>v===0).length;
  if(!confirm('¿Marcar los '+missing+' tomos que faltan de «'+s.title+'» como obtenidos? Los leídos se quedan como están. Podrás deshacerlo.'))return;
  undoComplete={id:s.id,volumes:s.volumes.slice(),
   acquiredLog:JSON.parse(JSON.stringify(s.acquiredLog||[]))};
  s.volumes.forEach((v,i)=>{if(v===0){s.volumes[i]=1;recordAcquired(s,i+1);}});
  touch();toast('Colección completada');};
 const undoBtn=$('#undoCompleteBtn');
 if(undoBtn)undoBtn.onclick=()=>{
  s.volumes=undoComplete.volumes.slice();s.acquiredLog=undoComplete.acquiredLog;
  undoComplete=null;touch();toast('Completar deshecho');};
 const hlBtn=$('#highlightCycle');
 if(hlBtn)hlBtn.onclick=()=>{const i=highlightVol.n-1;setVol(i,C.cycleState(s.volumes[i]||0));};
 $('#priceInput').onchange=e=>{s.pricePerVolume=parsePriceEs(e.target.value);save();renderDetail();};
 const dropHabitual=$('#dropHabitual');
 if(dropHabitual)dropHabitual.onclick=()=>{s.pricePerVolume=0;s.updatedAt=Date.now();
  save();renderDetail();toast('Sin habitual: cada tomo usa su precio normal');};
 $('#noteInput').onchange=e=>{s.note=e.target.value;save();};
 $('#refreshBtn').onclick=()=>refreshSeries(s,true);
 $('#addExtra').onclick=()=>{const name=prompt('Nombre del especial (ej. «Guía oficial», «Tomo 0»)');
  if(name){s.extras.push({name,state:0});touch();}};
 $('#deleteSeries').onclick=()=>{if(confirm(`¿Eliminar «${s.title}» de tu colección?`)){
  state.series=state.series.filter(x=>x.id!==s.id);save();
  closeDetail();toast('Serie eliminada');}};
}
function openVolume(s,n,setVol){
 const meta=s.volumeMeta?.[n]||{},v=s.volumes[n-1],coverKind=s.volumeCoverKind?.[n]||'';
 const catalog=catalogFor(s),info=C.volumePriceInfo(s,n,catalog);
 openModal(`<div class="vol-detail">${imgTag(volumeCandidates(s,n).map(u=>u.replace('imagessl.casadellibro.com/a/l/t5/','imagessl.casadellibro.com/a/l/t7/')),"Portada del tomo "+n)}
 <div><h2 style="margin:0">${esc(s.title)}</h2><p><b>Tomo ${n}</b>${s.editionName?' · '+esc(s.editionName):''}</p>
 ${meta.contains?`<p>Reúne los ${esc(meta.contains.toLowerCase())} de la edición normal.</p>`:''}
 ${coverKind==='edition'?'<p class="muted">Portada exacta de esta edición y este número, localizada en catálogos de libros.</p>':''}
 ${coverKind==='none'?'<p class="muted">No se ha localizado la portada exacta de esta edición y número en los catálogos; se muestra la ficha numerada en vez de la portada de otra edición.</p>':''}
 ${meta.title?`<p class="muted">${esc(meta.title)}</p>`:''}
 ${meta.publisher?`<p>Editorial: ${esc(meta.publisher)}</p>`:''}
 ${meta.year?`<p>Año: ${esc(meta.year)}</p>`:''}
 ${meta.isbn?`<p>ISBN: ${esc(meta.isbn)}</p>`:''}
 </div></div>
 <div class="statebtns">${[0,1,2].map(x=>`<button data-setvol="${x}" class="${v===x?'on'+x:''}">${icon(stateIcon(x))} ${stateLabel(x)}</button>`).join('')}</div>
 <div class="pricebox">
  <label>Lo que te costó este tomo (€)
   <input id="volPrice" type="text" inputmode="decimal"
    value="${info.custom?String(info.price).replace('.',','):''}" placeholder="${info.price?fmtEur(info.price)+(info.source==='habitual'?' (habitual)':' (precio normal)'):'Sin precio'}"></label>
  <label>Tipo de compra
   <select id="volPriceKind">
    <option value="" ${info.kind===''?'selected':''}>Normal</option>
    <option value="oferta" ${info.kind==='oferta'?'selected':''}>Oferta</option>
    <option value="segunda-mano" ${info.kind==='segunda-mano'?'selected':''}>Segunda mano</option>
   </select></label>
  <div class="row">
   <button class="primary" id="volPriceSave">Guardar precio</button>
   ${info.custom?`<button id="volPriceReset">Usar el precio ${s.pricePerVolume?'habitual':'normal'}</button>`:''}
  </div>
  <p class="muted">${info.custom?'Este tomo tiene precio propio'+(kindLabel(info.kind)?' ('+kindLabel(info.kind).toLowerCase()+')':'')+'.':info.source==='habitual'?'Sin precio propio: cuenta tu precio habitual de la serie.':info.source==='catalogo'?'Sin precio propio: cuenta el precio normal de portada de este tomo. Si te costó distinto, escribe lo que pagaste.':'Sin precio conocido para este tomo: escribe lo que pagaste si quieres que sume.'}
  ${(()=>{const normal=catalog&&Number(catalog[n])>0?Number(catalog[n]):0;
   return normal&&info.source!=='catalogo'?'El precio normal de portada de este tomo es '+fmtEur(normal)+'.':'';})()}
  Solo suma a lo invertido si el tomo está obtenido.</p>
 </div>`);
 document.querySelectorAll('[data-setvol]').forEach(b=>b.onclick=()=>{closeModal();setVol(n-1,+b.dataset.setvol);});
 $('#volPriceSave').onclick=()=>{
  const raw=$('#volPrice').value.trim(),kind=$('#volPriceKind').value;
  const price=raw===''?0:parsePriceEs(raw); // vacío = quitar el propio y volver al habitual/normal
  if(!s.volumePrices)s.volumePrices={};
  if(price>0)s.volumePrices[n]={price:Math.round(price*100)/100,kind};
  else delete s.volumePrices[n];
  s.updatedAt=Date.now();save();renderDetail();openVolume(s,n,setVol);
  toast(price>0?'Precio del tomo '+n+' guardado':'Tomo '+n+' sin precio propio: cuenta el '+(s.pricePerVolume?'habitual':'normal'));};
 const reset=$('#volPriceReset');
 if(reset)reset.onclick=()=>{if(s.volumePrices)delete s.volumePrices[n];
  s.updatedAt=Date.now();save();renderDetail();openVolume(s,n,setVol);toast('Tomo '+n+' con el precio '+(s.pricePerVolume?'habitual':'normal'));};
}

/* ---------- Me faltan (v3.0) ---------- */
function downloadText(name,text,type){
 const blob=new Blob([text],{type:type||'text/plain;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);
}
function renderMissing(){
 const box=$('#missingBox');if(!box)return;
 ensureCatalogPrices(state.series,()=>{
  if(!$('#view-missing').classList.contains('hidden'))renderMissing();});
 const report=C.missingReport(state.series,catalogBySeriesId);
 if(!state.series.length){
  box.innerHTML=`<div class="empty"><svg class="empty-icon"><use href="#i-list"/></svg>
  <h2>Tu estantería está vacía</h2><p>Añade una serie y aquí verás, agrupados por edición, todos los tomos que te faltan.</p>
  <button class="primary" data-goto="search">Buscar una serie</button></div>`;
  return;
 }
 const costNote=report.costKnownVolumes
  ?`Coste estimado de los ${report.costKnownVolumes} con precio conocido: <b>${fmtEur(report.totalCost)}</b>`+
   (report.costKnownVolumes<report.totalMissing?' (del resto no consta precio normal en el índice: pon un precio habitual en su ficha y se estimará)':'')
  :'Sin precios conocidos todavía: cuando el índice tenga el precio normal de esos tomos, o pongas un precio habitual en su ficha, aquí saldrá el coste estimado.';
 box.innerHTML=`
 <div class="cards">
  <div class="stat"><b>${report.totalMissing}</b><span>tomos te faltan en total</span></div>
  <div class="stat"><b>${report.groups.length}</b><span>${report.groups.length===1?'colección incompleta':'colecciones incompletas'}</span></div>
  ${report.costKnownVolumes?`<div class="stat"><b>${fmtEur(report.totalCost)}</b><span>coste estimado (${report.costKnownVolumes} tomos con precio)</span></div>`:''}
 </div>
 <p class="muted">${costNote}</p>
 <div class="row missing-actions">
  <button class="primary" id="missingShare">${icon('share')} Compartir lista</button>
  <button id="missingCopy">${icon('list')} Copiar texto</button>
  <button id="missingTxt">${icon('download')} Exportar texto</button>
  <button id="missingCsv">${icon('download')} Exportar CSV</button>
 </div>
 ${report.groups.length?report.groups.map(g=>`
  <button class="result missing-group" data-open="${esc(g.id)}">
   ${imgTag(displayCovers(state.series.find(x=>x.id===g.id)||{}),"")}
   <div style="flex:1;text-align:left"><h3>${esc(g.title)}</h3>
   ${g.editionName?`<p class="edition">${esc(g.editionName)}</p>`:''}
   <p>Te faltan: <b>${esc(g.ranges)}</b> · ${g.count} de ${g.total} tomos</p>
   <p class="muted">${g.estCost!==null
     ?'Coste estimado: <b>'+fmtEur(g.estCost)+'</b> ('+
      (g.estBasis==='catalogo'
        ?(g.estMin<g.estMax?'precio normal de cada tomo, entre '+fmtEur(g.estMin)+' y '+fmtEur(g.estMax)
                            :'precio normal de '+fmtEur(g.estPrice)+' por tomo')
        :fmtEur(g.estPrice)+' por tomo'+
         (g.estBasis==='media-precios-propios'?', media de tus precios propios':' habitual'))+
      (g.estKnown<g.count?', de los '+g.estKnown+' con precio conocido':g.estFallback?', y '+g.estFallback+(g.estFallback===1?' estimado':' estimados')+' por la media de tus precios propios':'')+')'
     :'Sin precio conocido para estimar el coste'}</p></div></button>`).join('')
  :`<p class="muted">${icon('trophy')} No te falta ningún tomo de las colecciones con total conocido.</p>`}
 ${report.unknown.length?`<h3>Total por confirmar</h3>
  <p class="muted">De estas series las fuentes aún no dan el total, así que no se puede saber qué falta:</p>
  ${report.unknown.map(u=>`<div class="result"><div style="flex:1"><h3>${esc(u.title)}</h3>
   ${u.editionName?`<p>${esc(u.editionName)}</p>`:''}</div></div>`).join('')}`:''}`;
 document.querySelectorAll('#missingBox [data-open]').forEach(el=>
  el.onclick=()=>openDetail(el.dataset.open));
 const text=C.missingText(report);
 $('#missingShare').onclick=async()=>{
  if(navigator.share){try{await navigator.share({title:'Me faltan · Tomo a Tomo',text});return;}catch(e){if(e&&e.name==='AbortError')return;}}
  try{await navigator.clipboard.writeText(text);toast('Lista copiada para compartir');}
  catch(e){downloadText('me-faltan.txt',text);}
 };
 $('#missingCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText(text);toast('Lista copiada');}
  catch(e){toast('No se pudo copiar; usa Exportar texto');}
 };
 $('#missingTxt').onclick=()=>downloadText('me-faltan.txt',text);
 $('#missingCsv').onclick=()=>downloadText('me-faltan.csv',C.missingCsv(report),'text/csv;charset=utf-8');
}

/* ---------- Resumen ---------- */
const monthLabel=ym=>{const[y,m]=ym.split('-').map(Number);
 return new Date(y,m-1,1).toLocaleDateString('es-ES',{month:'short',year:'numeric'});};
function monthBars(rows,fmt){
 const max=Math.max(...rows.map(r=>r.value),1);
 return rows.map(r=>`<div class="monthrow"><span>${esc(monthLabel(r.month))}</span>
  <div class="bar"><i style="width:${Math.round(r.value/max*100)}%"></i></div>
  <b>${fmt(r.value)}</b></div>`).join('');
}
function renderSummary(){
 ensureCatalogPrices(state.series,()=>{
  if(!$('#view-summary').classList.contains('hidden'))renderSummary();});
 const s=C.summary(state.series,catalogBySeriesId),
  ex=C.extendedStats(state.series,catalogBySeriesId);
 const report=C.missingReport(state.series,catalogBySeriesId);
 const card=(v,l)=>`<div class="stat"><b>${v}</b><span>${l}</span></div>`;
 $('#summaryCards').innerHTML=card(s.series,s.series===1?'serie en tu estantería':'series en tu estantería')+card(s.owned,'tomos obtenidos')+
  card(s.read,'tomos leídos')+card(s.pending,'tomos que te faltan')+card(s.unreadOwned,'en casa sin leer')+
  card(s.pctOwned+'%','de la colección')+card(ex.pctReadOfOwned+'%','leído de lo que tienes')+
  card(ex.pctReadOfTotal+'%','leído del total conocido')+card(s.completeSeries,'series completas')+
  card(s.readThisMonth,'leídos este mes')+(s.spent?card(fmtEur(s.spent),'invertido en tomos obtenidos'):'')+
  (ex.avgPrice?card(fmtEur(ex.avgPrice),'precio medio por tomo ('+ex.pricedOwned+' con precio)'):'')+
  (report.costKnownVolumes?card(fmtEur(report.totalCost),'coste estimado de lo que falta con precio'):'')+
  (s.saved?card(fmtEur(s.saved),'ahorrado en ofertas/segunda mano'):'')+
  (s.deals+s.secondHand?card(s.deals+s.secondHand,'tomos de oferta o segunda mano'):'');
 $('#summaryOrigins').innerHTML='<h3>Por origen</h3>'+Object.entries(s.byOrigin).map(([o,v])=>
  `<div class="result"><div style="flex:1"><h3>${o}</h3><p>${v.series} series · ${v.owned}/${v.total} tomos · ${v.read} leídos</p>
  <div class="bar"><i style="width:${v.total?Math.round(v.owned/v.total*100):0}%"></i></div></div></div>`).join('');
 $('#summaryEditions').innerHTML=Object.keys(s.byEdition).length?'<h3>Por edición</h3>'+Object.entries(s.byEdition).map(([o,v])=>
  `<div class="result"><div><h3>${esc(o)}</h3><p>${v.series} series · ${v.owned} tomos obtenidos · ${v.read} leídos</p></div></div>`).join(''):'';
 $('#summaryPublishers').innerHTML=ex.byPublisher.length?'<h3>Por editorial</h3>'+ex.byPublisher.map(v=>
  `<div class="result"><div style="flex:1"><h3>${esc(v.publisher)}</h3>
   <p>${v.series} ${v.series===1?'serie':'series'} · ${v.owned}/${v.total} tomos · ${v.read} leídos · te faltan ${v.pending}${v.spent?' · invertido '+fmtEur(v.spent):''}</p>
   <div class="bar"><i style="width:${v.total?Math.round(v.owned/v.total*100):0}%"></i></div></div></div>`).join(''):'';
 $('#summaryMonths').innerHTML=
  (ex.readByMonth.length?'<h3>Lectura por mes</h3>'+monthBars(ex.readByMonth,v=>v+(v===1?' tomo':' tomos')):'')+
  (ex.spentByMonth.length?'<h3>Gasto por mes</h3><p class="muted">Solo tomos marcados como obtenidos desde v3.0, que es cuando la app empezó a guardar la fecha; de los anteriores no consta cuándo los compraste.</p>'
    +monthBars(ex.spentByMonth,v=>fmtEur(v))
   :'<h3>Gasto por mes</h3><p class="muted">Aún sin datos: la fecha de compra solo se guarda en los tomos que marques como obtenidos desde v3.0. El gasto total y por editorial sí están arriba.</p>');
 $('#lastRead').innerHTML=s.lastRead.length?s.lastRead.map(x=>
  `<div class="result">${imgTag(displayCovers(state.series.find(y=>y.id===x.id)||x),"")}<div><h3>${esc(x.title)}</h3>
  <p>Última lectura: ${new Date(x.at).toLocaleDateString('es-ES')}</p></div></div>`).join('')
  :'<p class="muted">Marca un tomo como leído y aparecerá aquí.</p>';
 const shop=state.series.filter(x=>C.nextMissing(x)).map(x=>({x,n:C.nextMissing(x)})).slice(0,10);
 $('#shoppingList').innerHTML=(shop.length?shop.map(({x,n})=>
  `<div class="result">${imgTag(volumeCandidates(x,n),"")}<div><h3>${esc(x.title)}</h3>
  <p>Te falta el tomo <b>${n}</b>${x.editionName?' · '+esc(x.editionName):''}</p></div></div>`).join('')
  :'<p class="muted">No te falta ningún tomo de lo que sigues.</p>')+
  `<div class="row" style="margin-top:10px"><button class="primary" data-goto="missing">${icon('list')} Ver todo lo que me falta (${report.totalMissing} tomos)</button></div>`;
}

/* ---------- Ajustes y copia ---------- */
function syncSettings(){$('#contentLang').value=settings.contentLang||'es';$('#googleKey').value=settings.googleKey||'';}
$('#contentLang').onchange=e=>{settings.contentLang=e.target.value;settings.askedLang=true;saveSettings();
 toast('Idioma de sinopsis guardado');if(currentId)renderDetail();};
$('#googleKey').onchange=e=>{settings.googleKey=e.target.value.trim();saveSettings();toast('Clave guardada en este dispositivo');};
$('#exportBtn').onclick=()=>{const blob=new Blob([JSON.stringify({app:'tomo-a-tomo',version:2,
 exportedAt:new Date().toISOString(),series:state.series},null,2)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='tomo-a-tomo-copia.json';a.click();
 URL.revokeObjectURL(a.href);$('#backupStatus').textContent='Copia exportada con '+state.series.length+(state.series.length===1?' serie.':' series.');};
$('#importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;
 try{const s=C.sanitizeBackup(JSON.parse(await f.text()));if(!s.valid)throw new Error('formato');
  if(!confirm(`La copia trae ${s.series.length} ${s.series.length===1?'serie':'series'}. ¿Sustituir tu colección actual?`))return;
  state.series=s.series;closeDetail();
  save();renderLibrary();toast('Copia importada');
 }catch(err){toast('Ese archivo no es una copia válida');}};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;$('#installBtn').classList.remove('hidden');});
$('#installBtn').onclick=async()=>{if(deferredInstall){deferredInstall.prompt();deferredInstall=null;}};
if('serviceWorker' in navigator){
 const hadController=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.register('sw.js?v=3.2').then(reg=>{reg.update().catch(()=>{});}).catch(()=>{});
 // SW nuevo activado: recargar una sola vez para servir cáscara y datos
 // de la misma versión, sin mezclar HTML nuevo con JS viejo.
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(!hadController)return;
  try{if(sessionStorage.getItem('tomo-sw-reload-3.2'))return;
   sessionStorage.setItem('tomo-sw-reload-3.2','1');}catch(e){}
  location.reload();
 });
}
syncSettings();renderLibrary();askLanguage();
// Reparación en segundo plano sin bloquear la apertura: cuando el
// navegador esté libre (o a los 2,5 s), nunca en el camino de pintar.
const deferRepair=()=>{if('requestIdleCallback' in window)
 requestIdleCallback(()=>repairSavedSeries(),{timeout:4000});
 else setTimeout(repairSavedSeries,2500);};
deferRepair();
// Recargar te deja donde estabas: misma pestaña y misma serie abierta.
try{const nav=JSON.parse(localStorage.getItem(LS_NAV)||'{}');
 navOpenId=nav.openId||null;
 if(nav.shelfTab==='wishlist')nav.shelfTab='not-started'; // v2.22: deseos fuera
 if(SHELF_TABS.some(t=>t.key===nav.shelfTab)&&nav.shelfTab!==shelfTab){
  shelfTab=nav.shelfTab;renderLibrary();}
 if(nav.view&&nav.view!=='library'&&document.querySelector('#view-'+nav.view))show(nav.view);
 if(navOpenId&&state.series.some(x=>x.id===navOpenId))openDetail(navOpenId);
 else if(navOpenId&&!pendingSeries)navOpenId=null; // serie que ya no está: no resucita
}catch(e){}
/* ---------- Cuenta y nube (Firebase, opcional) ---------- */
// v2.17, como pidió Víctor: en Inicio, botones «Iniciar sesión» y
// «Registrarse»; al registrarse se pide nombre de usuario y la app le
// llama por ese nombre; para entrar, solo correo y contraseña.
// v2.18: arriba, botón «Cerrar sesión» en vez de «Mi cuenta», y el
// progreso solo se ve con la cuenta iniciada: al cerrar se fuerza la
// subida a la nube y se limpia la copia del dispositivo. Sin cuenta
// la app sigue en local como invitado, sin bloquear nada.
let cloudSt={configured:true,ready:false,user:null};
const displayNameOf=u=>!u?'':(u.name||String(u.email||'').split('@')[0]||'coleccionista');
const AUTH_ERRORS={'auth/invalid-email':'Ese correo no parece válido.',
 'auth/user-not-found':'No hay cuenta con ese correo. Pulsa «Registrarse» para crearla.',
 'auth/wrong-password':'Contraseña incorrecta.',
 'auth/invalid-credential':'Correo o contraseña incorrectos.',
 'auth/email-already-in-use':'Ya hay una cuenta con ese correo. Pulsa «Iniciar sesión».',
 'auth/weak-password':'La contraseña necesita al menos 6 caracteres.',
 'auth/operation-not-allowed':'El acceso con correo aún no está activado en Firebase.',
 'auth/unauthorized-domain':'Este dominio aún no está autorizado en Firebase.',
 'auth/too-many-requests':'Demasiados intentos seguidos. Espera un poco y prueba otra vez.',
 'auth/network-request-failed':'Sin conexión. Inténtalo de nuevo.'};
const authErrorText=e=>AUTH_ERRORS[e&&e.code]||'No se pudo completar. Inténtalo de nuevo.';
const EMAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function openAuthModal(mode){
 const reg=mode==='register';
 openModal(`<div class="authbox">
  <div class="auth-head">${icon(reg?'user':'login')}<h2>${reg?'Registrarse':'Iniciar sesión'}</h2></div>
  <p class="muted">${reg?'Crea tu cuenta y tu colección se guardará en la nube, en móvil y ordenador. Lo que ya tienes en este dispositivo se fusiona con tu cuenta, sin perder nada.':'Entra con tu correo y contraseña. Tu colección de este dispositivo se fusiona con la de tu cuenta, sin perder nada.'}</p>
  <form id="authForm" class="authform" novalidate>
   ${reg?`<label>Nombre de usuario<input name="username" type="text" autocomplete="username" maxlength="40" placeholder="Cómo quieres que te llame la app"></label>`:''}
   <label>Correo<input name="email" type="email" autocomplete="email" placeholder="tu@correo.es"></label>
   <label>Contraseña<input name="password" type="password" autocomplete="${reg?'new-password':'current-password'}" placeholder="${reg?'Al menos 6 caracteres':'Tu contraseña'}"></label>
   ${reg?`<label>Repite la contraseña<input name="password2" type="password" autocomplete="new-password" placeholder="La misma otra vez"></label>`:''}
   <p class="auth-error hidden" id="authError" role="alert"></p>
   <p class="auth-ok hidden" id="authOk"></p>
   <button class="primary auth-submit" type="submit" id="authSubmit">${reg?'Registrarse':'Iniciar sesión'}</button>
   ${reg?'':'<button type="button" class="linkbtn" id="authForgot">¿Olvidaste tu contraseña?</button>'}
  </form>
  <p class="auth-switch">${reg?'¿Ya tienes cuenta? <button type="button" class="linkbtn" id="authSwitch">Iniciar sesión</button>':'¿Aún no tienes cuenta? <button type="button" class="linkbtn" id="authSwitch">Registrarse</button>'}</p>
 </div>`);
 const form=$('#authForm'),err=$('#authError'),ok=$('#authOk'),btn=$('#authSubmit');
 const showErr=m=>{err.textContent=m;err.classList.remove('hidden');ok.classList.add('hidden');};
 const showOk=m=>{ok.textContent=m;ok.classList.remove('hidden');err.classList.add('hidden');};
 $('#authSwitch').onclick=()=>openAuthModal(reg?'login':'register');
 const forgot=$('#authForgot');
 if(forgot)forgot.onclick=async()=>{
  const email=String(new FormData(form).get('email')||'').trim();
  if(!EMAIL_RE.test(email)){showErr('Escribe tu correo arriba y pulsa otra vez «¿Olvidaste tu contraseña?».');return;}
  forgot.disabled=true;forgot.textContent='Enviando…';
  try{await TomoCloud.resetPassword(email);
   showOk('Si hay una cuenta con ese correo, te llegará un mensaje para cambiar la contraseña.');}
  catch(e){showErr(authErrorText(e));}
  forgot.disabled=false;forgot.textContent='¿Olvidaste tu contraseña?';};
 form.onsubmit=async e=>{
  e.preventDefault();
  const fd=new FormData(form);
  const email=String(fd.get('email')||'').trim(),password=String(fd.get('password')||'');
  const name=reg?String(fd.get('username')||'').trim():'';
  if(reg&&!name)return showErr('Pon tu nombre de usuario: es como te llamará la app.');
  if(!EMAIL_RE.test(email))return showErr('Ese correo no parece válido.');
  if(password.length<6)return showErr('La contraseña necesita al menos 6 caracteres.');
  if(reg&&password!==String(fd.get('password2')||''))return showErr('Las dos contraseñas no coinciden.');
  btn.disabled=true;btn.textContent=reg?'Creando tu cuenta…':'Entrando…';err.classList.add('hidden');
  try{
   if(reg)await TomoCloud.register(name,email,password);
   else await TomoCloud.signInEmail(email,password);
   settings.authDismissed=false;saveSettings();
   closeModal();
   const u=TomoCloud.status().user;
   toast('Hola, '+(name||displayNameOf(u)));
  }catch(ex){showErr(authErrorText(ex));btn.disabled=false;btn.textContent=reg?'Registrarse':'Iniciar sesión';}};
 const first=form.querySelector('input');if(first)first.focus();
}

/* Quién tiene la sesión según Firebase: undefined = aún sin saber,
 * null = sin sesión, uid = esa cuenta. La colección local solo se
 * enseña si es de invitado o de la cuenta con sesión iniciada. */
let sessionUid=undefined;
function handleSession(st){
 if(!st.ready){
  // Sin poder conectar con Firebase no se puede confirmar el cierre:
  // se enseña la copia local antes que dejar la estantería vacía sin
  // conexión. Con sesión confirmada o cerrada manda lo de abajo.
  if(st.initError&&pendingSeries){state.series=pendingSeries;pendingSeries=null;
   renderLibrary();deferRepair();}
  return;
 }
 const uid=st.user?st.user.uid:null;
 if(uid===sessionUid)return;
 sessionUid=uid;
 if(uid){
  if(localOwner&&localOwner!==uid){
   // Otra cuenta en este dispositivo: lo de la anterior no se enseña
   // ni se fusiona; queda guardado en su propia cuenta.
   pendingSeries=null;state.series=[];localOwner=uid;
   if(currentId)closeDetail();
   renderLibrary();
  }else if(pendingSeries){
   state.series=C.mergeLibraries(state.series,pendingSeries);
   pendingSeries=null;localOwner=uid;
   renderLibrary();deferRepair();
   if(navOpenId&&state.series.some(x=>x.id===navOpenId))openDetail(navOpenId);
  }else localOwner=uid; // invitado que entra: su colección se fusiona en handleRemote
 }else if(localOwner){
  // Sesión cerrada (o caducada): el progreso deja de verse aquí.
  clearLocalCollection();
 }
}
// Llega la colección de la nube al entrar/registrarse: se fusiona con
// la de invitado de este dispositivo sin perder marcados. Si la copia
// local era de otra cuenta, no se mezcla (handleSession ya la quitó).
function handleRemote(remote,uid){
 if(uid&&sessionUid&&uid!==sessionUid)return; // respuesta de una sesión ya cambiada
 const base=(!localOwner||localOwner===uid)?state.series:[];
 const merged=C.mergeLibraries(base,remote);
 const changed=JSON.stringify(merged.map(x=>x.id))!==JSON.stringify(base.map(x=>x.id))
  ||merged.length!==base.length;
 state.series=merged;localOwner=uid||localOwner;pendingSeries=null;
 save();renderLibrary();
 if(!$('#view-summary').classList.contains('hidden'))renderSummary();
 if(!$('#view-missing').classList.contains('hidden'))renderMissing();
 deferRepair();
 if(navOpenId&&!currentId&&state.series.some(x=>x.id===navOpenId))openDetail(navOpenId);
 toast(changed?'Colección sincronizada con tu cuenta':'Colección guardada en tu cuenta');
}
/* Cerrar sesión: primero se fuerza la subida de todo lo pendiente y
 * se espera confirmación. Si la subida falla se avisa y NO se borra
 * la copia local: reintentar, cancelar o cerrar de todos modos
 * sabiendo que lo no subido se perdería en este dispositivo. */
function requestSignOut(){
 if(!cloudSt.user)return;
 openModal(`<div class="authbox">
  <div class="auth-head">${icon('logout')}<h2>Cerrar sesión</h2></div>
  <p class="muted">Tu progreso queda guardado en tu cuenta y dejará de verse en este dispositivo hasta que vuelvas a iniciar sesión.</p>
  <p class="auth-error hidden" id="signOutError" role="alert"></p>
  <div class="row account-btns"><button type="button" id="signOutCancel">Cancelar</button>
  <button type="button" class="primary" id="signOutConfirm">Cerrar sesión</button></div>
  <button type="button" class="linkbtn hidden" id="signOutForce">Cerrar de todos modos</button>
 </div>`);
 $('#signOutCancel').onclick=closeModal;
 $('#signOutConfirm').onclick=()=>doSignOut(false);
 $('#signOutForce').onclick=()=>doSignOut(true);
}
async function doSignOut(force){
 const btn=$('#signOutConfirm'),err=$('#signOutError'),forceBtn=$('#signOutForce');
 if(!force){
  btn.disabled=true;btn.textContent='Guardando en tu cuenta…';err.classList.add('hidden');
  try{await TomoCloud.flush(state.series);}
  catch(e){
   err.textContent='No se pudo guardar tu progreso en la nube (¿sin conexión?). No he cerrado la sesión ni borrado nada de este dispositivo. Puedes reintentar, o cerrar de todos modos: los cambios que no se hayan subido se perderían en este dispositivo.';
   err.classList.remove('hidden');
   btn.disabled=false;btn.textContent='Reintentar';
   forceBtn.classList.remove('hidden');
   return;
  }
 }
 btn.disabled=true;btn.textContent='Cerrando…';
 try{await TomoCloud.signOut();}
 catch(e){
  err.textContent='No se pudo cerrar la sesión. Tu progreso sigue guardado en tu cuenta y en este dispositivo; inténtalo otra vez.';
  err.classList.remove('hidden');
  btn.disabled=false;btn.textContent='Reintentar';
  return;
 }
 // handleSession limpia la copia local al ver la sesión cerrada;
 // esto lo deja hecho igual si el aviso llegara después.
 clearLocalCollection();
 closeModal();show('library');
 toast('Sesión cerrada. Tu progreso queda guardado en tu cuenta.');
}

function renderAccount(st){
 cloudSt=st;
 handleSession(st);
 const name=displayNameOf(st.user);
 const hu=$('#headerUser');
 if(hu){hu.textContent=st.user?'Hola, '+name:'';hu.classList.toggle('hidden',!st.user);}
 const hs=$('#headerSignOut');
 if(hs){hs.classList.toggle('hidden',!st.user);hs.onclick=requestSignOut;}
 // --- Inicio (Estantería) ---
 const box=$('#accountBox');
 if(box){
  if(!st.configured)box.innerHTML='';
  else if(!st.ready)box.innerHTML=st.initError
   ?`<div class="account"><p>No se pudo conectar con tu cuenta (¿sin conexión?). Tu colección sigue guardada en este dispositivo.</p></div>`
   :`<div class="account"><p class="muted">Comprobando tu sesión…</p></div>`;
  else if(st.user)box.innerHTML=`<div class="account account-in">
    <div class="account-who"><span class="avatar">${icon('user')}</span>
    <div><h2>Hola, ${esc(name)}</h2><p>Tu colección se guarda en tu cuenta${st.syncError?' (ojo: el último guardado no salió, se reintentará)':''}. Al cerrar sesión dejará de verse en este dispositivo.</p></div></div></div>`;
  else if(settings.authDismissed)box.innerHTML=`<div class="account account-mini">
    <p>Estás usando la app sin cuenta, en este dispositivo.</p>
    <div class="row"><button id="accountLogin">Iniciar sesión</button>
    <button id="accountRegister">Registrarse</button></div></div>`;
  else box.innerHTML=`<div class="account">
    <div class="account-who"><span class="avatar">${icon('user')}</span>
    <div><h2>Tu colección, en tu cuenta</h2>
    <p>Regístrate y tu estantería se guarda en la nube, en móvil y ordenador, sin perder lo que ya tienes aquí.</p></div></div>
    <div class="row account-btns"><button id="accountLogin" class="primary">${icon('login')} Iniciar sesión</button>
    <button id="accountRegister">Registrarse</button></div>
    <button id="accountSkip" class="linkbtn">Seguir sin cuenta</button></div>`;
  const login=$('#accountLogin'),register=$('#accountRegister'),skip=$('#accountSkip');
  if(login)login.onclick=()=>openAuthModal('login');
  if(register)register.onclick=()=>openAuthModal('register');
  if(skip)skip.onclick=()=>{settings.authDismissed=true;saveSettings();renderAccount(cloudSt);};
 }
 // --- Ajustes > Tu cuenta ---
 const cbox=$('#cloudBox');if(!cbox)return;
 if(!st.configured){cbox.innerHTML=`<p>De momento tu colección vive solo en este dispositivo.</p>`;return;}
 if(!st.ready){cbox.innerHTML=st.initError
  ?`<p>No se pudo conectar con tu cuenta (¿sin conexión?). Tu colección sigue guardada en este dispositivo; cierra y reabre la app para reintentarlo.</p>`
  :`<p>Conectando con tu cuenta…</p>`;return;}
 if(st.user){
  cbox.innerHTML=`<p>Hola, <b>${esc(name)}</b>. Sesión iniciada con <b>${esc(st.user.email)}</b>. Tu colección se guarda en la nube y solo se ve con tu sesión iniciada: al cerrar sesión se sube todo y se limpia la copia de este dispositivo.</p>
   ${st.syncError?`<p class="muted">Ojo: el último guardado en la nube no salió (${esc(st.syncError)}). Sigues guardando en este dispositivo y se reintentará con el siguiente cambio.</p>`:''}
   <form id="nameForm" class="authform">
    <label>Nombre de usuario<input name="username" type="text" maxlength="40" value="${esc(st.user.name||'')}" placeholder="Cómo quieres que te llame la app"></label>
    <p class="auth-error hidden" id="nameError" role="alert"></p>
    <div class="row"><button class="primary" type="submit" id="nameSave">Guardar nombre</button>
    <button type="button" id="cloudOut">Cerrar sesión</button></div></form>`;
  $('#cloudOut').onclick=requestSignOut;
  $('#nameForm').onsubmit=async e=>{
   e.preventDefault();
   const v=String(new FormData(e.target).get('username')||'').trim();
   const errEl=$('#nameError'),btn=$('#nameSave');
   if(!v){errEl.textContent='El nombre de usuario no puede estar vacío.';errEl.classList.remove('hidden');return;}
   btn.disabled=true;btn.textContent='Guardando…';
   try{await TomoCloud.setUsername(v);toast('Hola, '+v);}
   catch(ex){errEl.textContent=authErrorText(ex);errEl.classList.remove('hidden');
    btn.disabled=false;btn.textContent='Guardar nombre';}};
  return;}
 cbox.innerHTML=`<p>Entra para guardar tu colección en la nube y tenerla en móvil y ordenador. Lo que ya tienes en este dispositivo se fusiona con tu cuenta, sin perder nada.</p>
  <div class="row account-btns"><button id="cloudLogin" class="primary">${icon('login')} Iniciar sesión</button>
  <button id="cloudRegister">Registrarse</button></div>`;
 $('#cloudLogin').onclick=()=>openAuthModal('login');
 $('#cloudRegister').onclick=()=>openAuthModal('register');
}
if(window.TomoCloud){
 TomoCloud.onChange(renderAccount);
 TomoCloud.init(handleRemote);
}
