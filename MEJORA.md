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

## Ronda 2 · 13 dic 2026 (local, sin subir)
- Búsqueda unificada en paralelo: MangaBaka, AniList, Jikan, MangaDex, Kitsu (+ Open Library/Google Books para libros).
- Ediciones concretas al añadir: MangaBaka da editoriales por idioma con notas de tomos
  (verificado: One Piece Planeta 3 en 1 = 15 tomos, VIZ 3-in-1 = 35, Planeta normal = 114;
  Berserk Dark Horse omnibus = 14; Solo Leveling Norma/Ize Press).
- Portada por tomo: MangaDex (One Piece 116/116 portadas), Open Library por ISBN
  (Berserk Deluxe 1-14 con portada), Google Books con clave opcional del usuario
  (sin clave su cuota es 0, verificado 429). Si falta la portada exacta de un omnibus,
  se usa la del primer tomo que reúne.
- Total de tomos SOLO de las fuentes/edición: sin ajuste manual ni pregunta al añadir.
  Actualización automática al abrir (si pasaron 24 h) y botón «Actualizar datos y tomos»,
  con aviso de tomos nuevos.
- Idioma del contenido: pregunta al primer uso, selector en Ajustes, español por defecto;
  sinopsis traducidas con MyMemory + caché local, original desplegable, títulos nunca traducidos.
  Sin Google Translate. MyMemory tiene límite diario gratuito (verificado el aviso de cuota).
- Iconos SVG originales en toda la interfaz y nuevo icon.svg; sin emojis de interfaz.
- Tendencias, continuar leyendo, resumen por edición y leídos este mes, ficha de tomo.
- Marca v2, caché tomo-a-tomo-v2. Datos v1 compatibles (campos nuevos opcionales).

## v2.1 · 13 dic 2026 (local, sin subir)
- Precio por tomo individual en la ficha del tomo (`volumePrices[n] = {price, kind}`,
  opcional): oferta o segunda mano si encaja. El precio habitual de la serie
  (`pricePerVolume`) queda como valor por defecto de los tomos sin precio propio.
- Resumen e inversión suman precios reales solo de tomos obtenidos; tarjeta de ahorro
  frente al precio habitual y de tomos de oferta/segunda mano. Datos compatibles.
- Marca v2.1, caché tomo-a-tomo-v2-1.

## v2.2 · 13 dic 2026 (local, sin subir)
- Causa raíz de «sin imágenes» al buscar One Piece: la portada de MangaBaka se construía desde `url_template` como `cdn.mangabaka.org/plain/w300/<...>.jpg`, que devuelve 404 (verificado). Como MangaBaka era la primera fuente y la fusión conservaba su portada, todas las tarjetas heredaban la URL rota y el `onerror` las ocultaba.
- Arreglo: portada MangaBaka desde `x250`/`x150`/`raw` (200 image/jpeg verificados con referer de github.io y sin referer); cada serie guarda `coverCandidates` con las portadas de todas las fuentes y cada imagen prueba la siguiente automáticamente si una falla (`imgFallback`), con placeholder SVG original solo al final y `referrerpolicy="no-referrer"`. Aplica a resultados, tendencias (con respaldo MangaBaka si Jikan falla), ediciones, estantería, continuar leyendo, ficha, tomos, ficha de tomo y resumen. Las URL rotas ya guardadas se reparan al cargar decodificando el segmento base64 a la URL real, y al actualizar datos se refresca la portada desde MangaBaka.
- Idioma: fuera «Español (recomendado)»; el selector es «Idioma de las sinopsis» sin recomendar ninguno. La primera edición ya no se etiqueta «recomendada», solo «la edición que buscabas» cuando aplica.
- Marca v2.2, caché tomo-a-tomo-v2-2. Datos compatibles (campo opcional nuevo `coverCandidates`).
- Verificado: sintaxis node, lógica core, URLs finales One Piece 200 en MangaBaka x250/raw, Kitsu, Open Library y MAL. AniList/MangaDex/Jikan no respondieron desde este entorno (403/challenge/timeout); sus portadas quedan como respaldo en la cadena, no como única opción.
