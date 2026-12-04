/**
 * firestore/engagement-store.js — ถูกใจ / ติดตาม / ยอดเข้าชม บน Firestore
 *
 * หมายเหตุ: ตัวนับ viewCount/likeCount/commentCount ถูกเขียนเป็น "ค่าจริง"
 * (ไม่ใช้ FieldValue.increment) เพราะ Firestore Rules ตรวจค่าที่เปลี่ยนได้ทีละ ±1
 * จาก request.resource.data ได้เท่านั้น
 */

import { getFirebase } from "../../firebase/firebase-client.js";
import { StorageError } from "../../store/storage-adapter.js";

async function core() {
  const fb = await getFirebase();
  return { db: fb.db, fs: fb.firestoreModule };
}

function readCount(snapshot, field) {
  return Math.max(0, Number(snapshot.data()?.[field]) || 0);
}

export const firestoreEngagementStore = {
  async isLiked(uidValue, novelId) {
    if (!uidValue || !novelId) return false;
    const { db, fs } = await core();
    const snapshot = await fs.getDoc(fs.doc(db, "novels", novelId, "likes", uidValue));
    return snapshot.exists();
  },

  async toggleLike(uidValue, novelId) {
    if (!uidValue) throw new Error("กรุณาเข้าสู่ระบบก่อนกดถูกใจ");
    const { db, fs } = await core();
    const novelRef = fs.doc(db, "novels", novelId);
    const likeRef = fs.doc(db, "novels", novelId, "likes", uidValue);

    const [novelSnapshot, likeSnapshot] = await Promise.all([
      fs.getDoc(novelRef),
      fs.getDoc(likeRef),
    ]);
    if (!novelSnapshot.exists()) {
      throw new StorageError("ไม่พบนิยายที่ต้องการกดถูกใจ", { code: "NOT_FOUND" });
    }

    const liked = !likeSnapshot.exists();
    const nextLikeCount = Math.max(0, readCount(novelSnapshot, "likeCount") + (liked ? 1 : -1));

    const batch = fs.writeBatch(db);
    if (liked) batch.set(likeRef, { createdAt: Date.now() });
    else batch.delete(likeRef);
    batch.update(novelRef, { likeCount: nextLikeCount });
    await batch.commit();
    return liked;
  },

  async isBookmarked(uidValue, novelId) {
    if (!uidValue || !novelId) return false;
    const { db, fs } = await core();
    const snapshot = await fs.getDoc(fs.doc(db, "users", uidValue, "bookmarks", novelId));
    return snapshot.exists();
  },

  async listBookmarks(uidValue) {
    if (!uidValue) return [];
    const { db, fs } = await core();
    const snapshot = await fs.getDocs(fs.collection(db, "users", uidValue, "bookmarks"));
    return snapshot.docs
      .map((item) => ({
        novelId: item.id,
        addedAt: Number(item.data()?.addedAt) || 0,
        lastReadChapterId: String(item.data()?.lastReadChapterId || ""),
      }))
      .sort((a, b) => b.addedAt - a.addedAt);
  },

  async toggleBookmark(uidValue, novelId, chapterId = "") {
    if (!uidValue) throw new Error("กรุณาเข้าสู่ระบบก่อนติดตามนิยาย");
    const { db, fs } = await core();
    const ref = fs.doc(db, "users", uidValue, "bookmarks", novelId);
    const snapshot = await fs.getDoc(ref);
    const bookmarked = !snapshot.exists();
    if (bookmarked) {
      await fs.setDoc(ref, { addedAt: Date.now(), lastReadChapterId: chapterId || "" });
    } else {
      await fs.deleteDoc(ref);
    }
    return bookmarked;
  },

  async touchBookmark(uidValue, novelId, chapterId) {
    if (!uidValue || !novelId || !chapterId) return;
    const { db, fs } = await core();
    const ref = fs.doc(db, "users", uidValue, "bookmarks", novelId);
    const snapshot = await fs.getDoc(ref);
    if (!snapshot.exists()) return;
    await fs.updateDoc(ref, { lastReadChapterId: chapterId });
  },

  async recordView(novelId) {
    const { db, fs } = await core();
    const novelRef = fs.doc(db, "novels", novelId);
    const snapshot = await fs.getDoc(novelRef);
    if (!snapshot.exists()) return;
    const nextViewCount = readCount(snapshot, "viewCount") + 1;
    await fs.updateDoc(novelRef, { viewCount: nextViewCount });
  },
};
