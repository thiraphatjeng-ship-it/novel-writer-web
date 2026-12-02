/**
 * repository.js — ชั้น CRUD ทั้งหมดของแอป ทำงานผ่าน StorageAdapter เท่านั้น
 * หากต้องการย้ายไป Firebase ในอนาคต ให้สร้าง FirebaseAdapter ที่มี method ชุดเดียวกัน
 * แล้วเปลี่ยนบรรทัด `new LocalStorageAdapter()` ด้านล่างเพียงจุดเดียว
 */

import { LocalStorageAdapter } from "./local-storage-adapter.js";
import {
  KEYS,
  SCHEMA_VERSION,
  createNovelRecord,
  createChapterRecord,
  normalizeNovel,
  normalizeChapter,
  migrateMeta,
  NOVEL_STATUS,
  CHAPTER_STATUS,
} from "./schema.js";
import { StorageError } from "./storage-adapter.js";
import { uid } from "../utils/id.js";
import { countText } from "../utils/text-stats.js";

export class Repository {
  constructor(adapter) {
    this.adapter = adapter;
    this.meta = null;
    this.novels = [];
    this.ready = false;
  }

  async init() {
    let meta = await this.adapter.get(KEYS.META);
    if (!meta || typeof meta !== "object") {
      meta = migrateMeta({});
      await this.adapter.set(KEYS.META, meta);
    } else if (meta.schemaVersion !== SCHEMA_VERSION) {
      meta = migrateMeta(meta);
      await this.adapter.set(KEYS.META, meta);
    }
    this.meta = meta;

    const rawNovels = await this.adapter.get(KEYS.NOVELS);
    this.novels = Array.isArray(rawNovels) ? rawNovels.map(normalizeNovel) : [];
    this.ready = true;
    return this;
  }

  async reload() {
    return this.init();
  }

  async _persistNovels() {
    await this.adapter.set(KEYS.NOVELS, this.novels);
  }

  async _syncNovelAggregates(novelId, chapters) {
    const novel = this.getNovel(novelId);
    if (!novel) return;
    novel.chapterCount = chapters.length;
    novel.publishedCount = chapters.filter((chapter) => chapter.status === "published").length;
    novel.wordCount = chapters.reduce((sum, chapter) => sum + (chapter.wordCount || 0), 0);
    novel.updatedAt = Date.now();
    await this._persistNovels();
  }

  /* ------------------------------- นิยาย (Novel) ------------------------------ */

  listNovels({ search = "", genre = "all", sort = "updated" } = {}) {
    const keyword = String(search || "").trim().toLowerCase();
    const filtered = this.novels.filter((novel) => {
      const matchGenre = genre === "all" || novel.genre === genre;
      const haystack = `${novel.title} ${novel.synopsis} ${novel.genre}`.toLowerCase();
      const matchSearch = !keyword || haystack.includes(keyword);
      return matchGenre && matchSearch;
    });
    const sorters = {
      updated: (a, b) => b.updatedAt - a.updatedAt,
      created: (a, b) => b.createdAt - a.createdAt,
      title: (a, b) => a.title.localeCompare(b.title, "th"),
      words: (a, b) => b.wordCount - a.wordCount,
      chapters: (a, b) => b.chapterCount - a.chapterCount,
    };
    return [...filtered].sort(sorters[sort] || sorters.updated);
  }

  getNovel(novelId) {
    return this.novels.find((novel) => novel.id === novelId) || null;
  }

  async createNovel(data = {}) {
    const novel = createNovelRecord({ ...data, id: data.id || uid("nvl") });
    this.novels.unshift(novel);
    await this._persistNovels();
    await this.adapter.set(KEYS.chapters(novel.id), []);
    return novel;
  }

  async updateNovel(novelId, patch = {}) {
    const novel = this.getNovel(novelId);
    if (!novel) throw new StorageError("ไม่พบนิยายที่ต้องการแก้ไข", { code: "NOT_FOUND" });
    const allowed = ["title", "synopsis", "genre", "cover", "status"];
    for (const key of allowed) {
      if (patch[key] !== undefined) novel[key] = patch[key];
    }
    novel.updatedAt = Date.now();
    if (!NOVEL_STATUS[novel.status]) novel.status = "draft";
    await this._persistNovels();
    return novel;
  }

  async deleteNovel(novelId) {
    const novel = this.getNovel(novelId);
    if (!novel) return false;
    const chapters = await this.listChapters(novelId);
    for (const chapter of chapters) {
      await this.adapter.remove(KEYS.content(chapter.id));
    }
    await this.adapter.remove(KEYS.chapters(novelId));
    this.novels = this.novels.filter((item) => item.id !== novelId);
    await this._persistNovels();
    return true;
  }

