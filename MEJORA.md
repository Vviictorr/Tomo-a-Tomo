# Tomo a Tomo — rondas

## v2.14 · 13 dic 2026 — método ISBN general (incluye v2.13)
- Víctor: «en todos los tomos que no consigas portada metelo por ISBN o
  por otro método» y «Haz el método ISBN general y súbelo todo junto».
  La app intenta portada por ISBN automáticamente para cualquier
  edición, sin pre-recoger millones de ISBN: consultas extra a Open
  Library por editorial/idioma cuando faltan tomos (caché 7 días, sin
  cachear fallos), ISBN español único validado de libros exactos y de
  `editions.json` (hasta 3 obras por tomo, entradas sin portada en OL
  también valen si el ISBN concuerda), cadena Casa del Libro por ISBN
  → Open Library por ISBN → exacta de catálogo → ficha numerada.
- Sin idioma declarado solo vale con todo lo demás concordando sin
  duda (título serie+número, formato, total, editorial única, sin
  marcadores de otro idioma, páginas compatibles, ISBN español único)
  y solo para la portada por ISBN. Tests unitarios: «Naruto Català» y
  el 3 en 1 català de One Piece (592 págs.) siguen rechazados.
- Índice verificado ampliado a 450 ISBN / 12 ediciones (232 nuevos,
  portada Casa del Libro 200 comprobada tomo a tomo, muestra visual
  por edición): Fairy Tail Norma 63, Solo Leveling Norma 15, Dragon
  Ball Ultimate/kanzenban Planeta 34, One-Punch Man Ivrea 37, Jujutsu
  Kaisen Norma 30, Chainsaw Man Norma 23, Guardianes de la noche
  Norma 23 (juego nueva edición 2023) y Berserk Panini España parcial
  a propósito 37-43 (1-36 son Glénat/EDT, Panini no los reeditó en
  normal). Alias de título en el índice (Solo Leveling/Demon Slayer).
- Búsqueda: «Fairy Tail+» ya no pisa a «Fairy Tail» al fusionar
  resultados y la coincidencia exacta sale primera. Tomos cubiertos
  por índice/ISBN no gastan consultas a editions.json: apertura rápida
  con loading=lazy e índice precacheado, nada bloquea la rejilla.
- Antes → después (Chromium real, mangabaka.org bloqueado, portadas
  cargadas de verdad): Fairy Tail Norma 59/63 solo con método general
  → **63/63**; Solo Leveling Norma 1/15 → **15/15**; Jujutsu Kaisen
  Norma 4/30 → **30/30**; Chainsaw Man Norma 0/11 → **23/23**; Demon
  Slayer Norma 0/23 → **23/23**; One-Punch Man Ivrea → **37/38** (38
  aún sin publicar en España); Dragon Ball Ultimate → **34/34**;
  Berserk Panini 0/43 → **7/43** (solo existen 37-43 en ese formato).
  Regresión: One Piece normal **114/114**, 3 en 1 **15/15**, Naruto
  normal **72/72**, Jump Remix **17/24**, selector 17 ediciones 114/15.
- Tiempos percibidos (frío, clic en edición → rejilla/1ª portada):
  One Piece normal 114: **145 ms**; Fairy Tail Norma: 95 ms; Solo
  Leveling: 63 ms; Jujutsu Kaisen: 158 ms. En caliente (recargar y
  abrir desde estantería): rejilla 43 ms, 1ª portada 652 ms. Rejilla
  completa tras scroll del arnés ~10-13 s por esperas fijas del propio
  arnés y lazy loading; las portadas cargan al bajar, no bloquean.
- Marca «Tomo a Tomo v2.14 · 13 dic 2026», caché `tomo-a-tomo-v2-14`,
  reparación única `coverCheck` 214 sin perder marcados. Datos
  compatibles; Firebase aparcado. Límite: tomos sin ISBN ni registro
  fiable en ningún catálogo siguen con ficha numerada, nunca con una
  portada equivocada; no es el 100 % en todas las colecciones.

## v2.13 · 13 dic 2026 (subida junto a v2.14)
- Víctor vio en su móvil portadas equivocadas en ediciones normales:
  One Piece Planeta normal tomo 1 (y la portada de la colección) con la
  del 3 en 1, y Naruto Planeta normal español con la edición catalana.
  Causa reproducida en Chromium con mangabaka.org bloqueado: la
  expansión por `editions.json` de Open Library aceptaba entradas SIN
  idioma declarado (solo rechazaba si el idioma constaba y no
  coincidía) y no contrastaba título ni formato. Así entró el ISBN
  9788411406758 (One Piece nº 01 català 3 en 1, 592 págs., título
  truncado «One Piece nº 01» en Open Library) como tomo 1 de la normal
  española, y los registros «Naruto Català nº NN/72» (sin idioma en
  Open Library) en toda la normal española de Naruto.
- Endurecimiento general: idioma POSITIVO obligatorio y coincidente en
  libros exactos y en entradas de `editions.json` (sin idioma no hay
  portada exacta); fuera marcadores de otro idioma en el título
  (català en edición española y viceversa); formato del título
  coincidente (normal no acepta 3 en 1/omnibus/integral ni al revés);
  total de edición del título («nº 01/24») coincidente; páginas
  compatibles con el formato (normal ≤400, recopilatorio ≥350);
  preferencia por título serie+número exacto e ISBN español validado.
  La portada de colección/estantería y la del selector son la exacta
  del tomo 1 de esa edición o ficha, nunca la genérica.
- Índice ISBN ampliado con las ediciones normales en castellano,
  ISBN recogidos tomo a tomo de TodosTusLibros/Casa del Libro y
  portada comprobada en Casa del Libro para los 186: One Piece
  Planeta normal **114/114** y Naruto Planeta normal **72/72**. El ISBN
  verificado del índice manda sobre cualquier portada de catálogo.
- Series guardadas con la validación antigua se reparan una vez al
  abrir (`coverCheck` 213, solo se marca si la reconstrucción tuvo
  éxito), sin perder marcados ni datos.
- Probado en Chromium real, APIs reales, mangabaka.org bloqueado
  (batería `~/workspace/tomo-pruebas/v213.js`, **7/7 PASS**): selector
  One Piece 17 ediciones 114/15 y Naruto 72/24; One Piece normal
  portadas cargadas de verdad **114/114** (antes 91 «exactas» con el
  tomo 1 equivocado), cabecera con ISBN 9788468471525; Naruto normal
  **72/72** sin catalán (antes 69, en la práctica catalanas), cabecera
  9788415821816; regresión 3 en 1 One Piece 15/15 y Naruto Jump Remix
  17/24; reparación de serie degradada al estado equivocado de v2.12
  con marcados intactos. Muestra visual revisada
  (`v213-isbn-muestra.png`, `v213-onepiece-normal.png`,
  `v213-naruto-normal.png`): números y «Edición española» coinciden.
- Marca «Tomo a Tomo v2.13 · 13 dic 2026», caché `tomo-a-tomo-v2-13`.
  Datos `tomoatomo_v1` compatibles (campo opcional `coverCheck`);
  Firebase aparcado. Límite: en ediciones sin índice ISBN, exigir
  idioma positivo puede dejar más fichas numeradas que antes; es lo
  pedido: mejor ficha que portada equivocada.

