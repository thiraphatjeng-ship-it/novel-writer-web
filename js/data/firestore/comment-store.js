/**
 * firestore/comment-store.js — คอมเมนต์บน Firestore
 * เก็บที่ novels/{novelId}/comments/{commentId}
 */

import { getFirebase } from "../../firebase/firebase-client.js";
import { normalizeComment } from "../../store/schema.js";

async function core() {
  const fb = await getFirebase();
  return { db: fb.db, fs: fb.firestoreModule };
}

export const firestoreCommentStore = {
  async list(novelId, chapterKey = "novel", { limit = 30 } = {}) {
    const { db, fs } = await core();
    const query = fs.query(
      fs.collection(db, "novels", novelId, "comments"),
      fs.where("chapterKey", "==", chapterKey),
      fs.orderBy("createdAt", "desc"),
      fs.limit(limit)
    );
    const snapshot = await fs.getDocs(query);
    return snapshot.docs.map((item) =>
      normalizeComment({ ...item.data(), id: item.id, novelId })
    );
  },

  async add(novelId, comment) {
    const { db, fs } = await core();
    const ref = fs.doc(fs.collection(db, "novels", novelId, "comments"));
    const record = normalizeComment({ ...comment, id: ref.id, novelId });
    await fs.setDoc(ref, {
      chapterId: record.chapterId,
      chapterKey: record.chapterKey,
      uid: record.uid,
      authorName: record.authorName,
      text: record.text,
      createdAt: record.createdAt,
    });
    try {
      await fs.updateDoc(fs.doc(db, "novels", novelId), { commentCount: fs.increment(1) });
    } catch (error) {
      console.warn("[Novelist] อัปเดตจำนวนคอมเมนต์ไม่สำเร็จ", error);
    }
    return record;
  },

  async remove(novelId, commentId) {
    const { db, fs } = await core();
    await fs.deleteDoc(fs.doc(db, "novels", novelId, "comments", commentId));
    try {
      await fs.updateDoc(fs.doc(db, "novels", novelId), { commentCount: fs.increment(-1) });
    } catch (error) {
      console.warn("[Novelist] อัปเดตจำนวนคอมเมนต์ไม่สำเร็จ", error);
    }
  },
};
