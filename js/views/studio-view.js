/**
 * studio-view.js — สตูดิโอของนักเขียน: นิยายของฉัน + รายการติดตาม/คั่นหน้า
 */

import { el, icon, formatNumber, formatRelative, emptyState } from "../utils/dom.js";
import { GENRES } from "../store/schema.js";
import { auth } from "../auth/auth-service.js";
import { novelService } from "../services/novel-service.js";
import { engagement } from "../services/engagement-service.js";
import { exportBackup, importBackup, readBackupFile, summarizeBackup } from "../services/backup-service.js";
import { fetchSeedPayload, findDuplicateTitles, applySeed } from "../services/seed-service.js";
import { novelCard } from "../components/novel-card.js";
import { openNovelForm } from "./novel-form.js";
import { openAuthModal } from "../components/auth-modal.js";
import { openModal, confirmDialog } from "../components/modal.js";
import { toast, toastSuccess, toastError } from "../components/toast.js";
import { toastFirestoreError } from "../utils/firestore-help.js";

export async function studioView({ router, query }) {
  if (!auth.user) {
    return buildGuestStudio(router);
  }

  let activeTab = query?.get("tab") === "bookmarks" ? "bookmarks" : "own";
  const state = { search: "", genre: "all", sort: "updated" };

  let ownNovels = [];
  let bookmarkEntries = [];
  let stats = { novels: 0, chapters: 0, words: 0, published: 0 };

  const statsStrip = el("div", { class: "stat-strip" });
  const ownGrid = el("div", { class: "novel-grid" });
  const bookmarkHost = el("div", { class: "bookmark-list" });
  const bookmarkCountEl = el("span", { class: "small muted" }, "0 เรื่อง");
  const resultInfo = el("p", { class: "small muted" });

  const searchInput = el("input", {
    class: "input",
    type: "search",
    placeholder: "ค้นหานิยายของฉัน…",
    "aria-label": "ค้นหานิยายของฉัน",
  });
  const genreSelect = el(
    "select",
    { class: "select", "aria-label": "กรองหมวดหมู่", style: { width: "172px" } },
    el("option", { value: "all" }, "ทุกหมวดหมู่"),
    GENRES.map((genre) => el("option", { value: genre }, genre))
  );
  const sortSelect = el(
    "select",
    { class: "select", "aria-label": "เรียงลำดับ", style: { width: "172px" } },
    el("option", { value: "updated" }, "แก้ไขล่าสุด"),
    el("option", { value: "created" }, "สร้างล่าสุด"),
    el("option", { value: "views" }, "ยอดอ่านมากสุด"),
    el("option", { value: "words" }, "จำนวนคำมากสุด"),
    el("option", { value: "title" }, "ชื่อ ก-ฮ")
  );

  const fileInput = el("input", { type: "file", accept: ".json,application/json", hidden: true });

  const createButton = el("button", {
    type: "button",
    class: "btn btn--primary",
    html: `${icon("plus", { size: 16 })}<span>สร้างเรื่องใหม่</span>`,
    onclick: () => openNovelForm({ router, onDone: () => refresh() }),
  });

  const exportButton = el("button", {
    type: "button",
    class: "btn btn--ghost",
    html: `${icon("download", { size: 16 })}<span>สำรองข้อมูล</span>`,
    onclick: handleExport,
  });

  const importButton = el("button", {
    type: "button",
    class: "btn btn--ghost",
    html: `${icon("upload", { size: 16 })}<span>นำเข้า</span>`,
    onclick: () => fileInput.click(),
  });

  const seedButton = buildSeedButton();

  const ownPanel = el(
    "div",
    { class: "studio-panel" },
    el(
      "div",
      { class: "studio-toolbar" },
      el("div", { class: "search" }, el("span", { class: "search__icon", html: icon("search", { size: 17 }) }), searchInput),
      genreSelect,
      sortSelect,
      el("span", { class: "grow" }),
      resultInfo
    ),
    ownGrid
  );

  const bookmarkPanel = el(
    "div",
    { class: "studio-panel", hidden: true },
    el(
      "div",
      { class: "studio-toolbar" },
      el("div", { class: "studio-toolbar__note" }, el("span", { html: icon("bookmark", { size: 16 }) }), el("span", {}, "นิยายที่คุณกดติดตามไว้ จะแสดงตำแหน่งตอนที่อ่านล่าสุดให้กลับไปอ่านต่อได้ง่าย")),
      el("span", { class: "grow" }),
      bookmarkCountEl
    ),
    bookmarkHost
  );

  const tabs = el(
    "div",
    { class: "studio-tabs", role: "tablist", "aria-label": "เลือกหมวดในสตูดิโอ" },
    tabButton("own", "นิยายของฉัน", "library"),
    tabButton("bookmarks", "ติดตาม / คั่นหน้า", "bookmark")
  );

  const pageHead = el(
    "div",
    { class: "page-head" },
    el(
      "div",
      { class: "page-head__titles" },
      el("h1", {}, "สตูดิโอของฉัน"),
      el(
        "p",
        {},
        `สวัสดี ${auth.displayName} — เขียนเรื่องใหม่ จัดการตอน และติดตามนิยายที่ชอบได้ที่นี่`
      )
    ),
    el("div", { class: "page-head__actions" }, exportButton, importButton, seedButton, createButton)
  );

  const element = el(
    "section",
    { class: "studio" },
    pageHead,
    statsStrip,
    tabs,
    ownPanel,
    bookmarkPanel,
    fileInput
  );

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    try {
      const payload = await readBackupFile(file);
      openImportModal(payload, file.name);
    } catch (error) {
      toastError(error?.message || "อ่านไฟล์สำรองไม่สำเร็จ", { duration: 5200 });
    }
  });

  searchInput.addEventListener("input", () => {
    state.search = searchInput.value;
    renderOwn();
  });
  genreSelect.addEventListener("change", () => {
    state.genre = genreSelect.value;
    renderOwn();
  });
  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    renderOwn();
  });

  function tabButton(tab, label, iconName) {
    return el(
      "button",
      {
        type: "button",
        class: `studio-tab${activeTab === tab ? " is-active" : ""}`,
        role: "tab",
        "aria-selected": activeTab === tab ? "true" : "false",
        dataset: { tab },
        html: `${icon(iconName, { size: 17 })}<span>${label}</span>`,
        onclick: () => switchTab(tab),
      }
    );
  }

  function switchTab(tab) {
    activeTab = tab;
    for (const node of tabs.querySelectorAll(".studio-tab")) {
      const isActive = node.dataset.tab === tab;
      node.classList.toggle("is-active", isActive);
      node.setAttribute("aria-selected", isActive ? "true" : "false");
    }
    ownPanel.hidden = tab !== "own";
    bookmarkPanel.hidden = tab !== "bookmarks";
    if (tab === "bookmarks") loadBookmarks();
  }

  async function loadOwn() {
    ownNovels = await novelService.listOwn(auth.user.uid);
    stats = await novelService.getOwnStats(auth.user.uid);
    renderStats();
    renderOwn();
  }

  function renderStats() {
    statsStrip.replaceChildren(
      statCard("เรื่องของฉัน", formatNumber(stats.novels)),
      statCard("ตอนทั้งหมด", formatNumber(stats.chapters)),
      statCard("จำนวนคำรวม", formatNumber(stats.words)),
      statCard("เผยแพร่สาธารณะ", formatNumber(stats.published))
    );
  }

  function renderOwn() {
    const filtered = filterOwn();
    ownGrid.replaceChildren();

    if (!filtered.length) {
      const filtering = Boolean(state.search.trim()) || state.genre !== "all";
      ownGrid.appendChild(
        emptyState({
          iconName: filtering ? "search" : "book",
          title: filtering ? "ไม่พบนิยายที่ตรงกับเงื่อนไข" : "ยังไม่มีนิยายในสตูดิโอ",
          message: filtering
            ? "ลองเปลี่ยนคำค้นหาหรือหมวดหมู่อื่น"
            : "เริ่มสร้างเรื่องแรก หรือโหลดนิยายตั้งต้นเพื่อทดลองระบบ",
          action: filtering
            ? null
            : el(
                "div",
                { class: "row", style: { justifyContent: "center" } },
                buildSeedButton({ variant: "btn--soft" }),
                el(
                  "button",
                  {
                    type: "button",
                    class: "btn btn--primary",
                    html: `${icon("plus", { size: 16 })}<span>สร้างเรื่องใหม่</span>`,
                    onclick: () => openNovelForm({ router, onDone: () => refresh() }),
                  },
                  ""
                )
              ),
        })
      );
      resultInfo.textContent = "";
      return;
    }

    for (const novel of filtered) {
      ownGrid.appendChild(
        novelCard(novel, {
          router,
          actions: [
            actionButton("จัดการตอน", "list", () => router.navigate(`/novel/${novel.id}/chapters`)),
            actionButton(
              novel.visibility === "public" ? "ซ่อนจากหน้าหลัก" : "เผยแพร่สาธารณะ",
              novel.visibility === "public" ? "eye" : "upload",
              () => toggleVisibility(novel),
              novel.visibility === "public" ? "" : "btn--soft"
            ),
            actionButton("แก้ไขข้อมูล", "edit", () => openNovelForm({ novel, router, onDone: () => refresh() })),
            actionButton("ลบเรื่องนี้", "trash", () => deleteNovel(novel), "icon-btn--danger"),
          ],
        })
      );
    }
    resultInfo.textContent = `แสดง ${formatNumber(filtered.length)} จาก ${formatNumber(ownNovels.length)} เรื่อง`;
  }

  function filterOwn() {
    const keyword = state.search.trim().toLowerCase();
    const filtered = ownNovels.filter((novel) => {
      if (state.genre !== "all" && novel.genre !== state.genre) return false;
      if (!keyword) return true;
      const haystack = `${novel.title} ${novel.synopsis} ${novel.genre} ${(novel.tags || []).join(" ")}`.toLowerCase();
      return haystack.includes(keyword);
    });
    return filtered;
  }

  async function loadBookmarks() {
    bookmarkHost.replaceChildren(el("p", { class: "comments__loading" }, "กำลังโหลดรายการติดตาม…"));
    bookmarkEntries = await engagement.listBookmarks(auth.user.uid);
    bookmarkCountEl.textContent = `${formatNumber(bookmarkEntries.length)} เรื่อง`;
    bookmarkHost.replaceChildren();

    if (!bookmarkEntries.length) {
      bookmarkHost.appendChild(
        emptyState({
          iconName: "bookmark",
          title: "ยังไม่มีนิยายที่ติดตาม",
          message: "กดปุ่มติดตามในหน้ารายละเอียดนิยาย แล้วเรื่องนั้นจะมาอยู่ที่นี่",
          action: el("a", { class: "btn btn--primary", href: "#/" }, "ไปเลือกนิยายที่หน้าหลัก"),
        })
      );
      return;
    }

    for (const entry of bookmarkEntries) {
      const novel = await novelService.getNovel(entry.novelId);
      if (!novel) continue;
      let chapterTitle = "";
      if (entry.lastReadChapterId) {
        try {
          const chapter = await novelService.getChapter(novel, entry.lastReadChapterId);
          chapterTitle = chapter?.title || "";
        } catch {
          /* ไม่เป็นไร */
        }
      }
      bookmarkHost.appendChild(buildBookmarkRow(novel, entry, chapterTitle));
    }

    if (!bookmarkHost.childElementCount) {
      bookmarkHost.appendChild(
        emptyState({
          iconName: "bookmark",
          title: "ไม่พบนิยายที่ติดตาม",
          message: "นิยายบางเรื่องอาจถูกลบไปแล้ว",
        })
      );
    }
  }

  function buildBookmarkRow(novel, entry, chapterTitle) {
    const cover = el("div", { class: "bookmark-row__cover" });
    if (novel.coverThumb || novel.cover) {
      cover.appendChild(el("img", { src: novel.coverThumb || novel.cover, alt: "", loading: "lazy" }));
    } else {
      cover.appendChild(el("div", { class: "cover-fallback" }, el("span", { html: icon("book", { size: 22 }) })));
    }

    return el(
      "article",
      { class: "bookmark-row" },
      cover,
      el(
        "div",
        { class: "bookmark-row__body" },
        el("strong", { class: "bookmark-row__title" }, novel.title),
        el("span", { class: "small muted" }, novel.authorName || "ไม่ระบุนามปากกา"),
        el(
          "span",
          { class: "bookmark-row__chapter" },
          chapterTitle ? `อ่านล่าสุด: ${chapterTitle}` : "ยังไม่ได้เริ่มอ่าน"
        ),
        el(
          "span",
          { class: "tiny faint" },
          `${formatNumber(novel.publishedCount || novel.chapterCount)} ตอน · ติดตามเมื่อ ${formatRelative(entry.addedAt)}`
        )
      ),
      el(
        "div",
        { class: "bookmark-row__actions" },
        el(
          "button",
          {
            type: "button",
            class: "btn btn--sm btn--primary",
            html: `${icon("book", { size: 15 })}<span>${entry.lastReadChapterId ? "อ่านต่อ" : "เริ่มอ่าน"}</span>`,
            onclick: () => {
              if (entry.lastReadChapterId) router.navigate(`/read/${novel.id}/${entry.lastReadChapterId}`);
              else router.navigate(`/novel/${novel.id}`);
            },
          }
        ),
        el(
          "button",
          {
            type: "button",
            class: "btn btn--sm btn--ghost",
            html: `${icon("x", { size: 15 })}<span>เลิกติดตาม</span>`,
            onclick: async () => {
              try {
                await engagement.toggleBookmark(novel, "");
                toastSuccess("เลิกติดตามนิยายแล้ว");
                loadBookmarks();
              } catch (error) {
                toastFirestoreError(error, "เลิกติดตามไม่สำเร็จ");
              }
            },
          }
        )
      )
    );
  }

  async function toggleVisibility(novel) {
    const next = novel.visibility === "public" ? "private" : "public";
    try {
      await novelService.updateNovel(novel, { visibility: next });
      toastSuccess(next === "public" ? "เผยแพร่บนหน้าหลักแล้ว" : "ซ่อนนิยายจากหน้าหลักแล้ว");
      await loadOwn();
    } catch (error) {
      toastFirestoreError(error, "เปลี่ยนการมองเห็นไม่สำเร็จ");
    }
  }

  async function deleteNovel(novel) {
    const ok = await confirmDialog({
      title: "ลบนิยายเรื่องนี้?",
      message: `"${novel.title}" และตอนทั้งหมด ${formatNumber(novel.chapterCount)} ตอนจะถูกลบอย่างถาวร ไม่สามารถกู้คืนได้`,
      confirmText: "ลบเรื่องนี้",
      danger: true,
    });
    if (!ok) return;
    try {
      await novelService.deleteNovel(novel);
      toastSuccess("ลบนิยายเรียบร้อยแล้ว");
      await loadOwn();
    } catch (error) {
      toastFirestoreError(error, "ลบนิยายไม่สำเร็จ");
    }
  }

  async function handleExport() {
    try {
      const payload = await exportBackup();
      toastSuccess(`สำรองข้อมูลแล้ว ${payload.novels.length} เรื่อง`);
    } catch (error) {
      console.error(error);
      toastFirestoreError(error, "สำรองข้อมูลไม่สำเร็จ");
    }
  }

  /* -------------------------------- นิยายตั้งต้น -------------------------------- */

  function buildSeedButton({ variant = "btn--soft" } = {}) {
    const button = el("button", {
      type: "button",
      class: `btn ${variant}`,
      html: `${icon("book", { size: 16 })}<span>โหลดนิยายตั้งต้น</span>`,
    });
    button.addEventListener("click", () => handleLoadSeed(button));
    return button;
  }

  async function handleLoadSeed(button) {
    if (button.dataset.loading === "true") return;
    const original = button.innerHTML;
    button.dataset.loading = "true";
    button.disabled = true;
    button.innerHTML = `${icon("clock", { size: 16 })}<span>กำลังโหลด…</span>`;
    try {
      const payload = await fetchSeedPayload();
      openSeedModal(payload);
    } catch (error) {
      console.error(error);
      toastFirestoreError(error, "โหลดนิยายตั้งต้นไม่สำเร็จ");
    } finally {
      button.dataset.loading = "false";
      button.disabled = false;
      button.innerHTML = original;
    }
  }

  function openSeedModal(payload) {
    const summary = summarizeBackup(payload);
    const duplicates = findDuplicateTitles(payload);
    const modeName = `novelist-seed-mode-${Date.now()}`;

    const mergeRadio = el("input", { type: "radio", name: modeName, value: "merge", checked: true });
    const replaceRadio = el("input", { type: "radio", name: modeName, value: "replace" });

    const body = el(
      "div",
      { class: "stack" },
      el(
        "div",
        { class: "import-summary" },
        el("p", {}, el("strong", {}, "ชุดนิยายตั้งต้นจาก Notion")),
        el(
          "p",
          { class: "small muted" },
          `พบ ${formatNumber(summary.novels)} เรื่อง · ${formatNumber(summary.chapters)} ตอน` +
            (summary.exportedAt ? ` · จัดทำเมื่อ ${formatRelative(new Date(summary.exportedAt).getTime())}` : "")
        ),
        summary.titles.length
          ? el("p", { class: "small faint" }, `เรื่อง: ${summary.titles.join(" · ")}${summary.novels > 4 ? " …" : ""}`)
          : null
      ),
      duplicates.length
        ? el(
            "p",
            { class: "import-warning" },
            `พบเรื่องชื่อซ้ำ: ${duplicates.join(" · ")} — ถ้าเลือก "รวมเข้ากับข้อมูลเดิม" จะได้สำเนาเพิ่มอีกชุด`
          )
        : null,
      el(
        "div",
        { class: "stack", style: { gap: "10px" } },
        optionCard(mergeRadio, "รวมเข้ากับข้อมูลเดิม", "เก็บนิยายที่มีอยู่ไว้ แล้วเพิ่มชุดนี้เป็นเรื่องใหม่ (แนะนำ)"),
        optionCard(replaceRadio, "แทนที่ข้อมูลของฉัน", "ลบนิยายทุกเรื่องที่คุณเป็นเจ้าของก่อน แล้วนำเข้าเฉพาะชุดตั้งต้น")
      )
    );

    openModal({
      title: "โหลดนิยายตั้งต้น",
      description: auth.isFirebase
        ? "นำเข้านิยายชุดตัวอย่างเข้าสู่บัญชีของคุณบน Firestore อาจใช้เวลาสักครู่"
        : "นำเข้านิยายที่เตรียมไว้ล่วงหน้าลงในเบราว์เซอร์นี้",
      size: "lg",
      content: body,
      actions: [
        { label: "ยกเลิก", variant: "ghost" },
        {
          label: "นำเข้านิยาย",
          variant: "primary",
          onClick: async () => {
            const mode = replaceRadio.checked ? "replace" : "merge";
            try {
              const result = await applySeed(payload, mode);
              toastSuccess(`นำเข้าสำเร็จ ${result.novels} เรื่อง · ${result.chapters} ตอน`);
              await refresh();
            } catch (error) {
              console.error(error);
              toastFirestoreError(error, "นำเข้านิยายตั้งต้นไม่สำเร็จ");
              return false;
            }
          },
        },
      ],
    });
  }

  function openImportModal(payload, filename) {
    const summary = summarizeBackup(payload);
    const modeName = `novelist-import-mode-${Date.now()}`;
    const mergeRadio = el("input", { type: "radio", name: modeName, value: "merge", checked: true });
    const replaceRadio = el("input", { type: "radio", name: modeName, value: "replace" });

    const body = el(
      "div",
      { class: "stack" },
      el(
        "div",
        { class: "import-summary" },
        el("p", {}, el("strong", {}, filename)),
        el(
          "p",
          { class: "small muted" },
          `พบ ${formatNumber(summary.novels)} เรื่อง · ${formatNumber(summary.chapters)} ตอน` +
            (summary.exportedAt ? ` · สำรองเมื่อ ${formatRelative(new Date(summary.exportedAt).getTime())}` : "")
        ),
        summary.titles.length
          ? el("p", { class: "small faint" }, `ตัวอย่าง: ${summary.titles.join(" · ")}${summary.novels > 4 ? " …" : ""}`)
          : null
      ),
      el(
        "div",
        { class: "stack", style: { gap: "10px" } },
        optionCard(mergeRadio, "รวมเข้ากับข้อมูลเดิม", "เก็บนิยายที่มีอยู่ไว้ทั้งหมด แล้วเพิ่มเรื่องจากไฟล์เป็นชุดใหม่ (แนะนำ)"),
        optionCard(replaceRadio, "แทนที่ข้อมูลของฉัน", "ลบนิยายทุกเรื่องที่คุณเป็นเจ้าของก่อน แล้วนำเข้าเฉพาะข้อมูลจากไฟล์")
      )
    );

    openModal({
      title: "นำเข้าข้อมูลสำรอง",
      description: "เลือกวิธีนำเข้าข้อมูลให้เหมาะกับสถานการณ์ของคุณ",
      size: "lg",
      content: body,
      actions: [
        { label: "ยกเลิก", variant: "ghost" },
        {
          label: "นำเข้าข้อมูล",
          variant: "primary",
          onClick: async () => {
            const mode = replaceRadio.checked ? "replace" : "merge";
            try {
              const result = await importBackup(payload, mode);
              toastSuccess(`นำเข้าสำเร็จ ${result.novels} เรื่อง · ${result.chapters} ตอน`);
              await refresh();
            } catch (error) {
              toastFirestoreError(error, "นำเข้าข้อมูลไม่สำเร็จ");
              return false;
            }
          },
        },
      ],
    });
  }

  async function refresh() {
    await loadOwn();
    if (activeTab === "bookmarks") await loadBookmarks();
  }

  const unsubscribe = auth.onChange((user) => {
    if (!user) router.render();
  });

  await loadOwn();
  renderStats();
  if (activeTab === "bookmarks") await loadBookmarks();

  return {
    element,
    destroy() {
      unsubscribe();
    },
  };
}