## v2.12 · 13 dic 2026 (local, sin subir — pendiente «Súbela al repo»)
- Portadas 3 en 1 por ISBN, aprobado por Víctor. Índice propio en
  `data/isbn-covers.json` (texto, sin imágenes en el repo, extensible a
  más ediciones españolas): One Piece Planeta 3 en 1, 15 ISBN
  verificados; Naruto Jump Remix, 17 ISBN (18-24 aún sin ISBN ni
  producto). Cadena por tomo: exacta ya localizada → Casa del Libro
  por ISBN (`imagessl.casadellibro.com/a/l/t5/…`, sin marca de agua,
  404 limpio) → Open Library por ISBN → ficha numerada. En la ficha del
  tomo se usa el tamaño t7 de Casa del Libro. Mecanismo general: si
  `editions.json` de Open Library trae ISBN español validado (prefijo
  97884/97913 y dígito de control) para esa edición y número, también
  se construyen esas URL como respaldo de la portada exacta.
- Series ya guardadas con fichas numeradas en tomos cubiertos por el
  índice se reparan solas al abrir, sin perder marcados. El índice se
  precachea en el service worker.
- Probado en Chromium real, APIs reales, mangabaka.org bloqueado
  (batería `~/workspace/tomo-pruebas/v212.js`, 5/5 PASS, dos pasadas):
  One Piece selector 17 ediciones, Planeta 114/15, modal ~155 ms;
  One Piece 3 en 1 portadas cargadas de verdad **15/15** (12 servidas
  por Casa del Libro, resto exactas de Open Library); Naruto selector
  72/24; Naruto Jump Remix cargadas **17/24**, 18-24 ficha numerada;
  reparación de serie degradada a fichas con marcados 2,1 intactos.
  Capturas `v212-onepiece-3en1.png` y `v212-naruto-jumpremix.png` en
  `~/workspace/tomo-pruebas/`, números impresos coincidiendo.
- Marca «Tomo a Tomo v2.12 · 13 dic 2026», caché `tomo-a-tomo-v2-12`.
  Datos `tomoatomo_v1` compatibles; Firebase aparcado.

## v2.10 · 13 dic 2026 (local, sin subir — pendiente «Súbela al repo»)
- Segunda pasada adversarial (172 pruebas A01–A172 en PRUEBAS-2026-12-13.md):
  escenario exacto de Víctor, bloqueos por fuente, 12 series nuevas,
  estrés y datos corruptos. Siete fallos reales arreglados: caché de
  libros envenenada al bloquear Open Library (el vacío quedaba 7 días),
  selector viejo pisando al nuevo al cerrar/abrir, marcados perdidos si
  el total guardado era menor que lo marcado, HTML inyectable desde una
  copia importada, rango vacío que fingía éxito y rango leído que no
  contaba en el resumen, ficha huérfana al importar, y precio «4,50»
  guardado como 450 €.
- Ediciones ordenadas por total dentro de su clase (Planeta 114 antes
  que Panini «al menos 2»), títulos sin MAYÚSCULAS si otra fuente los
  trae bien, plataformas digitales fuera de las ediciones en papel,
  «Panini Cómics» unida a «Panini Manga España», aviso claro si ninguna
  fuente responde o si fallan los catálogos de libros, guardado a
  prueba de almacenamiento lleno y debounce 300 ms. Recortar consultas
  de libros para ir más rápido se descartó: costaba la edición Glénat.
- Regresión final en frío: One Piece 14 ediciones (Planeta 114/15,
  modal ~160 ms, completo ~2,8 s), Naruto 14 (72/24), MangaBaka
  bloqueado 8 con aviso (Planeta «al menos 99»). Marca v2.10, caché
  tomo-a-tomo-v2-10. Datos compatibles; cloud.js intacto (Firebase
  aparcado por decisión de Víctor).

## v2.9 · 13 dic 2026 (local, sin subir — pendiente «Súbela al repo»)
- **Fallo gordo encontrado probando en Chromium real**: en v2.8 pulsar
  «Añadir colección» no abría el selector si el modal estaba cerrado,
  porque `render()` trataba el modal aún sin abrir como «cerrado por el
  usuario» y se cancelaba a sí mismo. Solo abría si el modal de idioma
  seguía abierto, por eso las pruebas anteriores lo vieron funcionar y a
  Víctor no. Arreglado con bandera `opened`; además el scroll del selector
  se conserva cuando llegan más ediciones.
- Velocidad: las 12 consultas de libros a Open Library se lanzan todas a
  la vez (antes la segunda tanda esperaba a la primera); selector completo
  de ~5,5 s a ~1,8-3 s en frío, modal y primera edición en ~150 ms.
  Caché de libros también tras la tanda clave (parcial) para que cerrar a
  mitad no pierda lo ya traído; precarga del resultado exacto además del
  primero; respaldo `match` de MangaBaka si `search` falla y un reintento
  con calma a los 3 s si no respondió (límite de ráfaga).
- Recargar te deja donde estabas: pestaña y serie abierta se guardan
  (`tomoatomo_nav_v1`) y se restauran.
- Sin duplicados: «Panini Manga» de libros se une a «Panini Manga España»
  de MangaBaka (misma edición, antes salía dos veces y una con total
  corto); el total de la serie manda sobre tomos localizados en libros.
- «Edición integral» se detecta como edición buscada; serie terminada en
  libros de 3 muestra total exacto (Naruto 24, no «al menos 24»); nada de
  0/0 en ficha ni tarjeta cuando el total está por confirmar.
- 43 pruebas reales en Chromium con APIs reales (detalle y cifras en
  PRUEBAS-2026-12-13.md): 8 mangas/manhwa/manhua en frío, MangaBaka
  bloqueado, red lenta, caché fría/caliente, móvil, añadir/marcar/
  recargar, datos antiguos reparados, sin red, SW offline, casos límite.
  Firebase aparcado por decisión de Víctor; cloud.js intacto.
- Marca v2.9, caché tomo-a-tomo-v2-9. Datos compatibles.

## v2.8 · 13 dic 2026 (subida, commit 5ca8801)
- Víctor en v2.7: One Piece solo 7 ediciones y tardaba muchísimo; pendiente
  además inicio de sesión y guardado con Firebase.
- Causa de la lentitud: el selector esperaba EN SERIE a MangaBaka (match y
  si fallaba search, con reintentos y timeouts de 12 s) y DESPUÉS a 11
  consultas de Open Library (+Google Books). Nada se veía hasta el final.
- Selector progresivo: se abre al instante con lo conocido (caché o
  editoriales de la búsqueda) y se completa según responden MangaBaka y los
  libros, en paralelo, con aviso «Buscando más ediciones…». Libros en dos
  tandas: 4 consultas clave primero (medido: casi todas las ediciones) y el
  resto en segundo plano, incluida Glénat (suma su One Piece de 53).
- Caché agresiva: búsquedas persistentes 24 h (antes 5 min en memoria),
  libros/ediciones 7 días, precarga en segundo plano de las ediciones del
  primer resultado. MangaDex fuera de la búsqueda (sin CORS: el navegador lo
  bloqueaba siempre y solo hacía esperar); debounce 650→400 ms; timeouts
  cortos (MangaBaka 7 s, resto 5 s); ensureMangaBaka un solo intento rápido.
