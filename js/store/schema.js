/**
 * schema.js — นิยามโครงสร้างข้อมูล (Schema) และค่าคงที่ของแอป
 * เมื่อต้องการอัปเกรดโครงสร้างในอนาคต ให้เพิ่มเลข SCHEMA_VERSION และเขียน migrate()
 * โดยไม่ทำให้ข้อมูลเดิมของผู้ใช้หาย
 */

import { uid } from "../utils/id.js";

export const APP_ID = "novel-writer";
export const SCHEMA_VERSION = 2;

/** คีย์ทั้งหมดใน Storage (ขึ้นต้นด้วย novelapp: เพื่อแยกจากแอปอื่นในโดเมนเดียวกัน) */
export const KEYS = {
  META: "novelapp:meta",
  SETTINGS: "novelapp:settings",
  NOVELS: "novelapp:novels",
  chapters: (novelId) => `novelapp:chapters:${novelId}`,
  content: (chapterId) => `novelapp:content:${chapterId}`,
  comments: (novelId) => `novelapp:comments:${novelId}`,
  likes: (uidValue) => `novelapp:likes:${uidValue}`,
  bookmarks: (uidValue) => `novelapp:bookmarks:${uidValue}`,
  views: "novelapp:views",
  authUsers: "novelapp:auth:users",
  authSession: "novelapp:auth:session",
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

export const VISIBILITY = {
  private: { label: "ส่วนตัว", hint: "เห็นเฉพาะคุณ" },
  public: { label: "สาธารณะ", hint: "แสดงบนหน้าหลักให้ทุกคนอ่าน" },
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

function bool(value) {
  return value === true || value === "true";
}

/** ทำให้แท็กเป็นอาร์เรย์สั้น ๆ ไม่ซ้ำ และไม่เกิน 5 รายการ */
export function normalizeTags(value) {
  const list = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  const seen = new Set();
  const result = [];
  for (const item of list) {
    const tag = String(item || "").trim().slice(0, 24);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= 5) break;
  }
  return result;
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
  const source = ["sample", "local", "cloud"].includes(input.source) ? input.source : "local";
  const visibility = input.visibility === "public" ? "public" : "private";
  // authorId คือ UID ของเจ้าของเรื่อง (ฟิลด์หลักที่ Firestore Rules ใช้ตรวจสิทธิ์)
  // ownerId เก็บไว้เพื่อความเข้ากันได้กับข้อมูลเวอร์ชันก่อนหน้า
  const authorId = text(input.authorId) || text(input.ownerId);
  const ownerId = text(input.ownerId) || authorId;
  return {
    id: typeof input.id === "string" && input.id ? input.id : "",
    authorId,
    authorEmail: text(input.authorEmail).toLowerCase(),
    ownerId,
    authorName: text(input.authorName),
    title: title || "นิยายเรื่องใหม่",
    synopsis: text(input.synopsis),
    genre: genre || "อื่น ๆ",
    tags: normalizeTags(input.tags),
    cover: typeof input.cover === "string" ? input.cover : "",
    coverThumb:
      typeof input.coverThumb === "string" && input.coverThumb
        ? input.coverThumb
        : typeof input.cover === "string"
          ? input.cover
          : "",
    status: NOVEL_STATUS[input.status] ? input.status : "draft",
    visibility,
    source,
    featured: bool(input.featured),
    chapterCount: num(input.chapterCount),
    publishedCount: num(input.publishedCount),
    wordCount: num(input.wordCount),
    viewCount: num(input.viewCount),
    likeCount: num(input.likeCount),
    commentCount: num(input.commentCount),
    createdAt: num(input.createdAt) || now,
    updatedAt: num(input.updatedAt) || now,
    publishedAt: num(input.publishedAt) || 0,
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
    novelId: text(input.novelId),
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

export function createCommentRecord(input = {}) {
  const now = Date.now();
  const chapterId = text(input.chapterId);
  return {
    id: typeof input.id === "string" && input.id ? input.id : uid("cmt"),
    novelId: text(input.novelId),
    chapterId,
    chapterKey: chapterId || "novel",
    uid: text(input.uid),
    authorName: text(input.authorName) || "นักอ่าน",
    text: text(input.text).slice(0, 1000),
    createdAt: num(input.createdAt) || now,
  };
}

export function normalizeComment(raw = {}) {
  return createCommentRecord(raw);
}

export function novelStatusLabel(status) {
  return (NOVEL_STATUS[status] || NOVEL_STATUS.draft).label;
}

export function chapterStatusLabel(status) {
  return (CHAPTER_STATUS[status] || CHAPTER_STATUS.draft).label;
}

export function visibilityLabel(value) {
  return (VISIBILITY[value] || VISIBILITY.private).label;
}
