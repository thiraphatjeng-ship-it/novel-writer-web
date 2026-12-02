/**
 * image.js — อ่านไฟล์รูปภาพและบีบอัดเป็น JPEG ก่อนจัดเก็บเป็น Base64
 * ช่วยลดพื้นที่ LocalStorage (ซึ่งมีขีดจำกัดราว 5MB ต่อโดเมน)
 */

const MAX_FILE_SIZE = 12 * 1024 * 1024; // 12MB
const TARGET_BYTES = 380 * 1024; // ประมาณ 380KB ต่อรูป

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("อ่านไฟล์รูปภาพไม่สำเร็จ"));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("ไฟล์รูปภาพเสียหายหรือไม่รองรับ"));
    image.src = src;
  });
}

function drawScaled(image, maxWidth, maxHeight) {
  const ratio = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
  const width = Math.max(1, Math.round(image.width * ratio));
  const height = Math.max(1, Math.round(image.height * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);
  return { canvas, width, height };
}

/**
 * @param {File} file
 * @returns {Promise<{ dataUrl: string, width: number, height: number, bytes: number }>}
 */
export async function processCoverFile(file, { maxWidth = 640, maxHeight = 960 } = {}) {
  if (!file) throw new Error("ไม่พบไฟล์รูปภาพ");
  if (!file.type || !file.type.startsWith("image/")) {
    throw new Error("ไฟล์ที่เลือกไม่ใช่รูปภาพ");
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("ไฟล์รูปภาพใหญ่เกิน 12MB กรุณาเลือกรูปที่เล็กลง");
  }

  const originalDataUrl = await readAsDataURL(file);
  const image = await loadImage(originalDataUrl);
  const { canvas, width, height } = drawScaled(image, maxWidth, maxHeight);

  let quality = 0.82;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length > TARGET_BYTES * 1.37 && quality > 0.45) {
    quality = Math.round((quality - 0.12) * 100) / 100;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }

  return { dataUrl, width, height, bytes: Math.round((dataUrl.length * 3) / 4) };
}

/** แปลงรูปที่ผู้ใช้วาง URL ไว้ ให้เป็น data URL (ไม่บังคับใช้งาน) */
export function isDataImage(value) {
  return typeof value === "string" && value.startsWith("data:image/");
}
