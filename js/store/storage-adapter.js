/**
 * storage-adapter.js — "สัญญา" (interface) ของชั้นจัดเก็บข้อมูล
 *
 * ทำไมต้องมีชั้นนี้?
 * เพื่อให้อนาคตสามารถเปลี่ยนจาก LocalStorage ไปเป็น Firebase / Supabase / REST API
 * ได้โดยสร้าง adapter ใหม่ที่ทำตาม method ชุดนี้ แล้วสลับที่ repository เท่านั้น
 * หน้าจอ (views) จะไม่ต้องแก้ไขเลย
 */

export class StorageError extends Error {
  constructor(message, { code = "STORAGE_ERROR", cause = null } = {}) {
    super(message);
    this.name = "StorageError";
    this.code = code;
    this.cause = cause;
  }
}

export class QuotaExceededError extends StorageError {
  constructor(
    message = "พื้นที่จัดเก็บข้อมูลในเบราว์เซอร์เต็มแล้ว กรุณาสำรองข้อมูลและลบนิยายที่ไม่ใช้งาน",
    options = {}
  ) {
    super(message, { ...options, code: "QUOTA_EXCEEDED" });
    this.name = "QuotaExceededError";
  }
}

/**
 * adapter ทุกตัวต้องมี method ต่อไปนี้ (ทั้งหมดเป็น async เพื่อรองรับฐานข้อมูลออนไลน์)
 */
export class StorageAdapter {
  /** @returns {Promise<any|null>} */
  async get(_key) {
    throw new StorageError("ยังไม่ได้ 구현 get()", { code: "NOT_IMPLEMENTED" });
  }

  /** @returns {Promise<void>} */
  async set(_key, _value) {
    throw new StorageError("ยังไม่ได้ 구현 set()", { code: "NOT_IMPLEMENTED" });
  }

  /** @returns {Promise<void>} */
  async remove(_key) {
    throw new StorageError("ยังไม่ได้ 구현 remove()", { code: "NOT_IMPLEMENTED" });
  }

  /** @returns {Promise<string[]>} */
  async keys(_prefix = "") {
    throw new StorageError("ยังไม่ได้ 구현 keys()", { code: "NOT_IMPLEMENTED" });
  }

  /** @returns {Promise<void>} */
  async clear() {
    throw new StorageError("ยังไม่ได้ 구현 clear()", { code: "NOT_IMPLEMENTED" });
  }

  /** @returns {Promise<number>} ขนาดที่ใช้โดยประมาณ (bytes) */
  async usage() {
    return 0;
  }

  /** @returns {boolean} */
  isAvailable() {
    return true;
  }
}
