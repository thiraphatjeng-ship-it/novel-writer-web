/**
 * router.js — Hash Router สำหรับ SPA แบบไม่ต้องตั้งค่าเซิร์ฟเวอร์
 * รองรับ guard ก่อนออกจากหน้า (ใช้กับการบันทึกงานอัตโนมัติของหน้าเขียน)
 *
 * รูปแบบเส้นทาง:
 *   /                                  → ชั้นหนังสือ
 *   /novel/:novelId/chapters           → จัดการตอน
 *   /novel/:novelId/write/:chapterId   → เขียนนิยาย
 *   /read/:novelId                     → โหมดอ่าน (เลือกตอนล่าสุดให้)
 *   /read/:novelId/:chapterId          → โหมดอ่านตอนที่ระบุ
 */

import { el } from "./utils/dom.js";
import { emptyState } from "./utils/dom.js";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compile(pattern) {
  const keys = [];
  const source = pattern.replace(/\/+$/, "") || "/";
  if (source === "/") return { regex: /^\/$/, keys };
  const parts = source
    .split("/")
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith(":")) {
        keys.push(part.slice(1));
        return "([^/]+)";
      }
      return escapeRegExp(part);
    });
  return { regex: new RegExp(`^/${parts.join("/")}$`), keys };
}

function parseLocation() {
  const raw = (window.location.hash || "#/").replace(/^#/, "");
  const [pathPart, queryPart = ""] = raw.split("?");
  let path = pathPart || "/";
  if (!path.startsWith("/")) path = `/${path}`;
  path = path.replace(/\/+$/, "") || "/";
  return { path, query: new URLSearchParams(queryPart) };
}

function normalizeHash(path) {
  let value = String(path || "/");
  if (!value.startsWith("#")) {
    value = `#${value.startsWith("/") ? "" : "/"}${value}`;
  }
  return value;
}

export class Router {
  constructor(mountElement) {
    this.mount = mountElement;
    this.routes = [];
    this.leaveGuard = null;
    this.destroyCurrent = null;
    this.token = 0;
    this.started = false;
    this.current = null;
  }

  add(pattern, handler) {
    const { regex, keys } = compile(pattern);
    this.routes.push({ pattern, regex, keys, handler });
    return this;
  }

  /** ลงทะเบียนฟังก์ชันที่จะถูกเรียกก่อนเปลี่ยนหน้า (เช่น flush autosave) */
  setLeaveGuard(guard) {
    this.leaveGuard = typeof guard === "function" ? guard : null;
  }

  clearLeaveGuard() {
    this.leaveGuard = null;
  }

  navigate(path, { replace = false } = {}) {
    const hash = normalizeHash(path);
    if (window.location.hash === hash) {
      this.render();
      return;
    }
    if (replace) {
      window.history.replaceState(null, "", hash);
      this.render();
    } else {
      window.location.hash = hash;
    }
  }

  start() {
    if (this.started) return;
    this.started = true;
    window.addEventListener("hashchange", () => this.render());
    if (!window.location.hash) {
      window.history.replaceState(null, "", "#/");
    }
    this.render();
  }

  match(path) {
    for (const route of this.routes) {
      const result = route.regex.exec(path);
      if (!result) continue;
      const params = {};
      route.keys.forEach((key, index) => {
        params[key] = decodeURIComponent(result[index + 1] || "");
      });
      return { route, params };
    }
    return null;
  }

  async render() {
    const token = ++this.token;

    if (this.leaveGuard) {
      const guard = this.leaveGuard;
      this.leaveGuard = null;
      try {
        await guard();
      } catch (error) {
        console.error("[Novelist] leave guard error", error);
      }
    }
    if (token !== this.token) return;

    const { path, query } = parseLocation();
    const matched = this.match(path);

    if (this.destroyCurrent) {
      try {
        this.destroyCurrent();
      } catch (error) {
        console.error("[Novelist] destroy view error", error);
      }
      this.destroyCurrent = null;
    }

    const wrapper = el("div", { class: "route-view" });
    let renderResult = null;

    try {
      if (!matched) {
        wrapper.appendChild(this.buildNotFound(path));
      } else {
        renderResult = await matched.route.handler({
          params: matched.params,
          query,
          path,
          router: this,
        });
        if (token !== this.token) return;
        if (renderResult && renderResult.element instanceof Node) {
          wrapper.appendChild(renderResult.element);
          this.destroyCurrent = typeof renderResult.destroy === "function" ? renderResult.destroy : null;
        } else if (renderResult instanceof Node) {
          wrapper.appendChild(renderResult);
        } else {
          wrapper.appendChild(this.buildNotFound(path));
        }
      }
    } catch (error) {
      console.error("[Novelist] render error", error);
      renderResult = null;
      wrapper.replaceChildren(this.buildError(error));
    }

    if (token !== this.token) return;

    this.mount.replaceChildren(wrapper);
    this.current = { path, params: matched ? matched.params : {} };
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  buildNotFound(path) {
    const link = el(
      "a",
      { class: "btn btn--primary", href: "#/", onclick: (event) => { event.preventDefault(); this.navigate("/"); } },
      "กลับไปที่ชั้นหนังสือ"
    );
    return emptyState({
      iconName: "search",
      title: "ไม่พบหน้าที่ต้องการ",
      message: `ไม่พบเส้นทาง "${path}" อาจเป็นลิงก์ที่พิมพ์ผิดหรือข้อมูลถูกลบไปแล้ว`,
      action: link,
    });
  }

  buildError(error) {
    const retry = el(
      "button",
      {
        type: "button",
        class: "btn btn--primary",
        onclick: () => this.render(),
      },
      "ลองอีกครั้ง"
    );
    return emptyState({
      iconName: "x",
      title: "เกิดข้อผิดพลาดในการแสดงผล",
      message: error?.message || "ไม่ทราบสาเหตุ กรุณาลองโหลดหน้าใหม่อีกครั้ง",
      action: retry,
    });
  }
}

export function createRouter(mountElement) {
  return new Router(mountElement);
}