- Verificado en Chromium real (CDP, APIs reales, caché limpia por manga):
  primera edición visible en ~0,2 s tras pulsar Añadir y selector completo
  en 3-6 s por detrás. One Piece 14 ediciones (Planeta 114 / 3 en 1 15,
  VIZ 111/35), Naruto 15 (72/24), Fairy Tail 10 (Norma 63), Berserk 17,
  Solo Leveling 20 (Norma 15). Con MangaBaka bloqueado a propósito:
  One Piece 8 y Naruto 12, útil desde el primer instante (antes 7 y espera
  completa). Primera búsqueda: resultados en ~1,4-2 s.
- Firebase preparado sin inventar configuración: `cloud.js` con hueco
  `TOMO_FIREBASE_CONFIG = null`, panel «Cuenta y guardado en la nube» en
  Ajustes (Google o correo/contraseña), fusión local↔nube sin perder
  progreso (`mergeLibraries` en core.js, probada en Node: unión por id,
  estado mayor por tomo, extras unidos), documento `users/{uid}` y reglas
  de solo-dueño documentadas en FIREBASE.md con los pasos exactos para
  Víctor. Sin configuración ni sesión, la app sigue en local como siempre.
- Marca v2.8, caché tomo-a-tomo-v2-8. Datos compatibles.

## v2.7 · 13 dic 2026 (local, sin subir)
- Causa del fallo en Brave y Chrome: MangaBaka v1 devolvía ~300 KB por
  búsqueda (tags/relationships enormes) y su límite de búsqueda es
  30/min con ráfaga 5; la app además lanzaba 8 búsquedas para tendencias.
  La respuesta no llegaba / 429 y el selector salía solo con Open Library.
- Arreglo: MangaBaka **v2** (~21 KB), match exacto para ediciones,
  tendencias sin MangaBaka, debounce 650 ms, 2 intentos con espera.
- Jikan sustituido por Tenrai (misma forma, CORS *, responde) con Jikan
  de respaldo. AniList/MangaDex devuelven 403 desde el entorno de prueba
  y MangaDex no manda CORS: quedan como respaldo, nunca bloquean.
- Sin MangaBaka: Open Library con consultas estructuradas por editorial
  y límite 100 (One Piece Planeta: al menos 99 tomos localizados frente
  a 2 antes; Naruto Planeta 72 y 3 en 1 24).
- Verificado en Chromium real (Playwright, UA Chrome Windows) sirviendo
  la app local y enrutando las APIs reales: One Piece 13 ediciones
  (Planeta 114 / 3 en 1 15), Naruto 15 (72/24), Fairy Tail Norma 63,
  Berserk Dark Horse 42 / omnibus 14, Solo Leveling Norma 15,
  Martial Peak 2 ediciones sin total en fuentes. Con MangaBaka
  bloqueado a propósito: One Piece 7 ediciones con aviso y Naruto 11.
  No se pudo probar en Brave/Chrome de Víctor ni en el navegador cloud
  (sin salida directa); Chromium local sí, con red real vía proxy.
- Marca v2.7, caché tomo-a-tomo-v2-7.

## v2.6 · 13 dic 2026 (local, sin subir)
- Captura de Víctor: selector One Piece con solo 4 ediciones y «2 tomos
  conocidos» en Planeta normal; atrás «1 fuentes». Causa: solo respondió
  Open Library en su navegador. Diagnóstico con Origin github.io:
  MangaBaka/Kitsu/Open Library tienen CORS `*` y responden 200, pero la
  respuesta de MangaBaka pesa ~350 KB y el timeout era 4,5 s; MangaDex
  NO manda `Access-Control-Allow-Origin` (el navegador lo bloquea);
  AniList 403 desde este entorno; Jikan timeout >10 s. Proxies públicos
  probados (allorigins/codetabs 52x, corsproxy exige clave): no fiables,
  no se usan.
- Arreglo: timeouts largos (MangaBaka 12 s con limit=5, Kitsu/AniList 8 s,
  Jikan 6 s), `ensureMangaBaka` con hasta 3 intentos y progreso en el
  modal («no te enseño el selector hasta tener las ediciones o agotar
  reintentos»), caché local de ediciones por serie (7 días), y si aun así
  MangaBaka no responde, aviso visible + botón Reintentar en vez de
  presentar datos pobres como completos. Totales de catálogos de libros
  etiquetados «Al menos X tomos localizados; total por confirmar», nunca
  como total de la edición. Estado de búsqueda nombra fuentes sin respuesta.
- Verificado con datos reales MangaBaka: One Piece Planeta normal 114 /
  3 en 1 15; Naruto Planeta normal 72 y Jump Remix 24 al fusionar libros.
  Sintaxis, tests de fusión y servidor local 200, marca/caché v2.6.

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

## v2.3 · 13 dic 2026 (local, sin subir)
- Portada por EDICIÓN, no genérica: `editionCover`/`editionCoverCandidates` guardados;
  tarjeta, ficha y selector muestran la portada de la edición elegida (Planeta 3 en 1
  tomo 1 localizada en Open Library, cover_i 14278499 e ISBN 9788411406710, 200
  image/jpeg verificados; también nº 08/09/11). Si aún no hay exacta, placeholder
  original con nombre de edición, nunca la japonesa como si fuera suya.
- Rejilla de tomos con imágenes de verdad: cadena por tomo
  `volumeCoverCandidates[n]` = exacta de la edición → portada del tomo original
  que reúne (MangaDex, etiquetada en ficha como `contained`) → más cercana de la
  misma edición → genérica. Causas de la rejilla vacía: el parser no reconocía
  «nº 11» como tomo y los libros de otra editorial se mezclaban.
- Totales sin mezclar ediciones: libros filtrados por formato+editorial+idioma;
  el 34 era el omnibus de VIZ colado en la Planeta 3 en 1 (15 según MangaBaka es).
  `reconcileTotal` corrige lo ya guardado (34→15) sin perder tomos marcados.
- Nada de 0/0: si faltan editoriales/total se consulta MangaBaka al elegir y al
  reparar (One-Punch Man: final_volume 38 rellena la edición normal de Ivrea).
- Reparación automática al abrir: series guardadas sin portada de edición, sin
  portadas de tomo o con total 0 se refrescan solas y se guardan.
- Buscador rápido: resultados progresivos según responde cada fuente (orden
  estable MangaBaka→Kitsu→AniList→MangaDex→Jikan), timeouts cortos por fuente
  (Jikan 3 s, AniList 3,5 s, MangaDex 4 s, MangaBaka/Kitsu 4,5 s), cancelación de
  la búsqueda anterior al escribir, debounce 350 ms y caché de consultas 5 min.
  Tiempos medidos aquí buscando One Piece: MangaBaka 0,77 s, Kitsu 1,02 s,
  Open Library 1,28 s, MangaDex 1,16 s (challenge anti-bot), AniList 403 en
  0,24 s, Jikan timeout >10 s (era el cuello de botella: antes se esperaba a la
  fuente más lenta con timeout de 9 s).
- Marca v2.3, caché tomo-a-tomo-v2-3. Datos compatibles, campos opcionales nuevos.
- Verificado: node --check, tests de lógica (Planeta 15 no 34, parser nº,
  filtros editorial/idioma, sanitize), servidor local 200 y URLs finales 200.
  No probado en el navegador de Víctor.

## v2.4 · 13 dic 2026 (local, sin subir)
- Rejilla de tomos grande: portada directamente ocupando la tarjeta 2:3
  (mín. 132 px móvil, 152 px ordenador, antes 86), número/estado encima,
  tocar cambia estado, ⓘ pequeña para la ficha. Arreglado selector CSS de
  la ⓘ (era `.vol .info` pero el botón es hermano de `.vol`).