  /* --------------------------------- ตอน (Chapter) -------------------------------- */

  async listChapters(novelId) {
    const raw = await this.adapter.get(KEYS.chapters(novelId));
    const list = Array.isArray(raw) ? raw.map(normalizeChapter) : [];
    return list.sort((a, b) => a.order - b.order);
  }

  async getChapter(novelId, chapterId) {
    const chapters = await this.listChapters(novelId);
    const meta = chapters.find((chapter) => chapter.id === chapterId);
    if (!meta) return null;
    const content = await this.adapter.get(KEYS.content(chapterId));
    return { ...meta, content: content && typeof content.text === "string" ? content.text : "" };
  }

  async createChapter(novelId, { title = "ตอนใหม่", content = "", status = "draft" } = {}) {
    if (!this.getNovel(novelId)) throw new StorageError("ไม่พบนิยาย", { code: "NOT_FOUND" });
    const chapters = await this.listChapters(novelId);
    const stats = countText(content);
    const chapter = createChapterRecord({
      id: uid("chp"),
      title,
      order: chapters.length ? Math.max(...chapters.map((item) => item.order)) + 1 : 1,
      status: CHAPTER_STATUS[status] ? status : "draft",
      wordCount: stats.words,
      charCount: stats.chars,
    });
    chapters.push(chapter);
    await this.adapter.set(KEYS.chapters(novelId), chapters);
    await this.adapter.set(KEYS.content(chapter.id), { text: content });
    await this._syncNovelAggregates(novelId, chapters);
    return chapter;
  }

  async updateChapter(novelId, chapterId, patch = {}) {
    const chapters = await this.listChapters(novelId);
    const chapter = chapters.find((item) => item.id === chapterId);
    if (!chapter) throw new StorageError("ไม่พบตอนที่ต้องการแก้ไข", { code: "NOT_FOUND" });

    if (patch.title !== undefined) chapter.title = String(patch.title).trim() || "ตอนไม่มีชื่อ";
    if (patch.status !== undefined && CHAPTER_STATUS[patch.status]) chapter.status = patch.status;

    if (typeof patch.content === "string") {
      const stats = countText(patch.content);
      chapter.wordCount = stats.words;
      chapter.charCount = stats.chars;
      await this.adapter.set(KEYS.content(chapterId), { text: patch.content });
    }

    chapter.updatedAt = Date.now();
    await this.adapter.set(KEYS.chapters(novelId), chapters);
    await this._syncNovelAggregates(novelId, chapters);
    return chapter;
  }

  async saveChapterContent(novelId, chapterId, content) {
    return this.updateChapter(novelId, chapterId, { content });
  }
  async deleteChapter(novelId, chapterId) {
    const chapters = await this.listChapters(novelId);
    if (!chapters.some((item) => item.id === chapterId)) return false;
    const remaining = chapters
      .filter((item) => item.id !== chapterId)
      .map((item, index) => ({ ...item, order: index + 1 }));
    await this.adapter.set(KEYS.chapters(novelId), remaining);
    await this.adapter.remove(KEYS.content(chapterId));
    await this._syncNovelAggregates(novelId, remaining);
    return true;
  }

  async reorderChapters(novelId, orderedIds) {
    const chapters = await this.listChapters(novelId);
    if (!Array.isArray(orderedIds) || orderedIds.length !== chapters.length) {
      throw new StorageError("จำนวนลำดับตอนไม่ตรงกับจำนวนตอนจริง", { code: "INVALID_ORDER" });
    }
    const map = new Map(chapters.map((chapter) => [chapter.id, chapter]));
    if (orderedIds.some((id) => !map.has(id))) {
      throw new StorageError("พบตอนที่ไม่รู้จักในลำดับใหม่", { code: "INVALID_ORDER" });
    }
    const next = orderedIds.map((id, index) => ({ ...map.get(id), order: index + 1 }));
    await this.adapter.set(KEYS.chapters(novelId), next);
    await this._syncNovelAggregates(novelId, next);
    return next;
  }

