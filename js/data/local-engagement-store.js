/**
 * local-engagement-store.js — เก็บถูกใจ / ติดตาม / ยอดเข้าชม ใน localStorage
 * ใช้กับนิยายตัวอย่าง (sample) และนิยายในเครื่อง (local) แม้เปิดโหมด Firebase
 */

import { LocalStorageAdapter } from "../store/local-storage-adapter.js";
import { KEYS } from "../store/schema.js";

export class LocalEngagementStore {
  constructor() {
    this.adapter = new LocalStorageAdapter();
  }

  async isLiked(uidValue, novelId) {
    if (!uidValue || !novelId) return false;
    const map = await this._getMap(KEYS.likes(uidValue));
    return map[novelId] === true;
  }

  async toggleLike(uidValue, novelId) {
    if (!uidValue) throw new Error("กรุณาเข้าสู่ระบบก่อนกดถูกใจ");
    const map = await this._getMap(KEYS.likes(uidValue));
    const liked = !map[novelId];
    if (liked) map[novelId] = true;
    else delete map[novelId];
    await this.adapter.set(KEYS.likes(uidValue), map);
    return liked;
  }

  /** นับถูกใจจากทุกบัญชี Demo ในเบราว์เซอร์นี้ (ใช้กับการแสดงผลเท่านั้น) */
  async countLikes(novelId) {
    const keys = await this.adapter.keys("novelapp:likes:");
    let total = 0;
    for (const key of keys) {
      const map = await this.adapter.get(key);
      if (map && map[novelId] === true) total += 1;
    }
    return total;
  }

  async listBookmarks(uidValue) {
    if (!uidValue) return [];
    const map = await this._getMap(KEYS.bookmarks(uidValue));
    return Object.entries(map)
      .map(([novelId, value]) => ({
        novelId,
        addedAt: Number(value?.addedAt) || 0,
        lastReadChapterId: value?.lastReadChapterId || "",
      }))
      .sort((a, b) => b.addedAt - a.addedAt);
  }

  async getBookmark(uidValue, novelId) {
    if (!uidValue || !novelId) return null;
    const map = await this._getMap(KEYS.bookmarks(uidValue));
    return map[novelId] || null;
  }

  async isBookmarked(uidValue, novelId) {
    return Boolean(await this.getBookmark(uidValue, novelId));
  }

  async toggleBookmark(uidValue, novelId, chapterId = "") {
    if (!uidValue) throw new Error("กรุณาเข้าสู่ระบบก่อนติดตามนิยาย");
    const map = await this._getMap(KEYS.bookmarks(uidValue));
    const bookmarked = !map[novelId];
    if (bookmarked) {
      map[novelId] = { addedAt: Date.now(), lastReadChapterId: chapterId || "" };
    } else {
      delete map[novelId];
    }
    await this.adapter.set(KEYS.bookmarks(uidValue), map);
    return bookmarked;
  }

  async touchBookmark(uidValue, novelId, chapterId) {
    if (!uidValue || !novelId || !chapterId) return;
    const map = await this._getMap(KEYS.bookmarks(uidValue));
    if (!map[novelId]) return;
    map[novelId] = { ...map[novelId], lastReadChapterId: chapterId };
    await this.adapter.set(KEYS.bookmarks(uidValue), map);
  }

  async getViewDelta(novelId) {
    const map = await this._getMap(KEYS.views);
    return Number(map[novelId]) || 0;
  }

  async incrementView(novelId) {
    const map = await this._getMap(KEYS.views);
    map[novelId] = (Number(map[novelId]) || 0) + 1;
    await this.adapter.set(KEYS.views, map);
    return map[novelId];
  }

  async _getMap(key) {
    const raw = await this.adapter.get(key);
    return raw && typeof raw === "object" && !Array.isArray(raw) ? { ...raw } : {};
  }
}
