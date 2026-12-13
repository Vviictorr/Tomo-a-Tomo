# Tomo a Tomo — cuenta y guardado en la nube (activado en v2.16)

Víctor creó el proyecto «tomo-a-tomo» el 13 dic 2026 y su configuración
web ya está pegada en `cloud.js` (v2.16, en local hasta su visto bueno
para subir). Sin sesión, la app sigue funcionando en local como siempre.

## Estado de los pasos en Firebase Console

1. ✅ Proyecto `tomo-a-tomo` creado.
2. ✅ App web registrada y `firebaseConfig` pasado a Faustino y pegado
   en `cloud.js`.
3. ⏳ Menú **Authentication → Comenzar → Sign-in method**: activa
   **Google** y **Correo electrónico/contraseña**.
4. ⏳ En **Authentication → Settings → Authorized domains** (dominios
   autorizados), añade `vviictorr.github.io` (localhost ya viene).
5. ⏳ Menú **Firestore Database → Crear base de datos**: modo **producción**,
   ubicación **eur3 (europe-west)** o la europea que salga.
6. ⏳ En **Firestore → Reglas**, pega estas reglas y pulsa **Publicar**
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

7. Cuando los pasos 3-6 estén hechos y Víctor dé el visto bueno, se
   sube la v2.16 y prueba el login real (no se crean cuentas de prueba
   en su proyecto). Si algo de la consola falta, la app lo dice en el
   panel de Ajustes en español en vez de fallar en silencio.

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