  async moveChapter(novelId, chapterId, direction) {
    const chapters = await this.listChapters(novelId);
    const index = chapters.findIndex((chapter) => chapter.id === chapterId);
    if (index === -1) return chapters;
    const target = index + direction;
    if (target < 0 || target >= chapters.length) return chapters;
    const ids = chapters.map((chapter) => chapter.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    return this.reorderChapters(novelId, ids);
  }

  /* ------------------------------- สถิติ / สำรองข้อมูล ------------------------------ */

  async getStats() {
    let chapterTotal = 0;
    let wordTotal = 0;
    for (const novel of this.novels) {
      const chapters = await this.listChapters(novel.id);
      chapterTotal += chapters.length;
      wordTotal += chapters.reduce((sum, chapter) => sum + (chapter.wordCount || 0), 0);
    }
    const bytes = await this.adapter.usage();
    return { novels: this.novels.length, chapters: chapterTotal, words: wordTotal, bytes };
  }

  async exportPayload() {
    const novels = [];
    for (const novel of this.novels) {
      const chapters = await this.listChapters(novel.id);
      const withContent = [];
      for (const chapter of chapters) {
        const content = await this.adapter.get(KEYS.content(chapter.id));
        withContent.push({
          ...chapter,
          content: content && typeof content.text === "string" ? content.text : "",
        });
      }
      novels.push({ ...novel, chapters: withContent });
    }
    return {
      app: "novel-writer",
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      novels,
    };
  }

  async importPayload(payload, { mode = "replace" } = {}) {
    if (!payload || typeof payload !== "object" || !Array.isArray(payload.novels)) {
      throw new StorageError("ไฟล์สำรองไม่ถูกต้อง (ไม่พบรายการนิยาย)", { code: "INVALID_PAYLOAD" });
    }
    if (Number(payload.schemaVersion) > SCHEMA_VERSION) {
      throw new StorageError("ไฟล์สำรองมาจากเวอร์ชันที่ใหม่กว่า ไม่สามารถนำเข้าได้", {
        code: "NEWER_SCHEMA",
      });
    }

    if (mode === "replace") await this.resetAll({ keepSettings: true });

    const seenNovelIds = new Set(this.novels.map((novel) => novel.id));
    const result = { novels: 0, chapters: 0, skipped: 0 };
    // ใช้เวลาเดียวกันทั้งชุด เพื่อให้ลำดับเรื่องในไฟล์ถูกคงไว้หลังเรียงตาม "แก้ไขล่าสุด"
    const importedAt = Date.now();

    for (const rawNovel of payload.novels) {
      if (!rawNovel || typeof rawNovel !== "object") {
        result.skipped += 1;
        continue;
      }
      const chapterSource = Array.isArray(rawNovel.chapters) ? rawNovel.chapters : [];
      const needNewId =
        mode === "merge" ||
        !rawNovel.id ||
        typeof rawNovel.id !== "string" ||
        seenNovelIds.has(rawNovel.id);
      const novelId = needNewId ? uid("nvl") : rawNovel.id;
      seenNovelIds.add(novelId);

      const chapterRecords = [];
      const contents = [];
      let order = 0;

      for (const rawChapter of chapterSource) {
        if (!rawChapter || typeof rawChapter !== "object") continue;
        order += 1;
        const chapterId = uid("chp");
        const content = typeof rawChapter.content === "string" ? rawChapter.content : "";
        const stats = countText(content);
        chapterRecords.push(
          createChapterRecord({
            ...rawChapter,
            id: chapterId,
            order,
            wordCount: stats.words,
            charCount: stats.chars,
          })
        );
        contents.push([chapterId, content]);
      }

      const novel = createNovelRecord({
        ...rawNovel,
        id: novelId,
        chapterCount: chapterRecords.length,
        publishedCount: chapterRecords.filter((item) => item.status === "published").length,
        wordCount: chapterRecords.reduce((sum, item) => sum + item.wordCount, 0),
        updatedAt: importedAt,
      });

      this.novels.push(novel);
      await this.adapter.set(KEYS.chapters(novelId), chapterRecords);
      for (const [chapterId, content] of contents) {
        await this.adapter.set(KEYS.content(chapterId), { text: content });
      }
      result.novels += 1;
      result.chapters += chapterRecords.length;
    }

    await this._persistNovels();
    return result;
  }

  async resetAll({ keepSettings = true } = {}) {
    const keys = await this.adapter.keys(KEYS.prefix);
    for (const key of keys) {
      if (keepSettings && (key === KEYS.META || key === KEYS.SETTINGS)) continue;
      await this.adapter.remove(key);
    }
    this.novels = [];
    const meta = migrateMeta({});
    await this.adapter.set(KEYS.META, meta);
    this.meta = meta;
    await this._persistNovels();
  }
}

export const repository = new Repository(new LocalStorageAdapter());
export default repository;

