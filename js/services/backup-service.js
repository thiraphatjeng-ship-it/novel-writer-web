/**
 * backup-service.js — Export / Import ข้อมูลทั้งหมดเป็นไฟล์ JSON
 */

import { settings } from "./settings-service.js";
import { novelService } from "./novel-service.js";
import { auth } from "../auth/auth-service.js";
import { SCHEMA_VERSION } from "../store/schema.js";
import { StorageError } from "../store/storage-adapter.js";

const MAX_IMPORT_BYTES = 30 * 1024 * 1024; // 30MB

/** สร้างไฟล์ JSON และสั่งดาวน์โหลดในเบราว์เซอร์ */
export function downloadJson(filename, data) {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // คืนหน่วยความจำหลังเบราว์เซอร์เริ่มดาวน์โหลดแล้ว
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportBackup() {
  if (!auth.user) {
    throw new StorageError("กรุณาเข้าสู่ระบบก่อนสำรองข้อมูลของคุณ", { code: "AUTH_REQUIRED" });
  }
  const payload = await novelService.exportOwn(auth.user.uid);
  payload.settings = settings.exportValues();
  const stamp = new Date().toISOString().slice(0, 10);
  downloadJson(`novelist-backup-${stamp}.json`, payload);
  return payload;
}

/** อ่านและตรวจสอบไฟล์สำรองก่อนนำเข้า */
export async function readBackupFile(file) {
  if (!file) throw new StorageError("ไม่พบไฟล์ที่เลือก");
  if (file.size > MAX_IMPORT_BYTES) {
    throw new StorageError("ไฟล์สำรองใหญ่เกิน 30MB");
  }
  let text;
  try {
    text = await file.text();
  } catch {
    throw new StorageError("อ่านไฟล์ไม่สำเร็จ");
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new StorageError("ไฟล์นี้ไม่ใช่ JSON ที่ถูกต้อง");
  }
  if (!data || typeof data !== "object" || !Array.isArray(data.novels)) {
    throw new StorageError("โครงสร้างไฟล์สำรองไม่ถูกต้อง (ไม่พบรายการนิยาย)");
  }
  if (Number(data.schemaVersion) > SCHEMA_VERSION) {
    throw new StorageError("ไฟล์สำรองมาจากเวอร์ชันที่ใหม่กว่า กรุณาอัปเดตแอป");
  }
  return data;
}

export async function importBackup(payload, mode = "replace") {
  const result = await novelService.importNovels(payload, { mode });
  if (payload.settings && typeof payload.settings === "object") {
    await settings.importValues(payload.settings);
  }
  return result;
}

export function summarizeBackup(payload) {
  const novelList = Array.isArray(payload?.novels) ? payload.novels : [];
  const chapters = novelList.reduce(
    (sum, novel) => sum + (Array.isArray(novel.chapters) ? novel.chapters.length : 0),
    0
  );
  return {
    novels: novelList.length,
    chapters,
    exportedAt: payload?.exportedAt || null,
    schemaVersion: payload?.schemaVersion ?? null,
    titles: novelList.slice(0, 4).map((novel) => novel.title || "ไม่มีชื่อ"),
  };
}
