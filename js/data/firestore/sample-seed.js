/**
 * sample-seed.js — ติดตั้ง/อ้างสิทธิ์ "นิยายตั้งต้น" ให้บัญชีเจ้าของบน Firestore
 *
 * ทำงานเฉพาะเมื่อ:
 *   - เปิดโหมด Firebase
 *   - ผู้ใช้ที่ล็อกอินมีอีเมลตรงกับ SAMPLE_OWNER_EMAIL
 *
 * ขั้นตอน:
 *   1) ถ้ายังไม่มีเอกสาร novels/{id} → คัดลอกเรื่อง + สารบัญ + เนื้อหาจาก data/
 *      โดยใช้ ID เดิม (nvl_seed_main, nvl_seed_world) เพื่อไม่ให้เกิดเรื่องซ้ำ
 *   2) ถ้ามีอยู่แล้วแต่ยังเป็นของ "sample" → เปลี่ยนเจ้าของเป็น UID นี้
 *   3) ถ้ามีเจ้าของคนอื่นอยู่แล้ว → ข้าม ไม่แตะต้องข้อมูลของผู้อื่น
 *   4) ถ้าเคยติดตั้งค้างกลางทาง (seedVersion ยังไม่ถูกบันทึก) →
 *      เติมเฉพาะตอนที่ยังขาด โดยไม่เขียนทับตอนที่เจ้าของแก้ไขแล้ว
 */

import { getFirebase } from "../../firebase/firebase-client.js";
import { sampleSource } from "../sample-source.js";
import { createChapterRecord, normalizeNovel } from "../../store/schema.js";
import { countText } from "../../utils/text-stats.js";

const NOVELS = "novels";
const CHAPTERS = "chapters";
const BODIES = "chapterBodies";
const BATCH_SIZE = 200; // ตอนละ 2 เอกสาร → 400 writes ต่อ batch (ต่ำกว่าเพดาน 500)
const SEED_VERSION = 1;

async function core() {
  const fb = await getFirebase();
  return { db: fb.db, fs: fb.firestoreModule };
}

/**
 * เติมตอนที่ยังไม่มีใน Firestore (idempotent)
 * - ตอนที่มีอยู่แล้วจะไม่ถูกเขียนทับ เพื่อรักษาการแก้ไขของเจ้าของ
 * @returns {Promise<number>} จำนวนตอนที่เพิ่ม
 */
async function seedMissingChapters({ db, fs, novelId }) {
  const [metas, existingSnapshot] = await Promise.all([
    sampleSource.listChapters(novelId),
    fs.getDocs(fs.collection(db, NOVELS, novelId, CHAPTERS)),
  ]);
  const existingIds = new Set(existingSnapshot.docs.map((item) => item.id));

  const payloads = [];
  for (const meta of metas) {
    if (existingIds.has(meta.id)) continue;
    const full = await sampleSource.getChapter(novelId, meta.id);
    const content = full?.content || "";
    const stats = countText(content);
    const chapter = createChapterRecord({
      ...meta,
      id: meta.id,
      novelId,
      wordCount: stats.words,
      charCount: stats.chars,
    });
    const { novelId: _ignored, ...payload } = chapter;
    payloads.push({ meta: payload, text: content });
  }

  for (let index = 0; index < payloads.length; index += BATCH_SIZE) {
    const batch = fs.writeBatch(db);
    for (const item of payloads.slice(index, index + BATCH_SIZE)) {
      batch.set(fs.doc(db, NOVELS, novelId, CHAPTERS, item.meta.id), item.meta);
      batch.set(fs.doc(db, NOVELS, novelId, BODIES, item.meta.id), { text: item.text });
    }
    await batch.commit();
  }

  return payloads.length;
}

/**
 * @param {{ uid: string, email: string, authorName?: string }} owner
 * @returns {Promise<{ changed: number, imported: number, claimed: number, repaired: number, skipped: number, failed: number, error?: Error }>}
 */
export async function claimSampleNovelsForOwner({ uid, email, authorName = "" }) {
  const result = { changed: 0, imported: 0, claimed: 0, repaired: 0, skipped: 0, failed: 0 };
  if (!uid) return result;
  const cleanEmail = String(email || "").trim().toLowerCase();

  const samples = await sampleSource.list();
  const { db, fs } = await core();

  for (const sample of samples) {
    try {
      const novelRef = fs.doc(db, NOVELS, sample.id);
      const snapshot = await fs.getDoc(novelRef);

      if (snapshot.exists()) {
        const data = snapshot.data() || {};
        const currentOwner = String(data.authorId || data.ownerId || "");

        if (currentOwner && currentOwner !== "sample" && currentOwner !== uid) {
          // มีเจ้าของคนอื่นแล้ว — ห้ามยึด
          result.skipped += 1;
          continue;
        }

        let touched = false;

        if (currentOwner !== uid) {
          await fs.updateDoc(novelRef, {
            authorId: uid,
            ownerId: uid,
            authorEmail: cleanEmail,
            updatedAt: Date.now(),
          });
          result.claimed += 1;
          touched = true;
        } else if (!data.authorId) {
          // เอกสารเก่าที่มีเฉพาะ ownerId — เติม authorId ให้ตรงกับ Rules ใหม่
          await fs.updateDoc(novelRef, { authorId: uid, authorEmail: cleanEmail });
          touched = true;
        }

        if (data.seedVersion !== SEED_VERSION) {
          const added = await seedMissingChapters({ db, fs, novelId: sample.id });
          if (added > 0) {
            result.repaired += 1;
            touched = true;
          }
          await fs.updateDoc(novelRef, { seedVersion: SEED_VERSION });
        }

        if (touched) result.changed += 1;
        else result.skipped += 1;
        continue;
      }

      const now = Date.now();
      const record = normalizeNovel({
        ...sample,
        id: sample.id,
        source: "cloud",
        authorId: uid,
        authorEmail: cleanEmail,
        ownerId: uid,
        authorName: authorName || sample.authorName,
        createdAt: sample.createdAt || now,
        updatedAt: now,
      });
      await fs.setDoc(novelRef, record);

      // สร้างตอนให้ครบ แล้วค่อยประทับ seedVersion เพื่อให้ retry ได้ถ้าล้มกลางทาง
      await seedMissingChapters({ db, fs, novelId: sample.id });
      await fs.updateDoc(novelRef, { seedVersion: SEED_VERSION });

      result.imported += 1;
      result.changed += 1;
    } catch (error) {
      // เรื่องหนึ่งล้มเหลวไม่ควรทำให้เรื่องอื่นหยุดติดตั้ง
      result.failed += 1;
      result.error = result.error || error;
      console.warn(`[Novelist] ติดตั้งนิยายตั้งต้น ${sample.id} ไม่สำเร็จ`, error);
    }
  }

  return result;
}