- Ediciones que faltaban (Naruto Planeta y Planeta 3 en 1): causas reales.
  MangaBaka trae Planeta Cómic es sin nota (edición normal, total 72 de la
  serie) pero NO su 3 en 1. Esa edición se llama «Naruto Jump Remix»
  (24 tomos, verificado en web editorial/reseñas; ISBN nº1 9788411611442) y
  en Open Library consta como «Naruto #1-3», «#4-6»… con Planeta Cómic entre
  varias editoriales. Fallos: el parser no reconocía rangos #1-3 como
  recopilatorio ni «Jump Remix» como 3 en 1, y `editionsFromBooks` solo
  creaba edición con la PRIMERA editorial del libro (Carlsen), nunca Planeta.
- Arreglo general, sin hardcodear Naruto: rangos #1-3/#7-9 = libro 3 en 1
  (nº de libro ceil(desde/3)), «Jump Remix» = 3 en 1, «nº 01/24» da nº y
  total, edición por cada editorial del libro, consultas «Jump Remix» e
  «edición integral», y en series terminadas total recopilatorio
  ceil(tomos/reunidos) (Naruto 72/3=24; en curso no se infiere, One Piece
  Planeta sigue 15). Portadas Jump Remix verificadas 200 image/jpeg en
  Open Library (7800206, 7489564, 7659496; por ISBN 9788410471030 también).
- Marca v2.4, caché tomo-a-tomo-v2-4. Datos compatibles.
- Verificado: node --check, tests parser/ediciones, servidor local 200.

## v2.5 · 13 dic 2026 (local, sin subir)
- Fallo: el selector enseñaba solo ediciones 3 en 1. Causa: `editionsFromBooks`
  descartaba los libros de edición normal (`if(!p.edition) continue`), así que
  si MangaBaka no llegaba (o el resultado venía de otra fuente y
  `ensureMangaBaka` no rellenaba editoriales), solo quedaban recopilatorias.
- Arreglo: lógica de ediciones a `core.js` (`editionsFromBooks`,
  `mergeEditions`, `groupEditions`). Los libros crean también edición normal;
  `mergeEditions` garantiza siempre al menos una normal aunque solo consten
  recopilatorias; `ensureMangaBaka` reintenta si faltan editoriales o normal.
  Selector agrupado por idioma (español primero, buscada primera de su grupo,
  normal antes que recopilatoria) con contador, sin ocultar ninguna.
- Calidad: Open Library agrega editoriales+idiomas sin emparejar (salían 51
  «ediciones» de Naruto). Editorial canonicalizada con idioma real
  (Planeta/Norma/Ivrea/Panini es, VIZ/Dark Horse en, Carlsen de…); normal de
  editorial desconocida se descarta; «35 3-in-1 Omnibuses» ya no se lee como
  1 (VIZ One Piece 35); Deluxe y 3 en 1 de la misma editorial se unen
  (Berserk Dark Horse 14); serie terminada + editorial MangaBaka sin cifra =
  total de la serie (Norma Solo Leveling 15, Planeta Naruto 72).
- Verificado con llamadas reales MangaBaka + Open Library: Naruto 14
  ediciones (Planeta normal 72 y 3 en 1 24, VIZ 72/24…), One Piece 12
  (Planeta 114/15, VIZ 111/35…), Fairy Tail 10 (Norma 63, Kodansha 3 en 1
  21…), One-Punch Man 9 (Ivrea España 27 conocidos, VIZ 32…), Berserk 13
  (Panini España 43, Dark Horse normal 42 y omnibus 14, Panini Deluxe…),
  Solo Leveling 16 (Norma 15, Ize Press 15, cofre Yen…). Tests: buscar
  «Naruto» y «Naruto 3 en 1» devuelve ambas clases; sin MangaBaka también.
- Marca v2.5, caché tomo-a-tomo-v2-5. Datos compatibles, sin subir.

## v2.11 · 13 dic 2026 — índice completo en la web y portadas exactas

Causa confirmada por Víctor: `mangabaka.org` y `api.mangabaka.org` no le
cargan ni con wifi ni con datos móviles, en Brave ni en Chrome. El dominio
entero es inalcanzable desde su red; no era el navegador ni solo la cuota.
La app ya no depende de ese dominio para funcionar bien.

- **Índice empaquetado completo** (idea de Víctor: descargar los datos y
  meterlos en su web): volcado diario de MangaBaka del 13 dic 2026
  (309.465 series, zip 261 MB) filtrado a título, total de tomos, estado
  y editoriales/idioma/nota. **Todas las series**, no solo famosas ni
  solo es/en: 627.956 claves de título, 48,2 MB en crudo en `data/`
  (128 fragmentos de índice + 128 de series; gzip total por fragmentos
  18,7 MB). La app descarga solo los dos fragmentos que necesita
  (~150 KB comprimidos por consulta) y el service worker los cachea.
  Firebase/Firestore descartado para esto: 309k documentos y límites de
  lectura del plan gratuito frente a JSON estático gratis en Pages.
  Licencia CC BY-NC-SA 4.0 con atribución visible en Ajustes y README.
  Sin portadas de `cdn.mangabaka.org`. Si MangaBaka responde en vivo,
  sus datos sustituyen a la copia; el selector avisa de la fecha de la
  copia cuando se usa.
- **Totales sin MangaBaka**: con el dominio bloqueado a propósito en
  Chromium real, One Piece da 17 ediciones con Planeta normal **114** y
  3 en 1 **15** exactos, Naruto 14 ediciones con **72/24**, Kingdom
  Ivrea España 80, Tower of God 13 ediciones sin 0/0. Selector modal
  ~153 ms, completo 2,6–4,6 s según libros. Sin bloquear, regresión
  igual: 17 ediciones, 114/15, modal 152 ms.
- **Respaldo solo con libros** para series no emparejadas: consultas
  Open Library con límite 200 por editorial, consulta Planeta en español
  y techo de serie en idioma original ordenado por fecha; parser que ya
  no pierde «ONE PIECE 103» por el subtítulo japonés. Si una edición
  normal localizada alcanza el 55 % del techo, total inferido etiquetado
  como tal (One Piece Planeta: 103 localizados, techo 114).
- **Menos gasto de cuota MangaBaka**: debounce 650 ms, caché de búsqueda
  fresca 6 h sin refresco, sin precarga de ediciones, una llamada en
  curso por serie, caché negativa 15 min, `match` solo si `search`
  respondió vacío, sin reintento automático, 429 con `Retry-After`.
- **Portadas por tomo exactas o ficha numerada**: fuera la cadena que
  mezclaba tomo reunido, más cercana y genérica. Solo portada si el
  libro es de esa edición y número con confianza (título serie+número
  sin palabras extra: fuera Color Walk, Party, Episode A…; editorial e
  idioma únicos coincidentes; nada de portadas por ISBN de registros
  agregados). Expansión con `editions.json` de Open Library validando
  editorial, idioma e ISBN español. Series ya guardadas con portadas
  viejas se reparan solas al abrir. Cabecera/estantería con la portada
  exacta del tomo 1 de la edición cuando existe.
  - One Piece Planeta normal: **91/114 exactas**, 23 ficha numerada
    (entre ellas el 114, aún sin registro en Open Library).
  - One Piece Planeta 3 en 1: **3/15 exactas** (8, 9, 11), resto ficha.
  - Naruto Planeta normal: **69/72 exactas**, 3 ficha.
  - Naruto Planeta 3 en 1: **6/24 exactas**, resto ficha.
  - Muestra validada visualmente (One Piece normal 1, 2, 3, 15, 50, 100;
    3 en 1 8, 11; Naruto 1, 50; Naruto 3 en 1 1, 3): edición y número
    correctos; alguna variante en catalán de la misma edición Planeta.
