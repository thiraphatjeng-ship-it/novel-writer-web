/**
 * novel-service.js — ชั้นกลางสำหรับเข้าถึงนิยายทุกแหล่งที่มา
 *
 *   sample → ไฟล์สาธารณะใน data/ (อ่านอย่างเดียว)
 *   local  → นิยายที่ผู้ใช้สร้างในเบราว์เซอร์ (Demo)
 *   cloud  → นิยายบน Firestore (โหมด Firebase)
 *
 * ทุก view เรียกผ่านบริการนี้ จึงไม่ต้องรู้ว่าข้อมูลอยู่ที่ไหน
 */

import { repository } from "../store/repository.js";
import { sampleSource } from "../data/sample-source.js";
import { auth } from "../auth/auth-service.js";
import { StorageError } from "../store/storage-adapter.js";
import { toast } from "../components/toast.js";

let cloudStorePromise = null;
let cloudWarningShown = false;

async function cloudStore() {
  if (!cloudStorePromise) {
    cloudStorePromise = import("../data/firestore/novel-store.js").then((module) => module.firestoreNovelStore);
  }
  return cloudStorePromise;
}

/**
 * รายงานปัญหา Firestore ครั้งเดียวต่อการเปิดหน้า
 * เพื่อไม่ให้ผู้ใช้เห็น toast ซ้ำทุกครั้งที่เปลี่ยนหน้า แต่ยังรู้ว่าข้อมูลออนไลน์ใช้ไม่ได้
 */
function warnCloudFailure(message, error) {
  console.warn(message, error);
  if (cloudWarningShown) return;
  cloudWarningShown = true;
  toast(
    "เชื่อมต่อ Firestore ไม่ได้ — เว็บยังอ่านนิยายตัวอย่างได้ แต่การบันทึกออนไลน์จะไม่ทำงาน ตรวจสอบว่าได้สร้างฐานข้อมูลและ Publish Rules แล้ว",
    { type: "warning", duration: 10000 }
  );
}

class NovelService {
  /** เปิดใช้ Firestore เมื่อ Auth ทำงานในโหมด Firebase เท่านั้น */
  get cloudEnabled() {
    return auth.isFirebase;
  }

  /* --------------------------------- อ่าน --------------------------------- */

  async getNovel(novelId) {
    if (!novelId) return null;

    // โหมด Firebase: ให้เวอร์ชันบน Firestore มาก่อนเสมอ
    // เพื่อให้นิยายตั้งต้นที่เจ้าของอ้างสิทธิ์แล้วแก้ไขได้
    // (และตรงกับลำดับความสำคัญของ listHome: cloud > local > sample)
    if (this.cloudEnabled) {
      try {
        const store = await cloudStore();
        const cloud = await store.getNovel(novelId);
        if (cloud) return cloud;
      } catch (error) {
        warnCloudFailure("[Novelist] โหลดนิยายจาก Firestore ไม่สำเร็จ", error);
      }
    }

    const local = repository.getNovel(novelId);
    if (local) return local;

    try {
      const sample = await sampleSource.get(novelId);
      if (sample) return sample;
    } catch (error) {
      console.warn("[Novelist] โหลดนิยายตัวอย่างไม่สำเร็จ", error);
    }

    return null;
  }

  /** รวมนิยายสาธารณะจากทุกแหล่ง (หน้าหลักใช้ชุดนี้) */
  async listHome({ search = "", genre = "all", sort = "updated" } = {}) {
    // ลำดับความสำคัญเมื่อ ID ซ้ำ: cloud > local > sample
    // เพื่อให้เวอร์ชันที่เจ้าของแก้ไขบน Firestore แทนที่ไฟล์ตัวอย่าง
    const unique = new Map();
    const add = (list) => {
      for (const novel of list) {
        if (!novel || !novel.id || unique.has(novel.id)) continue;
        unique.set(novel.id, novel);
      }
    };

    if (this.cloudEnabled) {
      try {
        const store = await cloudStore();
        const cloudNovels = await store.listPublic();
        add(cloudNovels.filter((novel) => novel.visibility === "public"));
      } catch (error) {
        warnCloudFailure("[Novelist] โหลดนิยายสาธารณะจาก Firestore ไม่สำเร็จ", error);
      }
    }

    add(repository.novels.filter((novel) => novel.visibility === "public"));

    try {
      add(await sampleSource.list());
    } catch (error) {
      console.warn("[Novelist] โหลดคลังนิยายตัวอย่างไม่สำเร็จ", error);
    }

    return repository.filterNovels([...unique.values()], { search, genre, sort });
  }

