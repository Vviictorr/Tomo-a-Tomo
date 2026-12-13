# Tomo a Tomo — rondas

## v1 · 13 dic 2026 (local, sin repo todavía)

Idea de Víctor: app de coleccionistas de manga, manhwa (coreanos) y manhua (chinos),
con base de datos de colecciones/tomos, 3 estados por tomo (sin marcar / obtenido /
obtenido y leído), pestaña de resumen y sinopsis por serie.

- Catálogo en cascada AniList → Jikan → MangaDex, filtro por origen, sin claves.
  Verificación: MangaDex en vivo desde este entorno (Solo Leveling ko, Martial Peak zh,
  con `lastVolume` vacío: confirma que el total manual es imprescindible); AniList
  bloqueó la IP de este entorno pero su API es pública con CORS abierto y
  `countryOfOrigin` JP/KR/CN documentado; Jikan no respondió desde aquí, límites
  documentados 3/s y 60/min. En el navegador de Víctor las tres deberían responder;
  si una falla, la app prueba la siguiente automáticamente.
- Estantería, ficha con sinopsis, rejilla 3 estados, rangos, extras, deseos, nota,
  estrellas, precio/gasto, resumen completo con «te falta el siguiente», copia JSON,
  guardado local con respaldo, PWA instalable con shell offline.
- Verificación: `node --check` en app/core/sw, tests de lógica (estados, rangos,
  resumen por origen, copia) y servidor local 200 en todos los archivos con marca v1.
- No probado: búsqueda real en navegador/móvil (sin Chromium aquí), instalación PWA real.

Siguientes ideas: repo + Pages, Firebase con cuentas, avisos de tomo nuevo,
portadas por tomo, estadísticas por año, compartir estantería.
