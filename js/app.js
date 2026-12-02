/**
 * app.js — จุดเริ่มต้นของแอป: โหลดค่าตั้งค่า, เตรียมข้อมูล, ผูก router และ header
 */

import { createRouter } from "./router.js";
import { repository } from "./store/repository.js";
import { settings, THEME_LABELS } from "./services/settings-service.js";
import { dashboardView } from "./views/dashboard-view.js";
import { chaptersView } from "./views/chapters-view.js";
import { writerView } from "./views/writer-view.js";
import { readerView } from "./views/reader-view.js";
import { icon, el } from "./utils/dom.js";
import { toast, toastError } from "./components/toast.js";

const THEME_ICON = { light: "sun", sepia: "book", dark: "moon" };

function setupHeader() {
  const button = document.getElementById("theme-toggle");
  if (!button) return;

  const paint = () => {
    const theme = settings.get("theme");
    button.innerHTML = icon(THEME_ICON[theme] || "sun", { size: 18 });
    button.title = `ธีมปัจจุบัน: ${THEME_LABELS[theme] || "สว่าง"} (คลิกเพื่อสลับ)`;
    button.setAttribute("aria-label", `สลับธีม ปัจจุบันคือ ${THEME_LABELS[theme] || "สว่าง"}`);
  };

  paint();
  settings.onChange(paint);

  button.addEventListener("click", () => {
    const theme = settings.cycleTheme();
    toast(`เปลี่ยนเป็นธีม${THEME_LABELS[theme]}แล้ว`, { type: "info", duration: 1800 });
  });
}

function showFatal(message, detail = "") {
  const mount = document.getElementById("app");
  if (!mount) return;
  mount.replaceChildren(
    el(
      "div",
      { class: "empty-state", style: { marginTop: "48px" } },
      el("div", { class: "empty-state__icon", html: icon("x", { size: 28 }) }),
      el("h2", { class: "empty-state__title" }, message),
      detail ? el("p", { class: "empty-state__text" }, detail) : null,
      el(
        "p",
        { class: "empty-state__text" },
        "หากเปิดไฟล์ผ่าน file:// ให้รันผ่าน local server เช่น VS Code Live Server หรือ `npx serve .`"
      )
    )
  );
}

async function boot() {
  const mount = document.getElementById("app");
  if (!mount) return;

  if (!repository.adapter.isAvailable()) {
    showFatal(
      "เบราว์เซอร์นี้ไม่สามารถใช้งาน LocalStorage ได้",
      "อาจอยู่ในโหมดส่วนตัว (Private Browsing) หรือปิดการจัดเก็บข้อมูลไว้"
    );
    return;
  }

  await settings.init();
  await repository.init();
  setupHeader();

  const router = createRouter(mount);
  router
    .add("/", dashboardView)
    .add("/novel/:novelId/chapters", chaptersView)
    .add("/novel/:novelId/write/:chapterId", writerView)
    .add("/read/:novelId", readerView)
    .add("/read/:novelId/:chapterId", readerView);

  // เปิดให้เข้าถึงจาก console สำหรับการตรวจสอบ (ไม่กระทบการทำงานปกติ)
  window.novelist = { router, repository, settings };

  window.addEventListener("unhandledrejection", (event) => {
    console.error("[Novelist] unhandled rejection", event.reason);
    toastError(event.reason?.message || "เกิดข้อผิดพลาดที่ไม่คาดคิด");
  });

  router.start();
}

boot().catch((error) => {
  console.error("[Novelist] boot error", error);
  showFatal("เริ่มต้นแอปไม่สำเร็จ", error?.message || "");
});
