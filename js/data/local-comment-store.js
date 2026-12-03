/**
 * local-comment-store.js — คอมเมนต์ของนิยายตัวอย่าง/นิยายในเครื่อง
 */

import { LocalStorageAdapter } from "../store/local-storage-adapter.js";
import { KEYS, normalizeComment } from "../store/schema.js";

export class LocalCommentStore {
  constructor() {
    this.adapter = new LocalStorageAdapter();
  }

  async list(novelId, chapterKey = null) {
    const raw = await this.adapter.get(KEYS.comments(novelId));
    let list = Array.isArray(raw) ? raw.map(normalizeComment) : [];
    if (chapterKey !== null) {
      const key = chapterKey || "novel";
      list = list.filter((comment) => (comment.chapterId || "novel") === key);
    }
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  async count(novelId, chapterKey = null) {
    const list = await this.list(novelId, chapterKey);
    return list.length;
  }

  async add(comment) {
    const record = normalizeComment(comment);
    const raw = await this.adapter.get(KEYS.comments(record.novelId));
    const list = Array.isArray(raw) ? raw.map(normalizeComment) : [];
    list.unshift(record);
    await this.adapter.set(KEYS.comments(record.novelId), list);
    return record;
  }

  async remove(novelId, commentId) {
    const raw = await this.adapter.get(KEYS.comments(novelId));
    const list = Array.isArray(raw) ? raw.map(normalizeComment) : [];
    const next = list.filter((comment) => comment.id !== commentId);
    await this.adapter.set(KEYS.comments(novelId), next);
    return next.length !== list.length;
  }
}
