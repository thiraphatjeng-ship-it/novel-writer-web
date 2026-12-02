#!/usr/bin/env node
/**
 * build-seed.mjs — แปลงไฟล์ Markdown ที่ export จาก Notion ให้เป็น JSON
 * ที่เว็บ Novelist นำเข้าได้ทันที (โครงสร้างเดียวกับไฟล์สำรองข้อมูล)
 *
 * วิธีใช้:
 *   node scripts/build-seed.mjs
 *
 * ผลลัพธ์:
 *   data/novelist-seed.json
 *
 * หมายเหตุ: ไฟล์ JSON ที่ได้เป็นไฟล์ที่ "สร้างขึ้นอัตโนมัติ" ไม่ควรแก้ด้วยมือ
 * หากต้นฉบับใน notion_export/ เปลี่ยน ให้รันสคริปต์นี้ใหม่
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { countText } from "../js/utils/text-stats.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

/** โฟลเดอร์ต้นฉบับ (รับ path จาก argument แรกได้ ถ้าต้องการชี้ที่อื่น) */
const SOURCE_DIR = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(ROOT, "notion_export");

const OUTPUT_FILE = path.join(ROOT, "data", "novelist-seed.json");

/** เวลาอ้างอิงคงที่ เพื่อให้ไฟล์ JSON มีค่าเหมือนเดิมทุกครั้งที่ build */
const SEED_TIME = Date.parse("2026-12-02T09:00:00+07:00");

/* -------------------------------------------------------------------------- */
/*                             จัดการ Markdown                                 */
/* -------------------------------------------------------------------------- */

/**
 * แปลง Markdown แบบ Notion ให้เป็นข้อความล้วนที่หน้า Reader แสดงได้สวย
 * (เว็บเก็บเนื้อหาเป็น plain text ไม่ได้ render Markdown)
 */
export function markdownToPlain(markdown) {
  const lines = String(markdown || "")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n");

  const output = [];
  let titleDropped = false;
  let atStart = true;

  const pushBlank = () => {
    if (output.length && output[output.length - 1] !== "") output.push("");
  };

  for (const rawLine of lines) {
    const raw = rawLine.replace(/\s+$/, "");
    const trimmed = raw.trim();

    if (!trimmed) {
      pushBlank();
      continue;
    }

    // หัวข้อ (#, ##, ### …)
    const heading = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const text = stripInline(heading[2]);

      // บรรทัดแรกของไฟล์คือชื่อตอน — เก็บแยกไว้ใน metadata แล้ว
      if (!titleDropped) {
        titleDropped = true;
        continue;
      }

      // บางตอนมีหัวข้อซ้ำชื่อตอนอีกครั้ง (## ตอนที่ 1 …) — ตัดทิ้ง
      if (/^ตอนที่\s*\d/.test(text)) continue;

      if (text) {
        output.push(text);
        pushBlank();
      }
      continue;
    }

    // เส้นคั่นฉาก
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      pushBlank();
      continue;
    }

    // กล่อง quote / callout ของ Notion
    if (trimmed.startsWith(">")) {
      let content = trimmed.replace(/^>\s?/, "").replace(/^>\s?/, "");
      const text = stripInline(content);
      if (text) {
        output.push(text);
        pushBlank();
      } else {
        pushBlank();
      }
      atStart = false;
      continue;
    }

    // รายการแบบจุด
    const bullet = raw.match(/^(\s*)[-*+]\s+(.*)$/);
    if (bullet) {
      const indent = bullet[1].replace(/\t/g, "  ");
      let text = bullet[2];
      let marker = "•";
      const checkbox = text.match(/^\[([ xX])\]\s+(.*)$/);
      if (checkbox) {
        marker = checkbox[1].toLowerCase() === "x" ? "☑" : "☐";
        text = checkbox[2];
      }
      const clean = stripInline(text);
      if (clean) output.push(`${indent}${marker} ${clean}`);
      atStart = false;
      continue;
    }

    // รายการแบบตัวเลข
    const numbered = raw.match(/^(\s*)(\d+[.)])\s+(.*)$/);
    if (numbered) {
      const clean = stripInline(numbered[3]);
      if (clean) output.push(`${numbered[1]}${numbered[2]} ${clean}`);
      atStart = false;
      continue;
    }

    // ตารางแบบ Markdown — เก็บเป็นข้อความบรรทัดเดียว
    if (trimmed.startsWith("|")) {
      const cells = trimmed
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((cell) => stripInline(cell))
        .filter((cell) => cell && !/^:?-{2,}:?$/.test(cell));
      if (cells.length) output.push(cells.join(" · "));
      atStart = false;
      continue;
    }

    const clean = stripInline(trimmed);
    if (!clean) continue;

    // บางตอนขึ้นต้นด้วยชื่อตอนซ้ำอีกรอบ (ตัวหนา) — ตัดทิ้งเช่นกัน
    if (atStart && /^ตอนที่\s*\d/.test(clean)) {
      atStart = false;
      continue;
    }

    output.push(clean);
    atStart = false;
  }

  return output
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** ล้าง syntax Markdown ภายในบรรทัด (bold, italic, link, image, code) */
function stripInline(value) {
  let text = String(value || "");

  // รูปภาพ — ตัดทิ้งเพราะเว็บไม่มีระบบแสดงรูปในเนื้อหา
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, "");
  // ลิงก์ — เก็บเฉพาะข้อความ
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  // แท็ก HTML
  text = text.replace(/<br\s*\/?>/gi, " ");
  text = text.replace(/<!--[\s\S]*?-->/g, "");
  text = text.replace(/<\/?[a-z][^>]*>/gi, "");
  // โค้ดในบรรทัด
  text = text.replace(/`([^`]+)`/g, "$1");
  // ตัวหนา / เอียง (ทำ *** ก่อน ** ก่อน *)
  text = text.replace(/\*\*\*([^*]+)\*\*\*/g, "$1");
  text = text.replace(/\*\*([^*]+)\*\*/g, "$1");
  text = text.replace(/__([^_]+)__/g, "$1");
  text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1$2");
  text = text.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?]|$)/g, "$1$2");
  // อักขระ escape ของ Markdown
  text = text.replace(/\\([\\`*_{}[\]()#+\-.!>])/g, "$1");
  // ช่องว่างพิเศษ
  text = text.replace(/\u00a0/g, " ").replace(/[ \t]{2,}/g, " ");
  return text.trim();
}

