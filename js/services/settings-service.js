/**
 * settings-service.js — เก็บค่าตั้งค่าผู้ใช้ (ธีม, ขนาดตัวอักษร, ตำแหน่งอ่านล่าสุด)
 * แยกออกจากข้อมูลนิยาย เพื่อให้ export/import ข้อมูลนิยายยังทำงานได้แม้ค่าตั้งค่าจะเสีย
 */

import { LocalStorageAdapter } from "../store/local-storage-adapter.js";
import { KEYS } from "../store/schema.js";
import { debounce } from "../utils/debounce.js";

export const THEMES = ["light", "sepia", "dark"];
export const THEME_LABELS = { light: "สว่าง", sepia: "ถนอมสายตา", dark: "มืด" };
export const THEME_COLORS = { light: "#f5f6fb", sepia: "#f1e7d3", dark: "#0e1014" };

const DEFAULTS = {
  theme: "light",
  writerFontSize: 18,
  writerLineHeight: 1.9,
  readerFontSize: 20,
  readerLineHeight: 2,
  readerIncludeDrafts: false,
  lastRead: {},
};

const FONT_MIN = 14;
const FONT_MAX = 30;

export class SettingsService {
  constructor() {
    this.adapter = new LocalStorageAdapter();
    this.values = { ...DEFAULTS, lastRead: {} };
    this.listeners = new Set();
    this.persist = debounce(() => this.save(), 250);
  }

  async init() {
    const stored = await this.adapter.get(KEYS.SETTINGS);
    if (stored && typeof stored === "object") {
      this.values = {
        ...DEFAULTS,
        ...stored,
        lastRead: stored.lastRead && typeof stored.lastRead === "object" ? { ...stored.lastRead } : {},
      };
    }
    if (!THEMES.includes(this.values.theme)) this.values.theme = "light";
    this.values.writerFontSize = clamp(this.values.writerFontSize, FONT_MIN, FONT_MAX, DEFAULTS.writerFontSize);
    this.values.readerFontSize = clamp(this.values.readerFontSize, FONT_MIN, FONT_MAX, DEFAULTS.readerFontSize);
    this.applyTheme();
    return this;
  }

  async save() {
    try {
      await this.adapter.set(KEYS.SETTINGS, this.values);
    } catch (error) {
      console.error("[Novelist] บันทึกค่าตั้งค่าไม่สำเร็จ", error);
    }
  }

  get(key) {
    return this.values[key];
  }

  getAll() {
    return { ...this.values, lastRead: { ...this.values.lastRead } };
  }

  async set(key, value) {
    this.values[key] = value;
    if (key === "theme") this.applyTheme();
    this.emit();
    this.persist();
    return value;
  }

  async update(patch = {}) {
    Object.assign(this.values, patch);
    if (patch.theme) this.applyTheme();
    this.emit();
    this.persist();
    return this.getAll();
  }

  onChange(listener) {
    if (typeof listener !== "function") return () => {};
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of this.listeners) {
      try {
        listener(this.getAll());
      } catch (error) {
        console.error("[Novelist] settings listener error", error);
      }
    }
  }

  applyTheme() {
    if (typeof document === "undefined") return;
    const theme = THEMES.includes(this.values.theme) ? this.values.theme : "light";
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", THEME_COLORS[theme] || THEME_COLORS.light);
  }

  cycleTheme() {
    const index = THEMES.indexOf(this.values.theme);
    const next = THEMES[(index + 1) % THEMES.length];
    this.set("theme", next);
    return next;
  }

  bumpFontSize(key, delta) {
    const current = Number(this.values[key]) || DEFAULTS[key] || 18;
    const next = clamp(current + delta, FONT_MIN, FONT_MAX, current);
    this.set(key, next);
    return next;
  }

  setLastRead(novelId, chapterId) {
    if (!novelId || !chapterId) return;
    this.values.lastRead = { ...this.values.lastRead, [novelId]: chapterId };
    this.persist();
  }

  getLastRead(novelId) {
    return this.values.lastRead?.[novelId] || null;
  }

  exportValues() {
    return this.getAll();
  }

  async importValues(raw) {
    if (!raw || typeof raw !== "object") return;
    if (THEMES.includes(raw.theme)) this.values.theme = raw.theme;
    if (Number.isFinite(Number(raw.writerFontSize))) {
      this.values.writerFontSize = clamp(Number(raw.writerFontSize), FONT_MIN, FONT_MAX, DEFAULTS.writerFontSize);
    }
    if (Number.isFinite(Number(raw.readerFontSize))) {
      this.values.readerFontSize = clamp(Number(raw.readerFontSize), FONT_MIN, FONT_MAX, DEFAULTS.readerFontSize);
    }
    this.applyTheme();
    this.emit();
    await this.save();
  }
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

export const settings = new SettingsService();
export default settings;
