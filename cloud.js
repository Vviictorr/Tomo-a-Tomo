'use strict';
/* Tomo a Tomo — cuenta y guardado en la nube (Firebase).
 *
 * Proyecto «tomo-a-tomo» de Víctor, activado el 13 dic 2026 (v2.16).
 * La configuración web es el identificador público de la app, igual que
 * en sus otras apps; la seguridad la dan Authentication y las reglas de
 * Firestore (cada usuario solo toca users/{su uid}, ver FIREBASE.md).
 * Sin sesión la app funciona en local como siempre.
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
  const listeners = [];
  const emit = () => listeners.forEach(fn => { try { fn(status()); } catch (e) {} });
  function status() {
    return { configured: !!TOMO_FIREBASE_CONFIG, ready, initError, syncError, lastSyncAt,
             user: user ? { uid: user.uid, email: user.email || '', name: user.displayName || '' } : null };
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
      ready = true;
      // Si se entró con redirección (ventana emergente bloqueada), recoger
      // el resultado; un error aquí se enseña en el panel, no se traga.
      auth.getRedirectResult().catch(e => { syncError = e.code || 'redirect'; emit(); });
      auth.onAuthStateChanged(async u => {
        user = u; emit();
        if (u && onRemote) {
          try {
            const snap = await db.collection('users').doc(u.uid).get();
            const remote = snap.exists ? (snap.data().series || []) : [];
            syncError = ''; emit();
            onRemote(remote); // la app fusiona local+nube y devuelve la lista a subir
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
  // Sube la colección (con pausa para agrupar cambios). Sin cuenta, no hace nada.
  function push(series) {
    if (!ready || !user || !db) return;
    const uid = user.uid;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
      try {
        // volumeCoverCandidates se puede regenerar: fuera para no inflar el documento
        const slim = series.map(s => { const c = { ...s }; delete c.volumeCoverCandidates; return c; });
        await db.collection('users').doc(uid).set(
          { app: 'tomo-a-tomo', version: 2, updatedAt: Date.now(), series: slim }, { merge: true });
        if (syncError || !lastSyncAt) { syncError = ''; lastSyncAt = Date.now(); emit(); }
        else lastSyncAt = Date.now();
      } catch (e) {
        // Se reintentará en el siguiente guardado; el panel avisa mientras.
        syncError = e.code || 'sin-conexion'; emit();
      }
    }, 1500);
  }
  async function signInGoogle() {
    if (!ready) throw new Error('sin-configurar');
    const provider = new firebase.auth.GoogleAuthProvider();
    try { await auth.signInWithPopup(provider); }
    catch (e) {
      // En la app instalada o con bloqueadores la ventana emergente puede
      // no abrir: se entra por redirección y al volver se recoge arriba.
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/cancelled-popup-request')
        await auth.signInWithRedirect(provider);
      else throw e;
    }
  }
  async function signInEmail(email, password, register) {
    if (!ready) throw new Error('sin-configurar');
    if (register) await auth.createUserWithEmailAndPassword(email, password);
    else await auth.signInWithEmailAndPassword(email, password);
  }
  async function signOut() { if (auth) await auth.signOut(); user = null; syncError = ''; emit(); }
  return { init, push, signInGoogle, signInEmail, signOut, status,
           onChange: fn => { listeners.push(fn); fn(status()); } };
})();
