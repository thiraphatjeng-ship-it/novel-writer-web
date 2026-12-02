/**
 * reader-view.js — โหมดทดลองอ่าน: แสดงเฉพาะตอนที่เผยแพร่แล้ว (เว้นแต่เปิดสวิตช์ดูตอนร่าง)
 */

import { el, icon, emptyState, formatNumber, formatRelative } from "../utils/dom.js";
import { repository } from "../store/repository.js";
import { THEME_LABELS, THEMES, settings } from "../services/settings-service.js";

export async function readerView({ params, router }) {
  const novel = repository.getNovel(params.novelId);
  if (!novel) {
    return {
      element: emptyState({
        iconName: "search",
        title: "ไม่พบนิยายเรื่องนี้",
        message: "นิยายอาจถูกลบไปแล้ว หรือลิงก์ไม่ถูกต้อง",
        action: el("a", { class: "btn btn--primary", href: "#/" }, "กลับไปที่ชั้นหนังสือ"),
      }),
    };
  }

  let includeDrafts = settings.get("readerIncludeDrafts") === true;
  const allChapters = await repository.listChapters(novel.id);
  let visibleChapters = filterChapters();

  if (!visibleChapters.length) {
    const back = el("a", { class: "btn btn--primary", href: `#/novel/${novel.id}/chapters` }, "กลับไปจัดการตอน");
    const toggle = el("button", {
      type: "button",
      class: "btn btn--ghost",
      onclick: async () => {
        await settings.set("readerIncludeDrafts", true);
        router.render();
      },
    }, "ดูตอนร่างทั้งหมด");
    return {
      element: emptyState({
        iconName: "eye",
        title: includeDrafts ? "ยังไม่มีตอนในเรื่องนี้" : "ยังไม่มีตอนที่เผยแพร่",
        message: includeDrafts
          ? "เพิ่มตอนแรกก่อนแล้วกลับมาอ่านอีกครั้ง"
          : "ตอนทั้งหมดยังเป็นแบบร่าง เปลี่ยนสถานะเป็น \"เผยแพร่แล้ว\" เพื่อให้อ่านได้ หรือกดดูตอนร่าง",
        action: el("div", { class: "row" }, toggle, back),
      }),
    };
  }

  let currentIndex = pickIndex();
  let chapter = await repository.getChapter(novel.id, visibleChapters[currentIndex].id);
  if (!chapter) {
    currentIndex = 0;
    chapter = await repository.getChapter(novel.id, visibleChapters[0].id);
  }

  /* --------------------------------- Elements -------------------------------- */

  const progressBar = el("div", { class: "reader__progress" });

  const fontValue = el("span", { class: "small", style: { minWidth: "42px", textAlign: "center" } }, `${settings.get("readerFontSize")}px`);

  const themeSelect = el(
    "select",
    {
      class: "select",
      style: { width: "132px", padding: "7px 34px 7px 12px" },
      "aria-label": "ธีมการอ่าน",
      onchange: (event) => settings.set("theme", event.target.value),
    },
    THEMES.map((theme) => el("option", { value: theme }, THEME_LABELS[theme]))
  );
  themeSelect.value = settings.get("theme");

  const tocButton = el("button", {
    type: "button",
    class: "btn btn--sm btn--ghost",
    html: `${icon("list", { size: 15 })}<span>สารบัญ</span>`,
    onclick: () => openToc(),
  });

  const draftsButton = el(
    "button",
    {
      type: "button",
      class: `btn btn--sm ${includeDrafts ? "btn--primary" : "btn--ghost"}`,
      title: "สลับการแสดงตอนที่เป็นแบบร่าง",
      onclick: async () => {
        await settings.set("readerIncludeDrafts", !includeDrafts);
        router.render();
      },
    },
    includeDrafts ? "ซ่อนตอนร่าง" : "ดูตอนร่าง"
  );

  const readerRoot = el(
    "div",
    { class: "reader" },
    progressBar,
    el(
      "div",
      { class: "reader__bar" },
      el(
        "div",
        { class: "row", style: { gap: "6px", flexWrap: "nowrap" } },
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
          htmlIcon(icon("arrow-left", { size: 16 }), "กลับ")
        ),
        el("span", { class: "reader__title-mini" }, `${novel.title} · ${chapter.title}`)
      ),
      el(
        "div",
        { class: "reader__tools" },
        el("button", {
          type: "button",
          class: "icon-btn icon-btn--sm",
          "aria-label": "ลดขนาดตัวอักษร",
          html: icon("chevron-down", { size: 14 }),
          onclick: () => bumpFont(-1),
        }),
        fontValue,
        el("button", {
          type: "button",
          class: "icon-btn icon-btn--sm",
          "aria-label": "เพิ่มขนาดตัวอักษร",
          html: icon("chevron-up", { size: 14 }),
          onclick: () => bumpFont(1),
        }),
        themeSelect,
        draftsButton,
        tocButton
      )
    ),
    buildArticle()
  );

  const scrim = el("div", { class: "reader__scrim", onclick: () => closeToc() });
  const tocPanel = buildTocPanel();

  const element = el("section", { class: "reader-page" }, readerRoot, scrim, tocPanel);

  function htmlIcon(markup, suffixText = "") {
    const wrapper = document.createElement("span");
    wrapper.className = "row";
    wrapper.style.gap = "6px";
    wrapper.innerHTML = markup;
    if (suffixText) wrapper.appendChild(document.createTextNode(suffixText));
    return wrapper;
  }

  function filterChapters() {
    return includeDrafts
      ? allChapters.slice()
      : allChapters.filter((item) => item.status === "published");
  }

  function pickIndex() {
    if (params.chapterId) {
      const index = visibleChapters.findIndex((item) => item.id === params.chapterId);
      if (index >= 0) return index;
    }
    const lastId = settings.getLastRead(novel.id);
    const lastIndex = visibleChapters.findIndex((item) => item.id === lastId);
    if (lastIndex >= 0) return lastIndex;
    return 0;
  }

  function buildArticle() {
    const paragraphs = String(chapter.content || "")
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    const content = el("div", { class: "reader__content" });
    if (paragraphs.length) {
      for (const paragraph of paragraphs) content.appendChild(el("p", {}, paragraph));
    } else {
      content.appendChild(el("p", { class: "muted" }, "ตอนนี้ยังไม่มีเนื้อหา"));
    }

    return el(
      "article",
      { class: "reader__article" },
      el("h1", { class: "reader__chapter-title" }, chapter.title),
      el(
        "p",
        { class: "reader__meta" },
        `${novel.title} · ตอนที่ ${formatNumber(currentIndex + 1)}/${formatNumber(visibleChapters.length)}` +
          ` · ${formatNumber(chapter.wordCount)} คำ` +
          ` · แก้ไข ${formatRelative(chapter.updatedAt)}`
      ),
      content,
      buildPager()
    );
  }

  function buildPager() {
    const previous = visibleChapters[currentIndex - 1];
    const next = visibleChapters[currentIndex + 1];

    const prevNode = previous
      ? el(
          "button",
          {
            type: "button",
            class: "btn btn--ghost",
            onclick: () => router.navigate(`/read/${novel.id}/${previous.id}`),
          },
          el("span", { html: icon("chevron-left", { size: 15 }) }),
          el("span", { class: "nowrap" }, previous.title)
        )
      : el("span");

    const nextNode = next
      ? el(
          "button",
          {
            type: "button",
            class: "btn btn--ghost",
            style: { marginLeft: "auto" },
            onclick: () => router.navigate(`/read/${novel.id}/${next.id}`),
          },
          el("span", { class: "nowrap" }, next.title),
          el("span", { html: icon("chevron-right", { size: 15 }) })
        )
      : el("span", { style: { marginLeft: "auto" } });

    return el("nav", { class: "reader__pager", "aria-label": "เปลี่ยนตอน" }, prevNode, nextNode);
  }

  function buildTocPanel() {
    const list = el("ul", { class: "reader__toc-list" });
    visibleChapters.forEach((item, index) => {
      const link = el(
        "a",
        {
          class: `reader__toc-link${item.id === chapter.id ? " is-current" : ""}`,
          href: `#/read/${novel.id}/${item.id}`,
          onclick: (event) => {
            event.preventDefault();
            closeToc();
            router.navigate(`/read/${novel.id}/${item.id}`);
          },
        },
        el("span", { class: "reader__toc-index" }, String(index + 1)),
        el("span", { class: "grow" }, item.title),
        item.status === "draft" ? el("span", { class: "badge badge--draft" }, "ร่าง") : null
      );
      list.appendChild(el("li", {}, link));
    });

    return el(
      "aside",
      { class: "reader__toc", "aria-label": "สารบัญ", "aria-hidden": "true" },
      el(
        "div",
        { class: "reader__toc-head" },
        el("span", {}, `สารบัญ · ${formatNumber(visibleChapters.length)} ตอน`),
        el("button", {
          type: "button",
          class: "icon-btn icon-btn--sm",
          "aria-label": "ปิดสารบัญ",
          html: icon("x", { size: 16 }),
          onclick: () => closeToc(),
        })
      ),
      list
    );
  }

  function openToc() {
    tocPanel.classList.add("is-open");
    tocPanel.setAttribute("aria-hidden", "false");
    scrim.classList.add("is-open");
  }

  function closeToc() {
    tocPanel.classList.remove("is-open");
    tocPanel.setAttribute("aria-hidden", "true");
    scrim.classList.remove("is-open");
  }

  function applyReaderSettings() {
    readerRoot.dataset.theme = settings.get("theme");
    readerRoot.style.setProperty("--reader-font-size", `${settings.get("readerFontSize")}px`);
    readerRoot.style.setProperty("--reader-line-height", String(settings.get("readerLineHeight")));
    fontValue.textContent = `${settings.get("readerFontSize")}px`;
    themeSelect.value = settings.get("theme");
  }

  function bumpFont(delta) {
    settings.bumpFontSize("readerFontSize", delta);
  }

  function onScroll() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    progressBar.style.width = `${(ratio * 100).toFixed(2)}%`;
  }

  function onKeydown(event) {
    if (event.key === "Escape") closeToc();
    if (event.target instanceof HTMLElement) {
      const tag = event.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    }
    if (event.key === "ArrowLeft") {
      const previous = visibleChapters[currentIndex - 1];
      if (previous) router.navigate(`/read/${novel.id}/${previous.id}`);
    } else if (event.key === "ArrowRight") {
      const next = visibleChapters[currentIndex + 1];
      if (next) router.navigate(`/read/${novel.id}/${next.id}`);
    }
  }

  const unsubscribe = settings.onChange(() => applyReaderSettings());

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("keydown", onKeydown);

  function destroy() {
    unsubscribe();
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("keydown", onKeydown);
  }

  applyReaderSettings();
  onScroll();
  settings.setLastRead(novel.id, chapter.id);


  return { element, destroy };
}
