/**
 * firebase-client.js — โหลด Firebase SDK แบบ dynamic จาก CDN
 * จะถูกเรียกเฉพาะเมื่อกรอก config ครบแล้วเท่านั้น โหมด Demo จะไม่โหลด SDK เลย
 */

import { firebaseConfig, FIREBASE_SDK_VERSION } from "../config/firebase-config.js";

const BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;

let initPromise = null;

// ถ้าโหลด Firebase SDK จาก CDN ไม่สำเร็จภายในเวลานี้ ให้แจ้ง error ไปที่ผู้เรียก
// เพื่อให้แอปสลับไปโหมด Demo ได้แทนการค้างที่หน้า "กำลังโหลด…"
const CORE_LOAD_TIMEOUT_MS = 12000;

function withTimeout(promise, ms, message) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

export async function getFirebase() {
  if (!initPromise) {
    initPromise = withTimeout(
      init(),
      CORE_LOAD_TIMEOUT_MS,
      "โหลด Firebase SDK ไม่สำเร็จภายในเวลาที่กำหนด กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองโหลดหน้าใหม่"
    ).catch((error) => {
      // รีเซ็ตเพื่อให้กดลองใหม่/รีเฟรชแล้วเริ่มโหลดได้อีกครั้ง
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

async function init() {
  const [appModule, authModule, firestoreModule] = await Promise.all([
    import(`${BASE}/firebase-app.js`),
    import(`${BASE}/firebase-auth.js`),
    import(`${BASE}/firebase-firestore.js`),
  ]);

  // รองรับกรณีลองโหลดใหม่หลัง init รอบก่อนล้มกลางทาง
  // (initializeApp ซ้ำชื่อเดิมจะ throw duplicate-app)
  const app = appModule.getApps().length ? appModule.getApp() : appModule.initializeApp(firebaseConfig);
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

  // Analytics เป็นทางเลือก: โหลดแบบไม่บล็อกการเริ่มแอป
  // (หากเบราว์เซอร์/ส่วนขยายบล็อกจะไม่ทำให้หน้าเว็บค้างที่ "กำลังโหลด…")
  if (firebaseConfig.measurementId) {
    import(`${BASE}/firebase-analytics.js`)
      .then((analyticsModule) => {
        try {
          analyticsModule.getAnalytics(app);
        } catch (error) {
          console.warn("[Novelist] เปิด Firebase Analytics ไม่สำเร็จ (ไม่กระทบการใช้งานหลัก)", error);
        }
      })
      .catch((error) => {
        console.warn("[Novelist] โหลด Firebase Analytics ไม่สำเร็จ (ไม่กระทบการใช้งานหลัก)", error);
      });
  }

  return {
    app,
    auth,
    db,
    analytics: null,
    authModule,
    firestoreModule,
  };
}

export function resetFirebaseClient() {
  initPromise = null;
}
