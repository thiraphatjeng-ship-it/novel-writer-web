/**
 * auth-service.js — จุดกลางของระบบบัญชีผู้ใช้
 * เลือก Firebase Authentication อัตโนมัติเมื่อมี config ครบ
 * มิฉะนั้นใช้บัญชีจำลองใน localStorage (โหมด Demo)
 */

import { isFirebaseConfigured, isSampleOwnerEmail } from "../config/firebase-config.js";
import { repository } from "../store/repository.js";
import { toast } from "../components/toast.js";

class AuthService {
  constructor() {
    this.adapter = null;
    this.user = null;
    this.mode = "demo";
    this.fallbackReason = "";
    this.listeners = new Set();
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return this;

    if (isFirebaseConfigured()) {
      try {
        const { FirebaseAuthAdapter } = await import("./firebase-auth-adapter.js");
        this.adapter = new FirebaseAuthAdapter();
        this.user = await this.adapter.init();
        this.mode = "firebase";
      } catch (error) {
        console.error("[Novelist] เชื่อมต่อ Firebase ไม่สำเร็จ จะใช้โหมด Demo แทน", error);
        this.fallbackReason = error?.message || "เชื่อมต่อ Firebase ไม่สำเร็จ";
        this.adapter = null;
        this.mode = "demo";
        toast(`เชื่อมต่อ Firebase ไม่สำเร็จ — ใช้โหมด Demo ชั่วคราว`, {
          type: "warning",
          duration: 6500,
        });
      }
    }

    if (!this.adapter) {
      const { LocalAuthAdapter } = await import("./local-auth-adapter.js");
      this.adapter = new LocalAuthAdapter();
      this.user = await this.adapter.init();
      this.mode = "demo";
    }

    this.adapter.onChange((user) => {
      this.user = user;
      this.emit();
    });

    if (this.mode === "demo" && this.user) {
      await repository.claimLegacyNovels(this.user.uid, this.user.penName, this.user.email);
    }

    this.initialized = true;
    return this;
  }

  get isGuest() {
    return !this.user;
  }

  get isFirebase() {
    return this.mode === "firebase";
  }

  /** บัญชีนี้เป็นเจ้าของนิยายตั้งต้นหรือไม่ (ใช้ติดตั้ง/อ้างสิทธิ์นิยายตั้งต้น) */
  get isSeedOwner() {
    return this.mode === "firebase" && isSampleOwnerEmail(this.user?.email);
  }

  /** อีเมลยืนยันแล้วหรือยัง (โหมด Demo ถือว่ายืนยันแล้ว) */
  get isVerified() {
    return this.mode === "demo" || this.user?.emailVerified === true;
  }

  get displayName() {
    return this.user?.penName || this.user?.email?.split("@")[0] || "ผู้เยี่ยมชม";
  }

  async register({ email, password, penName }) {
    const user = await this.adapter.register({ email, password, penName });
    this.user = user;
    if (this.mode === "demo") {
      await repository.claimLegacyNovels(user.uid, user.penName, user.email);
    }
    this.emit();
    return user;
  }

  async login({ email, password }) {
    const user = await this.adapter.login({ email, password });
    this.user = user;
    if (this.mode === "demo") {
      await repository.claimLegacyNovels(user.uid, user.penName, user.email);
    }
    // ข้อความเตือนอีเมลยังไม่ยืนยันแสดงจาก auth-modal เพื่อไม่ให้ toast ซ้ำ
    this.emit();
    return user;
  }

  async logout() {
    await this.adapter.logout();
    this.user = null;
    this.emit();
  }

  async updateProfile(patch) {
    const user = await this.adapter.updateProfile(patch);
    this.user = user;
    if (this.mode === "demo") {
      // อัปเดตนามปากกาบนนิยายในเครื่องให้ตรงกัน
      let changed = false;
      for (const novel of repository.novels) {
        if (novel.source === "local" && (novel.authorId || novel.ownerId) === user.uid) {
          novel.authorName = user.penName;
          changed = true;
        }
      }
      if (changed) await repository._persistNovels();
    }
    this.emit();
    return user;
  }

  async resetPassword(email) {
    if (this.mode !== "firebase" || typeof this.adapter.resetPassword !== "function") {
      throw new Error("โหมด Demo ไม่มีการส่งอีเมลรีเซ็ตรหัสผ่าน กรุณาสร้างบัญชีใหม่");
    }
    await this.adapter.resetPassword(email);
  }

  /** ส่งอีเมลยืนยันตัวตนอีกครั้ง (Firebase เท่านั้น) */
  async sendVerificationEmail() {
    if (this.mode !== "firebase" || typeof this.adapter.sendVerificationEmail !== "function") {
      throw new Error("โหมด Demo ไม่มีการส่งอีเมลยืนยัน");
    }
    if (!this.user) throw new Error("กรุณาเข้าสู่ระบบก่อน");
    if (this.user.emailVerified) return true;
    await this.adapter.sendVerificationEmail();
    return true;
  }

  /** ดึงสถานะล่าสุดจาก Firebase (เช่น หลังกดลิงก์ยืนยันในอีเมลแล้ว) */
  async refreshUser() {
    if (this.mode !== "firebase" || typeof this.adapter.reloadCurrent !== "function") {
      return this.user;
    }
    const user = await this.adapter.reloadCurrent();
    this.user = user;
    this.emit();
    return user;
  }

  onChange(listener) {
    if (typeof listener !== "function") return () => {};
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of this.listeners) {
      try {
        listener(this.user);
      } catch (error) {
        console.error("[Novelist] auth listener error", error);
      }
    }
  }

  /**
   * ใช้กับปุ่มที่ต้องล็อกอิน: ถ้าล็อกอินแล้วทำ callback ต่อทันที
   * ถ้ายังไม่ล็อกอิน จะเปิดกล่องเข้าสู่ระบบ แล้วทำ callback เมื่อสำเร็จ
   */
  async requireLogin({ message = "", onSuccess = null } = {}) {
    if (this.user) {
      if (typeof onSuccess === "function") onSuccess(this.user);
      return true;
    }
    const { openAuthModal } = await import("../components/auth-modal.js");
    openAuthModal({
      message,
      onSuccess: (user) => {
        if (typeof onSuccess === "function") onSuccess(user);
      },
    });
    return false;
  }
}

export const auth = new AuthService();
export default auth;