  /** นิยายทั้งหมดที่ผู้ใช้คนนี้เป็นเจ้าของ (local + cloud) */
  async listOwn(uidValue, options = {}) {
    if (!uidValue) return [];
    const list = repository.listOwnNovels(uidValue, options);
    if (this.cloudEnabled) {
      try {
        const store = await cloudStore();
        const cloudNovels = await store.listMine(uidValue);
        list.push(...cloudNovels);
      } catch (error) {
        warnCloudFailure("[Novelist] โหลดนิยายของฉันจาก Firestore ไม่สำเร็จ", error);
      }
    }
    return repository.filterNovels(list, options);
  }

  async listChapters(novel) {
    if (!novel) return [];
    if (novel.source === "sample") return sampleSource.listChapters(novel.id);
    if (novel.source === "cloud") {
      const store = await cloudStore();
      return store.listChapters(novel.id);
    }
    return repository.listChapters(novel.id);
  }

  async getChapter(novel, chapterId) {
    if (!novel || !chapterId) return null;
    if (novel.source === "sample") return sampleSource.getChapter(novel.id, chapterId);
    if (novel.source === "cloud") {
      const store = await cloudStore();
      return store.getChapter(novel.id, chapterId);
    }
    return repository.getChapter(novel.id, chapterId);
  }

  /* -------------------------------- สิทธิ์ -------------------------------- */

  /** UID เจ้าของเรื่อง (รองรับทั้ง authorId ใหม่และ ownerId เดิม) */
  authorIdOf(novel) {
    return String(novel?.authorId || novel?.ownerId || "");
  }

  isOwner(novel) {
    if (!novel || !auth.user) return false;
    if (novel.source === "sample") return false;
    const authorId = this.authorIdOf(novel);
    return Boolean(authorId) && authorId === auth.user.uid;
  }

  /** ตรวจสิทธิ์ก่อนเขียน แล้วโยน error ภาษาไทยที่นำไปแสดงได้ทันที */
  assertOwner(novel) {
    if (!auth.user) {
      throw new StorageError("กรุณาเข้าสู่ระบบก่อนจัดการนิยาย", { code: "AUTH_REQUIRED" });
    }
    if (!this.isOwner(novel)) {
      throw new StorageError("คุณไม่มีสิทธิ์แก้ไขนิยายเรื่องนี้", { code: "FORBIDDEN" });
    }
  }

  /* -------------------------------- เขียน -------------------------------- */

  async createNovel(data = {}) {
    if (!auth.user) throw new StorageError("กรุณาเข้าสู่ระบบก่อนสร้างนิยาย", { code: "AUTH_REQUIRED" });
    const payload = {
      ...data,
      authorId: auth.user.uid,
      authorEmail: auth.user.email || "",
      ownerId: auth.user.uid,
      authorName: data.authorName || auth.displayName,
    };
    if (this.cloudEnabled) {
      const store = await cloudStore();
      return store.createNovel(payload);
    }
    return repository.createNovel(payload);
  }

  async updateNovel(novel, patch = {}) {
    this.assertOwner(novel);
    if (novel.source === "cloud") {
      const store = await cloudStore();
      return store.updateNovel(novel.id, patch);
    }
    return repository.updateNovel(novel.id, patch);
  }

  async deleteNovel(novel) {
    this.assertOwner(novel);
    if (novel.source === "cloud") {
      const store = await cloudStore();
      return store.deleteNovel(novel.id);
    }
    return repository.deleteNovel(novel.id);
  }

  async createChapter(novel, data = {}) {
    this.assertOwner(novel);
    if (novel.source === "cloud") {
      const store = await cloudStore();
      return store.createChapter(novel.id, data);
    }
    return repository.createChapter(novel.id, data);
  }

  async updateChapter(novel, chapterId, patch = {}) {
    this.assertOwner(novel);
    if (novel.source === "cloud") {
      const store = await cloudStore();
      return store.updateChapter(novel.id, chapterId, patch);
    }
    return repository.updateChapter(novel.id, chapterId, patch);
  }

