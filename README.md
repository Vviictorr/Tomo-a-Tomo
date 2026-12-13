# Tomo a Tomo 📚

App para coleccionistas de **manga** 🇯🇵, **manhwa** 🇰🇷 y **manhua** 🇨🇳.
Busca una serie, añádela a tu estantería y marca cada tomo tocándolo:

- **Sin marcar** → **Obtenido** → **Obtenido y leído** (y vuelta a empezar).

PWA estática sin build: abre `index.html` o sírvela con cualquier servidor estático.
Instalable en el móvil, funciona sin conexión (el catálogo necesita internet).

## Funciones

- Buscar series con filtro por origen (manga/manhwa/manhua) y añadirlas o guardarlas en deseos.
- Ficha con portada, sinopsis, estado, géneros, autores, nota y tu valoración con estrellas.
- Rejilla de tomos con 3 estados, marcado por rangos («del 1 al 20 obtenidos y leídos»),
  tomos especiales/extras, total de tomos ajustable a mano y precio por tomo.
- Estantería con buscador, filtros (origen, deseos, me faltan, sin leer, completas) y ordenación.
- **Resumen**: series, tomos obtenidos/leídos/pendientes, % de colección, series completas,
  inversión estimada, desglose por origen, últimas lecturas y lista de «te falta el siguiente».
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

Marca visible: **Tomo a Tomo v1 · 13 dic 2026** (en Ajustes). Caché SW: `tomo-a-tomo-v1`.
