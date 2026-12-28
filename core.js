// Tomo a Tomo — lógica pura (probable en Node y en navegador)
(function (global) {
  'use strict';
  var ORIGINS = { JP: 'Manga', KR: 'Manhwa', CN: 'Manhua', TW: 'Manhua', HK: 'Manhua' };
  function originLabel(code) { return ORIGINS[code] || 'Manga'; }
  function cycleState(s) { return ((Number(s) || 0) + 1) % 3; }
  function ensureVolumes(series) {
    var total = Math.max(0, Math.min(2000, Math.round(Number(series.totalVolumes) || 0)));
    if (!Array.isArray(series.volumes)) series.volumes = [];
    // Nunca perder tomos marcados: si el total guardado es 0 o menor que el
    // tomo marcado más alto (datos antiguos/incompletos), manda lo marcado.
    var highestMarked = 0;
    series.volumes.forEach(function (v, i) { if (v >= 1) highestMarked = i + 1; });
    // Sin escribir totalVolumes: un total desconocido (0) debe seguir
    // desconocido, no convertirse en «conocido» hasta el tomo marcado más
    // alto (v2.21: esa serie parecería terminada en la estantería).
    if (highestMarked > total) total = highestMarked;
    while (series.volumes.length < total) series.volumes.push(0);
    if (series.volumes.length > total) series.volumes.length = total;
    series.volumes = series.volumes.map(function (v) { return [0,1,2].indexOf(v) >= 0 ? v : 0; });
    if (!Array.isArray(series.extras)) series.extras = [];
    return series;
  }
  function applyRange(series, from, to, state) {
    ensureVolumes(series);
    var a = Math.max(1, Math.min(from, to)), b = Math.min(series.volumes.length, Math.max(from, to));
    for (var i = a; i <= b; i++) series.volumes[i - 1] = state;
    return series;
  }
  function seriesStats(series) {
    ensureVolumes(series);
    var owned = 0, read = 0;
    series.volumes.forEach(function (v) { if (v >= 1) owned++; if (v === 2) read++; });
    (series.extras || []).forEach(function (e) { if (e.state >= 1) owned++; if (e.state === 2) read++; });
    var total = series.volumes.length + (series.extras || []).length;
    return { total: total, owned: owned, read: read, pending: total - owned, unreadOwned: owned - read,
      pctOwned: total ? Math.round(owned / total * 100) : 0, pctRead: total ? Math.round(read / total * 100) : 0,
      complete: total > 0 && owned === total, finishedReading: total > 0 && read === total };
  }
  // Categorías de la estantería (v2.23), derivadas de los marcados, sin
  // campos nuevos. Son filtros y pueden solaparse, salvo En proceso y
  // Terminadas: una colección completa y leída está en 'finished' y
  // 'read', pero ya no en 'started'.
  // 'started' (En proceso): algún tomo obtenido y no todos (los leídos
  //   cuentan como obtenidos; con el total por confirmar va aquí).
  // 'finished' (Terminadas): todos los tomos obtenidos, total conocido,
  //   sin importar si están leídos.
  // 'not-started' (Sin empezar): ningún tomo obtenido.
  // 'reading' (Leyendo): alguno leído y aún sin terminar de leer; con el
  //   total por confirmar y tomos leídos va aquí, nunca a 'read'.
  // 'read' (Leído): todos los tomos leídos, total conocido.
  // Se calcula sin ensureVolumes para que un total desconocido no se infle
  // hasta el tomo marcado más alto.
  function shelfCategories(series) {
    var vols = Array.isArray(series.volumes) ? series.volumes : [];
    var extras = Array.isArray(series.extras) ? series.extras : [];
    var owned = 0, read = 0;
    vols.forEach(function (v) { if (v >= 1) owned++; if (v === 2) read++; });
    extras.forEach(function (e) {
      if (e && e.state >= 1) owned++;
      if (e && e.state === 2) read++;
    });
    var known = Math.round(Number(series.totalVolumes) || 0);
    var total = known > 0 ? Math.max(known, vols.length) + extras.length : 0;
    var cats = [];
    if (owned >= 1 && !(total > 0 && owned >= total)) cats.push('started');
    if (total > 0 && owned >= total) cats.push('finished');
    if (owned === 0) cats.push('not-started');
    if (read >= 1 && !(total > 0 && read >= total)) cats.push('reading');
    if (total > 0 && read >= total) cats.push('read');
    return cats;
  }
  var PRICE_KINDS = ['', 'oferta', 'segunda-mano'];
  function cleanPrice(v) { var n = Number(v); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; }
  function cleanKind(k) { return PRICE_KINDS.indexOf(k) >= 0 ? k : ''; }
  // Precio de un tomo, por orden de mando: 1) el precio propio que puso
  // Víctor en ese tomo, 2) su precio habitual de la serie si lo puso,
  // 3) el precio normal (PVP) de ESE tomo concreto según el índice de
  // precios por ISBN (data/precios-XXX.json, TodosTusLibros/CEGAL).
  // El precio normal es por tomo, no por edición: dentro de una misma
  // colección los tomos pueden costar distinto (subidas con los años)
  // y el índice guarda el de cada ISBN. El catálogo no se guarda en
  // los datos del usuario: llega como mapa {tomo: precio} aparte y
  // nunca pisa un precio puesto por él.
  function catalogPrice(catalog, n) {
    return catalog && typeof catalog === 'object' ? cleanPrice(catalog[n]) : 0;
  }
  function volumePriceInfo(series, n, catalog) {
    var custom = series && series.volumePrices && typeof series.volumePrices === 'object'
      ? series.volumePrices[n] : null;
    if (custom && typeof custom === 'object' && cleanPrice(custom.price) > 0) {
      return { price: cleanPrice(custom.price), kind: cleanKind(custom.kind),
        custom: true, source: 'propio' };
    }
    var habitual = cleanPrice(series && series.pricePerVolume);
    if (habitual) return { price: habitual, kind: '', custom: false, source: 'habitual' };
    var normal = catalogPrice(catalog, n);
    if (normal) return { price: normal, kind: '', custom: false, source: 'catalogo' };
    return { price: 0, kind: '', custom: false, source: '' };
  }
  // Mapa de precios normales por id de serie guardada (lo monta app.js
  // desde los fragmentos); acepta Map u objeto plano.
  function catalogFor(catalogById, series) {
    if (!catalogById || !series) return null;
    if (typeof catalogById.get === 'function') return catalogById.get(series.id) || null;
    return catalogById[series.id] || null;
  }
  function seriesSpent(series, catalog) {
    ensureVolumes(series);
    var spent = 0, saved = 0, deals = 0, secondHand = 0;
    var habitual = cleanPrice(series.pricePerVolume);
    function add(info, reference) {
      spent += info.price;
      if (info.kind === 'oferta') deals++;
      if (info.kind === 'segunda-mano') secondHand++;
      // Ahorrado frente a lo que habría costado sin oferta: el habitual
      // si lo hay, si no el precio normal de ese tomo.
      if (info.custom && reference > info.price) saved += reference - info.price;
    }
    series.volumes.forEach(function (v, i) {
      if (v >= 1) add(volumePriceInfo(series, i + 1, catalog),
        habitual || catalogPrice(catalog, i + 1)); });
    (series.extras || []).forEach(function (e) {
      if (e.state >= 1) add(cleanPrice(e.price) > 0
        ? { price: cleanPrice(e.price), kind: cleanKind(e.kind), custom: true }
        : { price: habitual, kind: '', custom: false }, habitual);
    });
    return { spent: Math.round(spent * 100) / 100, saved: Math.round(saved * 100) / 100,
      deals: deals, secondHand: secondHand };
  }
  function nextMissing(series) {
    ensureVolumes(series);
    for (var i = 0; i < series.volumes.length; i++) if (series.volumes[i] === 0) return i + 1;
    return null;
  }
  function nextUnread(series) {
    ensureVolumes(series);
    for (var i = 0; i < series.volumes.length; i++) if (series.volumes[i] === 1) return i + 1;
    return null;
  }
  function summary(list, catalogById) {
    var s = { series: 0, wishlist: 0, total: 0, owned: 0, read: 0, pending: 0, unreadOwned: 0,
      completeSeries: 0, spent: 0, saved: 0, deals: 0, secondHand: 0, byOrigin: {}, byEdition: {}, readThisMonth: 0, lastRead: [] };
    (list || []).forEach(function (series) {
      if (series.wishlist) s.wishlist++;
      s.series++;
      var st = seriesStats(series);
      s.total += st.total; s.owned += st.owned; s.read += st.read; s.pending += st.pending; s.unreadOwned += st.unreadOwned;
      if (st.complete) s.completeSeries++;
      var money = seriesSpent(series, catalogFor(catalogById, series));
      s.spent += money.spent; s.saved += money.saved; s.deals += money.deals; s.secondHand += money.secondHand;
      var o = originLabel(series.origin);
      if (!s.byOrigin[o]) s.byOrigin[o] = { series: 0, owned: 0, read: 0, total: 0 };
      s.byOrigin[o].series++; s.byOrigin[o].owned += st.owned; s.byOrigin[o].read += st.read; s.byOrigin[o].total += st.total;
      var ek = series.editionName || 'Edición normal';
      if (!s.byEdition[ek]) s.byEdition[ek] = { series: 0, owned: 0, read: 0 };
      s.byEdition[ek].series++; s.byEdition[ek].owned += st.owned; s.byEdition[ek].read += st.read;
      var nowD = new Date(), seenRead = {};
      (series.readLog || []).forEach(function (r) { var d = new Date(r && r.at);
        var k = series.id + '|' + (r && r.vol);
        if (!seenRead[k] && d.getFullYear() === nowD.getFullYear() && d.getMonth() === nowD.getMonth()) {
          seenRead[k] = 1; s.readThisMonth++; } });
      if (series.lastReadAt) s.lastRead.push({ id: series.id, title: series.title, cover: series.cover, at: series.lastReadAt });
    });
    s.pctOwned = s.total ? Math.round(s.owned / s.total * 100) : 0;
    s.pctRead = s.total ? Math.round(s.read / s.total * 100) : 0;
    s.lastRead.sort(function (a, b) { return b.at - a.at; });
    s.lastRead = s.lastRead.slice(0, 6);
    return s;
  }
  function sanitizeSeries(raw) {
    if (!raw || typeof raw !== 'object' || !raw.title) return null;
    // Tipos forzados: una copia importada con HTML en year/score/origen/etc.
    // no debe poder inyectar nada al pintar la ficha o el resumen.
    var str = function (v, n) { return typeof v === 'string' ? v.slice(0, n || 2000) : ''; };
    var num = function (v) { var n = Number(v); return isFinite(n) && n > 0 ? n : null; };
    var strList = function (v, n, max) { return Array.isArray(v)
      ? v.filter(function (x) { return typeof x === 'string' && x; }).map(function (x) { return x.slice(0, max || 120); }).slice(0, n) : []; };
    var urlMap = function (v) { var out = {};
      if (v && typeof v === 'object') Object.keys(v).slice(0, 2000).forEach(function (k) {
        if (/^\d+$/.test(k) && typeof v[k] === 'string' && /^(https?:|data:image\/)/.test(v[k])) out[k] = v[k]; });
      return out; };
    var s = {
      id: String(raw.id || ('local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8))).slice(0, 200),
      source: str(raw.source, 40) || 'manual',
      sourceId: (typeof raw.sourceId === 'string' || typeof raw.sourceId === 'number') ? raw.sourceId : null,
      title: String(raw.title).slice(0, 200), originalTitle: str(raw.originalTitle, 200),
      origin: ['JP','KR','CN','TW','HK'].indexOf(raw.origin) >= 0 ? raw.origin : 'JP',
      cover: /^(https?:|data:image\/)/.test(str(raw.cover)) ? str(raw.cover) : '',
      coverCandidates: strList(raw.coverCandidates, 8, 2000).filter(function(u){return /^(https?:|data:image\/)/.test(u);}),
      synopsis: str(raw.synopsis, 8000), status: str(raw.status, 60),
      genres: strList(raw.genres, 12).filter(function(g,i,a){return a.indexOf(g)===i;}),
      authors: strList(raw.authors, 6).filter(function(g,i,a){return a.indexOf(g)===i;}),
      chapters: num(raw.chapters), score: num(raw.score), year: num(raw.year) ? Math.round(num(raw.year)) : null,
      totalVolumes: Math.max(0, Math.min(2000, Math.round(Number(raw.totalVolumes) || 0))),
      volumes: Array.isArray(raw.volumes) ? raw.volumes.slice(0, 2000) : [],
      extras: Array.isArray(raw.extras) ? raw.extras.filter(function (e) { return e && e.name; }).map(function (e) {
        return { name: String(e.name).slice(0, 80), state: [0,1,2].indexOf(e.state) >= 0 ? e.state : 0,
          price: cleanPrice(e.price), kind: cleanKind(e.kind) };
      }).slice(0, 200) : [],
      wishlist: !!raw.wishlist, note: str(raw.note, 4000),
      rating: Math.max(0, Math.min(5, Number(raw.rating) || 0)),
      pricePerVolume: cleanPrice(raw.pricePerVolume),
      volumePrices: (function () { var out = {};
        if (raw.volumePrices && typeof raw.volumePrices === 'object') {
          Object.keys(raw.volumePrices).forEach(function (k) {
            var n = Math.round(Number(k)), v = raw.volumePrices[k];
            if (n >= 1 && n <= 2000 && v && typeof v === 'object' && cleanPrice(v.price) > 0) {
              out[n] = { price: cleanPrice(v.price), kind: cleanKind(v.kind) };
            }
          });
        }
        return out; })(),
      editionName: str(raw.editionName, 200), publisher: str(raw.publisher, 120),
      editionLanguage: str(raw.editionLanguage, 20), editionKey: str(raw.editionKey, 40),
      editionCover: /^(https?:|data:image\/)/.test(str(raw.editionCover)) ? str(raw.editionCover) : '',
      editionCoverCandidates: strList(raw.editionCoverCandidates, 8, 2000).filter(function(u){return /^(https?:|data:image\/)/.test(u);}),
      volumesPerBook: Math.max(1, Math.min(10, Number(raw.volumesPerBook) || 1)),
      volumeCovers: urlMap(raw.volumeCovers),
      volumeCoverCandidates: (function () { var out = {}, v = raw.volumeCoverCandidates;
        if (v && typeof v === 'object') Object.keys(v).slice(0, 2000).forEach(function (k) {
          if (/^\d+$/.test(k)) out[k] = strList(v[k], 8, 2000).filter(function(u){return /^(https?:|data:image\/)/.test(u);}); });
        return out; })(),
      volumeCoverKind: (function () { var out = {}, v = raw.volumeCoverKind;
        if (v && typeof v === 'object') Object.keys(v).slice(0, 2000).forEach(function (k) {
          if (/^\d+$/.test(k) && ['edition','contained','edition-nearest','series','none'].indexOf(v[k]) >= 0) out[k] = v[k]; });
        return out; })(),
      volumeMeta: (function () { var out = {}, v = raw.volumeMeta;
        if (v && typeof v === 'object') Object.keys(v).slice(0, 2000).forEach(function (k) {
          var m = v[k]; if (!/^\d+$/.test(k) || !m || typeof m !== 'object') return;
          out[k] = { title: str(m.title, 300), isbn: str(m.isbn, 30), publisher: str(m.publisher, 120),
            year: num(m.year) ? Math.round(num(m.year)) : null, source: str(m.source, 40),
            contains: str(m.contains, 60) }; });
        return out; })(),
      sourceIds: (function () { var out = {}, v = raw.sourceIds;
        if (v && typeof v === 'object') Object.keys(v).slice(0, 20).forEach(function (k) {
          if (typeof v[k] === 'string' || typeof v[k] === 'number') out[String(k).slice(0, 40)] = v[k]; });
        return out; })(),
      readLog: Array.isArray(raw.readLog) ? raw.readLog.filter(function (r) {
          return r && isFinite(Number(r.at)); })
        .map(function (r) { return { at: Number(r.at), vol: Math.round(Number(r.vol)) || 0 }; }).slice(-500) : [],
      // v3.0, opcional: cuándo se marcó obtenido cada tomo (para gasto por
      // mes). Las copias y documentos antiguos sin este campo cargan igual.
      acquiredLog: Array.isArray(raw.acquiredLog) ? raw.acquiredLog.filter(function (r) {
          return r && isFinite(Number(r.at)) && Math.round(Number(r.vol)) >= 1; })
        .map(function (r) { return { at: Number(r.at), vol: Math.round(Number(r.vol)) }; }).slice(-2000) : [],
      coverCheck: Math.max(0, Math.round(Number(raw.coverCheck) || 0)),
      lastRefreshAt: num(raw.lastRefreshAt), addedAt: num(raw.addedAt) || Date.now(),
      lastReadAt: num(raw.lastReadAt), updatedAt: num(raw.updatedAt) || Date.now()
    };
    return ensureVolumes(s);
  }
  function sanitizeBackup(data) {
    var list = Array.isArray(data) ? data : (data && Array.isArray(data.series) ? data.series : null);
    if (!list) return { valid: false, series: [] };
    var out = list.map(sanitizeSeries).filter(Boolean);
    return { valid: out.length > 0 || list.length === 0, series: out };
  }

  function normalizeTitle(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9]+/g,' ').trim();}
  // Variantes de título con las que los catálogos registran la MISMA serie
  // (v2.15, causa general de Boruto/Kaiju/Haikyu): la edición española se
  // titula «Kaiju 8 nº 01» y «Haikyû!! nº 01» mientras la serie es
  // «Kaiju No. 8» / «Haikyuu!!», y «Frieren» a secas frente a «Frieren:
  // Beyond Journey's End». Sin variantes, la validación exacta rechazaba
  // ediciones españolas enteras aunque el ISBN constara en Open Library.
  function foldLongVowels(tokens){
    return tokens.map(function(t){return t.replace(/uu/g,'u').replace(/ou/g,'o')
      .replace(/oo/g,'o').replace(/aa/g,'a');});}
  function titleVariants(title){
    var raw=String(title||''),out=[],seen={};
    function add(tokens){
      tokens=(tokens||[]).filter(Boolean);
      if(!tokens.length)return;
      var k=tokens.join(' ');
      if(!seen[k]){seen[k]=1;out.push(tokens);}}
    var base=normalizeTitle(raw).split(' ').filter(Boolean);
    add(base);add(foldLongVowels(base));
    // «Kaiju No. 8» -> «Kaiju 8»: fuera el «no/number» ante dígito
    [base,foldLongVowels(base)].forEach(function(tokens){
      add(tokens.filter(function(t,i){
        return !(/^(no|number|num|n)$/.test(t)&&/^\d+$/.test(tokens[i+1]||''));}));});
    // Título corto antes de «:» o « - »: «Boruto», «Frieren», «Demon Slayer»
    var short=raw.split(/\s*[:\-–—]\s*/)[0];
    if(short&&short!==raw){
      var st=normalizeTitle(short).split(' ').filter(Boolean);
      add(st);add(foldLongVowels(st));}
    return out;
  }
  function titleVariantStrings(title){
    return titleVariants(title).map(function(t){return t.join(' ');});}
  var EDITION_PATTERNS=[
    {key:'3in1',label:'3 en 1',perBook:3,re:/\b(3\s*[- ]?\s*(?:en|in)\s*[- ]?\s*1|three[ -]in[ -]one|omnibus|jump remix)\b/i},
    {key:'deluxe',label:'Deluxe',perBook:3,re:/\b(deluxe|hardcover|tapa dura|edici[oó]n integral|integral)\b/i},
    {key:'kanzenban',label:'Kanzenban',perBook:2,re:/\b(kanzenban|perfect edition|edicion perfecta|ultimate)\b/i},
    {key:'boxset',label:'Cofre / Box set',perBook:1,re:/\b(box ?set|cofre|estuche)\b/i},
    {key:'wideban',label:'Wideban / Aizoban',perBook:2,re:/\b(wideban|aizoban|bunkoban)\b/i}];
  function detectEdition(text){var t=String(text||'');
    for(var i=0;i<EDITION_PATTERNS.length;i++) if(EDITION_PATTERNS[i].re.test(t)) return EDITION_PATTERNS[i];
    return null;}
  function stripEditionWords(q){return String(q||'')
    .replace(/\b(3\s*[- ]?\s*(?:en|in)\s*[- ]?\s*1|three[ -]in[ -]one|omnibus|jump remix|deluxe|kanzenban|perfect edition|edici[oó]n perfecta|edici[oó]n integral|integral|ultimate edition|box ?set|cofre|wideban|aizoban|bunkoban|edici[oó]n|edition)\b/gi,' ')
    .replace(/\s+/g,' ').trim();}
  // MangaBaka publishers: [{name,language,note:"114 Volumes; Ongoing | 15 Volumes (3 en 1); Ongoing"}]
  function parsePublisherEditions(publishers){
    var out=[];
    (publishers||[]).forEach(function(pub){
      if(!pub||!pub.name) return;
      var note=String(pub.note||'');
      var segments=note.split('|').map(function(x){return x.trim();}).filter(Boolean);
      if(!segments.length) segments=[''];
      segments.forEach(function(seg){
        var plus=seg.match(/(\d+)\s*\+\s*(\d+)\s*(?:volumes?|tomos)/i);
        var m=seg.match(/^(\d+)\s+(?:3\s*[- ]?\s*(?:en|in)\s*[- ]?\s*1|omnibus|deluxe|kanzenban)\b/i) || seg.match(/(\d+)\s*\+?\s*(?:volumes?|vols?\.?|vol[uú]menes|tomos|issues?|omnibuses|omnibus)\b/i);
        var count=plus?parseInt(plus[1],10)+parseInt(plus[2],10):(m?parseInt(m[1],10):0);
        if(/chapters|cap[ií]tulos/i.test(seg) && !/volumes?|tomos|omnibus/i.test(seg)) count=0;
        if(count>2000) count=0;
        if(count===1&&/(?:en|in)\s*[- ]?\s*1\s+(?:omnibuses|omnibus)/i.test(seg)) count=0; // «3-in-1 Omnibus» sin cifra
        var ed=detectEdition(seg+' '+pub.name);
        var format=ed?ed.label:(/tankoubon|tankobon/i.test(seg)?'Tankōbon':'Edición normal');
        // skip pure chapter/digital notes with no volume count and no format
        if(!count && !ed && /chapters|digital|defunct|cancel/i.test(seg)) return;
        if(!count && /^(manga plus|webtoon|naver webtoon|tapas|tappytoon|pocket comics|webcomics|webnovel|manta|comikey|inkr|mangatoon|bilibili)/i.test(pub.name)) return; // plataforma digital, no edición en papel
        out.push({name:pub.name+' · '+format,publisher:pub.name,language:pub.language||'',
          format:format,editionKey:ed?ed.key:'standard',volumesPerBook:ed?ed.perBook:1,
          totalVolumes:count,note:seg,source:'mangabaka'});
      });
    });
    // dedupe same publisher+format+language keeping max count
    var map={};
    out.forEach(function(e){var k=normalizeTitle(e.publisher)+'|'+e.format+'|'+e.language;
      if(!map[k]||e.totalVolumes>map[k].totalVolumes) map[k]=e;});
    return Object.keys(map).map(function(k){return map[k];});
  }
  function parseBookVolume(title,subtitle){
    var tit=String(title||''),sub=String(subtitle||'');
    var ed=detectEdition(tit+' '+sub);
    // Rangos tipo «Naruto #1-3», «Vols. 7-9»: libro recopilatorio (3 en 1 si
    // reúne 3). El nº de libro es ceil(desde/reunidos): #7-9 es el libro 3.
    var range=tit.match(/(?:#|vols?\.?|volumes?|tomos?)?\s*(\d+)\s*[-–—]\s*(\d+)\b/i);
    if(range && parseInt(range[2],10)>parseInt(range[1],10)){
      var from=parseInt(range[1],10),to=parseInt(range[2],10),per=to-from+1;
      if(per>=2&&per<=6){
        if(!ed) ed={key:per===3?'3in1':'omnibus',label:per===3?'3 en 1':'Recopilatorio',perBook:per};
        return {edition:ed,volumeNumber:Math.ceil(from/per),containsFrom:from,containsTo:to};
      }
    }
    // «Naruto Jump Remix nº 01/24»: nº de libro y total de la edición
    var slash=tit.match(/(?:n[º°o]\.?|n\.)\s*(\d+)\s*\/\s*(\d+)\b/i) || tit.match(/\b(\d{1,3})\s*\/\s*(\d{1,3})\s*$/);
    // El número se busca en el TÍTULO: el subtítulo suele ser el título del
    // capítulo («ONE PIECE 103» + «解放の戦士») y rompía el número final,
    // así que los tomos 100+ agregados de Open Library no contaban.
    var num=slash || tit.match(/\b(?:vol\.?|volume|tomo|book|#|n[º°o]\.?|n\.|num\.?|número|numero)\s*(\d+)\b/i)
      || tit.match(/\b(?:omnibus|deluxe(?: edition)?|jump remix|3\s*[- ]?\s*(?:en|in)\s*[- ]?\s*1(?: edition)?)\s*(?:vol\.?)?\s*(\d+)\b/i)
      || tit.match(/\s(\d{1,3})\s*(?:\([^)]*\))?\s*$/)
      || sub.match(/\b(?:vol\.?|volume|tomo|#|n[º°o]\.?)\s*(\d+)\b/i)
      // Subtítulo con el resto del título y el número al final:
      // «Boruto» + «Naruto Next Generations 05» (v2.15). La validación
      // exacta posterior exige que título+subtítulo sea serie+número.
      || sub.match(/\s(\d{1,3})\s*(?:\([^)]*\))?\s*$/);
    return {edition:ed,volumeNumber:num?parseInt(num[1],10):null,
      editionTotal:slash?parseInt(slash[2],10):null,
      containsFrom:null,containsTo:null};
  }
  // ¿Es este libro, con confianza, el tomo N de ESTA edición? Título =
  // serie + número (+ palabras de edición) y nada más: fuera spin-offs
  // (Party, Color Walk, Episode A, Strong World…), editorial única que
  // coincide e idioma único que coincide. Los registros agregados de
  // Open Library (20 editoriales, 9 idiomas) no dan portada exacta:
  // su cover_i es de otra edición. Devuelve el nº o null.
  var EDITION_WORDS={n:1,no:1,num:1,numero:1,vol:1,vols:1,volume:1,volumes:1,
    tomo:1,tomos:1,book:1,books:1,parte:1,part:1,'3en1':1,omnibus:1,
    deluxe:1,integral:1,jump:1,remix:1,kanzenban:1,edition:1,edicion:1,
    perfecta:1,perfect:1,ultimate:1,wideban:1,aizoban:1,bunkoban:1,box:1,
    set:1,cofre:1,estuche:1,tankobon:1,tankoubon:1,hardcover:1,reedicion:1,reimpresion:1,grimorio:1,maximum:1,master:1,reprint:1};
  function validIsbn13(raw){
    var isbn=String(raw||'').replace(/[^0-9Xx]/g,'');
    if(!/^\d{13}$/.test(isbn))return '';
    var sum=0;for(var i=0;i<12;i++)sum+=Number(isbn[i])*(i%2?3:1);
    return (10-(sum%10))%10===Number(isbn[12])?isbn:'';
  }
  // ISBN español único y válido del registro (97884/97913 + control).
  // Si el registro agregado trae varios ISBN españoles distintos, no se
  // sabe cuál es de esta edición: se devuelve '' y no se usa ninguno.
  function uniqueSpanishIsbn(book){
    var list=(book&&book.isbns&&book.isbns.length?book.isbns:[book&&book.isbn]).filter(Boolean);
    var found={};
    list.forEach(function(x){var v=validIsbn13(x);
      if(v&&/^(97884|97913)/.test(v))found[v]=1;});
    var keys=Object.keys(found);
    return keys.length===1?keys[0]:'';
  }
  // looseIsbn (v2.14, método ISBN general): sin idioma declarado solo
  // vale si TODO lo demás concuerda sin duda — título serie+número
  // exacto, formato, total de edición, editorial única coincidente,
  // sin marcadores de otro idioma, páginas compatibles con el formato
  // e ISBN español único válido — y solo para construir la portada por
  // ISBN, nunca para fiarse del cover_i agregado. Los dos casos de
  // v2.13 siguen fuera: «Naruto Català» por el marcador y el 3 en 1
  // català de One Piece por sus 592 páginas en edición normal.
  function exactVolumeBook(book,seriesTitle,edition,looseIsbn){
    if(!book||!edition||!edition.publisher)return null;
    var p=parseBookVolume(book.title,book.subtitle);
    if(!p.volumeNumber)return null;
    var sameFormat=edition.editionKey==='standard'?!p.edition:
      (p.edition&&(p.edition.key===edition.editionKey||
        (['deluxe','3in1'].indexOf(p.edition.key)>=0&&
         ['deluxe','3in1'].indexOf(edition.editionKey)>=0)));
    if(!sameFormat)return null;
    var variants=titleVariants(seriesTitle);
    // Título serie+número exacto. Open Library parte algunos títulos:
    // «Boruto» + subtítulo «Naruto Next Generations 05» (v2.15: solo el
    // tomo 4, con el título entero en el campo título, daba portada).
    // Se prueba el título solo y título+subtítulo, con cada variante
    // («Kaiju 8», «Haikyu», «Frieren»); en todos el resto tras la serie
    // solo puede ser número/palabras de edición.
    function titleNumbers(text){
      var tokens=normalizeTitle(text).split(' ').filter(Boolean);
      for(var v=0;v<variants.length;v++){
        var seriesTokens=variants[v],ok=true;
        for(var i=0;i<seriesTokens.length;i++)
          if(tokens[i]!==seriesTokens[i]){ok=false;break;}
        if(!ok)continue;
        var rest=tokens.slice(seriesTokens.length).join(' ')
          .replace(/\b3 (en|in) 1\b/g,'3en1').split(' ').filter(Boolean),
          numbers=[],bad=false;
        for(var j=0;j<rest.length;j++){
          if(/^\d+$/.test(rest[j]))numbers.push(parseInt(rest[j],10));
          else if(!EDITION_WORDS[rest[j]]){bad=true;break;}
        }
        if(!bad)return numbers;
      }
      return null;
    }
    function numbersOk(numbers){
      if(!numbers)return false;
      if(p.containsFrom) // rango «#1-3»: números del rango
        return numbers.length===2&&numbers[0]===p.containsFrom&&numbers[1]===p.containsTo;
      if(p.editionTotal) // «nº 01/72»: número y total de la edición
        return numbers.length===2&&numbers[0]===p.volumeNumber&&numbers[1]===p.editionTotal;
      return numbers.length===1&&numbers[0]===p.volumeNumber;
    }
    if(!numbersOk(titleNumbers(book.title))&&
       !numbersOk(titleNumbers(book.title+' '+(book.subtitle||''))))return null;
    var pubs=(book.publishers&&book.publishers.length?book.publishers:[book.publisher||''])
      .filter(Boolean);
    if(!pubs.length)return null;
    var want=normalizeTitle((canonicalPublisher(edition.publisher)||{}).name||edition.publisher);
    var allMatch=pubs.every(function(pub){
      var canon=canonicalPublisher(pub);
      var n=normalizeTitle(canon?canon.name:pub);
      return n===want||n.indexOf(want+' ')===0||want.indexOf(n+' ')===0;});
    if(!allMatch)return null;
    // Total de edición en el título («nº 01/24» Jump Remix) distinto del
    // total de esta edición: es otra edición aunque el nº coincida.
    if(p.editionTotal&&edition.totalVolumes&&p.editionTotal!==edition.totalVolumes)return null;
    // Marcadores de idioma en el título: «Naruto Català nº 01/72» no es la
    // edición en castellano aunque la editorial sea la misma (v2.13:
    // Víctor veía la catalana en la normal española).
    var titleNorm=normalizeTitle(book.title+' '+(book.subtitle||''));
    var langKey=String(edition.language||'').toLowerCase();
    if((langKey==='es'||langKey==='es-la')&&/\b(catala|catalan)\b/.test(titleNorm))return null;
    if(langKey==='ca'&&/\b(castellano|espanol|espanola)\b/.test(titleNorm))return null;
    if(langKey&&langKey!=='en'&&/\benglish edition\b/.test(titleNorm))return null;
    var langs=(book.languages||[]).map(function(x){return String(x).toLowerCase();});
    if(edition.language){
      // Idioma POSITIVO obligatorio para la portada exacta de catálogo:
      // sin idioma declarado no hay portada exacta. Antes «sin idioma»
      // pasaba y entraban la catalana y el 3 en 1 catalán de One Piece
      // en la edición normal española. Excepción v2.14 (looseIsbn, solo
      // portada por ISBN): sin idioma pero con ISBN español único,
      // páginas compatibles y todo lo demás concordando (ver arriba).
      if(!langs.length){
        if(!looseIsbn)return null;
        if(['es','es-la','ca'].indexOf(langKey)<0)return null;
        if(!uniqueSpanishIsbn(book))return null;
        var pages=Number(book.pages)||0;
        if(!pages)return null;
        if(edition.editionKey==='standard'&&pages>400)return null;
        if((edition.volumesPerBook||1)>1&&pages<350)return null;
        return p.volumeNumber;
      }
      var map={es:['es','spa'],ca:['ca','cat'],en:['en','eng'],ja:['ja','jpn'],
        ko:['ko','kor'],zh:['zh','chi','zho'],'es-la':['es','spa'],
        fr:['fr','fre','fra'],de:['de','ger','deu'],pt:['pt','por'],
        'pt-br':['pt','por'],it:['it','ita'],tr:['tr','tur']};
      var ok=map[langKey]||[langKey];
      if(!langs.every(function(l){return ok.indexOf(l)>=0;}))return null;
    }
    return p.volumeNumber;
  }
  // Cómo casa el título de una edición concreta (editions.json) con la
  // serie (v2.15): 'exact' variante+número, 'tokens' mismos tokens en otro
  // orden («Atelier of Witch Hat»), 'translated' sin ningún token común
  // («Ataque a los titanes» para Attack on Titan: solo vale dentro de la
  // misma obra de Open Library y con editorial/idioma/ISBN estrictos) y
  // 'spinoff' comparte token pero añade palabras («Kaiju 8 Side B»,
  // «One Piece Color Walk»): nunca es el tomo normal.
  var TITLE_STOP={of:1,the:1,no:1,de:1,la:1,el:1,los:1,las:1,un:1,una:1,a:1,en:1,y:1};
  function entryTitleMatch(seriesTitle,entryTitle,entrySubtitle,volumeNumber){
    var tokens=normalizeTitle(String(entryTitle||'')+' '+(entrySubtitle||''))
      .split(' ').filter(Boolean);
    var variants=titleVariants(seriesTitle);
    for(var v=0;v<variants.length;v++){
      var st=variants[v],ok=true;
      for(var i=0;i<st.length;i++)if(tokens[i]!==st[i]){ok=false;break;}
      if(!ok)continue;
      var rest=tokens.slice(st.length),numbers=[],bad=false;
      for(var j=0;j<rest.length;j++){
        if(/^\d+$/.test(rest[j]))numbers.push(parseInt(rest[j],10));
        else if(!EDITION_WORDS[rest[j]]){bad=true;break;}}
      if(!bad&&(!numbers.length||numbers.indexOf(volumeNumber)>=0))return 'exact';
    }
    var core=tokens.filter(function(t){
      return !/^\d+$/.test(t)&&!EDITION_WORDS[t]&&!TITLE_STOP[t];});
    for(var v2=0;v2<variants.length;v2++){
      var want=variants[v2].filter(function(t){return !TITLE_STOP[t];});
      if(core.length===want.length&&want.every(function(t){return core.indexOf(t)>=0;}))
        return 'tokens';
    }
    var shared=core.some(function(t){
      return t.length>2&&variants.some(function(st){return st.indexOf(t)>=0;});});
    return shared?'spinoff':'translated';
  }
  // Techo de la serie según catálogos: tomo normal más alto con título
  // exacto en cualquier editorial/idioma (One Piece: 114 en libros).
  function seriesCeilingFromBooks(books,seriesTitle){
    var ceil=0,st=normalizeTitle(seriesTitle);
    (books||[]).forEach(function(b){
      var p=parseBookVolume(b.title,b.subtitle);
      if(p.edition||!p.volumeNumber)return;
      // Título partido título/subtítulo («Boruto» + «Naruto Next
      // Generations 05») y variantes («Kaiju 8»): también cuentan (v2.15).
      [b.title,b.title+' '+(b.subtitle||'')].forEach(function(text){
        var tokens=normalizeTitle(text).split(' ').filter(Boolean);
        titleVariants(seriesTitle).forEach(function(seriesTokens){
          for(var i=0;i<seriesTokens.length;i++)if(tokens[i]!==seriesTokens[i])return;
          var rest=tokens.slice(seriesTokens.length)
            .filter(function(t){return !EDITION_WORDS[t];});
          if(rest.length===1&&/^\d+$/.test(rest[0]))ceil=Math.max(ceil,p.volumeNumber);
        });
      });
    });
    return ceil;
  }
  function editionKeyOf(series){
    // Claves guardadas por versiones/fuentes distintas: «tankobon» o
    // «normal» son la edición normal; una clave desconocida se deriva
    // del nombre de la edición en vez de no emparejar con nada (v3.2:
    // colecciones guardadas así se quedaban sin precio normal).
    var k=String((series&&series.editionKey)||'').toLowerCase().trim();
    if(['standard','3in1','deluxe','kanzenban','boxset','wideban','omnibus'].indexOf(k)>=0) return k;
    if(['normal','tankobon','tankōbon','regular','paperback','rústica','rustica'].indexOf(k)>=0) return 'standard';
    var ed=detectEdition((series&&series.editionName)||'');
    return ed?ed.key:'standard';
  }
  // Total de la edición según la fuente: corrige totales mezclados de otra
  // edición (p. ej. 34 de VIZ en la Planeta 3 en 1, que son 15) sin perder
  // tomos marcados más allá de la cifra de la fuente.
  function reconcileTotal(current,sourceTotal,volumes){
    var cur=Math.max(0,Math.round(Number(current)||0));
    var src=Math.max(0,Math.round(Number(sourceTotal)||0));
    if(!src) return cur;
    var highestMarked=0;
    (volumes||[]).forEach(function(v,i){if(v>=1)highestMarked=i+1;});
    // Colapso implausible: una fuente que dice 1 tomo de una edición
    // guardada con decenas es otra serie/edición mal emparejada (el
    // Gaiden de Fairy Tail pisando a la principal: 63 -> 8 -> 4 -> 1
    // al refrescar mientras Víctor ponía precios). Un total correcto
    // no baja a un dato peor; la corrección legítima (34 de VIZ -> 15
    // de Planeta 3 en 1) sigue pasando porque no colapsa.
    if(cur>=8&&src<cur*0.25) return Math.max(cur,highestMarked);
    return Math.max(src,highestMarked);
  }
  function langMatches(bookLangs,editionLang){
    if(!editionLang||!bookLangs||!bookLangs.length) return true;
    var map={es:['es','spa','spanish','espanol'],ca:['ca','cat','catalan','catala'],
      en:['en','eng','english'],ja:['ja','jpn','japanese'],ko:['ko','kor','korean'],
      zh:['zh','chi','zho','chinese'],'es-la':['es','spa','spanish']};
    var want=map[String(editionLang).toLowerCase()]||[String(editionLang).toLowerCase()];
    return bookLangs.some(function(l){return want.indexOf(String(l).toLowerCase())>=0;});
  }
  function publisherMatches(book,edition){
    if(!edition||!edition.publisher) return true;
    var pubs=book.publishers&&book.publishers.length?book.publishers:[book.publisher||''];
    var want=normalizeTitle(edition.publisher);
    return pubs.some(function(p){var n=normalizeTitle(p);return n&&(n===want||n.indexOf(want)>=0||want.indexOf(n)>=0);});
  }

  // Ediciones desde catálogos de libros: TODAS, también la normal.
  // Antes solo se creaban las recopilatorias (if(!p.edition) continue), así
  // que si MangaBaka no respondía el selector enseñaba solo 3 en 1.

  // Open Library agrega TODAS las editoriales e idiomas de una obra en un
  // registro, sin emparejarlos: sin canonicalizar salían 51 «ediciones» de
  // Naruto con idiomas inventados. Editorial conocida -> nombre e idioma
  // reales; desconocida en edición normal -> se descarta (la normal ya la
  // garantiza mergeEditions y MangaBaka trae las editoriales de verdad).
  var PUBLISHER_CANON=[
    [/planeta/i,'Planeta Cómic','es'],[/norma/i,'Norma Editorial','es'],
    [/ivrea.*argentina/i,'Ivrea Argentina','es-la'],[/ivrea/i,'Ivrea España','es'],
    [/panini.*m[eé]xico/i,'Panini Manga México','es-la'],
    [/panini.*argentina/i,'Panini Manga Argentina','es-la'],
    [/panini.*brasil/i,'Panini Manga Brasil','pt-br'],
    [/panini.*espa/i,'Panini Manga España','es'],[/panini c[óo]mics/i,'Panini Manga España','es'],[/^panini( manga| comics)?$/i,'Panini Manga','es'],
    [/mangaline/i,'MangaLine Ediciones','es'],[/editorial vid/i,'Editorial Vid','es-la'],
    [/milky ?way/i,'Milky Way Ediciones','es'],[/distrito manga/i,'Distrito Manga','es'],
    [/\becc\b/i,'ECC Ediciones','es'],[/fandogamia/i,'Fandogamia','es'],
    [/kodai/i,'Kodai','es'],[/odaiba/i,'Odaiba Ediciones','es'],
    [/astiberri/i,'Astiberri','es'],[/ponent mon/i,'Ponent Mon','es'],
    [/arechi/i,'Arechi','es'],[/tomodomo/i,'Tomodomo','es'],
    [/satori/i,'Satori Ediciones','es'],[/levoir/i,'Levoir','es'],
    [/kimmo/i,'Kimmo Editorial','es'],[/kabe/i,'Kabe','es'],
    [/toukan/i,'Editorial Toukan','es-la'],
    [/viz|shonen jump/i,'VIZ Media','en'],[/dark horse/i,'Dark Horse Manga','en'],
    [/kodansha (america|comics|manga)/i,'Kodansha Manga','en'],
    [/yen press/i,'Yen Press','en'],[/del rey/i,'Del Rey','en'],
    [/seven seas/i,'Seven Seas','en'],[/tokyopop/i,'TOKYOPOP','en'],
    [/ize press/i,'Ize Press','en'],
    [/shueisha|集英社/i,'Shueisha','ja'],[/^kodansha$/i,'Kodansha','ja'],
    [/hakusensha/i,'Hakusensha','ja'],[/square enix/i,'Square Enix','ja'],
    [/carlsen/i,'Carlsen','de'],[/altraverse/i,'Altraverse','de'],
    [/gl[eé]nat/i,'Glénat','fr'],[/^kana$/i,'Kana','fr'],[/pika/i,'Pika Édition','fr'],
    [/kurokawa/i,'Kurokawa','fr'],[/devir/i,'Devir','pt'],
    [/star comics/i,'Star Comics','it'],[/komik/i,'Komik Şeyler','tr']];
  function canonicalPublisher(name){
    var n=String(name||'').trim(); if(!n) return null;
    for(var i=0;i<PUBLISHER_CANON.length;i++)
      if(PUBLISHER_CANON[i][0].test(n)) return {name:PUBLISHER_CANON[i][1],language:PUBLISHER_CANON[i][2]};
    return null;
  }
  function editionsFromBooks(books,seriesTitle){
    var map={};
    (books||[]).forEach(function(b){
      var p=parseBookVolume(b.title,b.subtitle);
      if(!p.volumeNumber) return;
      var ed=p.edition||{key:'standard',label:'Edición normal',perBook:1};
      var pubs=(b.publishers&&b.publishers.length?b.publishers:[b.publisher||'']).filter(Boolean);
      if(!pubs.length) pubs=[''];
      var langs=(b.languages||[]).map(function(x){return String(x).toLowerCase();});
      var docLang=langs.length===1?({spa:'es',cat:'ca',eng:'en',jpn:'ja',kor:'ko',chi:'zh',zho:'zh'}[langs[0]]||langs[0]):'';
      pubs.forEach(function(pub){
        var canon=canonicalPublisher(pub);
        // Edición normal de editorial desconocida: ruido de la agregación
        // de Open Library, fuera. Recopilatoria desconocida sí se guarda.
        if(/^(generic|independently published|unknown|desconocida)$/i.test(pub.trim())) return;
        if(!canon&&ed.key==='standard'&&pubs.length>1) return;
        var name=canon?canon.name:pub;
        var lang=canon?canon.language:docLang;
        var k=normalizeTitle(name)+'|'+ed.key+'|'+lang;
        if(!map[k]) map[k]={name:(name?name+' · ':'')+ed.label,publisher:name,language:lang,
          format:ed.label,editionKey:ed.key,volumesPerBook:ed.perBook,totalVolumes:0,
          note:'Detectada en catálogos de libros',source:b.source||'openlibrary',
          cover:'',coverCandidates:[],_coverVol:1e9,_maxVol:0,_vols:{}};
        var e=map[k];
        e._maxVol=Math.max(e._maxVol,p.editionTotal||p.volumeNumber);
        e._vols[p.volumeNumber]=1;
        // Portada de la edición solo si el libro es exacto de esta
        // edición y número (antes salía Color Walk como portada de la
        // edición normal de Planeta). Solo cover_i: las portadas por
        // ISBN del registro pueden ser de otra edición.
        var exactN=seriesTitle?exactVolumeBook(b,seriesTitle,
          {publisher:name,language:lang,editionKey:ed.key}):null;
        if(exactN&&b.cover&&exactN<e._coverVol){e._coverVol=exactN;
          e.coverCandidates=[b.cover];e.cover=b.cover;}
      });
    });
    return Object.keys(map).map(function(k){var e=map[k];
      // Solo consta el tomo 1: total desconocido, no «1 tomo conocido»
      e.totalVolumes=e._maxVol>1?e._maxVol:0;
      e.localizedVolumes=Object.keys(e._vols).length;
      delete e._coverVol;delete e._maxVol;delete e._vols;return e;});
  }
  // Fusiona ediciones de MangaBaka + libros sin ocultar ninguna clase:
  // misma editorial+formato+idioma se une (total mayor, portada de libros),
  // y SIEMPRE queda al menos una edición normal aunque solo consten
  // recopilatorias en las fuentes que respondieron.
  function mergeEditions(publisherEditions,bookEditions,series){
    series=series||{};
    var out=(publisherEditions||[]).map(function(e){var c=Object.assign({},e);
      c._bakaNoCount=e.source==='mangabaka'&&!e.totalVolumes;return c;});
    (bookEditions||[]).forEach(function(e){
      var existing=null;
      for(var i=0;i<out.length;i++){var x=out[i];
        var xp=normalizeTitle((canonicalPublisher(x.publisher)||{}).name||x.publisher);
        var ep=normalizeTitle(e.publisher);
        // «Panini Manga» (libros) y «Panini Manga España» (MangaBaka) son la
        // misma edición: si un nombre es prefijo del otro y coinciden formato
        // e idioma, se unen en vez de salir duplicadas con totales distintos.
        var samePub=xp===ep||(xp&&ep&&(xp.indexOf(ep+' ')===0||ep.indexOf(xp+' ')===0));
        if((x.editionKey===e.editionKey||(['deluxe','3in1'].indexOf(x.editionKey)>=0&&['deluxe','3in1'].indexOf(e.editionKey)>=0))&&samePub&&
           (!x.language||!e.language||x.language===e.language)){existing=x;break;}}
      if(existing){
        if(!existing.coverCandidates||!existing.coverCandidates.length){
          existing.coverCandidates=e.coverCandidates||[];existing.cover=e.cover||'';}
        // Edición normal de MangaBaka sin cifra: manda el total de la serie
        // (Panini España Berserk 43), no los tomos localizados en libros (15)
        if(!existing.totalVolumes&&!(existing.editionKey==='standard'&&series.totalVolumes))
          existing.totalVolumes=e.totalVolumes||0;
        if(e.localizedVolumes)existing.localizedVolumes=
          Math.max(existing.localizedVolumes||0,e.localizedVolumes);
        if(!existing.language) existing.language=e.language||'';
      }else out.push(Object.assign({},e));
    });
    var total=series.totalVolumes||0;
    out.forEach(function(e){
      if(e.editionKey==='standard'&&!e.totalVolumes) e.totalVolumes=total;
    });
    if(/finish|complet/i.test(String(series.status||''))&&total)
      out.forEach(function(e){
        // Planeta Naruto: los libros localizados llegan al 69 de 72
        if(e.editionKey==='standard'&&
           (e.totalVolumes>=total*0.8||e._bakaNoCount)&&
           !/defunct|dropped|cancel/i.test(e.note||'')) e.totalVolumes=total;
        if(e.volumesPerBook>1){
          e.totalVolumes=Math.max(e.totalVolumes||0,Math.ceil(total/e.volumesPerBook));
          // Serie terminada: 72 tomos en libros de 3 = 24 exactos, no «al menos»
          if(e.totalVolumes===Math.ceil(total/e.volumesPerBook)) e.exactTotal=true;
        }});
    // Sin MangaBaka y serie en curso: si los catálogos localizan la
    // mayoría de tomos de una edición normal y el techo de la serie en
    // libros es mayor, el total útil es el techo (One Piece Planeta:
    // 103 localizados, techo 114), marcado como inferido, no exacto.
    var ceiling=series.ceilingVolumes||0;
    if(ceiling)out.forEach(function(e){
      if(e.editionKey==='standard'&&e.source!=='mangabaka'&&
         e.totalVolumes&&e.totalVolumes<ceiling&&
         (e.localizedVolumes||0)>=Math.max(15,ceiling*0.55)){
        e.localizedMax=e.totalVolumes;e.totalVolumes=ceiling;e.inferredTotal=true;}
    });
    out.forEach(function(e){delete e._bakaNoCount;});
    if(!out.some(function(e){return e.editionKey==='standard';}))
      out.push({name:'Edición normal',publisher:'',language:'',format:'Edición normal',
        editionKey:'standard',volumesPerBook:1,totalVolumes:total,note:'',
        source:series.source||'',cover:'',coverCandidates:[]});
    return out;
  }
  function langRank(l){l=String(l||'').toLowerCase();
    if(l==='es')return 0;if(l.indexOf('es')===0)return 1;if(l==='ca')return 2;
    if(l==='en')return 3;if(l==='ja')return 4;if(l==='ko')return 5;if(l==='zh')return 6;return 7;}
  var LANG_NAMES={es:'Español','es-la':'Español (Latinoamérica)',ca:'Català',en:'English',
    ja:'Japonés',ko:'Coreano',zh:'Chino',pt:'Português','pt-br':'Português (Brasil)',
    fr:'Français',de:'Deutsch',it:'Italiano',tr:'Türkçe'};
  // Agrupa por idioma para el selector: español primero, la edición buscada
  // primera de su grupo, y dentro normal antes que recopilatoria. No oculta
  // ninguna: buscar «Naruto» y «Naruto 3 en 1» devuelve ambas clases.
  function groupEditions(editions,wanted){
    var matchW=function(e){return wanted&&(e.editionKey===wanted.key||
      (['deluxe','3in1'].indexOf(e.editionKey)>=0&&['deluxe','3in1'].indexOf(wanted.key)>=0));};
    var sorted=(editions||[]).slice().sort(function(a,b){
      return langRank(a.language)-langRank(b.language)||
        (matchW(a)?0:1)-(matchW(b)?0:1)||
        (a.editionKey==='standard'?0:1)-(b.editionKey==='standard'?0:1)||
        (b.totalVolumes||0)-(a.totalVolumes||0)||
        String(a.publisher||'').localeCompare(String(b.publisher||''));});
    var groups=[],byLang={};
    sorted.forEach(function(e){
      var lang=String(e.language||'').toLowerCase();
      if(!byLang[lang]){byLang[lang]={language:lang,
        label:LANG_NAMES[lang]||(lang?lang.toUpperCase():'Sin idioma en la fuente'),editions:[]};
        groups.push(byLang[lang]);}
      byLang[lang].editions.push(e);});
    return groups;
  }
  function chunkText(text,max){
    max=max||450; var parts=[],rest=String(text||'').trim();
    while(rest.length>max){var cut=rest.lastIndexOf('. ',max);
      if(cut<max*0.4) cut=rest.lastIndexOf(' ',max);
      if(cut<1) cut=max;
      parts.push(rest.slice(0,cut+1).trim()); rest=rest.slice(cut+1).trim();}
    if(rest) parts.push(rest);
    return parts;
  }
  function hashText(text){var h=5381,s=String(text||'');
    for(var i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))>>>0;
    return h.toString(36)+'-'+s.length;}


  // Fusión local <-> nube sin perder progreso: unión por id; en la misma
  // serie gana el estado mayor de cada tomo (0<1<2), los extras se unen por
  // nombre, precios/nota/valoración de la copia más reciente, y el resto de
  // campos de la más reciente. Borrar en un dispositivo no borra en el otro
  // (preferimos no perder datos a propagar borrados).
  function mergeSeries(a, b) {
    if (!a) return b; if (!b) return a;
    var newer = (b.updatedAt || 0) >= (a.updatedAt || 0) ? b : a;
    var older = newer === b ? a : b;
    var out = Object.assign({}, older, newer);
    out.totalVolumes = Math.max(a.totalVolumes || 0, b.totalVolumes || 0);
    var va = a.volumes || [], vb = b.volumes || [], vols = [];
    for (var i = 0; i < out.totalVolumes; i++) vols.push(Math.max(va[i] || 0, vb[i] || 0));
    out.volumes = vols;
    var extras = {};
    (a.extras || []).concat(b.extras || []).forEach(function (e) {
      var k = normalizeTitle(e.name || '');
      if (!extras[k] || (e.state || 0) > (extras[k].state || 0)) extras[k] = e;
    });
    out.extras = Object.keys(extras).map(function (k) { return extras[k]; });
    out.volumePrices = Object.assign({}, older.volumePrices || {}, newer.volumePrices || {});
    var acq = {};
    (a.acquiredLog || []).concat(b.acquiredLog || []).forEach(function (r) {
      if (r && r.vol >= 1 && (!acq[r.vol] || r.at < acq[r.vol].at)) acq[r.vol] = r;
    });
    out.acquiredLog = Object.keys(acq).map(function (k) { return acq[k]; });
    out.wishlist = !!(a.wishlist && b.wishlist);
    out.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
    out.addedAt = Math.min(a.addedAt || out.updatedAt, b.addedAt || out.updatedAt);
    out.lastReadAt = Math.max(a.lastReadAt || 0, b.lastReadAt || 0) || null;
    return sanitizeSeries(out);
  }
  function mergeLibraries(local, remote) {
    var byId = {};
    (remote || []).forEach(function (s) { if (s && s.id) byId[s.id] = sanitizeSeries(s); });
    (local || []).forEach(function (s) {
      if (!s || !s.id) return;
      byId[s.id] = byId[s.id] ? mergeSeries(byId[s.id], sanitizeSeries(s)) : sanitizeSeries(s);
    });
    return Object.keys(byId).map(function (k) { return byId[k]; })
      .filter(Boolean)
      .sort(function (x, y) { return (y.updatedAt || 0) - (x.updatedAt || 0); });
  }

  /* ---------- v3.0: me faltan, ISBN y estadísticas ampliadas ---------- */
  // Rangos compactos: [1,2,3,5,7,8] -> "1-3, 5, 7-8"
  function compactRanges(nums) {
    var list = (nums || []).map(Number).filter(function (n) { return n >= 1; })
      .sort(function (a, b) { return a - b; });
    var out = [], start = null, prev = null;
    list.forEach(function (n) {
      if (start === null) { start = prev = n; return; }
      if (n === prev) return;
      if (n === prev + 1) { prev = n; return; }
      out.push(start === prev ? String(start) : start + '-' + prev);
      start = prev = n;
    });
    if (start !== null) out.push(start === prev ? String(start) : start + '-' + prev);
    return out.join(', ');
  }
  // Tomos que faltan de una serie. Con el total por confirmar no se inventa:
  // unknown=true y missing vacío (no se sabe qué falta).
  function missingOf(series) {
    var total = Math.round(Number(series && series.totalVolumes) || 0);
    if (!total) return { unknown: true, missing: [], total: 0 };
    var vols = Array.isArray(series.volumes) ? series.volumes : [];
    var missing = [];
    for (var n = 1; n <= total; n++) if (!(vols[n - 1] >= 1)) missing.push(n);
    return { unknown: false, missing: missing, total: total };
  }
  // Precio estimado por tomo que falta: el habitual si lo hay; si no, la
  // media de los precios propios conocidos (marcado como estimación); si
  // no hay ningún precio, null y la app lo dice, no inventa una cifra.
  function estimatedVolumePrice(series) {
    var habitual = cleanPrice(series && series.pricePerVolume);
    if (habitual) return { price: habitual, basis: 'habitual' };
    var prices = [];
    Object.keys((series && series.volumePrices) || {}).forEach(function (k) {
      var p = cleanPrice(series.volumePrices[k] && series.volumePrices[k].price);
      if (p) prices.push(p);
    });
    if (!prices.length) return { price: null, basis: '' };
    var avg = prices.reduce(function (a, b) { return a + b; }, 0) / prices.length;
    return { price: Math.round(avg * 100) / 100, basis: 'media-precios-propios' };
  }
  function missingReport(list, catalogById) {
    var groups = [], unknown = [], totalMissing = 0, totalCost = 0, costKnown = 0;
    (list || []).forEach(function (series) {
      var m = missingOf(series);
      if (m.unknown) { unknown.push({ id: series.id, title: series.title,
        editionName: series.editionName || '' }); return; }
      if (!m.missing.length) return;
      // Coste tomo a tomo: cada tomo que falta suma SU precio (propio,
      // habitual o el normal de ese tomo, que puede diferir del resto
      // de la colección). Solo si un tomo no tiene ninguno se estima
      // con la media de los precios propios conocidos, como antes.
      var catalog = catalogFor(catalogById, series);
      var fallback = estimatedVolumePrice(series);
      var cost = 0, known = 0, min = null, max = null, basis = '', fallbackUsed = 0;
      m.missing.forEach(function (n) {
        var info = volumePriceInfo(series, n, catalog);
        var price = info.price, source = info.source;
        if (!price && fallback.basis === 'media-precios-propios') {
          price = fallback.price; source = fallback.basis; fallbackUsed++;
        }
        if (!price) return;
        cost += price; known++;
        min = min === null ? price : Math.min(min, price);
        max = max === null ? price : Math.max(max, price);
        if (source === 'catalogo') basis = 'catalogo';
        else if (!basis) basis = source;
      });
      cost = known ? Math.round(cost * 100) / 100 : null;
      totalMissing += m.missing.length;
      if (cost !== null) { totalCost += cost; costKnown += known; }
      groups.push({ id: series.id, title: series.title,
        editionName: series.editionName || '', publisher: series.publisher || '',
        missing: m.missing, ranges: compactRanges(m.missing),
        count: m.missing.length, total: m.total,
        estPrice: known ? Math.round(cost / known * 100) / 100 : null,
        estMin: min, estMax: max, estKnown: known, estFallback: fallbackUsed,
        estBasis: basis, estCost: cost });
    });
    groups.sort(function (a, b) { return a.title.localeCompare(b.title); });
    return { groups: groups, unknown: unknown, totalMissing: totalMissing,
      totalCost: Math.round(totalCost * 100) / 100, costKnownVolumes: costKnown };
  }
  function eur(n) {
    return Number(n || 0).toLocaleString('es-ES',
      { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  }
  function missingText(report) {
    var lines = ['Me faltan ' + report.totalMissing + ' tomos' +
      (report.costKnownVolumes
        ? ' (coste estimado de ' + report.costKnownVolumes + ' con precio conocido: ' +
          eur(report.totalCost) + ')' : '') + ':'];
    report.groups.forEach(function (g) {
      lines.push('- ' + g.title + (g.editionName ? ' (' + g.editionName + ')' : '') +
        ': tomos ' + g.ranges + ' [' + g.count + ']' +
        (g.estCost !== null ? ' ~' + eur(g.estCost) : ''));
    });
    if (report.unknown.length) {
      lines.push('Total por confirmar (no se sabe qué falta): ' +
        report.unknown.map(function (u) { return u.title; }).join(', '));
    }
    return lines.join('\n');
  }
  function missingCsv(report) {
    var esc = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var lines = ['serie,edicion,editorial,tomos_que_faltan,n_tomos,coste_estimado_eur'];
    report.groups.forEach(function (g) {
      lines.push([esc(g.title), esc(g.editionName), esc(g.publisher), esc(g.ranges),
        g.count, g.estCost === null ? '' : String(g.estCost).replace('.', ',')].join(','));
    });
    return lines.join('\n');
  }
  // ISBN tecleado o escaneado: acepta ISBN-13 e ISBN-10 (con guiones o
  // espacios), valida el dígito de control y devuelve siempre ISBN-13.
  function parseIsbnInput(raw) {
    var s = String(raw || '').replace(/[\s-]/g, '').toUpperCase();
    if (/^\d{13}$/.test(s)) {
      return validIsbn13(s) ? { isbn13: s, valid: true }
        : { isbn13: '', valid: false, reason: 'control' };
    }
    if (/^\d{9}[\dX]$/.test(s)) {
      var sum = 0;
      for (var i = 0; i < 9; i++) sum += Number(s[i]) * (10 - i);
      sum += s[9] === 'X' ? 10 : Number(s[9]);
      if (sum % 11 !== 0) return { isbn13: '', valid: false, reason: 'control' };
      var base = '978' + s.slice(0, 9), acc = 0;
      for (var j = 0; j < 12; j++) acc += Number(base[j]) * (j % 2 ? 3 : 1);
      return { isbn13: base + String((10 - (acc % 10)) % 10), valid: true };
    }
    return { isbn13: '', valid: false, reason: 'formato' };
  }
  // Estadísticas ampliadas sin campos obligatorios: lo que no consta
  // (p. ej. gasto por mes de tomos marcados antes de v3.0, sin fecha de
  // compra) sale vacío y la interfaz lo dice tal cual.
  function extendedStats(list, catalogById) {
    var byPublisher = {}, readByMonth = {}, spentByMonth = {};
    var owned = 0, read = 0, total = 0, spent = 0, pricedOwned = 0, pricedSpent = 0;
    (list || []).forEach(function (series) {
      var catalog = catalogFor(catalogById, series);
      var st = seriesStats(series), money = seriesSpent(series, catalog);
      owned += st.owned; read += st.read; total += st.total; spent += money.spent;
      var pub = series.publisher ||
        String(series.editionName || '').split('·')[0].trim() || 'Sin editorial';
      if (!byPublisher[pub]) byPublisher[pub] =
        { publisher: pub, series: 0, owned: 0, read: 0, total: 0, pending: 0, spent: 0 };
      var b = byPublisher[pub];
      b.series++; b.owned += st.owned; b.read += st.read; b.total += st.total;
      b.pending += st.pending; b.spent = Math.round((b.spent + money.spent) * 100) / 100;
      var seen = {};
      (series.readLog || []).forEach(function (r) {
        var d = new Date(r && r.at), k = series.id + '|' + (r && r.vol);
        if (seen[k] || isNaN(d)) return; seen[k] = 1;
        var ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
        readByMonth[ym] = (readByMonth[ym] || 0) + 1;
      });
      var acqAt = {};
      (series.acquiredLog || []).forEach(function (r) {
        if (r && r.vol >= 1 && (!acqAt[r.vol] || r.at < acqAt[r.vol])) acqAt[r.vol] = r.at;
      });
      (series.volumes || []).forEach(function (v, i) {
        if (!(v >= 1)) return;
        var info = volumePriceInfo(series, i + 1, catalog);
        if (info.price > 0) { pricedOwned++; pricedSpent += info.price; }
        var at = acqAt[i + 1];
        if (at && info.price > 0) {
          var d = new Date(at);
          if (!isNaN(d)) {
            var ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
            spentByMonth[ym] = Math.round(((spentByMonth[ym] || 0) + info.price) * 100) / 100;
          }
        }
      });
    });
    var months = function (obj) {
      return Object.keys(obj).sort().slice(-12)
        .map(function (ym) { return { month: ym, value: obj[ym] }; });
    };
    return {
      owned: owned, read: read, total: total,
      pctReadOfOwned: owned ? Math.round(read / owned * 100) : 0,
      pctReadOfTotal: total ? Math.round(read / total * 100) : 0,
      spent: Math.round(spent * 100) / 100,
      avgPrice: pricedOwned ? Math.round(pricedSpent / pricedOwned * 100) / 100 : null,
      pricedOwned: pricedOwned,
      byPublisher: Object.keys(byPublisher).map(function (k) { return byPublisher[k]; })
        .sort(function (a, b) { return b.owned - a.owned || a.publisher.localeCompare(b.publisher); }),
      readByMonth: months(readByMonth),
      spentByMonth: months(spentByMonth)
    };
  }

  var api = { ORIGINS: ORIGINS, originLabel: originLabel, cycleState: cycleState, ensureVolumes: ensureVolumes,
    applyRange: applyRange, seriesStats: seriesStats, shelfCategories: shelfCategories, nextMissing: nextMissing, nextUnread: nextUnread,
    summary: summary, volumePriceInfo: volumePriceInfo, seriesSpent: seriesSpent, sanitizeSeries: sanitizeSeries, sanitizeBackup: sanitizeBackup,
    normalizeTitle: normalizeTitle, detectEdition: detectEdition, stripEditionWords: stripEditionWords,
    parsePublisherEditions: parsePublisherEditions, parseBookVolume: parseBookVolume,
    editionKeyOf: editionKeyOf, reconcileTotal: reconcileTotal, langMatches: langMatches, publisherMatches: publisherMatches,
    editionsFromBooks: editionsFromBooks, mergeEditions: mergeEditions, groupEditions: groupEditions, langRank: langRank,
    exactVolumeBook: exactVolumeBook, validIsbn13: validIsbn13, uniqueSpanishIsbn: uniqueSpanishIsbn,
    titleVariants: titleVariants, titleVariantStrings: titleVariantStrings,
    entryTitleMatch: entryTitleMatch,
    seriesCeilingFromBooks: seriesCeilingFromBooks,
    canonicalPublisher: canonicalPublisher,
    chunkText: chunkText, hashText: hashText, mergeSeries: mergeSeries, mergeLibraries: mergeLibraries, EDITION_PATTERNS: EDITION_PATTERNS,
    compactRanges: compactRanges, missingOf: missingOf, missingReport: missingReport,
    missingText: missingText, missingCsv: missingCsv, parseIsbnInput: parseIsbnInput,
    extendedStats: extendedStats, estimatedVolumePrice: estimatedVolumePrice };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.TomoCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
