/**
 * firestore/engagement-store.js — ถูกใจ / ติดตาม / ยอดเข้าชม บน Firestore
 */

import { getFirebase } from "../../firebase/firebase-client.js";

async function core() {
  const fb = await getFirebase();
  return { db: fb.db, fs: fb.firestoreModule };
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
    const likeRef = fs.doc(db, "novels", novelId, "likes", uidValue);
    const snapshot = await fs.getDoc(likeRef);
    const batch = fs.writeBatch(db);
    const liked = !snapshot.exists();
    if (liked) batch.set(likeRef, { createdAt: Date.now() });
    else batch.delete(likeRef);
    batch.update(fs.doc(db, "novels", novelId), { likeCount: fs.increment(liked ? 1 : -1) });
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
    await fs.updateDoc(fs.doc(db, "novels", novelId), { viewCount: fs.increment(1) });
  },
};
