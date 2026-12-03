/**
 * engagement-service.js — ถูกใจ / ติดตาม / ยอดเข้าชม / คอมเมนต์
 *
 * นิยาย cloud ใช้ Firestore ส่วนนิยายตัวอย่างและนิยายในเครื่องใช้ localStorage
 * แม้เปิดโหมด Firebase ก็ยังกดถูกใจนิยายตัวอย่างได้ (เก็บในเบราว์เซอร์ของผู้ใช้)
 */

import { LocalEngagementStore } from "../data/local-engagement-store.js";
import { LocalCommentStore } from "../data/local-comment-store.js";
import { auth } from "../auth/auth-service.js";
import { novelService } from "./novel-service.js";

const localEngagement = new LocalEngagementStore();
const localComments = new LocalCommentStore();
const viewedThisSession = new Set();

let firestoreEngagementPromise = null;
let firestoreCommentsPromise = null;

async function cloudEngagement() {
  if (!firestoreEngagementPromise) {
    firestoreEngagementPromise = import("../data/firestore/engagement-store.js").then(
      (module) => module.firestoreEngagementStore
    );
  }
  return firestoreEngagementPromise;
}

async function cloudComments() {
  if (!firestoreCommentsPromise) {
    firestoreCommentsPromise = import("../data/firestore/comment-store.js").then(
      (module) => module.firestoreCommentStore
    );
  }
  return firestoreCommentsPromise;
}

function requireUser(message) {
  if (!auth.user) throw new Error(message);
  return auth.user;
}