- Marca «Tomo a Tomo v2.11 · 13 dic 2026», caché `tomo-a-tomo-v2-11`.
  Datos `tomoatomo_v1` compatibles; Firebase sigue aparcado.
- Ojo al subir: `data/` suma 48,2 MB; la subida por snapshot admite
  16 MiB por tanda, así que habrá que subir los fragmentos en varias
  tandas. Sitio Pages resultante ~48 MB, muy por debajo del límite de
  1 GB; cada consulta descarga ~150 KB comprimidos.

## v2.15 · 13 dic 2026 — causa general de portadas, no parche de 4 colecciones

Víctor probó v2.14: Boruto 1/20 (solo el tomo 4, colección sin
portada), Kaiju No. 8 0/16, Haikyu igual. Rechazó meter esas
colecciones a mano en el índice: arreglarlo para todas.

**Diagnóstico general.** Open Library registra muchas obras bajo el
título japonés («怪獣8号 1», «ハイキュー!! 1») con editoriales e idiomas
agregados de todas sus ediciones, y la edición española reciente ni
consta en la obra: Kaiju solo tenía obras 1-6 con Planeta, Haikyu
18/45. La app además filtraba por título/idioma del registro agregado
antes de expandir `editions.json`, y la validación exacta no aceptaba
variantes («Kaiju 8 nº 01» frente a «Kaiju No. 8», «Haikyû!!» frente a
«Haikyuu!!», «Frieren» frente al título largo, título partido de
Boruto). Muestra amplia de 24 ediciones españolas sin índice curado,
antes: **172/675 tomos con portada exacta (25 %)**.

**Arreglo, dos vías generales:**

1. Runtime: variantes de título, título original y autor en consultas;
   obras plausibles (editorial de la edición entre las agregadas o ISBN
   español) expandidas a `editions.json`; validación estricta sobre la
   edición concreta (editorial única, idioma positivo o ISBN español
   único + páginas compatibles, formato, total de edición, sin
   marcadores de otro idioma, spin-offs «Side B»/«Color Walk»
   rechazados, título traducido solo dentro de la misma obra). Mejor
   edición entre todas las obras del tomo, no la primera. Editoriales
   canonicalizadas ampliadas (Milky Way, Distrito Manga, ECC,
   Fandogamia, Kodai, Odaiba, Astiberri, Ponent Mon, Arechi…).
   Rechazos de v2.13 intactos: «Naruto Català» y el 3 en 1 català de
   One Piece (592 págs.) siguen fuera, con tests.
2. Índice ISBN amplio generado fuera de línea desde TodosTusLibros
   (CEGAL), que sí lista el ISBN de cada tomo editado en España pero
   sin CORS para consultarlo en vivo. Validación tomo a tomo (ISBN
   español con control, editorial, título variante+número, formato,
   ambigüedades fuera, edición argentina de Ivrea fuera si la española
   consta, «Dan Da Dan» catalán de Norma fuera). Fragmentos
   `data/isbn-XXX.json` por id MangaBaka % 128; la app descarga solo
   el fragmento de la serie. Script reproducible
   `generar-indice-isbn.py` en el arnés. El índice curado queda de
   respaldo; Boruto se retiró de él para no depender de meterlo a mano.
   Las ediciones del índice que no constan en las fuentes se añaden al
   selector (Dandadan consta Norma en MangaBaka y en España es Ivrea).

Portada de colección: exacta del tomo 1 o, si falta, la exacta más
baja de la misma edición antes que ficha. Reparación de series
guardadas con `coverCheck` 215 sin perder marcados. Marca
«Tomo a Tomo v2.15 · 13 dic 2026», caché `tomo-a-tomo-v2-15`.
Índice generado v2.15: procesadas las 3.350 series con editorial en
español y total conocido del volcado; **1.179 series con edición ISBN
y 7.645 ISBN** en 128 fragmentos (270 KB en total; cada consulta baja
un fragmento de ~2 KB). El resto sigue por el método runtime de Open
Library. Límite real: Ivrea — ISBN conocido pero Casa del Libro/Open
Library no sirven muchas de sus portadas (Dandadan 21/22 exactas, 0
imágenes), así que sale ficha numerada antes que una equivocada.

Reintento de publicación v2.15 (2026-12-13): el despliegue de GitHub Pages falló por timeout transitorio; este commit lo relanza sin cambiar la app.

## Ronda v2.16 (13 dic 2026): nube Firebase activada

Víctor creó el proyecto Firebase «tomo-a-tomo» y pasó su configuración
web; pegada en `cloud.js` (identificador público, como en sus otras
apps). Cuenta con Google o correo/contraseña desde Ajustes, documento
`users/{uid}` en Firestore, fusión local↔nube sin perder progreso
(`mergeLibraries`: unión de series, estado mayor por tomo), guardado a
los ~1,5 s de cada cambio con sesión y sin `volumeCoverCandidates` al
subir. Sin sesión, todo sigue en local igual que v2.15.

Endurecido al activar: si el SDK no carga el panel lo dice en vez de
enseñar botones muertos; si la lectura o el guardado en Firestore
fallan (sin red o reglas sin publicar) el panel avisa en vez de callar;
Google cae a redirección si la ventana emergente se bloquea; errores
de acceso traducidos al español. Marca «Tomo a Tomo v2.16 · 13 dic
2026», caché `tomo-a-tomo-v2-16`. Pendiente de Víctor en su consola:
activar Google y correo en Authentication, autorizar
`vviictorr.github.io`, crear Firestore en producción (Europa) y
publicar las reglas solo-dueño de FIREBASE.md. Login real sin probar
(no se crean cuentas basura en su proyecto). Sin subir al repo hasta
su visto bueno.

## Ronda v2.17 (13 dic 2026): inicio de sesión bien hecho

Víctor: «quiero que aparezca en la pantalla de inicio el típico botón
de Iniciar sesión y registrarse, si pulsa en registrarse que también
le pregunte por el nombre de Usuario y que en la app se le llame por
ese nombre, y después para iniciar sesión solo correo y contraseña»,
y la contraseña se pide dos veces al registrarse, por seguridad y
verificación.

- Inicio (Estantería) sin sesión: tarjeta con botones «Iniciar
  sesión» y «Registrarse» y enlace discreto «Seguir sin cuenta»
  (queda un aviso pequeño con acceso a entrar; nada se bloquea y la
  colección local `tomoatomo_v1` sigue igual).
- Registrarse (modal): nombre de usuario + correo + contraseña +
  «Repite la contraseña», con validación en español antes de llamar
  a Firebase (nombre no vacío, correo válido, mínimo 6 caracteres,
  contraseñas coincidentes) y estado de carga en el botón. El nombre
  va a `displayName` en Auth y al campo opcional nuevo `username`
  del documento `users/{uid}`; documentos antiguos sin él cargan
  igual y el guardado de la colección lo conserva (merge + inclusión
  en cada push).
