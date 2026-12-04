/**
 * firebase-config.js — ค่าตั้งต้นการเชื่อมต่อ Firebase
 *
 * โปรเจกต์: novelist-24d10
 * วิธีแก้ไข/ตรวจสอบ config:
 *   Firebase Console → Project settings → Your apps → Web app → SDK setup and configuration
 *
 * เมื่อกรอกข้อมูลขั้นต่ำครบ (apiKey + projectId) แอปจะสลับไปใช้
 * Firebase Authentication + Cloud Firestore อัตโนมัติ
 * ถ้าเว้นว่างไว้จะกลับไปใช้โหมด Demo (LocalStorage)
 */

export const firebaseConfig = {
  apiKey: "AIzaSyBqUC_yqlCkEVaih57ElHiqpP0Ld9HHw0c",
  authDomain: "novelist-24d10.firebaseapp.com",
  projectId: "novelist-24d10",
  storageBucket: "novelist-24d10.firebasestorage.app",
  messagingSenderId: "147015665688",
  appId: "1:147015665688:web:c9fd709c362e745516db6d",
  measurementId: "G-PENP8WXC1R",
};

/**
 * อีเมลเจ้าของ "นิยายตั้งต้น" (เช่น ตำนานหลัวหมิง)
 *
 * เมื่อบัญชีนี้เข้าสู่ระบบครั้งแรกในโหมด Firebase ระบบจะติดตั้ง/อ้างสิทธิ์
 * นิยายตั้งต้นทั้งสองเรื่องให้เป็นของบัญชีนี้โดยอัตโนมัติ
 *
 * หมายเหตุ: ข้อความจากผู้ใช้อาจพิมพ์ตกจุดในโดเมน ("gmailcom")
 * ที่นี่ใช้โดเมนที่ถูกต้องคือ gmail.com
 * หากอีเมลจริงต่างจากนี้ ให้แก้ค่าคงที่นี้ "และ" อีเมลใน firestore.rules ให้ตรงกัน
 */
export const SAMPLE_OWNER_EMAIL = "thiraphatsawatchai@gmail.com";

/** true เมื่อกรอกข้อมูลขั้นต่ำครบ (apiKey + projectId) */
export function isFirebaseConfigured() {
  return Boolean(
    String(firebaseConfig.apiKey || "").trim() && String(firebaseConfig.projectId || "").trim()
  );
}

/** ตรวจว่าอีเมลนี้เป็นเจ้าของนิยายตั้งต้นหรือไม่ (ไม่สนตัวพิมพ์เล็ก/ใหญ่) */
export function isSampleOwnerEmail(email) {
  return String(email || "").trim().toLowerCase() === SAMPLE_OWNER_EMAIL.toLowerCase();
}

/** เวอร์ชัน Firebase JS SDK (CDN แบบ modular) */
export const FIREBASE_SDK_VERSION = "11.10.0";