  async saveChapterContent(novel, chapterId, content) {
    return this.updateChapter(novel, chapterId, { content });
  }

  async deleteChapter(novel, chapterId) {
    this.assertOwner(novel);
    if (novel.source === "cloud") {
      const store = await cloudStore();
      return store.deleteChapter(novel.id, chapterId);
    }
    return repository.deleteChapter(novel.id, chapterId);
  }

  async moveChapter(novel, chapterId, direction) {
    this.assertOwner(novel);
    if (novel.source === "cloud") {
      const store = await cloudStore();
      return store.moveChapter(novel.id, chapterId, direction);
    }
    return repository.moveChapter(novel.id, chapterId, direction);
  }

  async reorderChapters(novel, orderedIds) {
    this.assertOwner(novel);
    if (novel.source === "cloud") {
      const store = await cloudStore();
      return store.reorderChapters(novel.id, orderedIds);
    }
    return repository.reorderChapters(novel.id, orderedIds);
  }

  /** สถิติรวมของนิยายที่ผู้ใช้เป็นเจ้าของ */
  async getOwnStats(uidValue) {
    const novels = await this.listOwn(uidValue);
    return {
      novels: novels.length,
      chapters: novels.reduce((sum, novel) => sum + (Number(novel.chapterCount) || 0), 0),
      words: novels.reduce((sum, novel) => sum + (Number(novel.wordCount) || 0), 0),
      published: novels.filter((novel) => novel.visibility === "public").length,
    };
  }

  /** ใช้กับหน้าสำรองข้อมูล: ต้องมีข้อมูลเนื้อหาครบ */
  async exportOwn(uidValue) {
    if (!uidValue) throw new StorageError("กรุณาเข้าสู่ระบบก่อนสำรองข้อมูล", { code: "AUTH_REQUIRED" });
    if (this.cloudEnabled) {
      const store = await cloudStore();
      return store.exportMine(uidValue);
    }
    return repository.exportPayload({ ownerId: uidValue });
  }

  async importNovels(payload, { mode = "merge", onProgress = null } = {}) {
    if (!auth.user) throw new StorageError("กรุณาเข้าสู่ระบบก่อนนำเข้าข้อมูล", { code: "AUTH_REQUIRED" });
    if (this.cloudEnabled) {
      const store = await cloudStore();
      return store.importNovels(payload, {
        uidValue: auth.user.uid,
        authorName: auth.displayName,
        authorEmail: auth.user.email || "",
        mode,
        onProgress,
      });
    }
    return repository.importPayload(payload, {
      mode,
      ownerId: auth.user.uid,
      authorName: auth.displayName,
      authorEmail: auth.user.email || "",
    });
  }

  /**
   * ติดตั้ง/อ้างสิทธิ์ "นิยายตั้งต้น" ให้บัญชีเจ้าของ (SAMPLE_OWNER_EMAIL)
   * ทำงานครั้งแรกที่เจ้าของล็อกอินในโหมด Firebase เท่านั้น
   * - ถ้ายังไม่มีเอกสารบน Firestore จะคัดลอกเรื่อง + ทุกตอน + เนื้อหาขึ้นไป
   * - ถ้ามีอยู่แล้วแต่ยังเป็น authorId "sample" จะเปลี่ยนเจ้าของเป็น UID นี้
   * - ถ้ามีเจ้าของคนอื่นอยู่แล้วจะไม่แตะต้อง
   */
  async ensureSampleOwnership() {
    if (!this.cloudEnabled || !auth.user || !auth.isSeedOwner) {
      return { changed: 0, skipped: true };
    }
    try {
      const { claimSampleNovelsForOwner } = await import("../data/firestore/sample-seed.js");
      const result = await claimSampleNovelsForOwner({
        uid: auth.user.uid,
        email: auth.user.email || "",
        authorName: auth.displayName,
      });
      return result;
    } catch (error) {
      console.warn("[Novelist] ติดตั้งนิยายตั้งต้นเข้าบัญชีไม่สำเร็จ", error);
      return { changed: 0, skipped: true, error };
    }
  }
}

export const novelService = new NovelService();
export default novelService;
