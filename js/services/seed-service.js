/**
 * seed-service.js — โหลด "นิยายตั้งต้น" ที่เตรียมไว้ล่วงหน้า
 *
 * ข้อมูลถูกเก็บเป็นไฟล์ JSON แยกจากตัวแอป (data/novelist-seed.json)
 * จึงแก้ไข/เพิ่มชุดข้อมูลได้โดยไม่ต้องแตะโค้ด และยังใช้ปุ่ม "นำเข้าข้อมูล" แบบmanual ได้เหมือนกัน
 *
 * ไฟล์นี้สร้างจากสคริปต์ scripts/build-seed.mjs (อ่าน Markdown ที่ export จาก Notion)
 */

import { repository } from "../store/repository.js";
import { importBackup } from "./backup-service.js";
import { StorageError } from "../store/storage-adapter.js";

/** ตำแหน่งไฟล์เทียบกับ base URL ของหน้าเว็บ (รองรับ GitHub Pages ที่อยู่ใน subpath) */
const SEED_PATH = "data/novelist-seed.json";

let cache = null;

/** ดาวน์โหลดและตรวจสอบไฟล์ตั้งต้น (แคชไว้ในหน่วยความจำระหว่างใช้งาน) */
export async function fetchSeedPayload() {
  if (cache) return cache;

  const url = new URL(SEED_PATH, document.baseURI);

  let response;
  try {
    response = await fetch(url, { cache: "no-cache" });
  } catch (error) {
    throw new StorageError("เชื่อมต่อไฟล์นิยายตั้งต้นไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่", {
      code: "SEED_FETCH_FAILED",
      cause: error,
    });
  }

  if (!response.ok) {
    throw new StorageError(`ไม่พบไฟล์นิยายตั้งต้น (HTTP ${response.status})`, {
      code: "SEED_NOT_FOUND",
    });
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new StorageError("ไฟล์นิยายตั้งต้นเสียหาย (ไม่ใช่ JSON ที่ถูกต้อง)", {
      code: "SEED_INVALID",
    });
  }

  if (!payload || typeof payload !== "object" || !Array.isArray(payload.novels)) {
    throw new StorageError("ไฟล์นิยายตั้งต้นมีโครงสร้างไม่ถูกต้อง", { code: "SEED_INVALID" });
  }

  cache = payload;
  return payload;
}

/** ชื่อเรื่องในไฟล์ตั้งต้นที่ซ้ำกับชั้นหนังสือปัจจุบัน (ใช้เตือนก่อน import) */
export function findDuplicateTitles(payload) {
  const titles = new Set(
    (Array.isArray(payload?.novels) ? payload.novels : [])
      .map((novel) => novel?.title)
      .filter(Boolean)
  );
  if (!titles.size) return [];
  return repository.novels.filter((novel) => titles.has(novel.title)).map((novel) => novel.title);
}

/**
 * นำเข้าข้อมูลตั้งต้น
 * @param {object} payload ไฟล์ JSON ที่ผ่าน fetchSeedPayload()
 * @param {"merge"|"replace"} mode
 */
export async function applySeed(payload, mode = "merge") {
  return importBackup(payload, mode);
}