export const engagement = {
  /* --------------------------------- ถูกใจ --------------------------------- */

  async isLiked(novel) {
    if (!novel || !auth.user) return false;
    if (novel.source === "cloud") {
      try {
        return await (await cloudEngagement()).isLiked(auth.user.uid, novel.id);
      } catch (error) {
        console.warn("[Novelist] ตรวจสอบถูกใจไม่สำเร็จ", error);
        return false;
      }
    }
    return localEngagement.isLiked(auth.user.uid, novel.id);
  },

  async likeCount(novel) {
    if (!novel) return 0;
    if (novel.source === "cloud") return Number(novel.likeCount) || 0;
    const base = Number(novel.likeCount) || 0;
    const local = await localEngagement.countLikes(novel.id);
    return base + local;
  },

  async toggleLike(novel) {
    const user = requireUser("กรุณาเข้าสู่ระบบก่อนกดถูกใจ");
    if (novel.source === "cloud") {
      try {
        const liked = await (await cloudEngagement()).toggleLike(user.uid, novel.id);
        const base = Number(novel.likeCount) || 0;
        novel.likeCount = Math.max(0, base + (liked ? 1 : -1));
        return { liked, count: novel.likeCount };
      } catch (error) {
        console.error("[Novelist] กดถูกใจไม่สำเร็จ", error);
        throw new Error("กดถูกใจไม่สำเร็จ กรุณาลองใหม่");
      }
    }
    const liked = await localEngagement.toggleLike(user.uid, novel.id);
    const count = await this.likeCount(novel);
    return { liked, count };
  },

  /* -------------------------------- ติดตาม -------------------------------- */

  async isBookmarked(novel) {
    if (!novel || !auth.user) return false;
    if (novel.source === "cloud") {
      try {
        return await (await cloudEngagement()).isBookmarked(auth.user.uid, novel.id);
      } catch (error) {
        console.warn("[Novelist] ตรวจสอบรายการติดตามไม่สำเร็จ", error);
        return false;
      }
    }
    return localEngagement.isBookmarked(auth.user.uid, novel.id);
  },

  async toggleBookmark(novel, chapterId = "") {
    const user = requireUser("กรุณาเข้าสู่ระบบก่อนติดตามนิยาย");
    if (novel.source === "cloud") {
      try {
        return await (await cloudEngagement()).toggleBookmark(user.uid, novel.id, chapterId);
      } catch (error) {
        console.error("[Novelist] ติดตามนิยายไม่สำเร็จ", error);
        throw new Error("ติดตามนิยายไม่สำเร็จ กรุณาลองใหม่");
      }
    }
    return localEngagement.toggleBookmark(user.uid, novel.id, chapterId);
  },

  async touchBookmark(novel, chapterId) {
    if (!novel || !auth.user || !chapterId) return;
    try {
      if (novel.source === "cloud") {
        await (await cloudEngagement()).touchBookmark(auth.user.uid, novel.id, chapterId);
      } else {
        await localEngagement.touchBookmark(auth.user.uid, novel.id, chapterId);
      }
    } catch (error) {
      console.warn("[Novelist] อัปเดตตำแหน่งอ่านล่าสุดในรายการติดตามไม่สำเร็จ", error);
    }
  },

  async listBookmarks(uidValue) {
    if (!uidValue) return [];
    const result = new Map();
    for (const entry of await localEngagement.listBookmarks(uidValue)) {
      result.set(entry.novelId, entry);
    }
    if (auth.isFirebase) {
      try {
        for (const entry of await (await cloudEngagement()).listBookmarks(uidValue)) {
          const existing = result.get(entry.novelId);
          if (!existing || entry.addedAt > existing.addedAt) result.set(entry.novelId, entry);
        }
      } catch (error) {
        console.warn("[Novelist] โหลดรายการติดตามจาก Firestore ไม่สำเร็จ", error);
      }
    }
    return [...result.values()].sort((a, b) => b.addedAt - a.addedAt);
  },

  /* ------------------------------ ยอดเข้าชม ------------------------------ */

  async recordView(novel) {
    if (!novel) return;
    if (novel.source === "cloud") {
      // ระยะแรกนับเฉพาะสมาชิกที่ล็อกอิน (Guest view จะย้ายไป Cloud Function ภายหลัง)
      if (!auth.user) return;
      try {
        await (await cloudEngagement()).recordView(novel.id);
        novel.viewCount = (Number(novel.viewCount) || 0) + 1;
      } catch (error) {
        console.warn("[Novelist] บันทึกยอดเข้าชมไม่สำเร็จ", error);
      }
      return;
    }

    const key = `${novel.source}:${novel.id}`;
    if (viewedThisSession.has(key)) return;
    viewedThisSession.add(key);
    try {
      await localEngagement.incrementView(novel.id);
    } catch (error) {
      console.warn("[Novelist] บันทึกยอดเข้าชมไม่สำเร็จ", error);
    }
  },

  async viewCount(novel) {
    if (!novel) return 0;
    if (novel.source === "cloud") return Number(novel.viewCount) || 0;
    const base = Number(novel.viewCount) || 0;
    const delta = await localEngagement.getViewDelta(novel.id);
    return base + delta;
  },

  /* -------------------------------- คอมเมนต์ ------------------------------- */

  async listComments(novel, chapterKey = "") {
    if (!novel) return [];
    const key = chapterKey || "novel";
    if (novel.source === "cloud") {
      try {
        return await (await cloudComments()).list(novel.id, key);
      } catch (error) {
        console.warn("[Novelist] โหลดคอมเมนต์จาก Firestore ไม่สำเร็จ", error);
        return [];
      }
    }
    return localComments.list(novel.id, key);
  },

  async addComment(novel, { chapterId = "", text = "" } = {}) {
    const user = requireUser("กรุณาเข้าสู่ระบบก่อนแสดงความคิดเห็น");
    const clean = String(text || "").trim();
    if (!clean) throw new Error("กรุณาพิมพ์ข้อความก่อนส่ง");
    if (clean.length > 1000) throw new Error("ความคิดเห็นยาวเกิน 1,000 ตัวอักษร");

    const payload = {
      novelId: novel.id,
      chapterId: chapterId || "",
      chapterKey: chapterId || "novel",
      uid: user.uid,
      authorName: user.penName || "นักอ่าน",
      text: clean,
    };

    if (novel.source === "cloud") {
      try {
        const comment = await (await cloudComments()).add(novel.id, payload);
        novel.commentCount = (Number(novel.commentCount) || 0) + 1;
        return comment;
      } catch (error) {
        console.error("[Novelist] ส่งคอมเมนต์ไม่สำเร็จ", error);
        throw new Error("ส่งความคิดเห็นไม่สำเร็จ กรุณาลองใหม่");
      }
    }

    const comment = await localComments.add(payload);
    novel.commentCount = (Number(novel.commentCount) || 0) + 1;
    return comment;
  },

  async deleteComment(novel, comment) {
    const user = requireUser("กรุณาเข้าสู่ระบบก่อนลบความคิดเห็น");
    const canDelete = comment.uid === user.uid || novelService.isOwner(novel);
    if (!canDelete) throw new Error("คุณไม่มีสิทธิ์ลบความคิดเห็นนี้");

    if (novel.source === "cloud") {
      try {
        await (await cloudComments()).remove(novel.id, comment.id);
        novel.commentCount = Math.max(0, (Number(novel.commentCount) || 0) - 1);
        return;
      } catch (error) {
        console.error("[Novelist] ลบคอมเมนต์ไม่สำเร็จ", error);
        throw new Error("ลบความคิดเห็นไม่สำเร็จ กรุณาลองใหม่");
      }
    }

    await localComments.remove(novel.id, comment.id);
    novel.commentCount = Math.max(0, (Number(novel.commentCount) || 0) - 1);
  },

  async commentCount(novel, chapterKey = "") {
    return (await this.listComments(novel, chapterKey)).length;
  },
};

export default engagement;
