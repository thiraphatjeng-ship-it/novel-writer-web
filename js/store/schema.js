/**
 * schema.js — นิยามโครงสร้างข้อมูล (Schema) และค่าคงที่ของแอป
 * เมื่อต้องการอัปเกรดโครงสร้างในอนาคต ให้เพิ่มเลข SCHEMA_VERSION และเขียน migrate()
 * โดยไม่ทำให้ข้อมูลเดิมของผู้ใช้หาย
 */

import { uid } from "../utils/id.js";

export const APP_ID = "novel-writer";
export const SCHEMA_VERSION = 1;

/** คีย์ทั้งหมดใน Storage (ขึ้นต้นด้วย novelapp: เพื่อแยกจากแอปอื่นในโดเมนเดียวกัน) */
export const KEYS = {
  META: "novelapp:meta",
  SETTINGS: "novelapp:settings",
  NOVELS: "novelapp:novels",
  chapters: (novelId) => `novelapp:chapters:${novelId}`,
  content: (chapterId) => `novelapp:content:${chapterId}`,
  prefix: "novelapp:",
};

export const GENRES = [
  "แฟนตาซี",
  "โรแมนซ์",
  "แอคชั่น/ผจญภัย",
  "ลึกลับ/สืบสวน",
  "ไซไฟ",
  "ดราม่า",
  "ตลกขบขัน",
  "สยองขวัญ",
  "วรรณกรรม",
  "แฟนฟิค",
  "อื่น ๆ",
];

export const NOVEL_STATUS = {
  draft: { label: "แบบร่าง", className: "badge--draft" },
  ongoing: { label: "กำลังเขียน", className: "badge--ongoing" },
  completed: { label: "จบแล้ว", className: "badge--completed" },
};

export const CHAPTER_STATUS = {
  draft: { label: "แบบร่าง", className: "badge--draft" },
  published: { label: "เผยแพร่แล้ว", className: "badge--published" },
};

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function text(value, fallback = "") {
  if (typeof value !== "string") return fallback;
  return value.trim();
}

export function normalizeMeta(raw = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: num(raw.createdAt) || Date.now(),
    updatedAt: Date.now(),
  };
}

/** จุดเดียวสำหรับ migration ในอนาคต (v1 → v2 → …) */
export function migrateMeta(raw = {}) {
  let meta = { ...raw };
  const version = num(meta.schemaVersion, 1);
  if (version < 1) meta = normalizeMeta(meta);
  meta.schemaVersion = SCHEMA_VERSION;
  return meta;
}

export function createNovelRecord(input = {}) {
  const now = Date.now();
  const title = text(input.title);
  const genre = text(input.genre);
  return {
    id: typeof input.id === "string" && input.id ? input.id : "",
    title: title || "นิยายเรื่องใหม่",
    synopsis: text(input.synopsis),
    genre: genre || "อื่น ๆ",
    cover: typeof input.cover === "string" ? input.cover : "",
    status: NOVEL_STATUS[input.status] ? input.status : "draft",
    chapterCount: num(input.chapterCount),
    publishedCount: num(input.publishedCount),
    wordCount: num(input.wordCount),
    createdAt: num(input.createdAt) || now,
    updatedAt: num(input.updatedAt) || now,
  };
}

export function normalizeNovel(raw = {}) {
  const novel = createNovelRecord(raw);
  if (!novel.id) novel.id = uid("nvl");
  return novel;
}

export function createChapterRecord(input = {}) {
  const now = Date.now();
  return {
    id: typeof input.id === "string" && input.id ? input.id : "",
    title: text(input.title) || "ตอนใหม่",
    order: Math.max(1, num(input.order, 1)),
    status: CHAPTER_STATUS[input.status] ? input.status : "draft",
    wordCount: num(input.wordCount),
    charCount: num(input.charCount),
    createdAt: num(input.createdAt) || now,
    updatedAt: num(input.updatedAt) || now,
  };
}

export function normalizeChapter(raw = {}) {
  const chapter = createChapterRecord(raw);
  if (!chapter.id) chapter.id = uid("chp");
  return chapter;
}

export function novelStatusLabel(status) {
  return (NOVEL_STATUS[status] || NOVEL_STATUS.draft).label;
}

export function chapterStatusLabel(status) {
  return (CHAPTER_STATUS[status] || CHAPTER_STATUS.draft).label;
}
