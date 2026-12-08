/**
 * writer-view.js — หน้าเขียนนิยาย: ตัวนับคำ/ตัวอักษร, Auto-save, ปรับขนาดฟอนต์และธีม
 */

import { el, icon, emptyState, formatNumber } from "../utils/dom.js";
import { debounce } from "../utils/debounce.js";
import { countText, readingMinutes } from "../utils/text-stats.js";
import { CHAPTER_STATUS } from "../store/schema.js";
import { settings, THEME_LABELS, THEMES } from "../services/settings-service.js";
import { novelService } from "../services/novel-service.js";
import { auth } from "../auth/auth-service.js";
import { AutosaveService } from "../services/autosave-service.js";
import { openAuthModal } from "../components/auth-modal.js";
import { toast, toastSuccess } from "../components/toast.js";
import { toastFirestoreError } from "../utils/firestore-help.js";

export async function writerView({ params, router }) {
  const novel = await novelService.getNovel(params.novelId);
  if (!novel) {
    return {
      element: emptyState({
        iconName: "search",
        title: "ไม่พบนิยายเรื่องนี้",
        message: "นิยายอาจถูกลบไปแล้ว หรือลิงก์ไม่ถูกต้อง",
        action: el("a", { class: "btn btn--primary", href: "#/" }, "กลับไปที่หน้าหลัก"),
      }),
    };
  }

  if (!auth.user) {
    return {
      element: emptyState({
        iconName: "user",
        title: "ต้องเข้าสู่ระบบก่อน",
        message: "พื้นที่เขียนนิยายเป็นของผู้เขียนเรื่องนี้ กรุณาเข้าสู่ระบบก่อนเริ่มเขียน",
        action: el(
          "div",
          { class: "row", style: { justifyContent: "center" } },
          el(
            "button",
            {
              type: "button",
              class: "btn btn--primary",
              onclick: () => openAuthModal({ mode: "login", onSuccess: () => router.render() }),
            },
            "เข้าสู่ระบบ"
          ),
          el("a", { class: "btn btn--ghost", href: `#/novel/${novel.id}` }, "ดูรายละเอียดนิยาย")
        ),
      }),
    };
  }

  if (!novelService.isOwner(novel)) {
    return {
      element: emptyState({
        iconName: "x",
        title: "คุณไม่มีสิทธิ์เขียนนิยายเรื่องนี้",
        message: "เฉพาะเจ้าของเรื่องเท่านั้นที่แก้ไขเนื้อหาได้ แต่คุณยังอ่านนิยายเรื่องนี้ได้",
        action: el(
          "div",
          { class: "row", style: { justifyContent: "center" } },
          el("a", { class: "btn btn--primary", href: `#/novel/${novel.id}` }, "ไปที่หน้ารายละเอียด"),
          el("a", { class: "btn btn--ghost", href: "#/" }, "กลับหน้าหลัก")
        ),
      }),
    };
  }

  const chapter = await novelService.getChapter(novel, params.chapterId);
  if (!chapter) {
    return {
      element: emptyState({
        iconName: "search",
        title: "ไม่พบตอนที่ต้องการเขียน",
        message: "ตอนนี้อาจถูกลบไปแล้ว",
        action: el("a", { class: "btn btn--primary", href: `#/novel/${novel.id}/chapters` }, "กลับไปที่รายการตอน"),
      }),
    };
  }

  /* --------------------------------- Elements -------------------------------- */

  const titleInput = el("input", {
    class: "writer__title-input",
    type: "text",
    maxlength: "160",
    value: chapter.title,
    "aria-label": "ชื่อตอน",
  });

  const saveStatusEl = el("span", { class: "save-status", "aria-live": "polite" }, "พร้อมบันทึก");

  const statusToggle = el(
    "button",
    {
      type: "button",
      class: "status-toggle",
      title: "สลับสถานะ เผยแพร่ / แบบร่าง",
      onclick: () => togglePublish(),
    },
    el("span", { class: "status-toggle__dot" }),
    el("span", { class: "status-toggle__label" })
  );

  const saveButton = el("button", {
    type: "button",
    class: "btn btn--sm btn--primary",
    html: `${icon("save", { size: 15 })}<span>บันทึก</span>`,
    onclick: () => manualSave(),
  });

  const readButton = el("button", {
    type: "button",
    class: "icon-btn icon-btn--sm",
    "aria-label": "อ่านตอนนี้",
    html: icon("eye", { size: 16 }),
    onclick: () => router.navigate(`/read/${novel.id}/${chapter.id}`),
  });

  const counterWords = el("span", { class: "tool-counter", html: "คำ <strong>0</strong>" });
  const counterChars = el("span", { class: "tool-counter", html: "ตัวอักษร <strong>0</strong>" });
  const counterReadTime = el("span", { class: "tool-counter", html: "อ่านราว <strong>0</strong> นาที" });

  const fontValue = el("span", {}, `${settings.get("writerFontSize")}px`);
  const fontStepper = el(
    "div",
    { class: "stepper", role: "group", "aria-label": "ขนาดตัวอักษร" },
    el("button", { type: "button", "aria-label": "ลดขนาดตัวอักษร", html: icon("chevron-down", { size: 14 }), onclick: () => bumpFont(-1) }),
    fontValue,
    el("button", { type: "button", "aria-label": "เพิ่มขนาดตัวอักษร", html: icon("chevron-up", { size: 14 }), onclick: () => bumpFont(1) })
  );

  const themeButtons = THEMES.map((theme) =>
    el(
      "button",
      {
        type: "button",
        class: "segmented__btn",
        "data-theme-value": theme,
        title: `ธีม${THEME_LABELS[theme]}`,
        onclick: () => settings.set("theme", theme),
      },
      THEME_LABELS[theme]
    )
  );

  const themeSegmented = el(
    "div",
    { class: "segmented", role: "group", "aria-label": "ธีมหน้ากระดาษ" },
    themeButtons
  );

  const focusButton = el("button", {
    type: "button",
    class: "icon-btn icon-btn--sm icon-btn--soft",
    "aria-label": "โหมดโฟกัส (ซ่อนเมนู)",
    title: "โหมดโฟกัส",
    html: icon("maximize", { size: 15 }),
    onclick: () => {
      const active = document.body.classList.toggle("focus-mode");
      focusButton.innerHTML = icon(active ? "minimize" : "maximize", { size: 15 });
      setTimeout(() => editor.focus(), 30);
    },
  });

  const editor = el("textarea", {
    class: "writer__editor",
    spellcheck: "false",
    placeholder: "เริ่มเขียนเรื่องราวของคุณที่นี่…",
    "aria-label": "พื้นที่เขียนนิยาย",
  });
  editor.value = chapter.content || "";

  const writerRoot = el(
    "div",
    { class: "writer" },
    el(
      "div",
      { class: "writer__bar" },
      el(
        "a",
        {
          class: "back-link writer__back",
          href: `#/novel/${novel.id}/chapters`,
          title: "กลับไปที่รายการตอน",
          onclick: (event) => {
            event.preventDefault();
            router.navigate(`/novel/${novel.id}/chapters`);
          },
        },
        htmlIcon(icon("arrow-left", { size: 16 }))
      ),
      el("div", { class: "writer__chapter" }, titleInput),
      el("div", { class: "writer__actions" }, statusToggle, saveStatusEl, readButton, saveButton)
    ),
    el(
      "div",
      { class: "writer__toolbar" },
      el("div", { class: "writer__tool-group" }, counterWords, counterChars, counterReadTime),
      el(
        "div",
        { class: "writer__tool-group" },
        el("span", { class: "tool-counter" }, "ขนาด"),
        fontStepper,
        themeSegmented,
        focusButton
      )
    ),
    el("div", { class: "writer__paper" }, editor)
  );

  const element = el(
    "section",
    { class: "writer-page" },
    el(
      "div",
      { class: "row", style: { marginBottom: "var(--space-3)" } },
      el(
        "a",
        {
          class: "back-link",
          href: `#/novel/${novel.id}/chapters`,
          onclick: (event) => {
            event.preventDefault();
            router.navigate(`/novel/${novel.id}/chapters`);
          },
        },
        htmlIcon(icon("arrow-left", { size: 16 }), ` ${novel.title}`)
      )
    ),
    writerRoot
  );

  /* ------------------------------- ตัวแปรภายใน ------------------------------- */
  let savedAt = chapter.updatedAt;
  let destroyed = false;
  let lastStats = countText(editor.value);

  const autosave = new AutosaveService({
    delay: 700,
    onSave: async (text) => {
      await novelService.updateChapter(novel, chapter.id, { content: text });
      savedAt = Date.now();
    },
    onStatus: (status) => renderSaveStatus(status),
  });

  const titleSaver = debounce(async (value) => {
    try {
      await novelService.updateChapter(novel, chapter.id, { title: value });
      savedAt = Date.now();
    } catch (error) {
      toastFirestoreError(error, "บันทึกชื่อตอนไม่สำเร็จ");
    }
  }, 600);

  const refreshCounters = debounce(() => {
    lastStats = countText(editor.value);
    counterWords.innerHTML = `คำ <strong>${formatNumber(lastStats.words)}</strong>`;
    counterChars.innerHTML = `ตัวอักษร <strong>${formatNumber(lastStats.chars)}</strong>`;
    counterReadTime.innerHTML = `อ่านราว <strong>${formatNumber(readingMinutes(lastStats.words))}</strong> นาที`;
  }, 140);

  function htmlIcon(markup, suffixText = "") {
    const wrapper = document.createElement("span");
    wrapper.className = "row";
    wrapper.style.gap = "6px";
    wrapper.innerHTML = markup;
    if (suffixText) wrapper.appendChild(document.createTextNode(suffixText));
    return wrapper;
  }

  function applyTypography() {
    writerRoot.dataset.theme = settings.get("theme");
    writerRoot.style.setProperty("--writer-font-size", `${settings.get("writerFontSize")}px`);
    writerRoot.style.setProperty("--writer-line-height", String(settings.get("writerLineHeight")));
    fontValue.textContent = `${settings.get("writerFontSize")}px`;
    for (const button of themeButtons) {
      button.classList.toggle("is-active", button.dataset.themeValue === settings.get("theme"));
    }
  }

  function renderSaveStatus(status) {
    if (destroyed) return;
    saveStatusEl.className = `save-status save-status--${status}`;
    if (status === "saving") {
      saveStatusEl.textContent = "กำลังบันทึก…";
    } else if (status === "dirty") {
      saveStatusEl.textContent = "มีการแก้ไขที่ยังไม่บันทึก";
    } else if (status === "saved") {
      saveStatusEl.textContent = `บันทึกแล้ว ${formatClock(savedAt)}`;
    } else if (status === "error") {
      saveStatusEl.textContent = "บันทึกไม่สำเร็จ";
    } else {
      saveStatusEl.textContent = "พร้อมบันทึก";
    }
  }

  function formatClock(timestamp) {
    if (!timestamp) return "";
    try {
      return new Date(timestamp).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  }

  function autoGrow() {
    editor.style.height = "auto";
    editor.style.height = `${Math.max(editor.scrollHeight, 320)}px`;
  }

  function updateStatusLabel() {
    const isPublished = chapter.status === "published";
    statusToggle.classList.toggle("is-on", isPublished);
    statusToggle.setAttribute("aria-pressed", isPublished ? "true" : "false");
    statusToggle.querySelector(".status-toggle__label").textContent =
      CHAPTER_STATUS[chapter.status]?.label || "แบบร่าง";
  }

  function bumpFont(delta) {
    settings.bumpFontSize("writerFontSize", delta);
  }

  async function togglePublish() {
    const next = chapter.status === "published" ? "draft" : "published";
    try {
      await novelService.updateChapter(novel, chapter.id, { status: next });
      chapter.status = next;
      updateStatusLabel();
      toastSuccess(next === "published" ? "เผยแพร่ตอนนี้แล้ว" : "เปลี่ยนกลับเป็นแบบร่างแล้ว");
    } catch (error) {
      toastFirestoreError(error, "เปลี่ยนสถานะไม่สำเร็จ");
    }
  }

  async function manualSave() {
    try {
      if (titleSaver.pending()) await titleSaver.flush();
      if (autosave.hasPending) {
        await autosave.flush();
      } else {
        await autosave.save(editor.value);
      }
      toastSuccess("บันทึกตอนนี้เรียบร้อยแล้ว");
    } catch (error) {
      toastFirestoreError(error, "บันทึกไม่สำเร็จ กรุณาลองใหม่");
    }
  }

  function onInput() {
    autoGrow();
    autosave.schedule(editor.value);
    refreshCounters();
  }

  function onKeydown(event) {
    if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === "s") {
      event.preventDefault();
      manualSave();
    }
  }

  function onBeforeUnload(event) {
    if (!autosave.hasPending) return;
    autosave.flush().catch(() => {});
    event.preventDefault();
    event.returnValue = "";
    return "";
  }

  function onVisibilityChange() {
    if (document.visibilityState === "hidden" && autosave.hasPending) {
      autosave.flush().catch(() => {});
    }
  }

  function onEditorBlur() {
    if (autosave.hasPending) autosave.flush().catch(() => {});
  }

  async function destroy() {
    destroyed = true;
    window.removeEventListener("keydown", onKeydown);
    window.removeEventListener("beforeunload", onBeforeUnload);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    editor.removeEventListener("input", onInput);
    editor.removeEventListener("blur", onEditorBlur);
    unsubscribe();
    document.body.classList.remove("focus-mode");
    try {
      if (titleSaver.pending()) await titleSaver.flush();
      await autosave.destroy();
    } catch (error) {
      console.error("[Novelist] destroy writer error", error);
    }
  }

  const unsubscribe = settings.onChange(() => applyTypography());

  editor.addEventListener("input", onInput);
  editor.addEventListener("blur", onEditorBlur);
  titleInput.addEventListener("input", () => titleSaver(titleInput.value.trim() || "ตอนไม่มีชื่อ"));
  window.addEventListener("keydown", onKeydown);
  window.addEventListener("beforeunload", onBeforeUnload);
  document.addEventListener("visibilitychange", onVisibilityChange);

  router.setLeaveGuard(async () => {
    if (titleSaver.pending()) await titleSaver.flush();
    if (autosave.hasPending) await autosave.flush();
  });

  applyTypography();
  updateStatusLabel();
  renderSaveStatus("idle");
  autoGrow();
  refreshCounters();
  savedAt = chapter.updatedAt;

  requestAnimationFrame(() => {
    editor.focus();
    const length = editor.value.length;
    try {
      editor.setSelectionRange(length, length);
    } catch {
      /* บางเบราว์เซอร์ไม่อนุญาต */
    }
    window.scrollTo({ top: 0 });
  });


  return { element, destroy };
}
