'use strict';
/* Tomo a Tomo — cuenta y guardado en la nube (Firebase).
 *
 * PARA ACTIVARLO: crea el proyecto en Firebase Console (pasos en
 * FIREBASE.md) y pega aquí su firebaseConfig. Sin configuración la app
 * funciona igual en local, sin cuenta, como hasta ahora.
 * No se inventa ninguna clave: este hueco lo rellena Víctor con su proyecto.
 */
const TOMO_FIREBASE_CONFIG = null; // <-- pegar aquí el firebaseConfig del proyecto «tomo-a-tomo»

window.TomoCloud = (function () {
  let auth = null, db = null, user = null, pushTimer = null, ready = false;
  const listeners = [];
  const emit = () => listeners.forEach(fn => { try { fn(status()); } catch (e) {} });
  function status() {
    return { configured: !!TOMO_FIREBASE_CONFIG, ready, user: user ? { uid: user.uid, email: user.email || '', name: user.displayName || '' } : null };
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
      firebase.initializeApp(TOMO_FIREBASE_CONFIG);
      auth = firebase.auth(); db = firebase.firestore();
      ready = true;
      auth.onAuthStateChanged(async u => {
        user = u; emit();
        if (u && onRemote) {
          try {
            const snap = await db.collection('users').doc(u.uid).get();
            const remote = snap.exists ? (snap.data().series || []) : [];
            onRemote(remote); // la app fusiona local+nube y devuelve la lista a subir
          } catch (e) { /* sin red: se sigue en local */ }
        }
      });
    } catch (e) { ready = false; }
    emit();
    return status();
  }
  // Sube la colección (con pausa para agrupar cambios). Sin cuenta, no hace nada.
  function push(series) {
    if (!ready || !user || !db) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
      try {
        // volumeCoverCandidates se puede regenerar: fuera para no inflar el documento
        const slim = series.map(s => { const c = { ...s }; delete c.volumeCoverCandidates; return c; });
        await db.collection('users').doc(user.uid).set(
          { app: 'tomo-a-tomo', version: 2, updatedAt: Date.now(), series: slim }, { merge: true });
      } catch (e) { /* se reintentará en el siguiente guardado */ }
    }, 1500);
  }
  async function signInGoogle() {
    if (!ready) throw new Error('sin-configurar');
    await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
  }
  async function signInEmail(email, password, register) {
    if (!ready) throw new Error('sin-configurar');
    if (register) await auth.createUserWithEmailAndPassword(email, password);
    else await auth.signInWithEmailAndPassword(email, password);
  }
  async function signOut() { if (auth) await auth.signOut(); user = null; emit(); }
  return { init, push, signInGoogle, signInEmail, signOut, status,
           onChange: fn => { listeners.push(fn); fn(status()); } };
})();