function buildGuestStudio(router) {
  const element = el(
    "section",
    { class: "studio studio--guest" },
    el(
      "div",
      { class: "page-head" },
      el(
        "div",
        { class: "page-head__titles" },
        el("h1", {}, "สตูดิโอของฉัน"),
        el("p", {}, "พื้นที่สำหรับนักเขียน — สร้างนิยาย จัดการตอน และติดตามเรื่องที่ชอบ")
      )
    ),
    el(
      "div",
      { class: "auth-gate" },
      el("div", { class: "auth-gate__icon", html: icon("edit", { size: 30 }) }),
      el("h2", {}, "เข้าสู่ระบบเพื่อเริ่มเขียน"),
      el(
        "p",
        { class: "muted" },
        "สมาชิกสามารถสร้างนิยาย เพิ่มตอน เผยแพร่บนหน้าหลัก ติดตามนิยาย และคอมเมนต์ได้ฟรี"
      ),
      el(
        "div",
        { class: "row", style: { justifyContent: "center" } },
        el(
          "button",
          {
            type: "button",
            class: "btn btn--primary",
            onclick: () =>
              openAuthModal({ mode: "register", onSuccess: () => router.render() }),
          },
          "สมัครสมาชิกฟรี"
        ),
        el(
          "button",
          {
            type: "button",
            class: "btn btn--ghost",
            onclick: () =>
              openAuthModal({ mode: "login", onSuccess: () => router.render() }),
          },
          "เข้าสู่ระบบ"
        )
      ),
      el(
        "ul",
        { class: "auth-gate__features" },
        el("li", { html: `${icon("check", { size: 15 })}<span>สร้างนิยายไม่จำกัดจำนวน</span>` }),
        el("li", { html: `${icon("check", { size: 15 })}<span>เลือกเผยแพร่สาธารณะหรือเก็บเป็นส่วนตัว</span>` }),
        el("li", { html: `${icon("check", { size: 15 })}<span>ติดตามนิยายและกลับไปอ่านต่อได้ทุกอุปกรณ์ (โหมด Firebase)</span>` })
      )
    )
  );
  return { element };
}

function statCard(label, value) {
  return el(
    "div",
    { class: "stat" },
    el("div", { class: "stat__label" }, label),
    el("div", { class: "stat__value" }, value)
  );
}

function actionButton(label, iconName, onClick, extraClass = "") {
  return el("button", {
    type: "button",
    class: `icon-btn icon-btn--sm ${extraClass}`.trim(),
    title: label,
    "aria-label": label,
    html: icon(iconName, { size: 15 }),
    onclick: onClick,
  });
}

function optionCard(radio, title, description) {
  return el(
    "label",
    { class: "import-option" },
    el("div", { class: "import-option__head" }, radio, el("strong", {}, title)),
    el("p", { class: "import-option__desc" }, description)
  );
}
