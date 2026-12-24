# Tomo a Tomo 📚

App para coleccionistas de **manga** 🇯🇵, **manhwa** 🇰🇷 y **manhua** 🇨🇳.
Busca una serie, añádela a tu estantería y marca cada tomo tocándolo:

- **Sin marcar** → **Obtenido** → **Obtenido y leído** (y vuelta a empezar).

PWA estática sin build: abre `index.html` o sírvela con cualquier servidor estático.
Instalable en el móvil, funciona sin conexión (el catálogo necesita internet).

## Funciones

- Buscar series con filtro por origen (manga/manhwa/manhua) y añadirlas a tu estantería.
  La coincidencia exacta sale al instante del índice local guardado en la web;
  las fuentes externas solo añaden resultados en segundo plano.
- Escanear el código de barras de un tomo (o teclear su ISBN) y abrir su
  edición y tomo exactos, o tu ficha con el tomo resaltado si ya lo tienes.
- Pestaña «Me faltan»: todo lo que te falta agrupado por edición con rangos
  compactos, coste estimado si hay precio, compartir y exportar texto/CSV.
- Ficha con portada, sinopsis, estado, géneros, autores, nota y tu valoración con estrellas.
- Rejilla de tomos con 3 estados, marcado por rangos («del 1 al 20 obtenidos y leídos»),
  tomos especiales/extras, total de tomos ajustable a mano y precio por tomo.
- Estantería con pestañas Sin empezar / En proceso / Terminadas / Todos / Leyendo / Leído en dos filas (Todos seleccionado por defecto; filtros que pueden solaparse, salvo En proceso y Terminadas), buscador, filtros y ordenación.
- **Resumen**: series, tomos obtenidos/leídos/pendientes, % de colección, series completas,
  inversión real por tomo (con precio propio si fue oferta o segunda mano), desglose por origen, últimas lecturas y lista de «te falta el siguiente».
- Copia de seguridad JSON exportable/importable; guardado local con copia de respaldo automática.
- Añadir series a mano si no aparecen en el catálogo.

## Catálogo (APIs gratuitas, sin clave)

1. **AniList** (GraphQL, `graphql.anilist.co`) — principal: `countryOfOrigin` distingue
   JP/KR/CN, sinopsis, portadas, géneros, `volumes`/`chapters`. CORS abierto, sin clave.
   Límite: 90 peticiones/min (30 en estado degradado).
2. **Jikan** (MyAnimeList, `api.jikan.moe/v4`) — respaldo: campo `type`
   Manga/Manhwa/Manhua, `volumes`, sinopsis. Límite: 3/s y 60/min.
3. **MangaDex** (`api.mangadex.org`) — respaldo: `originalLanguage` ja/ko/zh,
   `lastVolume`. Verificado en vivo el 13 dic 2026 (Solo Leveling, Martial Peak).

### Limitación honesta: el nº de tomos

Ninguna API garantiza los tomos publicados de series en curso: AniList/Jikan suelen
dejar `volumes` vacío hasta que la serie termina, y MangaDex `lastVolume` a menudo
viene vacío (comprobado con Martial Peak). Por eso la app pregunta el total al añadir
si la API no lo sabe y permite cambiarlo en la ficha en cualquier momento. Las
sinopsis vienen en inglés (es lo que dan las APIs).

## Datos y futuro Firebase

Sin cuentas de momento: todo vive en `localStorage` (`tomoatomo_v1` + copia
`tomoatomo_v1_backup`) y en la copia JSON. La estructura ya es la que iría a
Firestore tal cual: una lista de series con campos estables (`id`, `source`,
`sourceId`, `title`, `origin`, `totalVolumes`, `volumes[]` con 0/1/2, `extras[]`,
`wishlist`, `note`, `rating`, `pricePerVolume`…). Para cuentas: proyecto Firebase
nuevo, Auth con Google/correo y documento `users/{uid}` con esa misma lista;
reglas de solo-dueño como en el resto de apps de Víctor.

## Para publicarla

1. Crear repo en GitHub (nombre a decidir, p. ej. `Tomo-a-Tomo`) y subir esta carpeta.
2. Activar GitHub Pages desde `main` (raíz). La raíz ya sirve `index.html`.
3. Opcional: Firebase para cuentas y sincronizar entre móvil y ordenador.

