/**
 * sample-source.js — อ่าน "นิยายตัวอย่าง" จากไฟล์ static ใน data/
 *
 * data/novels.json          ข้อมูลเรื่อง + สารบัญ (โหลดครั้งเดียวตอนเปิดเว็บ)
 * data/novel-content/*.json เนื้อหาแยกเรื่อง (โหลดเมื่อเปิดอ่านเท่านั้น)
 */

import { normalizeNovel, normalizeChapter } from "../store/schema.js";
import { StorageError } from "../store/storage-adapter.js";
import { SAMPLE_OWNER_EMAIL } from "../config/firebase-config.js";

const CATALOG_PATH = "data/novels.json";
const CONTENT_DIR = "data/novel-content";

let catalogPromise = null;
let catalog = [];
let chaptersById = new Map();
const contentCache = new Map();

function urlFor(relativePath) {
  return new URL(relativePath, document.baseURI).href;
}

async function fetchJson(path) {
  const response = await fetch(urlFor(path), { cache: "no-cache" });
  if (!response.ok) {
    throw new StorageError(`โหลดไฟล์ข้อมูลไม่สำเร็จ (HTTP ${response.status})`, {
      code: "CATALOG_FETCH_FAILED",
    });
  }
  try {
    return await response.json();
  } catch {
    throw new StorageError("ไฟล์ข้อมูลไม่ใช่ JSON ที่ถูกต้อง", { code: "CATALOG_INVALID" });
  }
}

function mapNovel(item, fallbackAuthor) {
  return normalizeNovel({
    ...item,
    source: "sample",
    visibility: "public",
    // นิยายตัวอย่างเป็นไฟล์อ่านอย่างเดียว จึงยังไม่มี UID เจ้าของจริง
    // เมื่อเจ้าของอีเมล SAMPLE_OWNER_EMAIL ล็อกอิน ระบบจะคัดลอกขึ้น Firestore
    // พร้อม authorId เป็น UID ของบัญชีนั้น (ดู sample-seed.js)
    authorId: "sample",
    authorEmail: SAMPLE_OWNER_EMAIL,
    ownerId: "sample",
    authorName: item.authorName || fallbackAuthor || "Novelist Official",
    coverThumb: item.coverThumb || item.cover || "",
  });
}

export const sampleSource = {
  async load() {
    if (!catalogPromise) {
      catalogPromise = (async () => {
        const payload = await fetchJson(CATALOG_PATH);
        const list = Array.isArray(payload?.novels) ? payload.novels : [];
        const fallbackAuthor = payload?.author || "Novelist Official";

        catalog = [];
        chaptersById = new Map();

        for (const item of list) {
          if (!item || typeof item !== "object" || !item.id) continue;
          catalog.push(mapNovel(item, fallbackAuthor));
          const metas = (Array.isArray(item.chapters) ? item.chapters : [])
            .map((chapter) => normalizeChapter({ ...chapter, novelId: item.id }))
            .sort((a, b) => a.order - b.order);
          chaptersById.set(item.id, metas);
        }

        return catalog;
      })();
    }
    try {
      return await catalogPromise;
    } catch (error) {
      catalogPromise = null;
      throw error;
    }
  },

  async list() {
    return this.load();
  },

  async get(novelId) {
    const list = await this.load();
    return list.find((novel) => novel.id === novelId) || null;
  },

  async listChapters(novelId) {
    await this.load();
    return (chaptersById.get(novelId) || []).map((chapter) => ({ ...chapter }));
  },

  async getChapter(novelId, chapterId) {
    const chapters = await this.listChapters(novelId);
    const meta = chapters.find((chapter) => chapter.id === chapterId);
    if (!meta) return null;
    const content = await this.loadContent(novelId);
    return { ...meta, content: content?.[chapterId] || "" };
  },

  async loadContent(novelId) {
    if (contentCache.has(novelId)) return contentCache.get(novelId);
    const payload = await fetchJson(`${CONTENT_DIR}/${encodeURIComponent(novelId)}.json`);
    const map = payload && typeof payload.chapters === "object" && payload.chapters ? payload.chapters : {};
    contentCache.set(novelId, map);
    return map;
  },

  async reload() {
    catalogPromise = null;
    catalog = [];
    chaptersById = new Map();
    contentCache.clear();
    return this.load();
  },
};
