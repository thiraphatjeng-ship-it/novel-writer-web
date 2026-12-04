/**
 * firestore/comment-store.js — คอมเมนต์บน Firestore
 * เก็บที่ novels/{novelId}/comments/{commentId}
 *
 * ตัวนับ commentCount ถูกเขียนเป็นค่าจริง (ไม่ใช้ FieldValue.increment)
 * เพื่อให้ Firestore Rules ตรวจส่วนต่าง ±1 ได้
 */

import { getFirebase } from "../../firebase/firebase-client.js";
import { normalizeComment } from "../../store/schema.js";

async function core() {
  const fb = await getFirebase();
  return { db: fb.db, fs: fb.firestoreModule };
}

async function adjustCommentCount(novelId, delta) {
  const { db, fs } = await core();
  const novelRef = fs.doc(db, "novels", novelId);
  const snapshot = await fs.getDoc(novelRef);
  if (!snapshot.exists()) return;
  const current = Math.max(0, Number(snapshot.data()?.commentCount) || 0);
  await fs.updateDoc(novelRef, { commentCount: Math.max(0, current + delta) });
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
      await adjustCommentCount(novelId, 1);
    } catch (error) {
      console.warn("[Novelist] อัปเดตจำนวนคอมเมนต์ไม่สำเร็จ", error);
    }
    return record;
  },

  async remove(novelId, commentId) {
    const { db, fs } = await core();
    await fs.deleteDoc(fs.doc(db, "novels", novelId, "comments", commentId));
    try {
      await adjustCommentCount(novelId, -1);
    } catch (error) {
      console.warn("[Novelist] อัปเดตจำนวนคอมเมนต์ไม่สำเร็จ", error);
    }
  },
};
