'use strict';
/* Tomo a Tomo — cuenta y guardado en la nube (Firebase).
 *
 * Proyecto «tomo-a-tomo» de Víctor, activado el 13 dic 2026 (v2.16).
 * La configuración web es el identificador público de la app, igual que
 * en sus otras apps; la seguridad la dan Authentication y las reglas de
 * Firestore (cada usuario solo toca users/{su uid}, ver FIREBASE.md).
 * Sin sesión la app funciona en local como siempre.
 *
 * v2.17: acceso solo con correo y contraseña (sin Google, como pidió
 * Víctor). Al registrarse se pide nombre de usuario: va a
 * displayName en Auth y al campo opcional `username` del documento
 * users/{uid}, junto a {app, version, updatedAt, series[]}. Los
 * documentos antiguos sin username cargan igual.
 *
 * v2.18: el progreso solo se ve con la cuenta iniciada. Al cerrar
 * sesión la app fuerza flush() (subida inmediata y esperada) y solo
 * entonces limpia la copia local del dispositivo; si la subida
 * falla, avisa y no borra nada a ciegas.
 */
const TOMO_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCGWvARd29R0qtU4DWcjRMFarUejURgLqo",
  authDomain: "tomo-a-tomo.firebaseapp.com",
  projectId: "tomo-a-tomo",
  storageBucket: "tomo-a-tomo.firebasestorage.app",
  messagingSenderId: "719913311006",
  appId: "1:719913311006:web:0a98f3a94cb0d0c8a4870f"
};

window.TomoCloud = (function () {
  let auth = null, db = null, user = null, pushTimer = null, ready = false;
  let initError = '', syncError = '', lastSyncAt = 0;
  // Nombre de usuario conocido: del registro recién hecho, del
  // documento de Firestore o de displayName. Sobrevive al guardado
  // de la colección porque push() lo incluye siempre que lo sabe.
  let username = '';
  const listeners = [];
  const emit = () => listeners.forEach(fn => { try { fn(status()); } catch (e) {} });
  function status() {
    return { configured: !!TOMO_FIREBASE_CONFIG, ready, initError, syncError, lastSyncAt,
             user: user ? { uid: user.uid, email: user.email || '',
                            name: username || user.displayName || '' } : null };
  }
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  async function init(onRemote) {
    if (!TOMO_FIREBASE_CONFIG) { emit(); return status(); }
    try {
      const v = '10.12.2';
      await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-app-compat.js`);
      await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-auth-compat.js`);
      await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-firestore-compat.js`);
      if (!firebase.apps.length) firebase.initializeApp(TOMO_FIREBASE_CONFIG);
      auth = firebase.auth(); db = firebase.firestore();
      // Sesión persistente en el dispositivo: recargar no te echa.
      try { await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL); } catch (e) {}
      ready = true;
      auth.onAuthStateChanged(async u => {
        user = u;
        if (!u) { username = ''; syncError = ''; }
        else if (!username && u.displayName) username = u.displayName;
        emit();
        if (u && onRemote) {
          try {
            const snap = await db.collection('users').doc(u.uid).get();
            const data = snap.exists ? snap.data() : {};
            const remote = data.series || [];
            if (data.username) username = String(data.username);
            syncError = ''; emit();
            onRemote(remote, u.uid); // la app fusiona local+nube (si el dueño local encaja) y sube el resultado
          } catch (e) {
            // Sin red o reglas sin publicar: se sigue en local, pero el
            // panel lo avisa para que nadie crea que está guardando.
            syncError = e.code || 'sin-conexion'; emit();
          }
        }
      });
    } catch (e) { ready = false; initError = (e && e.code) || 'sdk'; }
    emit();
    return status();
  }
  async function writeDoc(uid, name, series) {
    // volumeCoverCandidates se puede regenerar: fuera para no inflar el documento
    const slim = series.map(s => { const c = { ...s }; delete c.volumeCoverCandidates; return c; });
    const doc = { app: 'tomo-a-tomo', version: 2, updatedAt: Date.now(), series: slim };
    if (name) doc.username = name; // merge: sin nombre, el guardado no lo borra
    await db.collection('users').doc(uid).set(doc, { merge: true });
  }
  // Sube la colección (con pausa para agrupar cambios). Sin cuenta, no hace nada.
  function push(series) {
    if (!ready || !user || !db) return;
    const uid = user.uid, name = username || user.displayName || '';
    clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
      try {
        await writeDoc(uid, name, series);
        if (syncError || !lastSyncAt) { syncError = ''; lastSyncAt = Date.now(); emit(); }
        else lastSyncAt = Date.now();
      } catch (e) {
        // Se reintentará en el siguiente guardado; el panel avisa mientras.
        syncError = e.code || 'sin-conexion'; emit();
      }
    }, 1500);
  }
  // Subida inmediata y esperada, para cerrar sesión sin perder nada:
  // cancela la pausa de push() y confirma que la nube quedó al día.
  // Si falla, lanza y la app NO limpia la copia local.
  async function flush(series) {
    if (!ready || !user || !db) { const e = new Error('sin-sesion'); e.code = 'sin-sesion'; throw e; }
    clearTimeout(pushTimer); pushTimer = null;
    try {
      await writeDoc(user.uid, username || user.displayName || '', series);
      syncError = ''; lastSyncAt = Date.now(); emit();
    } catch (e) {
      syncError = e.code || 'sin-conexion'; emit();
      throw e;
    }
  }
  async function register(name, email, password) {
    if (!ready) throw new Error('sin-configurar');
    username = String(name || '').trim();
    const cred = await auth.createUserWithEmailAndPassword(email, password);
    user = cred.user;
    try { await cred.user.updateProfile({ displayName: username }); } catch (e) {}
    try {
      await db.collection('users').doc(cred.user.uid).set(
        { app: 'tomo-a-tomo', version: 2, username, updatedAt: Date.now() }, { merge: true });
    } catch (e) { syncError = e.code || 'sin-conexion'; }
    emit();
  }
  async function signInEmail(email, password) {
    if (!ready) throw new Error('sin-configurar');
    await auth.signInWithEmailAndPassword(email, password);
  }
  async function resetPassword(email) {
    if (!ready) throw new Error('sin-configurar');
    await auth.sendPasswordResetEmail(email);
  }
  async function setUsername(name) {
    if (!ready || !user) throw new Error('sin-sesion');
    username = String(name || '').trim();
    try { await user.updateProfile({ displayName: username }); } catch (e) {}
    await db.collection('users').doc(user.uid).set(
      { username, updatedAt: Date.now() }, { merge: true });
    emit();
  }
  async function signOut() { clearTimeout(pushTimer); pushTimer = null; if (auth) await auth.signOut(); user = null; username = ''; syncError = ''; emit(); }
  return { init, push, flush, register, signInEmail, resetPassword, setUsername, signOut, status,
           onChange: fn => { listeners.push(fn); fn(status()); } };
})();
