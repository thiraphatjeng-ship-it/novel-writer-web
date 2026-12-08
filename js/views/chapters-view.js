/**
 * chapters-view.js — หน้าจัดการตอนของนิยายเรื่องหนึ่ง
 * รองรับเพิ่ม/แก้ไข/ลบ/เรียงลำดับ (Drag & Drop + ปุ่มเลื่อนขึ้นลง) และสลับสถานะ
 * ต้องเป็นเจ้าของนิยายและเข้าสู่ระบบก่อนจึงจะใช้งานได้
 */

import { el, icon, emptyState, formField, formatNumber, formatRelative } from "../utils/dom.js";
import { NOVEL_STATUS, CHAPTER_STATUS, VISIBILITY } from "../store/schema.js";
import { auth } from "../auth/auth-service.js";
import { novelService } from "../services/novel-service.js";
import { openModal, confirmDialog } from "../components/modal.js";
import { toastSuccess, toastWarning } from "../components/toast.js";
import { toastFirestoreError } from "../utils/firestore-help.js";
import { openAuthModal } from "../components/auth-modal.js";
import { openNovelForm } from "./novel-form.js";

export async function chaptersView({ params, router }) {
  let novel = await novelService.getNovel(params.novelId);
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
        message: "การจัดการนิยายและตอนเป็นพื้นที่ของเจ้าของเรื่อง กรุณาเข้าสู่ระบบด้วยบัญชีที่สร้างเรื่องนี้",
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
        title: "คุณไม่มีสิทธิ์จัดการนิยายเรื่องนี้",
        message: "เฉพาะเจ้าของเรื่องเท่านั้นที่เพิ่มหรือแก้ไขตอนได้ แต่คุณยังอ่านนิยายเรื่องนี้ได้ตามปกติ",
        action: el(
          "div",
          { class: "row", style: { justifyContent: "center" } },
          el("a", { class: "btn btn--primary", href: `#/novel/${novel.id}` }, "ไปที่หน้ารายละเอียด"),
          el("a", { class: "btn btn--ghost", href: "#/" }, "กลับหน้าหลัก")
        ),
      }),
    };
  }

  let chapters = await novelService.listChapters(novel);
  let dragId = null;

  const listElement = el("ol", { class: "chapter-list", "aria-label": "รายการตอน" });
  const heroStats = el("div", { class: "novel-hero__meta" });
  const heroBadges = el("div", { class: "novel-hero__meta" });
  let heroCover = null;
  let heroTitle = null;
  let heroDesc = null;

  const addButton = el("button", {
    type: "button",
    class: "btn btn--primary",
    html: `${icon("plus", { size: 16 })}<span>เพิ่มตอนใหม่</span>`,
    onclick: () => openCreateChapter(),
  });

  const element = el(
    "section",
    { class: "chapters-page" },
    el(
      "div",
      { class: "row", style: { marginBottom: "var(--space-3)" } },
      el(
        "a",
        {
          class: "back-link",
          href: `#/novel/${novel.id}`,
          onclick: (event) => {
            event.preventDefault();
            router.navigate(`/novel/${novel.id}`);
          },
        },
        html0(icon("arrow-left", { size: 16 }), "รายละเอียดนิยาย")
      )
    ),
    buildHero(),
    el(
      "div",
      { class: "section-title" },
      el("h2", {}, "รายการตอน"),
      el("div", { class: "row" }, el("span", { class: "small muted", id: "chapter-count" }), addButton)
    ),
    listElement
  );

  function html0(iconHtml, text) {
    const span = el("span", { class: "row", style: { gap: "6px" } });
    span.innerHTML = iconHtml;
    span.appendChild(el("span", {}, text));
    return span;
  }

  function buildHero() {
    const status = NOVEL_STATUS[novel.status] || NOVEL_STATUS.draft;
    const visibility = VISIBILITY[novel.visibility] || VISIBILITY.private;
    const cover = el("div", { class: "novel-hero__cover" });
    heroCover = cover;
    paintCover();
    heroTitle = el("h1", { class: "novel-hero__title" }, novel.title);
    heroDesc = el("p", { class: "novel-hero__desc" }, novel.synopsis || "ยังไม่มีคำโปรยสำหรับเรื่องนี้");

    heroBadges.replaceChildren(
      el("span", { class: `badge ${status.className}` }, status.label),
      el("span", { class: "badge badge--soft" }, novel.genre),
      el(
        "span",
        { class: `badge ${novel.visibility === "public" ? "badge--published" : "badge--draft"}` },
        visibility.label
      )
    );

    return el(
      "div",
      { class: "novel-hero" },
      cover,
      el(
        "div",
        { class: "novel-hero__info" },
        heroTitle,
        heroBadges,
        heroDesc,
        heroStats,
        el(
          "div",
          { class: "novel-hero__actions" },
          addButtonPlaceholder(),
          el("button", {
            type: "button",
            class: "btn btn--ghost",
            html: `${icon("eye", { size: 16 })}<span>อ่านตัวอย่าง</span>`,
            onclick: () => router.navigate(`/read/${novel.id}`),
          }),
          el("button", {
            type: "button",
            class: "btn btn--ghost",
            html: `${icon("edit", { size: 16 })}<span>แก้ไขข้อมูลเรื่อง</span>`,
            onclick: () =>
              openNovelForm({
                novel,
                router,
                onDone: () => {
                  reloadNovel().then(() => refreshHeroContent());
                },
              }),
          })
        )
      )
    );
  }

  function refreshHeroBadges() {
    const status = NOVEL_STATUS[novel.status] || NOVEL_STATUS.draft;
    const visibility = VISIBILITY[novel.visibility] || VISIBILITY.private;
    heroBadges.replaceChildren(
      el("span", { class: `badge ${status.className}` }, status.label),
      el("span", { class: "badge badge--soft" }, novel.genre),
      el(
        "span",
        { class: `badge ${novel.visibility === "public" ? "badge--published" : "badge--draft"}` },
        visibility.label
      )
    );
  }

  function paintCover() {
    if (!heroCover) return;
    heroCover.replaceChildren();
    if (novel.cover) {
      heroCover.appendChild(el("img", { src: novel.cover, alt: `ปกของ ${novel.title}` }));
    } else {
      heroCover.appendChild(
        el(
          "div",
          { class: "cover-fallback" },
          el("span", { html: icon("book", { size: 28 }) }),
          el("span", {}, "ไม่มีรูปปก")
        )
      );
    }
  }

  function refreshHeroContent() {
    if (heroTitle) heroTitle.textContent = novel.title;
    if (heroDesc) heroDesc.textContent = novel.synopsis || "ยังไม่มีคำโปรยสำหรับเรื่องนี้";
    paintCover();
    refreshHeroBadges();
    renderHeroStats();
  }

  function addButtonPlaceholder() {
    const button = addButton.cloneNode(true);
    button.addEventListener("click", () => openCreateChapter());
    return button;
  }

  function renderHeroStats() {
    heroStats.replaceChildren(
      el("span", {}, `${formatNumber(novel.chapterCount)} ตอน`),
      el("span", { class: "dot" }),
      el("span", {}, `${formatNumber(novel.publishedCount)} เผยแพร่แล้ว`),
      el("span", { class: "dot" }),
      el("span", {}, `${formatNumber(novel.wordCount)} คำ`),
      el("span", { class: "dot" }),
      el("span", {}, `แก้ไข ${formatRelative(novel.updatedAt)}`)
    );
  }

  function renderList() {
    listElement.replaceChildren();
    const countEl = element.querySelector("#chapter-count");
    if (countEl) {
      countEl.textContent = chapters.length ? `${formatNumber(chapters.length)} ตอน` : "";
    }

    if (!chapters.length) {
      listElement.appendChild(
        emptyState({
          iconName: "book",
          title: "ยังไม่มีตอนในเรื่องนี้",
          message: "เพิ่มตอนแรกเพื่อเริ่มเล่าเรื่อง แล้วระบบจะบันทึกให้อัตโนมัติขณะเขียน",
          action: (() => {
            const button = addButton.cloneNode(true);
            button.addEventListener("click", () => openCreateChapter());
            return button;
          })(),
        })
      );
      return;
    }

    chapters.forEach((chapter, index) => {
      listElement.appendChild(buildChapterItem(chapter, index));
    });
  }

  function buildChapterItem(chapter, index) {
    const isPublished = chapter.status === "published";

    const item = el("li", {
      class: "chapter-item",
      draggable: "true",
      "data-chapter-id": chapter.id,
    });

    const grip = el("button", {
      type: "button",
      class: "chapter-item__grip",
      "aria-label": `ลากเพื่อจัดลำดับ ${chapter.title}`,
      html: icon("grip", { size: 16 }),
      tabindex: "-1",
    });

    const toggle = el(
      "button",
      {
        type: "button",
        class: `status-toggle ${isPublished ? "is-on" : ""}`,
        "aria-pressed": isPublished ? "true" : "false",
        title: "คลิกเพื่อสลับสถานะเผยแพร่",
        onclick: () => toggleStatus(chapter),
      },
      el("span", { class: "status-toggle__dot" }),
      el("span", {}, CHAPTER_STATUS[chapter.status]?.label || "แบบร่าง")
    );

    item.append(
      grip,
      el("span", { class: "chapter-item__order" }, String(index + 1)),
      el(
        "div",
        { class: "chapter-item__main" },
        el("span", { class: "chapter-item__title" }, chapter.title),
        el(
          "span",
          { class: "chapter-item__meta" },
          el("span", {}, `${formatNumber(chapter.wordCount)} คำ`),
          el("span", { class: "dot" }),
          el("span", {}, `แก้ไข ${formatRelative(chapter.updatedAt)}`)
        )
      ),
      el("div", { class: "chapter-item__actions" }, toggle, buildMoveButtons(chapter), buildRowActions(chapter, index))
    );

    item.addEventListener("dragstart", (event) => {
      dragId = chapter.id;
      item.classList.add("is-dragging");
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", chapter.id);
      }
    });
    item.addEventListener("dragend", () => {
      dragId = null;
      item.classList.remove("is-dragging");
      listElement.querySelectorAll(".is-drop-target").forEach((node) => node.classList.remove("is-drop-target"));
    });
    item.addEventListener("dragover", (event) => {
      if (!dragId || dragId === chapter.id) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      item.classList.add("is-drop-target");
    });
    item.addEventListener("dragleave", () => item.classList.remove("is-drop-target"));
    item.addEventListener("drop", async (event) => {
      event.preventDefault();
      item.classList.remove("is-drop-target");
      if (!dragId || dragId === chapter.id) return;
      const rect = item.getBoundingClientRect();
      const placeAfter = event.clientY > rect.top + rect.height / 2;
      await commitReorder(dragId, chapter.id, placeAfter);
      dragId = null;
    });

    return item;
  }

  function buildMoveButtons(chapter) {
    return el(
      "div",
      { class: "row", style: { gap: "2px" } },
      el("button", {
        type: "button",
        class: "icon-btn icon-btn--sm",
        "aria-label": `เลื่อน ${chapter.title} ขึ้น`,
        html: icon("chevron-up", { size: 14 }),
        onclick: () => moveChapter(chapter, -1),
      }),
      el("button", {
        type: "button",
        class: "icon-btn icon-btn--sm",
        "aria-label": `เลื่อน ${chapter.title} ลง`,
        html: icon("chevron-down", { size: 14 }),
        onclick: () => moveChapter(chapter, 1),
      })
    );
  }

  function buildRowActions(chapter, index) {
    return el(
      "div",
      { class: "row", style: { gap: "2px" } },
      el("button", {
        type: "button",
        class: "icon-btn icon-btn--sm",
        "aria-label": `เขียน ${chapter.title}`,
        html: icon("edit", { size: 15 }),
        onclick: () => router.navigate(`/novel/${novel.id}/write/${chapter.id}`),
      }),
      el("button", {
        type: "button",
        class: "icon-btn icon-btn--sm",
        "aria-label": `เปลี่ยนชื่อ ${chapter.title}`,
        html: icon("list", { size: 15 }),
        onclick: () => openRenameChapter(chapter),
      }),
      el("button", {
        type: "button",
        class: "icon-btn icon-btn--sm icon-btn--danger",
        "aria-label": `ลบ ${chapter.title}`,
        html: icon("trash", { size: 15 }),
        onclick: () => deleteChapter(chapter, index),
      })
    );
  }

  async function toggleStatus(chapter) {
    const nextStatus = chapter.status === "published" ? "draft" : "published";
    try {
      await novelService.updateChapter(novel, chapter.id, { status: nextStatus });
      await reload();
      toastSuccess(nextStatus === "published" ? "เผยแพร่ตอนนี้แล้ว" : "เปลี่ยนกลับเป็นแบบร่างแล้ว");
    } catch (error) {
      toastFirestoreError(error, "เปลี่ยนสถานะไม่สำเร็จ");
    }
  }

  async function reloadNovel() {
    const fresh = await novelService.getNovel(novel.id);
    if (fresh) novel = fresh;
    return novel;
  }

  async function reload() {
    chapters = await novelService.listChapters(novel);
    await reloadNovel();
    refreshHeroContent();
    renderList();
  }

  function openCreateChapter() {
    const suggested = `ตอนที่ ${chapters.length + 1}`;
    const titleInput = el("input", {
      class: "input",
      type: "text",
      maxlength: "160",
      value: suggested,
      placeholder: "ชื่อตอน",
    });
    const statusSelect = el(
      "select",
      { class: "select" },
      Object.entries(CHAPTER_STATUS).map(([value, meta]) => el("option", { value }, meta.label))
    );

    const body = el(
      "div",
      { class: "stack" },
      formField("ชื่อตอน", titleInput, "สามารถเปลี่ยนชื่อได้ภายหลัง"),
      formField("สถานะ", statusSelect, "เลือกแบบร่างไว้ก่อน แล้วค่อยเผยแพร่เมื่อพร้อม")
    );

    openModal({
      title: "เพิ่มตอนใหม่",
      content: body,
      actions: [
        { label: "ยกเลิก", variant: "ghost" },
        {
          label: "สร้างตอน",
          variant: "primary",
          onClick: async () => {
            const title = titleInput.value.trim();
            if (!title) {
              toastWarning("กรุณากรอกชื่อตอน");
              titleInput.focus();
              return false;
            }
            try {
              const chapter = await novelService.createChapter(novel, {
                title,
                status: statusSelect.value,
              });
              toastSuccess("สร้างตอนใหม่แล้ว เริ่มเขียนได้เลย");
              router.navigate(`/novel/${novel.id}/write/${chapter.id}`);
            } catch (error) {
              toastFirestoreError(error, "สร้างตอนไม่สำเร็จ");
              return false;
            }
          },
        },
      ],
    });
  }

  function openRenameChapter(chapter) {
    const input = el("input", { class: "input", type: "text", maxlength: "160", value: chapter.title });
    openModal({
      title: "เปลี่ยนชื่อตอน",
      content: formField("ชื่อตอน", input),
      actions: [
        { label: "ยกเลิก", variant: "ghost" },
        {
          label: "บันทึก",
          variant: "primary",
          onClick: async () => {
            const title = input.value.trim();
            if (!title) {
              toastWarning("กรุณากรอกชื่อตอน");
              return false;
            }
            try {
              await novelService.updateChapter(novel, chapter.id, { title });
              await reload();
              toastSuccess("เปลี่ยนชื่อตอนแล้ว");
            } catch (error) {
              toastFirestoreError(error, "เปลี่ยนชื่อไม่สำเร็จ");
              return false;
            }
          },
        },
      ],
    });
  }

  async function deleteChapter(chapter, index) {
    const ok = await confirmDialog({
      title: "ลบตอนนี้?",
      message: `"${chapter.title || `ตอนที่ ${index + 1}`}" และเนื้อหาทั้งหมดจะถูกลบอย่างถาวร`,
      confirmText: "ลบตอน",
      danger: true,
    });
    if (!ok) return;
    try {
      await novelService.deleteChapter(novel, chapter.id);
      await reload();
      toastSuccess("ลบตอนเรียบร้อยแล้ว");
    } catch (error) {
      toastFirestoreError(error, "ลบตอนไม่สำเร็จ");
    }
  }

  async function moveChapter(chapter, direction) {
    try {
      await novelService.moveChapter(novel, chapter.id, direction);
      await reload();
    } catch (error) {
      toastFirestoreError(error, "จัดลำดับไม่สำเร็จ");
    }
  }

  async function commitReorder(sourceId, targetId, placeAfter) {
    const ids = chapters.map((chapter) => chapter.id).filter((id) => id !== sourceId);
    const targetIndex = ids.indexOf(targetId);
    if (targetIndex === -1) return;
    ids.splice(placeAfter ? targetIndex + 1 : targetIndex, 0, sourceId);
    try {
      await novelService.reorderChapters(novel, ids);
      await reload();
      toastSuccess("จัดลำดับตอนใหม่แล้ว");
    } catch (error) {
      toastFirestoreError(error, "จัดลำดับไม่สำเร็จ");
    }
  }

  renderHeroStats();
  renderList();

  return { element };
}
