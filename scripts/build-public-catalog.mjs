#!/usr/bin/env node
/**
 * build-public-catalog.mjs — สร้าง "คลังนิยายสาธารณะ" สำหรับหน้าหลัก
 *
 * อ่านข้อมูลที่แปลงแล้วจาก data/novelist-seed.json (ซึ่งสร้างจาก scripts/build-seed.mjs)
 * แล้วแยกออกเป็น 2 ส่วน เพื่อไม่ให้หน้าหลักต้องดาวน์โหลดเนื้อหาทั้งเรื่อง:
 *
 *   data/novels.json                  → ข้อมูลเรื่อง + สารบัญตอน (ไม่มีเนื้อหา)
 *   data/novel-content/<novelId>.json → เนื้อหาของทุกตอนในเรื่องนั้น
 *
 * วิธีใช้:
 *   node scripts/build-seed.mjs          (ถ้าต้นฉบับเปลี่ยน)
 *   node scripts/build-public-catalog.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

const SEED_FILE = path.join(ROOT, "data", "novelist-seed.json");
const OUTPUT_FILE = path.join(ROOT, "data", "novels.json");
const CONTENT_DIR = path.join(ROOT, "data", "novel-content");

/** ชื่อผู้แต่งที่จะแสดงบนนิยายตัวอย่างทุกเรื่อง (แก้ได้ที่นี่) */
const SAMPLE_AUTHOR = "Novelist Official";

/** แท็กประกอบสำหรับการค้นหา (แยกตาม id ของเรื่อง) */
const TAGS_BY_ID = {
  nvl_seed_main: ["เซียน", "กำลังภายใน", "ผจญภัย", "แฟนตาซีตะวันออก"],
  nvl_seed_world: ["คลังข้อมูล", "โลกนิยาย", "คู่มือนักเขียน"],
};

/** เรื่องที่ต้องการให้ขึ้นแบนเนอร์แนะนำก่อน */
const FEATURED_IDS = ["nvl_seed_main"];

function readSeed() {
  if (!fs.existsSync(SEED_FILE)) {
    console.error(`ไม่พบไฟล์ ${path.relative(ROOT, SEED_FILE)}`);
    console.error("กรุณารัน `node scripts/build-seed.mjs` ก่อน");
    process.exit(1);
  }
  try {
    return JSON.parse(fs.readFileSync(SEED_FILE, "utf8"));
  } catch (error) {
    console.error("อ่านไฟล์ seed ไม่สำเร็จ:", error.message);
    process.exit(1);
  }
}

function chapterMeta(chapter, index) {
  return {
    id: chapter.id || `chp_sample_${index + 1}`,
    title: chapter.title || `ตอนที่ ${index + 1}`,
    order: index + 1,
    status: chapter.status === "published" ? "published" : "draft",
    wordCount: Number(chapter.wordCount) || 0,
    charCount: Number(chapter.charCount) || 0,
    createdAt: Number(chapter.createdAt) || 0,
    updatedAt: Number(chapter.updatedAt) || 0,
  };
}

function main() {
  const seed = readSeed();
  const novels = Array.isArray(seed.novels) ? seed.novels : [];
  if (!novels.length) {
    console.error("ไม่พบนิยายในไฟล์ seed");
    process.exit(1);
  }

  fs.mkdirSync(CONTENT_DIR, { recursive: true });

  const catalog = [];
  let contentFiles = 0;
  let totalChapters = 0;

  for (const novel of novels) {
    if (!novel || typeof novel !== "object" || !novel.id) continue;

    const chapters = Array.isArray(novel.chapters) ? novel.chapters : [];
    const written = chapters.filter((chapter) => typeof chapter.content === "string" && chapter.content.trim());
    const published = chapters.filter((chapter) => chapter.status === "published" && typeof chapter.content === "string" && chapter.content.trim());

    const metas = chapters.map(chapterMeta);
    const contentMap = {};
    for (const chapter of chapters) {
      contentMap[chapter.id] = typeof chapter.content === "string" ? chapter.content : "";
    }

    const contentPayload = { novelId: novel.id, chapters: contentMap };
    fs.writeFileSync(
      path.join(CONTENT_DIR, `${novel.id}.json`),
      JSON.stringify(contentPayload),
      "utf8"
    );
    contentFiles += 1;
    totalChapters += metas.length;

    const updatedAt = Number(novel.updatedAt) || Date.now();
    catalog.push({
      id: novel.id,
      source: "sample",
      ownerId: "sample",
      authorName: SAMPLE_AUTHOR,
      title: novel.title || "ไม่มีชื่อเรื่อง",
      synopsis: novel.synopsis || "",
      genre: novel.genre || "อื่น ๆ",
      tags: TAGS_BY_ID[novel.id] || [],
      cover: typeof novel.cover === "string" ? novel.cover : "",
      coverThumb: typeof novel.cover === "string" ? novel.cover : "",
      status: ["draft", "ongoing", "completed"].includes(novel.status) ? novel.status : "ongoing",
      visibility: "public",
      chapterCount: metas.length,
      publishedCount: published.length,
      wordCount: Number(novel.wordCount) || 0,
      viewCount: 0,
      likeCount: 0,
      commentCount: 0,
      createdAt: Number(novel.createdAt) || updatedAt,
      updatedAt,
      publishedAt: updatedAt,
      featured: FEATURED_IDS.includes(novel.id),
      chapters: metas,
    });

    console.log(
      `  • ${novel.title}\n` +
        `    ${metas.length} ตอน (เผยแพร่ ${published.length}) · ` +
        `${written.length} ตอนมีเนื้อหา · ${(Number(novel.wordCount) || 0).toLocaleString("th-TH")} คำ`
    );
  }

  const payload = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    author: SAMPLE_AUTHOR,
    novels: catalog,
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(payload, null, 2), "utf8");

  const catalogSize = fs.statSync(OUTPUT_FILE).size;
  let contentSize = 0;
  for (const name of fs.readdirSync(CONTENT_DIR)) {
    if (name.endsWith(".json")) contentSize += fs.statSync(path.join(CONTENT_DIR, name)).size;
  }

  console.log("");
  console.log("สร้างคลังนิยายสาธารณะสำเร็จ");
  console.log(`  • ${catalog.length} เรื่อง · ${totalChapters} ตอน`);
  console.log(`  • ${path.relative(ROOT, OUTPUT_FILE)} — ${(catalogSize / 1024).toFixed(1)} KB`);
  console.log(`  • ${path.relative(ROOT, CONTENT_DIR)}/ — ${contentFiles} ไฟล์ · ${(contentSize / 1024).toFixed(1)} KB`);
}

main();
