/**
 * local-auth-adapter.js — ระบบบัญชีจำลองสำหรับโหมด Demo
 *
 * ข้อมูลผู้ใช้เก็บใน localStorage และรหัสผ่านถูก hash ด้วย SHA-256 + salt
 * หมายเหตุ: นี่เป็นระบบสำหรับสาธิต/ใช้งานส่วนตัวเท่านั้น ไม่ใช่ความปลอดภัยระดับ production
 */

import { LocalStorageAdapter } from "../store/local-storage-adapter.js";
import { KEYS } from "../store/schema.js";
import { uid } from "../utils/id.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class LocalAuthAdapter {
  constructor() {
    this.adapter = new LocalStorageAdapter();
    this.listeners = new Set();
    this.current = null;
  }

  async init() {
    const session = await this.adapter.get(KEYS.authSession);
    const uidValue = session && typeof session === "object" ? session.uid : session;
    const users = await this._loadUsers();
    const user = uidValue ? users.find((item) => item.uid === uidValue) : null;
    this.current = user ? toPublicUser(user) : null;
    return this.current;
  }

  onChange(listener) {
    if (typeof listener !== "function") return () => {};
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of this.listeners) {
      try {
        listener(this.current);
      } catch (error) {
        console.error("[Novelist] auth listener error", error);
      }
    }
  }

  async register({ email, password, penName }) {
    const cleanEmail = normalizeEmail(email);
    const cleanName = String(penName || "").trim();
    this._validate({ email: cleanEmail, password, penName: cleanName });

    const users = await this._loadUsers();
    if (users.some((item) => item.email.toLowerCase() === cleanEmail)) {
      throw new Error("อีเมลนี้ถูกใช้สมัครไปแล้ว ลองเข้าสู่ระบบแทน");
    }

    const salt = randomSalt();
    const hash = await hashPassword(password, salt);
    const record = {
      uid: uid("usr"),
      email: cleanEmail,
      penName: cleanName,
      bio: "",
      salt,
      hash,
      createdAt: Date.now(),
    };
    users.push(record);
    await this._saveUsers(users);
    await this._setSession(record.uid);
    this.current = toPublicUser(record);
    this.emit();
    return this.current;
  }

  async login({ email, password }) {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !password) throw new Error("กรุณากรอกอีเมลและรหัสผ่าน");

    const users = await this._loadUsers();
    const record = users.find((item) => item.email.toLowerCase() === cleanEmail);
    if (!record) throw new Error("อีเมลหรือรหัสผ่านไม่ถูกต้อง");

    const hash = await hashPassword(password, record.salt);
    if (hash !== record.hash) throw new Error("อีเมลหรือรหัสผ่านไม่ถูกต้อง");

    await this._setSession(record.uid);
    this.current = toPublicUser(record);
    this.emit();
    return this.current;
  }

  async logout() {
    await this.adapter.remove(KEYS.authSession);
    this.current = null;
    this.emit();
  }

  async updateProfile({ penName, bio }) {
    if (!this.current) throw new Error("กรุณาเข้าสู่ระบบก่อน");
    const cleanName = String(penName || "").trim();
    if (cleanName.length < 2) throw new Error("นามปากกาต้องมีอย่างน้อย 2 ตัวอักษร");

    const users = await this._loadUsers();
    const record = users.find((item) => item.uid === this.current.uid);
    if (!record) throw new Error("ไม่พบบัญชีผู้ใช้");
    record.penName = cleanName.slice(0, 40);
    record.bio = String(bio || "").trim().slice(0, 300);
    await this._saveUsers(users);
    this.current = toPublicUser(record);
    this.emit();
    return this.current;
  }

  async _setSession(uidValue) {
    await this.adapter.set(KEYS.authSession, { uid: uidValue, at: Date.now() });
  }

  async _loadUsers() {
    const raw = await this.adapter.get(KEYS.authUsers);
    return Array.isArray(raw) ? raw.filter((item) => item && item.uid && item.email) : [];
  }

  async _saveUsers(users) {
    await this.adapter.set(KEYS.authUsers, users);
  }

  _validate({ email, password, penName }) {
    if (!EMAIL_RE.test(email)) throw new Error("อีเมลไม่ถูกต้อง");
    if (String(password || "").length < 6) throw new Error("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
    if (penName.length < 2) throw new Error("นามปากกาต้องมีอย่างน้อย 2 ตัวอักษร");
    if (penName.length > 40) throw new Error("นามปากกายาวเกิน 40 ตัวอักษร");
  }
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function toPublicUser(record) {
  return {
    uid: record.uid,
    email: record.email,
    emailVerified: true,
    penName: record.penName || record.email.split("@")[0],
    bio: record.bio || "",
    createdAt: record.createdAt || 0,
  };
}

function randomSalt() {
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password, salt) {
  const input = `${salt}:${password}`;
  if (globalThis.crypto?.subtle && typeof TextEncoder !== "undefined") {
    const data = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
  }
  // fallback สำหรับเบราว์เซอร์เก่าที่ไม่มี Web Crypto (ใช้เฉพาะโหมด Demo)
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv:${(hash >>> 0).toString(16)}`;
}