- Iniciar sesión: solo correo y contraseña. Fuera el botón de Google
  de la interfaz y su código. «¿Olvidaste tu contraseña?» envía el
  correo de restablecimiento sin revelar si la cuenta existe.
- Con sesión: «Hola, <nombre>» en Inicio y en la cabecera, nombre y
  correo en Ajustes > Tu cuenta con campo para cambiar el nombre y
  cerrar sesión. Cuenta sin nombre: saluda con la parte del correo
  antes de la @ y puede ponerse nombre en Ajustes. Sesión
  persistente al recargar (`Persistence.LOCAL`).
- Marca «Tomo a Tomo v2.17 · 13 dic 2026», caché `tomo-a-tomo-v2-17`.
  En local, sin subir hasta su visto bueno. Registro/login real sin
  probar: no se crean cuentas en su proyecto.

Reintento de publicación v2.17 (2026-12-13): el despliegue de GitHub Pages falló en el paso deploy; este commit lo relanza sin cambiar la app.

## Ronda v2.18 (13 dic 2026): cerrar sesión arriba y progreso solo con sesión

Víctor: «arriba en vez de un botón que ponga mi cuenta quiero que
sea el botón de cerrar sesión, y hay un fallo que al cerrar sesión
sigue estando mi progreso y no debería, quiero que mi progreso este
solo cuando está mi cuenta iniciada».

- Cabecera: con sesión, botón «Cerrar sesión» arriba (fuera «Mi
  cuenta» de la tarjeta de Inicio; la cuenta y el nombre siguen en
  Ajustes). Sin sesión no sale.
- La colección local lleva dueño (`ownerUid` opcional en el payload
  de `tomoatomo_v1`: '' invitado o el uid de la cuenta). La de una
  cuenta solo se enseña con esa cuenta iniciada: al recargar queda
  apartada hasta que Firebase confirma la sesión (sin conexión se
  enseña antes que vaciar la estantería), y si la sesión está
  cerrada se limpia del dispositivo.
- Cerrar sesión (confirmación en modal): primero `TomoCloud.flush()`
  fuerza la subida de todo lo pendiente y espera confirmación; solo
  entonces se cierra y se limpia `tomoatomo_v1` y su respaldo,
  dejando estantería de invitado vacía con «Iniciar sesión» /
  «Registrarse». Su progreso queda en `users/{uid}` y vuelve al
  entrar. Si la subida falla (sin red/reglas) avisa en español y NO
  borra nada: reintentar, cancelar o «Cerrar de todos modos»
  sabiendo que lo no subido se perdería en este dispositivo.
- «Seguir sin cuenta» sigue, con colección de invitado propia: si
  añade series y luego entra/se registra, se fusiona con su cuenta
  sin perder marcados. Cambio de cuenta en el mismo dispositivo: lo
  de la anterior no se enseña ni se mezcla con la nueva.
- Navegación guardada a una serie ya no visible no la resucita ni
  peta. Marca «Tomo a Tomo v2.18 · 13 dic 2026», caché
  `tomo-a-tomo-v2-18`. En local, sin subir hasta su visto bueno.
  Sesión real sin probar: no se crean cuentas en su proyecto.

## v2.19 · Fairy Tail encogía al poner precios (13 dic 2026, local)

- Causa raíz: la clave «fairy tail» del índice empaquetado apuntaba al
  Gaiden de 1 tomo (id 2774, con Norma Editorial en español) en vez de
  a la serie principal de 63 (7983): el generador se quedaba con el
  primer id en colisiones de clave. Al refrescar, reconcileTotal
  bajaba 63 -> max(1, tomo marcado más alto): 8, 4, 1 según marcados.
  Guardar precio en sí no tocaba el total; el refresco de fondo sí.
  One Piece no fallaba porque su clave apuntaba a la serie buena.
- Portadas a 4 al reañadir: el índice ISBN generado del id Gaiden
  tiene Norma con 4 ISBN y pisaba al índice curado de 63.
- Arreglo general: generador con prioridad en colisiones (título
  principal exacto > exacto > clave corta, a igualdad más tomos;
  títulos CJK no roban claves latinas) e índice regenerado
  (309.465 series, 817.775 claves; «fairy tail» -> 7983,
  «boruto» -> 9768); lookupFallback rechaza spin-offs no pedidos;
  reconcileTotal no colapsa un total correcto a un dato peor;
  isbnIndexEntry une generado+curado (curado manda); el total
  reconstruido manda al alza; id corregido desde el índice al
  refrescar; marcados truncados se restauran desde precios propios.
- Reparación: coverCheck 219 fuerza una pasada al abrir; la serie
  guardada a 0/1 vuelve a 63 con portadas, marcados y precios.
- Marca «Tomo a Tomo v2.19 · 13 dic 2026», caché `tomo-a-tomo-v2-19`.
  En local, sin subir hasta su visto bueno. Ojo al subir: cambian los
  128 fragmentos data/index-*.json (y meta.json), no solo la app.

## v2.20 · Boruto sin portadas tras v2.19 (13 dic 2026, local)

- Víctor: Boruto Planeta normal sin ninguna portada (antes 19/20).
  Desde cero en Chromium salía bien (20 tomos, 19 portadas, id 9768;
  el índice ISBN generado tiene Planeta con 19 ISBN): el fallo era
  de la serie guardada y su reparación forzada v2.19.
- Causa raíz: la reparación reconstruía las portadas desde cero y
  pisaba las exactas guardadas con fichas numeradas si alguna fuente
  fallaba en ese momento (fragmento ISBN generado data/isbn-040.json
  sin bajar —la caché del service worker cambia en cada versión y el
  fragmento no va precacheado— y/o catálogos sin responder), y aun
  así marcaba coverCheck como hecho. Reproducido: con fragmento y
  Open Library caídos, Boruto guardado pasaba de 19 a 0 portadas.
  Además los fallos de red se cacheaban en sesión como «sin ISBN» /
  «índice vacío» / «sin serie», sin reintento.
- Alcance: cualquier serie cuyas portadas vengan del índice ISBN
  generado (1.179 series, 1.223 ediciones, 7.645 ISBN; el curado
  precacheado solo cubre 12 ediciones) podía perderlas en una
  reparación con fuentes caídas. No era el cambio de id de Boruto.
- Arreglo general: los fallos de red ya no se cachean (fragmento
  ISBN, índice curado e índice de series reintentan); un refresco
  con fuentes caídas nunca degrada una portada exacta guardada a
  ficha ni la de colección a placeholder; coverCheck solo sube a
  220 si la reconstrucción no salió degradada, si no se reintenta en
  la siguiente apertura (con freno de 10 min dentro de la sesión);
  al abrir una ficha se carga su fragmento ISBN antes de decidir si
  necesita reparación.
- Reparación: coverCheck 220 fuerza una pasada al abrir; el Boruto
  guardado sin portadas vuelve a 19/20 con marcados y precios.
- Marca «Tomo a Tomo v2.20 · 13 dic 2026», caché `tomo-a-tomo-v2-20`.
  Sin cambios en fragmentos de datos. En local, sin subir.

## v2.21 · 14 dic 2026 — Estantería con pestañas como BingeTracker (en local, sin subir)

