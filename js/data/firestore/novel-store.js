/**
 * firestore/novel-store.js — อ่าน/เขียนนิยายและตอนบน Firestore
 * เอกสารหลัก: novels/{novelId}
 * ตอน:        novels/{novelId}/chapters/{chapterId} (metadata)
 * เนื้อหา:    novels/{novelId}/chapterBodies/{chapterId} (text)
 */

import { getFirebase } from "../../firebase/firebase-client.js";
import {
  normalizeNovel,
  normalizeChapter,
  normalizeTags,
  createChapterRecord,
  NOVEL_STATUS,
  CHAPTER_STATUS,
  VISIBILITY,
} from "../../store/schema.js";
import { StorageError } from "../../store/storage-adapter.js";
import { countText } from "../../utils/text-stats.js";

const NOVELS = "novels";
const CHAPTERS = "chapters";
const BODIES = "chapterBodies";
const COMMENTS = "comments";
const LIKES = "likes";

async function core() {
  const fb = await getFirebase();
  return { fb, db: fb.db, fs: fb.firestoreModule };
}

function novelFromDoc(snapshot) {
  const data = snapshot.data() || {};
  return normalizeNovel({ ...data, id: snapshot.id, source: "cloud" });
}

function chapterFromDoc(snapshot, novelId) {
  const data = snapshot.data() || {};
  return normalizeChapter({ ...data, id: snapshot.id, novelId });
}

async function listQueryDocs(query) {
  const { fs } = await core();
  const snapshot = await fs.getDocs(query);
  return snapshot.docs;
}

async function deleteSubcollection(db, fs, novelId, name) {
  const ref = fs.collection(db, NOVELS, novelId, name);
  // ลบทีละชุดสูงสุด 300 เอกสาร
  for (let round = 0; round < 50; round += 1) {
    const snapshot = await fs.getDocs(fs.query(ref, fs.limit(300)));
    if (snapshot.empty) return;
    const batch = fs.writeBatch(db);
    for (const item of snapshot.docs) batch.delete(item.ref);
    await batch.commit();
    if (snapshot.size < 300) return;
  }
}

