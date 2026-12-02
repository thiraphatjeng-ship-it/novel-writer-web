/**
 * autosave-service.js — ระบบบันทึกอัตโนมัติแบบ debounce
 * สถานะ: idle → dirty → saving → saved (หรือ error)
 * รองรับ flush() เพื่อบังคับบันทึกทันทีเมื่อผู้ใช้กดออกจากหน้า
 */

export const SAVE_STATUS_LABEL = {
  idle: "",
  dirty: "มีการแก้ไขที่ยังไม่บันทึก",
  saving: "กำลังบันทึก…",
  saved: "บันทึกแล้ว",
  error: "บันทึกไม่สำเร็จ",
};

export class AutosaveService {
  constructor({ delay = 800, onSave = null, onStatus = null } = {}) {
    this.delay = delay;
    this.onSave = onSave;
    this.onStatus = onStatus;
    this.status = "idle";
    this.pendingValue = null;
    this.timer = null;
    this.inFlight = null;
    this.lastSavedAt = null;
    this.listeners = new Set();
  }

  get hasPending() {
    return this.pendingValue !== null || this.timer !== null;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.status, this);

    return () => this.listeners.delete(listener);
  }

  setStatus(status) {
    this.status = status;
    if (this.onStatus) this.onStatus(status, this);
    for (const listener of this.listeners) {
      try {
        listener(status, this);
      } catch (error) {
        console.error("[Novelist] autosave listener error", error);
      }
    }
  }

  schedule(value) {
    this.pendingValue = value;
    this.setStatus("dirty");
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, this.delay);
  }

  async flush() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.pendingValue === null) return;
    const value = this.pendingValue;
    this.pendingValue = null;
    await this.save(value);
  }

  async save(value) {
    if (!this.onSave) return;
    if (this.inFlight) {
      // มีการบันทึกค้างอยู่ ให้รอแล้วค่อยบันทึกค่าล่าสุดต่อ
      await this.inFlight;
    }
    this.setStatus("saving");
    this.inFlight = (async () => {
      try {
        await this.onSave(value);
        this.lastSavedAt = Date.now();
        if (this.pendingValue !== null) {
          this.setStatus("dirty");
        } else {
          this.setStatus("saved");
        }
      } catch (error) {
        this.lastError = error;
        this.setStatus("error");
        throw error;
      } finally {
        this.inFlight = null;
      }
    })();
    return this.inFlight;
  }

  async destroy() {
    try {
      await this.flush();
    } catch {
      /* ปล่อยให้ตัวเรียกจัดการ error เอง */
    }
    this.listeners.clear();
  }
}