- Víctor aclaró con captura de BingeTracker que quería pestañas arriba
  tipo subpáginas, no secciones apiladas. La estantería lleva ahora la
  fila deslizable **Todos / Comenzadas / Sin comenzar / Terminadas /
  Deseos**, con la activa resaltada y contador por pestaña; al tocar una
  se ve solo esa lista, con su contador de series encima de la rejilla.
  Deseos salió del desplegable de filtro a pestaña propia, sin perder la
  función; el resto de filtros (origen, me faltan tomos, tengo sin leer,
  completas) y el orden siguen en la barra de debajo.
- Clasificación derivada de los marcados existentes (`readingSection`
  en core.js), sin campos nuevos ni cambios de datos: Terminadas = todos
  los tomos de la edición leídos (total conocido > 0); Comenzadas = al
  menos un tomo leído y no terminada; Sin comenzar = ningún tomo leído,
  tenga tomos obtenidos sin leer o ninguno. Con total aún por confirmar
  y tomos leídos va a Comenzadas, nunca a Terminadas.
- Arreglo de raíz para eso: `ensureVolumes` ya no escribe
  `totalVolumes` al extender hasta el tomo marcado más alto; un total
  desconocido sigue desconocido (los marcados se conservan igual).
- Insignia de estado en la esquina de la portada de cada tarjeta, como
  en BingeTracker: COMENZADA / SIN COMENZAR / TERMINADA / DESEO.
- Buscador, filtro y orden funcionan dentro de la pestaña elegida; los
  contadores de las pestañas cuentan lo que coincide con la búsqueda y
  el filtro. La pestaña elegida se conserva al recargar y al volver de
  una ficha (va en la navegación guardada, `shelfTab`), y la fila
  conserva su desplazamiento entre repintados. Marcar el último tomo
  como leído mueve la serie a Terminadas al momento.
- Marca «Tomo a Tomo v2.21 · 14 dic 2026», caché `tomo-a-tomo-v2-21`.
  Sin cambios en fragmentos de datos.

## v2.22 · 14 dic 2026 — Filtros de la estantería según Víctor, sin deseos (en local, sin subir)

- Víctor corrigió las definiciones de la v2.21: los filtros de arriba
  son ahora **Todos / Comenzadas / Terminadas / Sin empezar / Leyendo /
  Leído**, en dos filas de 3 para que no sea una única línea demasiado
  larga, con contador por pestaña. Son filtros y pueden solaparse: una
  colección completa y leída sale en Comenzadas, Terminadas y Leído.
- Definiciones exactas (`shelfCategories` en core.js, derivadas de los
  marcados, sin campos nuevos; «obtenido» incluye los leídos):
  Comenzadas = algún tomo obtenido; Terminadas = todos los tomos
  obtenidos con total conocido, sin importar si están leídos; Sin
  empezar = ningún tomo obtenido; Leyendo = alguno leído y aún sin
  terminar de leer (con total por confirmar y leídos va aquí); Leído =
  todos los tomos leídos con total conocido.
- **Lista de deseos fuera de la interfaz**: sin pestaña Deseos, sin
  botón «Deseo» al añadir desde la búsqueda, sin «Mover a deseos» en la
  ficha y sin tarjeta «en deseos» en Resumen, porque Sin empezar cumple
  esa función. El campo `wishlist` de los datos guardados, la nube y
  las copias se conserva intacto por compatibilidad; una serie que
  estaba en deseos se ve ahora como las demás (en Todos y, si no tiene
  tomos obtenidos, en Sin empezar) y cuenta en Resumen, Continuar
  leyendo y la lista de la compra. La pestaña guardada «Deseos» de la
  v2.21 pasa a Sin empezar al abrir.
- Insignias de tarjeta acordes: COMENZADA / TERMINADA / SIN EMPEZAR /
  LEYENDO / LEÍDO; en Todos se enseña la categoría más avanzada de la
  serie y en cada pestaña la de esa pestaña. Sin insignia DESEO.
- Buscador, filtro y orden siguen dentro de la pestaña elegida, con los
  contadores contando resultados; la pestaña se conserva al recargar y
  al volver de una ficha.
- Marca «Tomo a Tomo v2.22 · 14 dic 2026», caché `tomo-a-tomo-v2-22`.
  Sin cambios en fragmentos de datos.

## v2.23 · 14 dic 2026 — En proceso, enteras solo en Terminadas, Sin empezar arriba (en local, sin subir)

- Tres ajustes de Víctor sobre los filtros de la v2.22: «Comenzadas»
  pasa a llamarse **En proceso** en pestaña, insignia (EN PROCESO) y
  textos de interfaz; una colección que ya tiene entera sale de En
  proceso y solo está en **Terminadas** (En proceso = algún tomo
  obtenido y no todos, con total por confirmar va en En proceso); y
  **Sin empezar** y **Todos** intercambian posiciones manteniendo dos
  filas de 3: fila 1 Sin empezar / En proceso / Terminadas, fila 2
  Todos / Leyendo / Leído.
- El seleccionado por defecto sigue siendo **Todos** aunque esté en la
  fila de abajo: sin pestaña guardada válida se abre en Todos, y la
  pestaña guardada de antes se respeta al recargar (la «Comenzadas» de
  la v2.22, misma clave `started`, abre en En proceso).
- Resto igual: Sin empezar = ningún tomo obtenido; Leyendo = alguno
  leído sin terminar de leer; Leído = todos leídos. Datos intactos,
  sin campos nuevos ni cambios en fragmentos de datos.
- Marca «Tomo a Tomo v2.23 · 14 dic 2026», caché `tomo-a-tomo-v2-23`.

## v3.0 · 24 dic 2026 — búsqueda instantánea, ISBN, me faltan (en local, sin subir)

- **Búsqueda índice local primero**: tu estantería + índice empaquetado
  (coincidencia exacta de título) salen al instante (~250-340 ms con la
  pausa de tecleo de 200 ms incluida, medido en Chromium; antes
  1,15-1,58 s) y las fuentes externas (Kitsu, AniList, Jikan) van en
  segundo plano solo añadiendo resultados, con estado «resultados
  parciales» mientras llegan y cierre sin aviso colgando. MangaBaka en
  vivo ya no se espera en la búsqueda (su volcado es el índice local;
  queda como refresco silencioso del selector de ediciones, que tampoco
  lo espera si el índice ya dio ediciones). Con todas las fuentes
  externas caídas la exacta local sigue saliendo (antes: 0 resultados).
  Tendencias con caché local y lista popular sin red.
- **Caché primero**: SW `tomo-a-tomo-v3-0` sirve cáscara, fragmentos
  `data/` y portadas ya vistas desde caché con refresco en segundo
  plano; assets con `?v=3.0` (app/core/cloud/styles/sw) para no mezclar
  HTML nuevo con JS viejo, SW nuevo se activa al instante y la app
  recarga una sola vez al cambiar de controlador. Sin red la app abre
  y la búsqueda exacta local funciona desde los fragmentos cacheados.
- **ISBN**: escaneo con BarcodeDetector + cámara donde exista, tecleo
  con validación de dígito de control (ISBN-13 e ISBN-10), índice
  inverso local nuevo `data/isbn-reverse.json` (7.537 ISBN generado de
  los fragmentos ISBN existentes; regenerar con
  `~/workspace/tomo-pruebas/v300/generar-isbn-reverse.py`). Abre la
  edición+tomo exactos, o tu ficha con el tomo resaltado y marcable si
  ya lo tienes; ISBN ambiguo entre series (50) pide elegir; ISBN no
  indexado lo dice y ofrece buscar por título, nunca adivina edición.
  Permiso de cámara denegado o sin BarcodeDetector: mensaje y tecleo.
