/**
 * firebase-config.js — วาง Firebase Config ของคุณที่นี่
 *
 * วิธีหา config:
 *   Firebase Console → Project settings → Your apps → Web app → SDK setup and configuration
 *
 * ถ้าปล่อยว่างไว้ ระบบจะทำงานโหมด Demo (LocalStorage) อัตโนมัติ
 * ดูคู่มือทีละขั้นได้ที่ docs/firebase-setup.md
 */

export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};

/** true เมื่อกรอกข้อมูลขั้นต่ำครบ (apiKey + projectId) */
export function isFirebaseConfigured() {
  return Boolean(
    String(firebaseConfig.apiKey || "").trim() && String(firebaseConfig.projectId || "").trim()
  );
}

/** เวอร์ชัน Firebase JS SDK (CDN แบบ modular) */
export const FIREBASE_SDK_VERSION = "11.10.0";
