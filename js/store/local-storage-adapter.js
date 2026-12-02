/**
 * local-storage-adapter.js — adapter ที่ใช้ localStorage จริง
 * ข้อมูลถูก serialize เป็น JSON ทั้งก้อนต่อหนึ่งคีย์
 */

import { StorageAdapter, StorageError, QuotaExceededError } from "./storage-adapter.js";
import { KEYS } from "./schema.js";

function isQuotaError(error) {
  if (!error) return false;
  return (
    error.name === "QuotaExceededError" ||
    error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    error.code === 22 ||
    error.code === 1014 ||
    /quota/i.test(error.message || "")
  );
}

export class LocalStorageAdapter extends StorageAdapter {
  constructor({ prefix = KEYS.prefix, storage = null } = {}) {
    super();
    this.prefix = prefix;
    this.storage = storage;
  }

  get store() {
    if (this.storage) return this.storage;
    return globalThis.localStorage || null;
  }

  isAvailable() {
    try {
      const store = this.store;
      if (!store) return false;
      const probe = `${this.prefix}__probe__`;
      store.setItem(probe, "1");
      store.removeItem(probe);
      return true;
    } catch {
      return false;
    }
  }

  async get(key) {
    const store = this.store;
    if (!store) return null;
    let raw = null;
    try {
      raw = store.getItem(key);
    } catch (error) {
      throw new StorageError("อ่านข้อมูลจากเบราว์เซอร์ไม่สำเร็จ", { cause: error });
    }
    if (raw === null || raw === undefined) return null;
    try {
      return JSON.parse(raw);
    } catch {
      console.warn(`[Novelist] ข้อมูลในคีย์ "${key}" เสียหาย จึงถูกข้ามไป`);
      return null;
    }
  }

  async set(key, value) {
    const store = this.store;
    if (!store) {
      throw new StorageError("เบราว์เซอร์นี้ไม่รองรับการจัดเก็บข้อมูล");
    }
    let payload;
    try {
      payload = JSON.stringify(value);
    } catch (error) {
      throw new StorageError("แปลงข้อมูลเป็น JSON ไม่สำเร็จ", { cause: error });
    }
    try {
      store.setItem(key, payload);
    } catch (error) {
      if (isQuotaError(error)) throw new QuotaExceededError();
      throw new StorageError("บันทึกข้อมูลลงเบราว์เซอร์ไม่สำเร็จ", { cause: error });
    }
  }

  async remove(key) {
    try {
      this.store?.removeItem(key);
    } catch (error) {
      throw new StorageError("ลบข้อมูลไม่สำเร็จ", { cause: error });
    }
  }

  async keys(prefix = "") {
    const store = this.store;
    if (!store) return [];
    const result = [];
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key && key.startsWith(prefix)) result.push(key);
    }
    return result;
  }

  async clear() {
    const keys = await this.keys(this.prefix);
    for (const key of keys) await this.remove(key);
  }

  async usage() {
    const store = this.store;
    if (!store) return 0;
    let bytes = 0;
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (!key || !key.startsWith(this.prefix)) continue;
      const value = store.getItem(key) || "";
      // localStorage เก็บเป็น UTF-16 จึงประมาณ 2 bytes ต่อหนึ่งตัวอักษร
      bytes += (key.length + value.length) * 2;
    }
    return bytes;
  }
}
