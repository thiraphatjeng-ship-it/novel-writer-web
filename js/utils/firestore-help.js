/**
 * firestore-help.js — แปลง error ของ Firestore เป็นข้อความภาษาไทย
 * พร้อมลิงก์ไปยังคู่มือแก้ไขหรือ Firebase Console
 */

import { firebaseConfig } from "../config/firebase-config.js";
import { toastError } from "../components/toast.js";

export function firestoreConsoleUrl(section = "") {
  const base = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore`;
  return section ? `${base}/${section}` : base;
}

/** หน้าคู่มือแก้ไขในเว็บ (ใช้ได้ทั้งตอนเปิดจาก localhost และ GitHub Pages) */
export function firestoreHelpUrl(section = "") {
  try {
    const url = new URL("firebase-help.html", window.location.href);
    url.hash = section;
    return url.href;
  } catch {
    return `firebase-help.html${section ? `#${section}` : ""}`;
  }
}

/**
 * @param {unknown} error
 * @returns {{ message: string, action: { label: string, href: string } | null }}
 */
export function describeFirestoreError(error) {
  // error บางตัวถูกห่อด้วย StorageError จึงต้องดู cause ประกอบด้วย
  const source = error?.cause && error.cause !== error ? error.cause : error;
  const code = String(source?.code || error?.code || "").toLowerCase();
  const raw = String(source?.message || error?.message || "");

  if (code.includes("permission-denied") || /insufficient permissions/i.test(raw)) {
    return {
      message:
        "Firestore ปฏิเสธการเข้าถึงข้อมูล — ยังไม่ได้ Publish Rules ใน Firebase Console (เปิด Console → Firestore → Rules แล้ววางไฟล์ firestore.rules)",
      action: { label: "ดูวิธีแก้ไข", href: firestoreHelpUrl("rules") },
    };
  }

  if (code.includes("failed-precondition") || /requires an index/i.test(raw)) {
    return {
      message:
        "ต้องสร้าง Index ก่อนใช้งานรายการนี้ — เปิด Firestore Indexes แล้วสร้างตามที่ Console แจ้ง",
      action: { label: "ดูวิธีสร้าง Index", href: firestoreHelpUrl("indexes") },
    };
  }

  if (code.includes("not-found") || /database.*does not exist/i.test(raw)) {
    return {
      message: "ยังไม่มีฐานข้อมูล Firestore — เปิด Console แล้วสร้าง Firestore Database ก่อน",
      action: { label: "เปิด Firestore", href: firestoreConsoleUrl() },
    };
  }

  if (code.includes("unavailable") || /network|offline/i.test(raw)) {
    return {
      message: "เชื่อมต่อ Firestore ไม่ได้ — กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่",
      action: null,
    };
  }

  return {
    message: raw,
    action: null,
  };
}

/**
 * แสดง toast ข้อผิดพลาดจาก Firestore เป็นภาษาไทย
 * ถ้าเป็นปัญหา Rules/index จะแนบลิงก์ไป Firebase Console ให้ด้วย
 *
 * @param {unknown} error
 * @param {string} [fallback]
 */
export function toastFirestoreError(error, fallback = "บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่") {
  const { message, action } = describeFirestoreError(error);
  toastError(message || fallback, {
    duration: action ? 10000 : 5200,
    action,
  });
}
