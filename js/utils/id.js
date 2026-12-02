/**
 * สร้าง id ที่ไม่ซ้ำกัน โดยมี prefix บอกชนิดของข้อมูล
 * ตัวอย่าง: nvl_9f2a1c4d, chp_71be03aa
 */
export function uid(prefix = "id") {
  const random = randomToken();
  return `${prefix}_${random}`;
}

function randomToken() {
  const cryptoObj = globalThis.crypto || globalThis.msCrypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID().replace(/-/g, "").slice(0, 10);
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const bytes = new Uint8Array(8);
    cryptoObj.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 10);
  }
  return Math.random().toString(36).slice(2, 12).padEnd(10, "0");
}