- **Me faltan**: pestaña propia agrupada por serie/edición con rangos
  compactos (5-9, 12), total de tomos, coste estimado solo si hay
  precio conocido (habitual o media de precios propios, etiquetado),
  compartir (navigator.share/clipboard) y exportar texto/CSV. Series
  con total por confirmar apartadas y etiquetadas, sin inventar.
- **Completar colección** en la ficha (confirmación + deshacer), rangos
  rápidos intactos. Estadísticas ampliadas: % leído de lo que tienes y
  del total, precio medio, por editorial (con invertido), lectura por
  mes y gasto por mes solo desde v3.0 (nuevo campo opcional
  `acquiredLog`; de tomos anteriores no consta fecha de compra y se
  dice tal cual). Sin campos obligatorios; Firebase, colección
  `users/{uid}` y campos existentes intactos; `wishlist` sigue guardado
  sin interfaz; filtros exactos de v2.23 sin tocar.
- **Novedades de sus series: fuera.** Los datos locales solo traen
  total/estado/editoriales, sin fechas fiables por edición española;
  inventarlas degradaría la confianza. Se mantiene el aviso existente
  de «hay N tomos nuevos» cuando un refresco sube el total.
- Eliminado internamente: espera a MangaBaka en vivo en la búsqueda y
  en el selector cuando el índice local ya responde; precarga de
  tendencias con 8 llamadas a Kitsu. Nada de la colección se elimina.
- Marca «Tomo a Tomo v3.0 · 24 dic 2026», caché `tomo-a-tomo-v3-0`.
  Probado en Chromium real (390/360, mangabaka.org bloqueado, fuentes
  caídas, migración v2.23, offline, sesión cerrada) en
  `~/workspace/tomo-pruebas/v300/pruebas-v300.js`. Cámara real y cuenta
  real no probadas.

## v3.1 (27 dic 2026) — Precio normal por tomo

- Pregunta de Víctor: si hay una base de datos con el precio normal de
  cada manga para no ponerlo él, teniendo en cuenta que dentro de una
  misma colección los tomos pueden tener precios distintos.
- Sí: TodosTusLibros/CEGAL, la misma fuente del índice ISBN amplio,
  trae el PVP junto a cada ISBN en sus resultados (el generador de
  ISBN lo descartaba). PVP único de plataforma; en libros de fondo lo
  aporta el editor vía DILVE+. Generado fuera de línea igual que el
  índice ISBN, aceptando solo precios de ISBN ya validados:
  `~/workspace/tomo-pruebas/precios/generar-precios.py` +
  `escribir-fragmentos.py`. Cobertura medida: 6.473/7.645 ISBN del
  índice amplio (84,7 %, 1.031 series) y 428/450 de las ediciones
  curadas (95,1 %). Por editorial: Milky Way 98,1 %, Planeta 91,8 %,
  ECC 84,5 %, Norma 83,4 %, Ivrea 83,3 %, Panini 54,8 %, MangaLine
  37,6 %, La Cúpula 10,5 %. Fragmentos `data/precios-XXX.json`
  (128, 154 KB en total, solo se descarga el de la serie) +
  `data/precios-meta.json`; las curadas llevan `prices` en
  `data/isbn-covers.json`. Sin dependencia en runtime de
  todostuslibros.com ni de mangabaka.org.
- Precio por tomo/ISBN concreto, no por edición: 164 de 718 ediciones
  con ≥3 tomos con precio (22,8 %) tienen precios distintos dentro.
  Ejemplos validados contra precios conocidos: One Piece normal
  8,50 y 3 en 1 16,95, Naruto normal 8,50, Fairy Tail 7,50,
  One-Punch Man 8,00 hasta el tomo 28 y 9,00 desde el 29,
  Solo Leveling 14,96 (conocido 14,95, un céntimo de diferencia).
  Google Books sin cuota sin clave (429 en la muestra) y Open Library
  no da precios: no sirven como base.
- Orden de mando por tomo: precio propio de Víctor > su precio
  habitual si lo puso > precio normal de ese tomo. El normal nunca
  pisa un precio suyo, es editable en la ficha del tomo (al quitar el
  propio vuelve el normal) y no se guarda en sus datos ni en
  Firebase: vive en un mapa en memoria desde los fragmentos. Sin
  precio en el índice, todo queda como antes. Insignia «8,00 € ·
  normal» en la rejilla; invertido/ahorrado/resumen cuentan el normal
  de los obtenidos sin precio propio; «Me faltan» suma tomo a tomo y
  dice el rango cuando varía («precio normal de cada tomo, entre
  7,50 € y 8,00 €»). Firebase, campos y datos intactos, cero campos
  nuevos.
- Marca «Tomo a Tomo v3.1 · 27 dic 2026», caché `tomo-a-tomo-v3-1`,
  shell `?v=3.1`. Probado: 20/20 lógica en Node
  (`tomo-pruebas/precios/core-precios-test.js`), 11/11 core previo y
  15/15 en Chromium real 390/360 con todo https bloqueado
  (`tomo-pruebas/precios/pruebas-precios.js`, capturas en
  `tomo-pruebas/precios/capturas/`): propio no pisado, normal distinto
  dentro de la colección, edición manual, recarga, serie sin precio,
  Me faltan y resumen. Cuenta real no probada. Subida al repo el
  27 dic 2026 tras el «Súbela» de Víctor.

## v3.2 (28 dic 2026) — precio visible en colecciones ya guardadas (en local, sin subir)
- Víctor: «Hay en algunos que si me lo pone y en otros no, por ejemplo
  en solo leveling o Fairy tail no me salen pero en Boruto si».
  Causa general, tres frentes: (1) si la serie tenía precio habitual
  puesto, ese mandaba sobre el normal pero la rejilla no pintaba
  insignia alguna — parecía que no había precio; (2) el idioma
  guardado como «es-ES»/«spa» no emparejaba con el «es» del índice;
  (3) clave de edición guardada como «tankobon»/desconocida o
  editorial corta no emparejaban. Boruto, sin habitual y con datos
  en la forma ideal, sí salía.
- Arreglo: insignia «7,12 € · habitual» visible, precio normal de
  referencia en la ficha del tomo y botón «Quitar el habitual y usar
  el precio normal de cada tomo» (su habitual sigue mandando si no
  lo quita; nada se cambia solo). Emparejamiento normalizado de
  idioma/editorial/clave en precios e ISBN (curado y generado), sin
  aflojar lo que distingue ediciones. Reintento si el índice curado
  falla al cargar y rescate de precio cuando solo consta una edición
  de esa editorial/idioma aunque la clave de formato difiera. Firebase/datos/campos intactos.
- Muestra amplia antes→después (378 ediciones reales de los
  fragmentos, 27 editoriales, 8 formas de colección guardada):
  con catálogo 220/378 → 378/378; con insignia visible 171/378 →
  378/378. Probado 13/13 en Chromium 390/360 con https bloqueado
  (`tomo-pruebas/precios-v32/pruebas-v32.js`): Solo/Fairy con
  habitual visible, quitar habitual → normal por tomo, Boruto
  sigue 8,50 normal, propio no pisado, recarga. Regresión: 20/20
  precios, 11/11 core, 15/15 navegador v3.1. Marca «Tomo a Tomo
  v3.2 · 28 dic 2026», caché `tomo-a-tomo-v3-2`, shell `?v=3.2`.
