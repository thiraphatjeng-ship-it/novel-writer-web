/**
 * app.js — จุดเริ่มต้นของแอป: โหลดค่าตั้งค่า, เตรียมข้อมูล, ตรวจสอบบัญชี, ผูก router และ header
 */

import { createRouter } from "./router.js";
import { repository } from "./store/repository.js";
import { settings, THEME_LABELS } from "./services/settings-service.js";
import { auth } from "./auth/auth-service.js";
import { novelService } from "./services/novel-service.js";
import { mountAccountMenu } from "./components/account-menu.js";
import { homeView } from "./views/home-view.js";
import { novelDetailView } from "./views/novel-detail-view.js";
import { studioView } from "./views/studio-view.js";
import { accountView } from "./views/account-view.js";
import { chaptersView } from "./views/chapters-view.js";
import { writerView } from "./views/writer-view.js";
import { readerView } from "./views/reader-view.js";
import { icon, el } from "./utils/dom.js";
import { toast, toastError, toastSuccess } from "./components/toast.js";

const THEME_ICON = { light: "sun", sepia: "book", dark: "moon" };

function setupHeader(router) {
  const button = document.getElementById("theme-toggle");
  if (button) {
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

  const accountMount = document.getElementById("account-mount");
  if (accountMount) mountAccountMenu(accountMount, { router });

  const navLinks = Array.from(document.querySelectorAll("[data-nav]"));
  const paintNav = () => {
    const hash = window.location.hash || "#/";
    const path = hash.replace(/^#/, "").split("?")[0] || "/";
    for (const link of navLinks) {
      const target = link.dataset.nav;
      let active = false;
      if (target === "/") active = path === "/" || path.startsWith("/novel/") || path.startsWith("/read/");
      else active = path === target || path.startsWith(`${target}/`);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  };
  paintNav();
  window.addEventListener("hashchange", paintNav);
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
  await auth.init();

  const footerMeta = document.getElementById("footer-meta");
  if (footerMeta) {
    footerMeta.textContent = auth.isFirebase
      ? "โหมด Firebase: บัญชีและนิยายออนไลน์ซิงก์ผ่าน Firestore"
      : "โหมด Demo: ข้อมูลทั้งหมดเก็บในเบราว์เซอร์นี้ อย่าลืมสำรองข้อมูลเป็น JSON";
  }

  const router = createRouter(mount);
  router
    .add("/", homeView)
    .add("/novel/:novelId", novelDetailView)
    .add("/novel/:novelId/chapters", chaptersView)
    .add("/novel/:novelId/write/:chapterId", writerView)
    .add("/read/:novelId", readerView)
    .add("/read/:novelId/:chapterId", readerView)
    .add("/studio", studioView)
    .add("/account", accountView);

  // เปิดให้เข้าถึงจาก console สำหรับการตรวจสอบ (ไม่กระทบการทำงานปกติ)
  window.novelist = { router, repository, settings, auth, novelService };

  window.addEventListener("unhandledrejection", (event) => {
    console.error("[Novelist] unhandled rejection", event.reason);
    toastError(event.reason?.message || "เกิดข้อผิดพลาดที่ไม่คาดคิด");
  });

  setupHeader(router);
  router.start();

  // เจ้าของนิยายตั้งต้น: ติดตั้ง/อ้างสิทธิ์เรื่องตัวอย่างเข้าบัญชีบน Firestore ครั้งแรก
  let seedChecked = false;
  async function maybeSeedSamples() {
    if (seedChecked || !auth.isFirebase || !auth.isSeedOwner) return;
    // รอให้ยืนยันอีเมลก่อน (Rules อนุญาตเฉพาะอีเมลเจ้าของที่ยืนยันแล้ว)
    // เมื่อกด "ฉันยืนยันแล้ว" ระบบจะ emit และเรียกฟังก์ชันนี้อีกครั้ง
    if (!auth.isVerified) return;
    seedChecked = true;
    const result = await novelService.ensureSampleOwnership();

    if (result.error) {
      toast(
        "ติดตั้งนิยายตั้งต้นเข้าบัญชีไม่สำเร็จ — ตรวจสอบว่าเปิด Firestore และ Publish Rules แล้ว จากนั้นรีเฟรชหน้าเว็บ",
        { type: "warning", duration: 10000 }
      );
      return;
    }
    if (!result.changed) return;

    const detail =
      result.imported > 0
        ? `ติดตั้งนิยายตั้งต้นเข้าบัญชีของคุณแล้ว ${result.imported} เรื่อง`
        : result.claimed > 0
          ? `อ้างสิทธิ์นิยายตั้งต้นเข้าบัญชีของคุณแล้ว ${result.claimed} เรื่อง`
          : result.repaired > 0
            ? `ซ่อมแซมตอนที่ขาดให้ ${result.repaired} เรื่อง`
            : "อัปเดตข้อมูลเจ้าของนิยายตั้งต้นแล้ว";
    toastSuccess(`${detail} — ตอนนี้แก้ไขได้เฉพาะบัญชีนี้`, { duration: 8000 });

    const path = (window.location.hash.replace(/^#/, "").split("?")[0] || "/").trim();
    if (
      path === "/" ||
      path === "/studio" ||
      path === "/account" ||
      path.startsWith("/novel/nvl_seed") ||
      path.startsWith("/read/nvl_seed")
    ) {
      router.render();
    }
  }
  auth.onChange(() => maybeSeedSamples());
  maybeSeedSamples();
}

boot().catch((error) => {
  console.error("[Novelist] boot error", error);
  showFatal("เริ่มต้นแอปไม่สำเร็จ", error?.message || "");
});