export const firestoreNovelStore = {
  async getNovel(novelId) {
    if (!novelId) return null;
    const { db, fs } = await core();
    const snapshot = await fs.getDoc(fs.doc(db, NOVELS, novelId));
    return snapshot.exists() ? novelFromDoc(snapshot) : null;
  },

  async listPublic({ limit = 60 } = {}) {
    const { db, fs } = await core();
    const query = fs.query(
      fs.collection(db, NOVELS),
      fs.where("visibility", "==", "public"),
      fs.orderBy("updatedAt", "desc"),
      fs.limit(limit)
    );
    const docs = await listQueryDocs(query);
    return docs.map(novelFromDoc);
  },

  async listMine(uidValue, { limit = 100 } = {}) {
    if (!uidValue) return [];
    const { db, fs } = await core();
    const collectionRef = fs.collection(db, NOVELS);

    // authorId คือฟิลด์หลัก (ตรงกับ Firestore Rules)
    // ส่วน ownerId ช่วยให้เอกสารเวอร์ชันเก่ายังแสดงใน "นิยายของฉัน"
    const [byAuthor, byOwner] = await Promise.all([
      listQueryDocs(
        fs.query(collectionRef, fs.where("authorId", "==", uidValue), fs.limit(limit))
      ),
      listQueryDocs(
        fs.query(collectionRef, fs.where("ownerId", "==", uidValue), fs.limit(limit))
      ),
    ]);

    const unique = new Map();
    for (const snapshot of [...byAuthor, ...byOwner]) {
      if (!unique.has(snapshot.id)) unique.set(snapshot.id, snapshot);
    }

    // เรียงลำดับฝั่ง client เพื่อลดความจำเป็นของ composite index
    return [...unique.values()]
      .map(novelFromDoc)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },

  async listChapters(novelId) {
    const { db, fs } = await core();
    const query = fs.query(
      fs.collection(db, NOVELS, novelId, CHAPTERS),
      fs.orderBy("order", "asc")
    );
    const docs = await listQueryDocs(query);
    return docs.map((item) => chapterFromDoc(item, novelId));
  },

  async getChapter(novelId, chapterId) {
    const { db, fs } = await core();
    const snapshot = await fs.getDoc(fs.doc(db, NOVELS, novelId, CHAPTERS, chapterId));
    if (!snapshot.exists()) return null;
    const meta = chapterFromDoc(snapshot, novelId);
    let content = "";
    try {
      const body = await fs.getDoc(fs.doc(db, NOVELS, novelId, BODIES, chapterId));
      if (body.exists()) content = String(body.data()?.text || "");
    } catch (error) {
      console.warn("[Novelist] อ่านเนื้อหาตอนไม่สำเร็จ", error);
    }
    return { ...meta, content };
  },

  async createNovel(data) {
    const { db, fs } = await core();
    const ref = fs.doc(fs.collection(db, NOVELS));
    const now = Date.now();
    const record = normalizeNovel({
      ...data,
      id: ref.id,
      source: "cloud",
      visibility: VISIBILITY[data.visibility] ? data.visibility : "private",
      createdAt: now,
      updatedAt: now,
      publishedAt: data.visibility === "public" ? now : 0,
    });
    await fs.setDoc(ref, record);
    return record;
  },

  async updateNovel(novelId, patch = {}) {
    const { db, fs } = await core();
    const ref = fs.doc(db, NOVELS, novelId);
    const snapshot = await fs.getDoc(ref);
    if (!snapshot.exists()) throw new StorageError("ไม่พบนิยายที่ต้องการแก้ไข", { code: "NOT_FOUND" });
    const current = snapshot.data() || {};
    const updates = {};
    const allowed = ["title", "synopsis", "genre", "cover", "coverThumb", "status", "visibility", "tags", "authorName"];
    for (const key of allowed) {
      if (patch[key] === undefined) continue;
      if (key === "tags") updates.tags = normalizeTags(patch.tags);
      else if (key === "visibility") updates.visibility = patch.visibility === "public" ? "public" : "private";
      else updates[key] = patch[key];
    }
    if (!NOVEL_STATUS[updates.status]) delete updates.status;
    if (updates.visibility === "public" && !current.publishedAt) updates.publishedAt = Date.now();
    updates.updatedAt = Date.now();
    await fs.updateDoc(ref, updates);
    return normalizeNovel({ ...current, ...updates, id: novelId, source: "cloud" });
  },

  async deleteNovel(novelId) {
    const { db, fs } = await core();
    for (const name of [CHAPTERS, BODIES, COMMENTS, LIKES]) {
      try {
        await deleteSubcollection(db, fs, novelId, name);
      } catch (error) {
        console.warn(`[Novelist] ลบ subcollection ${name} ไม่สำเร็จ`, error);
      }
    }
    await fs.deleteDoc(fs.doc(db, NOVELS, novelId));
    return true;
  },

  async createChapter(novelId, { title = "ตอนใหม่", content = "", status = "draft" } = {}) {
    const { db, fs } = await core();
    const chapters = await this.listChapters(novelId);
    const stats = countText(content);
    const ref = fs.doc(fs.collection(db, NOVELS, novelId, CHAPTERS));
    const chapter = createChapterRecord({
      id: ref.id,
      novelId,
      title,
      order: chapters.length ? Math.max(...chapters.map((item) => item.order)) + 1 : 1,
      status: CHAPTER_STATUS[status] ? status : "draft",
      wordCount: stats.words,
      charCount: stats.chars,
    });
    const { novelId: _ignored, ...payload } = chapter;
    await fs.setDoc(ref, payload);
    await fs.setDoc(fs.doc(db, NOVELS, novelId, BODIES, chapter.id), { text: content });

    const novelRef = fs.doc(db, NOVELS, novelId);
    const novelSnap = await fs.getDoc(novelRef);
    if (novelSnap.exists()) {
      const data = novelSnap.data() || {};
      await fs.updateDoc(novelRef, {
        chapterCount: (Number(data.chapterCount) || 0) + 1,
        publishedCount: (Number(data.publishedCount) || 0) + (chapter.status === "published" ? 1 : 0),
        wordCount: (Number(data.wordCount) || 0) + chapter.wordCount,
        updatedAt: Date.now(),
      });
    }
    return chapter;
  },

  async updateChapter(novelId, chapterId, patch = {}) {
    const { db, fs } = await core();
    const ref = fs.doc(db, NOVELS, novelId, CHAPTERS, chapterId);
    const snapshot = await fs.getDoc(ref);
    if (!snapshot.exists()) throw new StorageError("ไม่พบตอนที่ต้องการแก้ไข", { code: "NOT_FOUND" });
    const current = snapshot.data() || {};
    const updates = {};
    let wordDelta = 0;
    let publishedDelta = 0;

    if (patch.title !== undefined) updates.title = String(patch.title).trim() || "ตอนไม่มีชื่อ";
    if (patch.status !== undefined && CHAPTER_STATUS[patch.status]) {
      if (patch.status !== current.status) {
        publishedDelta = patch.status === "published" ? 1 : -1;
      }
      updates.status = patch.status;
    }
    if (typeof patch.content === "string") {
      const stats = countText(patch.content);
      wordDelta = stats.words - (Number(current.wordCount) || 0);
      updates.wordCount = stats.words;
      updates.charCount = stats.chars;
      await fs.setDoc(fs.doc(db, NOVELS, novelId, BODIES, chapterId), { text: patch.content });
    }
    updates.updatedAt = Date.now();
    await fs.updateDoc(ref, updates);

    const novelRef = fs.doc(db, NOVELS, novelId);
    const novelSnap = await fs.getDoc(novelRef);
    if (novelSnap.exists()) {
      const data = novelSnap.data() || {};
      const novelUpdates = { updatedAt: Date.now() };
      if (wordDelta) novelUpdates.wordCount = Math.max(0, (Number(data.wordCount) || 0) + wordDelta);
      if (publishedDelta) {
        novelUpdates.publishedCount = Math.max(0, (Number(data.publishedCount) || 0) + publishedDelta);
      }
      await fs.updateDoc(novelRef, novelUpdates);
    }

    return normalizeChapter({ ...current, ...updates, id: chapterId, novelId });
  },

  async deleteChapter(novelId, chapterId) {
    const { db, fs } = await core();
    const ref = fs.doc(db, NOVELS, novelId, CHAPTERS, chapterId);
    const snapshot = await fs.getDoc(ref);
    if (!snapshot.exists()) return false;
    const chapter = snapshot.data() || {};

    await fs.deleteDoc(fs.doc(db, NOVELS, novelId, BODIES, chapterId));
    await fs.deleteDoc(ref);

    // จัดลำดับตอนที่เหลือใหม่ให้ต่อเนื่อง
    const rest = await this.listChapters(novelId);
    if (rest.length) {
      const batch = fs.writeBatch(db);
      rest.forEach((item, index) => {
        if (item.order !== index + 1) {
          batch.update(fs.doc(db, NOVELS, novelId, CHAPTERS, item.id), { order: index + 1 });
        }
      });
      await batch.commit();
    }

    const novelRef = fs.doc(db, NOVELS, novelId);
    const novelSnap = await fs.getDoc(novelRef);
    if (novelSnap.exists()) {
      const data = novelSnap.data() || {};
      await fs.updateDoc(novelRef, {
        chapterCount: Math.max(0, (Number(data.chapterCount) || 0) - 1),
        publishedCount: Math.max(
          0,
          (Number(data.publishedCount) || 0) - (chapter.status === "published" ? 1 : 0)
        ),
        wordCount: Math.max(0, (Number(data.wordCount) || 0) - (Number(chapter.wordCount) || 0)),
        updatedAt: Date.now(),
      });
    }
    return true;
  },

  async reorderChapters(novelId, orderedIds) {
    const { db, fs } = await core();
    const chapters = await this.listChapters(novelId);
    if (!Array.isArray(orderedIds) || orderedIds.length !== chapters.length) {
      throw new StorageError("จำนวนลำดับตอนไม่ตรงกับจำนวนตอนจริง", { code: "INVALID_ORDER" });
    }
    const map = new Map(chapters.map((chapter) => [chapter.id, chapter]));
    if (orderedIds.some((id) => !map.has(id))) {
      throw new StorageError("พบตอนที่ไม่รู้จักในลำดับใหม่", { code: "INVALID_ORDER" });
    }
    const batch = fs.writeBatch(db);
    orderedIds.forEach((id, index) => {
      batch.update(fs.doc(db, NOVELS, novelId, CHAPTERS, id), { order: index + 1 });
    });
    await batch.commit();
    await fs.updateDoc(fs.doc(db, NOVELS, novelId), { updatedAt: Date.now() });
    return orderedIds.map((id, index) => ({ ...map.get(id), order: index + 1 }));
  },

  async moveChapter(novelId, chapterId, direction) {
    const chapters = await this.listChapters(novelId);
    const index = chapters.findIndex((chapter) => chapter.id === chapterId);
    if (index === -1) return chapters;
    const target = index + direction;
    if (target < 0 || target >= chapters.length) return chapters;
    const ids = chapters.map((chapter) => chapter.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    return this.reorderChapters(novelId, ids);
  },

  async exportMine(uidValue) {
    if (!uidValue) throw new Error("กรุณาเข้าสู่ระบบก่อนสำรองข้อมูล");
    const novels = await this.listMine(uidValue);
    const result = [];
    for (const novel of novels) {
      const chapters = await this.listChapters(novel.id);
      const withContent = [];
      for (const chapter of chapters) {
        const full = await this.getChapter(novel.id, chapter.id);
        withContent.push({ ...chapter, content: full?.content || "" });
      }
      result.push({ ...novel, chapters: withContent });
    }
    return {
      app: "novel-writer",
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      novels: result,
    };
  },

  async importNovels(payload, { uidValue, authorName = "", authorEmail = "", mode = "merge", onProgress = null } = {}) {
    if (!uidValue) throw new Error("กรุณาเข้าสู่ระบบก่อนนำเข้าข้อมูล");
    const { db, fs } = await core();
    const result = { novels: 0, chapters: 0, skipped: 0 };

    if (mode === "replace") {
      const mine = await this.listMine(uidValue);
      for (const novel of mine) {
        await this.deleteNovel(novel.id);
      }
    }

    for (const rawNovel of Array.isArray(payload?.novels) ? payload.novels : []) {
      if (!rawNovel || typeof rawNovel !== "object") {
        result.skipped += 1;
        continue;
      }
      const chapters = Array.isArray(rawNovel.chapters) ? rawNovel.chapters : [];
      const novelRef = fs.doc(fs.collection(db, NOVELS));
      const now = Date.now();
      const record = normalizeNovel({
        ...rawNovel,
        id: novelRef.id,
        authorId: uidValue,
        authorEmail: authorEmail || rawNovel.authorEmail || "",
        ownerId: uidValue,
        authorName: authorName || rawNovel.authorName || "",
        source: "cloud",
        visibility: rawNovel.visibility === "public" ? "public" : "private",
        chapterCount: chapters.length,
        publishedCount: chapters.filter((chapter) => chapter.status === "published").length,
        wordCount: chapters.reduce((sum, chapter) => sum + (Number(chapter.wordCount) || 0), 0),
        viewCount: 0,
        likeCount: 0,
        commentCount: 0,
        createdAt: now,
        updatedAt: now,
        publishedAt: rawNovel.visibility === "public" ? now : 0,
      });
      await fs.setDoc(novelRef, record);

      for (let index = 0; index < chapters.length; index += 1) {
        const rawChapter = chapters[index];
        if (!rawChapter || typeof rawChapter !== "object") continue;
        const chapterRef = fs.doc(fs.collection(db, NOVELS, novelRef.id, CHAPTERS));
        const content = typeof rawChapter.content === "string" ? rawChapter.content : "";
        const stats = countText(content);
        const chapter = createChapterRecord({
          ...rawChapter,
          id: chapterRef.id,
          novelId: novelRef.id,
          order: index + 1,
          wordCount: stats.words,
          charCount: stats.chars,
        });
        const { novelId: _ignored, ...chapterPayload } = chapter;
        await fs.setDoc(chapterRef, chapterPayload);
        await fs.setDoc(fs.doc(db, NOVELS, novelRef.id, BODIES, chapterRef.id), { text: content });
        result.chapters += 1;
        if (typeof onProgress === "function") onProgress({ novel: result.novels + 1, chapter: index + 1, total: chapters.length });
      }

      result.novels += 1;
    }

    return result;
  },
};
