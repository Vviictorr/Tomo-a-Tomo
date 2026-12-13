# Tomo a Tomo — activar cuenta y guardado en la nube

El código ya está listo (`cloud.js` + panel en Ajustes). Falta solo crear el
proyecto de Firebase y pegar su configuración. Sin eso, la app sigue
funcionando en local como hasta ahora, sin cuenta.

## Lo que tiene que hacer Víctor en Firebase Console (una vez, ~5 min)

1. Entra en https://console.firebase.google.com y pulsa **«Crear un proyecto»**.
   Nombre: `tomo-a-tomo`. Google Analytics: puedes desactivarlo.
2. En el proyecto, pulsa el icono **web `</>`** («Añadir app») y registra la
   app con el apodo `Tomo a Tomo`. No hace falta Firebase Hosting.
   Te enseñará un bloque `firebaseConfig = { apiKey: ..., authDomain: ... }`:
   **copia ese bloque entero y pásaselo a Faustino** (o pégalo en `cloud.js`
   sustituyendo `const TOMO_FIREBASE_CONFIG = null;`).
3. Menú **Authentication → Comenzar → Sign-in method**: activa
   **Google** y **Correo electrónico/contraseña**.
4. En **Authentication → Settings → Authorized domains** (dominios
   autorizados), añade `vviictorr.github.io` (localhost ya viene).
5. Menú **Firestore Database → Crear base de datos**: modo **producción**,
   ubicación **eur3 (europe-west)** o la europea que salga.
6. En **Firestore → Reglas**, pega estas reglas y pulsa **Publicar**
   (cada usuario solo puede leer/escribir su propio documento; nadie puede
   tocar la colección de otro, y publicar reglas no borra ningún dato):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

7. Avisa a Faustino con el `firebaseConfig` del paso 2 y se sube la versión
   con la nube activada.

## Cómo se guarda

- Documento `users/{uid}` en Firestore: `{app, version, updatedAt, series[]}`,
  la misma lista de series que hoy vive en `localStorage` (`tomoatomo_v1`).
- Al iniciar sesión, la colección local y la de la nube se **fusionan sin
  perder progreso** (`mergeLibraries` en `core.js`): unión de series, y en
  cada tomo gana el estado mayor (obtenido y leído > obtenido > sin marcar).
  Borrar una serie en un dispositivo no la borra en el otro, a propósito:
  preferimos no perder datos.
- Cada guardado local sube a la nube a los ~1,5 s si hay sesión.
- Sin sesión, todo sigue en el dispositivo como hasta ahora.
- Límite conocido: un documento de Firestore admite 1 MB. Con muchas series
  y portadas por tomo podría acercarse; si pasa, el siguiente paso es guardar
  una subcolección `users/{uid}/series/{id}`. De momento se sube sin
  `volumeCoverCandidates` (se regenera) para adelgazar.
