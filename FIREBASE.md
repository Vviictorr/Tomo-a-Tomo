# Tomo a Tomo — cuenta y guardado en la nube (v2.16 activado, v2.17 acceso con nombre)

Víctor creó el proyecto «tomo-a-tomo» el 13 dic 2026 y su configuración
web ya está pegada en `cloud.js` (v2.16, en local hasta su visto bueno
para subir). Sin sesión, la app sigue funcionando en local como siempre.

## Estado de los pasos en Firebase Console

1. ✅ Proyecto `tomo-a-tomo` creado.
2. ✅ App web registrada y `firebaseConfig` pasado a Faustino y pegado
   en `cloud.js`.
3. ✅ **Authentication → Sign-in method**: Google y Correo/contraseña
   activados (Víctor, 13 dic 2026). Desde v2.17 la app solo ofrece
   correo y contraseña; Google puede quedar activado sin uso.
4. ✅ Dominio autorizado `vviictorr.github.io` añadido.
5. ✅ **Firestore Database** creada: edición Standard, modo
   producción, ubicación Madrid (`europe-southwest1`).
6. ✅ En **Firestore → Reglas** publicadas estas reglas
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

7. v2.16 subida y en vivo el 13 dic 2026. v2.17 (botones en Inicio,
   registro con nombre de usuario y contraseña repetida, acceso solo
   correo y contraseña) queda en local hasta su visto bueno; el
   registro/login real lo prueba Víctor (no se crean cuentas de
   prueba en su proyecto).

## Cómo se guarda

- Documento `users/{uid}` en Firestore: `{app, version, updatedAt, series[]}`
  más el campo opcional `username` desde v2.17 (nombre de usuario del
  registro, también en `displayName` de Auth; documentos antiguos sin
  él cargan igual y el guardado lo conserva),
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
