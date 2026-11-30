// firebase.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

let app = null;
let auth = null;
let db = null;
let firebaseConfig = null;

try {
  const res = await fetch("/api/firebase-config");
  if (res.ok) {
    const cfg = await res.json();
    if (cfg && cfg.apiKey) {
      firebaseConfig = cfg;
      app = initializeApp(firebaseConfig);
      auth = getAuth(app);
      db = getFirestore(app);
    }
  }
} catch (err) {
  console.warn("Firebase config unavailable — running in local demo mode", err);
}

export { auth, db, firebaseConfig };
