/**
 * firebase-client.js — โหลด Firebase SDK แบบ dynamic จาก CDN
 * จะถูกเรียกเฉพาะเมื่อกรอก config ครบแล้วเท่านั้น โหมด Demo จะไม่โหลด SDK เลย
 */

import { firebaseConfig, FIREBASE_SDK_VERSION } from "../config/firebase-config.js";

const BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;

let initPromise = null;

export async function getFirebase() {
  if (!initPromise) initPromise = init();
  return initPromise;
}

async function init() {
  const [appModule, authModule, firestoreModule] = await Promise.all([
    import(`${BASE}/firebase-app.js`),
    import(`${BASE}/firebase-auth.js`),
    import(`${BASE}/firebase-firestore.js`),
  ]);

  const app = appModule.initializeApp(firebaseConfig);
  const auth = authModule.getAuth(app);

  let db;
  try {
    db = firestoreModule.initializeFirestore(app, {
      localCache: firestoreModule.persistentLocalCache({
        tabManager: firestoreModule.persistentMultipleTabManager(),
      }),
    });
  } catch (error) {
    console.warn("[Novelist] เปิด offline cache ของ Firestore ไม่สำเร็จ ใช้หน่วยความจำแทน", error);
    db = firestoreModule.getFirestore(app);
  }

  return {
    app,
    auth,
    db,
    authModule,
    firestoreModule,
  };
}

export function resetFirebaseClient() {
  initPromise = null;
}
