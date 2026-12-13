// Tomo a Tomo — lógica pura (probable en Node y en navegador)
(function (global) {
  'use strict';
  var ORIGINS = { JP: 'Manga', KR: 'Manhwa', CN: 'Manhua', TW: 'Manhua', HK: 'Manhua' };
  function originLabel(code) { return ORIGINS[code] || 'Manga'; }
  function cycleState(s) { return ((Number(s) || 0) + 1) % 3; }
  function ensureVolumes(series) {
    var total = Math.max(0, Math.min(2000, Math.round(Number(series.totalVolumes) || 0)));
    if (!Array.isArray(series.volumes)) series.volumes = [];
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
  function summary(list) {
    var s = { series: 0, wishlist: 0, total: 0, owned: 0, read: 0, pending: 0, unreadOwned: 0,
      completeSeries: 0, spent: 0, byOrigin: {}, lastRead: [] };
    (list || []).forEach(function (series) {
      if (series.wishlist) { s.wishlist++; return; }
      s.series++;
      var st = seriesStats(series);
      s.total += st.total; s.owned += st.owned; s.read += st.read; s.pending += st.pending; s.unreadOwned += st.unreadOwned;
      if (st.complete) s.completeSeries++;
      s.spent += (Number(series.pricePerVolume) || 0) * st.owned;
      var o = originLabel(series.origin);
      if (!s.byOrigin[o]) s.byOrigin[o] = { series: 0, owned: 0, read: 0, total: 0 };
      s.byOrigin[o].series++; s.byOrigin[o].owned += st.owned; s.byOrigin[o].read += st.read; s.byOrigin[o].total += st.total;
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
    var s = {
      id: String(raw.id || ('local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8))),
      source: raw.source || 'manual', sourceId: raw.sourceId || null,
      title: String(raw.title).slice(0, 200), originalTitle: raw.originalTitle || '',
      origin: raw.origin || 'JP', cover: raw.cover || '', synopsis: raw.synopsis || '',
      status: raw.status || '', genres: Array.isArray(raw.genres) ? raw.genres.slice(0, 12) : [],
      authors: Array.isArray(raw.authors) ? raw.authors.slice(0, 6) : [],
      chapters: raw.chapters || null, score: raw.score || null, year: raw.year || null,
      totalVolumes: Math.max(0, Math.min(2000, Math.round(Number(raw.totalVolumes) || 0))),
      volumes: Array.isArray(raw.volumes) ? raw.volumes : [],
      extras: Array.isArray(raw.extras) ? raw.extras.filter(function (e) { return e && e.name; }).map(function (e) {
        return { name: String(e.name).slice(0, 80), state: [0,1,2].indexOf(e.state) >= 0 ? e.state : 0 };
      }) : [],
      wishlist: !!raw.wishlist, note: raw.note || '', rating: Math.max(0, Math.min(5, Number(raw.rating) || 0)),
      pricePerVolume: Math.max(0, Number(raw.pricePerVolume) || 0),
      addedAt: raw.addedAt || Date.now(), lastReadAt: raw.lastReadAt || null, updatedAt: raw.updatedAt || Date.now()
    };
    return ensureVolumes(s);
  }
  function sanitizeBackup(data) {
    var list = Array.isArray(data) ? data : (data && Array.isArray(data.series) ? data.series : null);
    if (!list) return { valid: false, series: [] };
    var out = list.map(sanitizeSeries).filter(Boolean);
    return { valid: out.length > 0 || list.length === 0, series: out };
  }
  var api = { ORIGINS: ORIGINS, originLabel: originLabel, cycleState: cycleState, ensureVolumes: ensureVolumes,
    applyRange: applyRange, seriesStats: seriesStats, nextMissing: nextMissing, nextUnread: nextUnread,
    summary: summary, sanitizeSeries: sanitizeSeries, sanitizeBackup: sanitizeBackup };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.TomoCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