Marca visible: **Tomo a Tomo v3.0 · 24 dic 2026** (en Ajustes). Caché SW: `tomo-a-tomo-v3-0`.


## Ronda 2: ediciones, portadas por tomo e idioma

- Al añadir una serie se elige **edición concreta** (normal, 3 en 1/omnibus, Deluxe,
  Kanzenban…) con editorial e idioma, a partir de MangaBaka y catálogos de libros
  (Open Library; Google Books si el usuario pega su clave gratuita, porque sin clave
  su cuota actual es 0). Ejemplo verificado: buscar «One Piece 3 en 1» encuentra la
  serie y ofrece Planeta Cómic 3 en 1 (15 tomos) y VIZ 3-in-1 (35 tomos).
- Cada tomo muestra su **portada** (MangaDex por tomo, Open Library/Google Books por
  ISBN de la edición; si falta la exacta de un omnibus, la del primer tomo que reúne).
- El **total de tomos no se edita a mano**: sale de la edición/fuentes y se actualiza
  solo (al abrir si pasaron 24 h, o con el botón de actualizar), avisando de tomos nuevos.
  Si ninguna fuente sabe el total, se muestran los tomos conocidos sin inventar.
- **Idioma del contenido**: se pregunta al primer uso y se cambia en Ajustes (español
  por defecto). Las sinopsis se traducen con MyMemory y caché local, con el original
  desplegable; los títulos nunca se traducen. Sin Google Translate.
- Iconos SVG originales en toda la interfaz; sin emojis de interfaz.

## Ronda v2.11: índice de ediciones en la propia web y portadas exactas

- `mangabaka.org` y `api.mangabaka.org` son inalcanzables desde la red de
  Víctor (ni wifi ni datos móviles, Brave y Chrome), así que la app ya no
  depende de ese dominio. En `data/` va una copia filtrada del volcado
  diario de MangaBaka (13 dic 2026): **todas** las series (309.465), solo
  título, total de tomos, estado y editoriales con idioma y nota, en
  128+128 fragmentos JSON (48,2 MB en el repo; la app descarga solo los
  dos fragmentos que necesita, ~150 KB comprimidos por consulta).
- Datos de editoriales: **MangaBaka y sus proveedores, licencia
  CC BY-NC-SA 4.0** (uso personal/no comercial, con atribución visible en
  Ajustes). Procedencia: https://mangabaka.org/developers/dumps
- Sin portadas de `cdn.mangabaka.org` (tampoco llega). La portada de cada
  tomo solo se muestra si es exacta de esa edición y número según
  catálogos de libros (Open Library, incluida la expansión por ediciones
  de cada obra); si no se localiza, ficha numerada, nunca otra portada.
- Regenerar el índice: `generar-indice.py` (en el arnés de pruebas) con
  el `series.sqlite` del volcado nuevo y su fecha.

## Ronda v2.15: portadas para todas las colecciones, no parches

- Causa general: Open Library registra muchas obras bajo el título
  japonés («怪獣8号 1», «ハイキュー!! 1») con editoriales/idiomas
  agregados, y la edición española reciente ni consta en la obra
  (Kaiju No. 8 solo 1-6 con Planeta, Haikyu 18/45). La app filtraba
  esas obras por título/idioma antes de expandir `editions.json`.
- Arreglo runtime: variantes de título («Kaiju 8», «Haikyu», título
  corto, original, autor), obras plausibles expandidas y validación
  estricta sobre la edición concreta (editorial única, idioma positivo
  o ISBN español único + páginas, formato, sin marcadores de otro
  idioma, spin-offs rechazados). Rechazos catalán/3 en 1 intactos.
- Índice ISBN amplio generado fuera de línea desde TodosTusLibros
  (CEGAL), validado tomo a tomo, en fragmentos `data/isbn-XXX.json`
  por id MangaBaka % 128; la app descarga solo el fragmento de la
  serie. Regenerar: `generar-indice-isbn.py` en el arnés de pruebas.
  El índice curado `data/isbn-covers.json` queda solo de respaldo.