/* -------------------------------------------------------------------------- */
/*                            อ่านข้อมูลต้นฉบับ                                */
/* -------------------------------------------------------------------------- */

function listMarkdown(dir) {
  const result = [];
  if (!fs.existsSync(dir)) return result;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...listMarkdown(full));
    else if (entry.name.toLowerCase().endsWith(".md")) result.push(full);
  }
  return result;
}

/** ไฟล์ที่มีแต่หัวข้อ + ลิงก์ (สารบัญของ Notion) ไม่มีเนื้อหาจริง */
function isLinkIndex(markdown) {
  const lines = String(markdown)
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !/^#{1,6}\s/.test(line));

  if (!lines.length) return true;

  const linkLine = /^[-*]?\s*(\[[^\]]+\]\([^)]*\)|!\[[^\]]*\]\([^)]*\))$/;
  return lines.every((line) => linkLine.test(line));
}

function baseName(filePath) {
  return path
    .basename(filePath)
    .replace(/\.[^.]+$/, "")
    .replace(/\s+[0-9a-f]{32}$/i, "")
    .trim();
}

/** อ่านหัวข้อแรก (# …) ของไฟล์ */
function firstHeading(markdown) {
  const line = String(markdown)
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .find((item) => /^#\s+/.test(item.trim()));
  if (!line) return "";
  return line
    .trim()
    .replace(/^#\s+/, "")
    .replace(/\s+/g, " ")
    .replace(/\s*:\s*/g, " : ")
    .trim();
}

/** แปลงไฟล์ตอนหนึ่งไฟล์เป็น record ของ chapter */
function readChapter(filePath, index) {
  const markdown = fs.readFileSync(filePath, "utf8");
  const heading = firstHeading(markdown) || baseName(filePath);
  const match = heading.match(/^ตอนที่\s*(\d+)(?:\s*\/\s*(\d+))?/);

  let number = match ? Number(match[1]) : null;
  let part = match && match[2] ? Number(match[2]) : 0;
  if (!Number.isFinite(number)) {
    // กันพลาด: ดึงเลขตอนจากชื่อไฟล์
    const fallback = baseName(filePath).match(/^ตอนที่\s+(\d+)(?:\s+(\d+))?/);
    number = fallback ? Number(fallback[1]) : index + 1;
    part = fallback && fallback[2] ? Number(fallback[2]) : 0;
  }

  let name = heading
    .replace(/^ตอนที่\s*\d+(?:\s*\/\s*\d+)?\s*[:\-–—]?\s*/, "")
    .trim();

  if (!name) name = `ตอนที่ ${number}`;

  const content = markdownToPlain(markdown);
  const stats = countText(content);

  return {
    number,
    part,
    name,
    title: name,
    content,
    wordCount: stats.words,
    charCount: stats.chars,
    status: content ? "published" : "draft",
  };
}

/* -------------------------------------------------------------------------- */
/*                                  ปก SVG                                    */
/* -------------------------------------------------------------------------- */

function makeCover({ line1, line2, tag, accent = "#e8c97a", moon = "#f3e6b8" }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 960" width="640" height="960">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0b1020"/>
      <stop offset="0.55" stop-color="#141c33"/>
      <stop offset="1" stop-color="#080b14"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${moon}" stop-opacity="0.55"/>
      <stop offset="1" stop-color="${moon}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="640" height="960" fill="url(#bg)"/>
  <circle cx="320" cy="286" r="210" fill="url(#glow)"/>
  <circle cx="320" cy="286" r="118" fill="${moon}" opacity="0.16"/>
  <circle cx="320" cy="286" r="118" fill="none" stroke="${accent}" stroke-opacity="0.35"/>
  <path d="M0 724 L118 648 L224 704 L334 604 L452 694 L562 626 L640 684 L640 960 L0 960 Z" fill="#0a0f1c" opacity="0.9"/>
  <path d="M0 796 L142 726 L262 776 L382 696 L502 764 L640 704 L640 960 L0 960 Z" fill="#060912"/>
  <rect x="30" y="30" width="580" height="900" rx="8" fill="none" stroke="${accent}" stroke-opacity="0.5" stroke-width="2"/>
  <rect x="42" y="42" width="556" height="876" rx="6" fill="none" stroke="${accent}" stroke-opacity="0.16" stroke-width="1"/>
  <text x="320" y="452" text-anchor="middle" fill="${accent}" font-size="28" letter-spacing="5" font-family="'IBM Plex Sans Thai','Sarabun',sans-serif">${line1}</text>
  <text x="320" y="546" text-anchor="middle" fill="#f6ecd2" font-size="56" font-weight="600" font-family="'Noto Serif Thai','Sarabun',serif">${line2}</text>
  <line x1="212" y1="610" x2="428" y2="610" stroke="${accent}" stroke-opacity="0.45" stroke-width="1.5"/>
  <text x="320" y="654" text-anchor="middle" fill="#9fb0cf" font-size="18" letter-spacing="4" font-family="'IBM Plex Sans Thai','Sarabun',sans-serif">${tag}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/* -------------------------------------------------------------------------- */
/*                               ประกอบข้อมูล                                  */
/* -------------------------------------------------------------------------- */

function chapterRecord({ id, title, order, status, content, wordCount, charCount }) {
  return {
    id,
    title,
    order,
    status,
    wordCount,
    charCount,
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
    content,
  };
}

function novelRecord({ id, title, synopsis, genre, status, cover, chapters }) {
  const words = chapters.reduce((sum, chapter) => sum + chapter.wordCount, 0);
  return {
    id,
    title,
    synopsis,
    genre,
    cover,
    status,
    chapterCount: chapters.length,
    publishedCount: chapters.filter((chapter) => chapter.status === "published").length,
    wordCount: words,
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
    chapters,
  };
}

function buildMainNovel(novelDir) {
  const storyDir = path.join(novelDir, "เนื้อเรื่อง");
  const files = listMarkdown(storyDir).filter((file) => /^ตอนที่/.test(baseName(file)));

  if (!files.length) throw new Error(`ไม่พบไฟล์ตอนใน ${storyDir}`);

  const raw = files.map((file, index) => readChapter(file, index));

  // นับจำนวนภาคของตอนที่ถูกแบ่งเป็นหลายไฟล์ (เช่น 21/1, 21/2)
  const partTotals = new Map();
  for (const chapter of raw) {
    const total = Math.max(partTotals.get(chapter.number) || 0, chapter.part || 0);
    partTotals.set(chapter.number, total);
  }

  raw.sort((a, b) => a.number - b.number || (a.part || 0) - (b.part || 0));

  const chapters = raw.map((chapter, index) => {
    const totalParts = partTotals.get(chapter.number) || 0;
    const title =
      totalParts > 1 && chapter.part
        ? `${chapter.name} (ภาค ${chapter.part})`
        : chapter.name;

    return chapterRecord({
      id: `chp_seed_main_${String(index + 1).padStart(3, "0")}`,
      title,
      order: index + 1,
      status: chapter.status,
      content: chapter.content,
      wordCount: chapter.wordCount,
      charCount: chapter.charCount,
    });
  });

  return novelRecord({
    id: "nvl_seed_main",
    title: "คัมภีร์วิถีเซียน : ตำนานหลัวหมิง",
    synopsis:
      "หลัวหมิง เด็กหนุ่มผู้มีดวงตาสีม่วงจากหมู่บ้านชิงซาน ต้องก้าวเข้าสู่โลกของผู้บำเพ็ญเซียน " +
      "หลังจากพบผู้บาดเจ็บลึกลับจากฟากฟ้า การเดินทางของเขานำไปสู่สำนักใหญ่ เคล็ดวิชาโบราณ " +
      "ศัตรูที่แข็งแกร่งขึ้นทุกก้าว และคำสัญญาที่ต้องรักษาไว้จนถึงปลายทางแห่งวิถีเซียน",
    genre: "แฟนตาซี",
    status: "ongoing",
    cover: makeCover({
      line1: "คัมภีร์วิถีเซียน",
      line2: "ตำนานหลัวหมิง",
      tag: "NOVELIST · SEED EDITION",
    }),
    chapters,
  });
}

/** ลำดับการแสดงของคลังข้อมูล (ชื่อไฟล์ไม่มี hash) */
const LORE_ORDER = [
  "ข้อมูล หลัวหมิง",
  "ข้อมูลระดับพลังผู้บำเพ็ญ",
  "ช่วงอายุที่กำหนดไว้คร่าวๆ (อายุและตบะ)",
  "ข้อมูล หมู่บ้านชิงซาน",
  "ข้อมูล สำนักในแค้นตงอวี่",
  "สำนัก ไท่ชิง",
  "สำนักชิงอวิ๋น",
  "สำนักจิ่วฮวา",
  "สำนักชิวสุ่ย",
  "สำนัก เสวียนซือ",
  "รายชื่อตัวละครที่เคยเอ่ยถึงในตอนนี้",
  "ข้อมูลตระกูลหลัวในอนาคต",
  "ข้อมูล สัตว์อสูร",
  "แผนที่โลกในเรื่องนี้ช่วงต้นเรื่อง",
  "แคว้นที่อาจจะขยายในอนาคต",
  "ใช้ในการเขียน ตอนต่อๆไป",
  "คีย์ ถามคำถามเพื่อวางโครงในเนื้อเรื่อง",
  "เคล็ดวิชากระบี่สังหารเทพ",
  "เคล็ดวิชาคัมภีร์กระบี่หลอมทองชาด",
  "เคล็ดวิชาท่องนภาซ่อนลักษณ์",
  "กลไกหุ่นเชิด",
  "รวมค่ายกล",
  "กระบี่เสินหั่วเจี้ยน",
  "ร่มดารากลืนนภา",
  "วิชาซ่อนกลิ่นอายเหมันต์",
  "มดทมิฬเพลิงทองคำเหลว",
  "กระจกเมฆาพิทักษ์ (พังไปแล้วในตอนที่สู้กับมารระดับแตกหน่อ)",
  "กระบี่ธาตุทอง ของวิเศษระดับ สร้างรากฐาน",
  "ของที่ผู้อาวุโสเว่ยให้",
  "หินวิญญาณ",
  "โอสถฟื้นฟู และ ยารักษาแผล",
  "รูปของหลัวหมิง ในแต่ละช่วง",
];

function buildLoreNovel(novelDir) {
  const storyDir = path.join(novelDir, "เนื้อเรื่อง");
  const files = listMarkdown(novelDir).filter((file) => !file.startsWith(storyDir));

  const docs = [];
  for (const file of files) {
    const name = baseName(file);
    const markdown = fs.readFileSync(file, "utf8");
    // ข้ามไฟล์ที่เป็นเพียงสารบัญลิงก์ (ไม่มีเนื้อหาจริง)
    if (isLinkIndex(markdown)) continue;
    const content = markdownToPlain(markdown);
    if (content.length < 20) continue;
    docs.push({ name, content });
  }

  const rank = (name) => {
    const index = LORE_ORDER.indexOf(name);
    return index === -1 ? LORE_ORDER.length : index;
  };
  docs.sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, "th"));

  const chapters = docs.map((doc, index) => {
    const stats = countText(doc.content);
    return chapterRecord({
      id: `chp_seed_world_${String(index + 1).padStart(2, "0")}`,
      title: doc.name,
      order: index + 1,
      status: "published",
      content: doc.content,
      wordCount: stats.words,
      charCount: stats.chars,
    });
  });

  return novelRecord({
    id: "nvl_seed_world",
    title: "คัมภีร์วิถีเซียน · คลังข้อมูลประกอบ",
    synopsis:
      "รวมข้อมูลประกอบการเขียนจาก Notion: ตัวละคร ระดับพลัง สำนักทั้งแปด เคล็ดวิชา " +
      "ของวิเศษ สัตว์อสูร แผนที่โลก และไทม์ไลน์ของหลัวหมิง — ใช้เป็นคลังอ้างอิงเวลาต้องการ " +
      "คงความสม่ำเสมอของโลกในเรื่อง",
    genre: "อื่น ๆ",
    status: "completed",
    cover: makeCover({
      line1: "คัมภีร์วิถีเซียน",
      line2: "คลังข้อมูลประกอบ",
      tag: "WORLD BIBLE · NOTION EXPORT",
      accent: "#8fd6c4",
      moon: "#bfe9dd",
    }),
    chapters,
  });
}

/* -------------------------------------------------------------------------- */
/*                                  main                                      */
/* -------------------------------------------------------------------------- */

function main() {
  if (!fs.existsSync(SOURCE_DIR)) {
    console.error(`ไม่พบโฟลเดอร์ต้นฉบับ: ${SOURCE_DIR}`);
    process.exit(1);
  }

  const novelDirEntry = fs
    .readdirSync(SOURCE_DIR, { withFileTypes: true })
    .find((entry) => entry.isDirectory());

  if (!novelDirEntry) {
    console.error(`ไม่พบโฟลเดอร์นิยายภายใน ${SOURCE_DIR}`);
    process.exit(1);
  }

  const novelDir = path.join(SOURCE_DIR, novelDirEntry.name);

  console.log(`อ่านต้นฉบับจาก: ${novelDir}`);
  const mainNovel = buildMainNovel(novelDir);
  const loreNovel = buildLoreNovel(novelDir);

  const payload = {
    app: "novel-writer",
    schemaVersion: 1,
    exportedAt: new Date(SEED_TIME).toISOString(),
    novels: [mainNovel, loreNovel],
  };

  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(payload), "utf8");

  const size = fs.statSync(OUTPUT_FILE).size;
  console.log("");
  console.log("สร้างไฟล์สำเร็จ:", path.relative(ROOT, OUTPUT_FILE));
  for (const novel of payload.novels) {
    console.log(
      `  • ${novel.title}\n` +
        `    ${novel.chapterCount} ตอน (เผยแพร่ ${novel.publishedCount}) · ` +
        `${novel.wordCount.toLocaleString("th-TH")} คำ`
    );
  }
  console.log(`  • ขนาดไฟล์: ${(size / 1024).toFixed(1)} KB`);
}

main();
