/**
 * text-stats.js — นับคำ/ตัวอักษร รองรับภาษาไทยเป็นพิเศษ
 * ภาษาไทยไม่มีการเว้นวรรคระหว่างคำ จึงใช้ Intl.Segmenter (ถ้าเบราว์เซอร์รองรับ)
 * และมี heuristic สำรองสำหรับเบราว์เซอร์รุ่นเก่า
 */

const segmenter = (() => {
  try {
    if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
      return new Intl.Segmenter("th", { granularity: "word" });
    }
  } catch {
    /* ไม่รองรับ Intl.Segmenter */
  }
  return null;
})();

const THAI_RANGE = /[\u0E00-\u0E7F]/;

function fallbackWords(text) {
  const latin = text.match(/[A-Za-z0-9\u00C0-\u024F]+(?:['’-][A-Za-z0-9]+)*/g) || [];
  const thaiRuns = text.match(/[\u0E00-\u0E7F]+/g) || [];
  // ประมาณ 4 ตัวอักษรไทยต่อ 1 คำ (ค่าเฉลี่ยของคำไทยทั่วไป)
  const thaiWords = thaiRuns.reduce((sum, run) => sum + Math.max(1, Math.round([...run].length / 4)), 0);
  return latin.length + thaiWords;
}

export function countWords(text) {
  const source = String(text || "").trim();
  if (!source) return 0;
  if (segmenter) {
    let count = 0;
    for (const segment of segmenter.segment(source)) {
      if (segment.isWordLike) count += 1;
    }
    return count;
  }
  if (THAI_RANGE.test(source)) return fallbackWords(source);
  return source.split(/\s+/).filter(Boolean).length;
}

export function countText(text) {
  const source = typeof text === "string" ? text : "";
  const chars = Array.from(source).length;
  const charsNoSpaces = Array.from(source.replace(/\s/g, "")).length;
  const words = countWords(source);
  const paragraphs = source.trim()
    ? source
        .split(/\n\s*\n/)
        .map((block) => block.trim())
        .filter(Boolean).length
    : 0;
  return { chars, charsNoSpaces, words, paragraphs };
}

/** ประมาณเวลาอ่าน (คำต่อนาที) */
export function readingMinutes(words, wordsPerMinute = 250) {
  if (!words) return 0;
  return Math.max(1, Math.round(words / wordsPerMinute));
}
