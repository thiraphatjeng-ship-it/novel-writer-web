/**
 * dashboard-view.js — หน้าชั้นหนังสือ (รายการนิยายทั้งหมด)
 */

import { el, icon, formatNumber, formatRelative, formatBytes, emptyState, formField } from "../utils/dom.js";
import { debounce } from "../utils/debounce.js";
import { repository } from "../store/repository.js";
import { GENRES, NOVEL_STATUS } from "../store/schema.js";
import { exportBackup, importBackup, readBackupFile, summarizeBackup } from "../services/backup-service.js";
import { fetchSeedPayload, findDuplicateTitles, applySeed } from "../services/seed-service.js";
import { openModal, confirmDialog } from "../components/modal.js";
import { createCoverPicker } from "../components/cover-picker.js";
import { toast, toastSuccess, toastError } from "../components/toast.js";
import { toastFirestoreError } from "../utils/firestore-help.js";

export async function dashboardView({ router }) {
  const state = { search: "", genre: "all", sort: "updated" };

  const grid = el("div", { class: "novel-grid" });
  const statsStrip = el("div", { class: "stat-strip" });
  const resultInfo = el("p", { class: "small muted" });

  const searchInput = el("input", {
    class: "input",
    type: "search",
    placeholder: "ค้นหาชื่อเรื่อง คำโปรย หรือหมวดหมู่…",
    "aria-label": "ค้นหานิยาย",
  });

  const genreSelect = el(
    "select",
    { class: "select", "aria-label": "กรองตามหมวดหมู่", style: { width: "170px" } },
    el("option", { value: "all" }, "ทุกหมวดหมู่"),
    GENRES.map((genre) => el("option", { value: genre }, genre))
  );

  const sortSelect = el(
    "select",
    { class: "select", "aria-label": "เรียงลำดับ", style: { width: "170px" } },
    el("option", { value: "updated" }, "แก้ไขล่าสุด"),
    el("option", { value: "created" }, "สร้างล่าสุด"),
    el("option", { value: "title" }, "ชื่อ ก-ฮ"),
    el("option", { value: "words" }, "จำนวนคำมากสุด"),
    el("option", { value: "chapters" }, "จำนวนตอนมากสุด")
  );

  const fileInput = el("input", { type: "file", accept: ".json,application/json", hidden: true });

  const createButton = el("button", {
    type: "button",
    class: "btn btn--primary",
    html: `${icon("plus", { size: 16 })}<span>สร้างเรื่องใหม่</span>`,
    onclick: () => openNovelForm({ novel: null, router, onDone: refresh }),
  });

  const exportButton = el("button", {
    type: "button",
    class: "btn btn--ghost",
    html: `${icon("download", { size: 16 })}<span>สำรองข้อมูล</span>`,
    onclick: async () => {
      try {
        const payload = await exportBackup();
        toastSuccess(`สำรองข้อมูลแล้ว ${payload.novels.length} เรื่อง`);
      } catch (error) {
        console.error(error);
        toastFirestoreError(error, "สำรองข้อมูลไม่สำเร็จ");
      }
    },
  });

  const importButton = el("button", {
    type: "button",
    class: "btn btn--ghost",
    html: `${icon("upload", { size: 16 })}<span>นำเข้าข้อมูล</span>`,
    onclick: () => fileInput.click(),
  });

  const seedButton = buildSeedButton();

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    try {
      const payload = await readBackupFile(file);
      openImportModal(payload, file.name, router, refresh);
    } catch (error) {
      toastError(error?.message || "อ่านไฟล์สำรองไม่สำเร็จ", { duration: 5200 });
    }
  });

  const pageHead = el(
    "div",
    { class: "page-head" },
    el(
      "div",
      { class: "page-head__titles" },
      el("h1", {}, "ชั้นหนังสือของฉัน"),
      el("p", {}, "ทุกเรื่องถูกบันทึกไว้ในเบราว์เซอร์นี้ ปลอดภัยและเป็นส่วนตัว")
    ),
    el("div", { class: "page-head__actions" }, exportButton, importButton, seedButton, createButton)
  );

  const toolbar = el(
    "div",
    { class: "toolbar", style: { marginTop: "var(--space-4)" } },
    el("div", { class: "search" }, el("span", { class: "search__icon", html: icon("search", { size: 17 }) }), searchInput),
    genreSelect,
    sortSelect,
    el("span", { class: "grow" }),
    resultInfo
  );

  const element = el(
    "section",
    { class: "dashboard", "aria-label": "ชั้นหนังสือ" },
    pageHead,
    statsStrip,
    toolbar,
    el("div", { class: "page-section" }, grid),
    fileInput
  );

  searchInput.addEventListener(
    "input",
    debounce(() => {
      state.search = searchInput.value;
      renderGrid();
    }, 160)
  );

  genreSelect.addEventListener("change", () => {
    state.genre = genreSelect.value;
    renderGrid();
  });

  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    renderGrid();
  });

  function renderGrid() {
    const novels = repository.listNovels(state);
    grid.replaceChildren();

    if (!novels.length) {
      const isFiltering = Boolean(state.search.trim()) || state.genre !== "all";
      let action = null;
      if (!isFiltering) {
        const createEmptyButton = el("button", {
          type: "button",
          class: "btn btn--primary",
          html: `${icon("plus", { size: 16 })}<span>สร้างเรื่องใหม่</span>`,
          onclick: () => openNovelForm({ novel: null, router, onDone: refresh }),
        });
        action = el(
          "div",
          { class: "row", style: { justifyContent: "center", flexWrap: "wrap" } },
          buildSeedButton(),
          createEmptyButton
        );
      }
      grid.appendChild(
        emptyState({
          iconName: isFiltering ? "search" : "book",
          title: isFiltering ? "ไม่พบนิยายที่ตรงกับเงื่อนไข" : "ยังไม่มีนิยายในชั้นหนังสือ",
          message: isFiltering
            ? "ลองเปลี่ยนคำค้นหาหรือเลือกหมวดหมู่อื่นดูอีกครั้ง"
            : "เริ่มต้นสร้างเรื่องแรกของคุณ หรือโหลดนิยายตั้งต้นที่เตรียมไว้แล้ว",
          action,
        })
      );
    } else {
      for (const novel of novels) grid.appendChild(buildNovelCard(novel));
    }

    const total = repository.novels.length;
    resultInfo.textContent = novels.length === total ? `ทั้งหมด ${formatNumber(total)} เรื่อง` : `แสดง ${formatNumber(novels.length)} จาก ${formatNumber(total)} เรื่อง`;
  }

  function buildNovelCard(novel) {
    const status = NOVEL_STATUS[novel.status] || NOVEL_STATUS.draft;

    const cover = el("div", { class: "novel-card__cover" });
    if (novel.cover) {
      cover.appendChild(el("img", { src: novel.cover, alt: `ปกของ ${novel.title}`, loading: "lazy" }));
    } else {
      cover.appendChild(
        el(
          "div",
          { class: "cover-fallback" },
          el("span", { html: icon("book", { size: 30 }) }),
          el("span", {}, "ยังไม่มีรูปปก")
        )
      );
    }
    cover.appendChild(el("div", { class: "novel-card__badges" }, el("span", { class: `badge ${status.className}` }, status.label)));

    const card = el(
      "article",
      {
        class: "novel-card",
        tabindex: "0",
        role: "link",
        "aria-label": `เปิดเรื่อง ${novel.title}`,
        onclick: () => router.navigate(`/novel/${novel.id}/chapters`),
        onkeydown: (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            router.navigate(`/novel/${novel.id}/chapters`);
          }
        },
      },
      cover,
      el(
        "div",
        { class: "novel-card__body" },
        el("h2", { class: "novel-card__title" }, novel.title),
        el("p", { class: "novel-card__desc" }, novel.synopsis || "ยังไม่มีคำโปรย"),
        el(
          "div",
          { class: "novel-card__meta" },
          el("span", { class: "badge badge--soft" }, novel.genre),
          el("span", { class: "dot" }),
          el("span", {}, `${formatNumber(novel.chapterCount)} ตอน`),
          el("span", { class: "dot" }),
          el("span", {}, `${formatNumber(novel.wordCount)} คำ`)
        ),
        el(
          "div",
          { class: "novel-card__meta" },
          el("span", { html: icon("clock", { size: 12 }) }),
          el("span", {}, `แก้ไข ${formatRelative(novel.updatedAt)}`)
        )
      ),
      el(
        "div",
        { class: "novel-card__actions" },
        el("button", {
          type: "button",
          class: "btn btn--sm btn--soft",
          onclick: (event) => {
            event.stopPropagation();
            router.navigate(`/novel/${novel.id}/chapters`);
          },
        }, "จัดการตอน"),
        el("span", { class: "grow" }),
        el("button", {
          type: "button",
          class: "icon-btn icon-btn--sm",
          "aria-label": `แก้ไขข้อมูล ${novel.title}`,
          html: icon("edit", { size: 15 }),
          onclick: (event) => {
            event.stopPropagation();
            openNovelForm({ novel, router, onDone: refresh });
          },
        }),
        el("button", {
          type: "button",
          class: "icon-btn icon-btn--sm icon-btn--danger",
          "aria-label": `ลบ ${novel.title}`,
          html: icon("trash", { size: 15 }),
          onclick: (event) => {
            event.stopPropagation();
            handleDelete(novel);
          },
        })
      )
    );

    return card;
  }

  async function handleDelete(novel) {
    const ok = await confirmDialog({
      title: "ลบนิยายเรื่องนี้?",
      message: `"${novel.title}" และตอนทั้งหมด ${novel.chapterCount} ตอนจะถูกลบอย่างถาวร ไม่สามารถกู้คืนได้`,
      confirmText: "ลบเรื่องนี้",
      danger: true,
    });
    if (!ok) return;
    try {
      await repository.deleteNovel(novel.id);
      toastSuccess("ลบนิยายเรียบร้อยแล้ว");
      refresh();
    } catch (error) {
      toastFirestoreError(error, "ลบนิยายไม่สำเร็จ");
    }
  }

  async function updateStats() {
    const stats = await repository.getStats();
    statsStrip.replaceChildren(
      statCard("เรื่องทั้งหมด", formatNumber(stats.novels)),
      statCard("ตอนทั้งหมด", formatNumber(stats.chapters)),
      statCard("จำนวนคำรวม", formatNumber(stats.words)),
      statCard("พื้นที่จัดเก็บ", formatBytes(stats.bytes))
    );
  }

  function refresh() {
    renderGrid();
    updateStats();
  }

  /* ------------------------------ นิยายตั้งต้น ------------------------------ */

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

    const optionCard = (radio, title, description) =>
      el(
        "label",
        { class: "import-option" },
        el("div", { class: "import-option__head" }, radio, el("strong", {}, title)),
        el("p", { class: "import-option__desc" }, description)
      );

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
            (summary.exportedAt
              ? ` · จัดทำเมื่อ ${formatRelative(new Date(summary.exportedAt).getTime())}`
              : "")
        ),
        summary.titles.length
          ? el(
              "p",
              { class: "small faint" },
              `เรื่อง: ${summary.titles.join(" · ")}${summary.novels > 4 ? " …" : ""}`
            )
          : null
      ),
      duplicates.length
        ? el(
            "p",
            { class: "import-warning" },
            `พบเรื่องชื่อซ้ำในชั้นหนังสือแล้ว: ${duplicates.join(" · ")} — ` +
              'ถ้าเลือก "รวมเข้ากับข้อมูลเดิม" จะได้สำเนาเพิ่มอีกชุด หากต้องการเริ่มใหม่ให้เลือก "แทนที่ข้อมูลทั้งหมด"'
          )
        : null,
      el(
        "div",
        { class: "stack", style: { gap: "10px" } },
        optionCard(
          mergeRadio,
          "รวมเข้ากับข้อมูลเดิม",
          "เก็บนิยายที่มีอยู่ไว้ แล้วเพิ่มชุดนี้เป็นเรื่องใหม่ (แนะนำเมื่อยังไม่เคยโหลด)"
        ),
        optionCard(
          replaceRadio,
          "แทนที่ข้อมูลทั้งหมด",
          "ลบนิยายทุกเรื่องในเครื่องนี้ก่อน แล้วนำเข้าเฉพาะชุดตั้งต้น"
        )
      )
    );

    openModal({
      title: "โหลดนิยายตั้งต้น",
      description: "นำเข้านิยายที่เตรียมไว้ล่วงหน้าลงในเบราว์เซอร์นี้ ข้อมูลจะถูกบันทึกถาวรจนกว่าจะลบ",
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
              refresh();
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

  refresh();

  return { element };
}

function statCard(label, value) {
  return el("div", { class: "stat" }, el("div", { class: "stat__label" }, label), el("div", { class: "stat__value" }, value));
}

export function openNovelForm({ novel = null, router, onDone = null } = {}) {
  const isEdit = Boolean(novel);
  const coverPicker = createCoverPicker({ value: novel?.cover ?? "" });

  const titleInput = el("input", {
    class: "input",
    type: "text",
    maxlength: "120",
    placeholder: "เช่น ตำนานแห่งดวงดาว",
    value: novel?.title ?? "",
  });

  const synopsisInput = el("textarea", {
    class: "textarea",
    rows: "4",
    maxlength: "1000",
    placeholder: "เขียนคำโปรยสั้น ๆ เพื่อเชิญชวนนักอ่าน…",
  });
  synopsisInput.value = novel?.synopsis ?? "";

  const genreSelect = el(
    "select",
    { class: "select" },
    GENRES.map((genre) => el("option", { value: genre }, genre))
  );
  genreSelect.value = novel?.genre && GENRES.includes(novel.genre) ? novel.genre : "อื่น ๆ";

  const statusSelect = el(
    "select",
    { class: "select" },
    Object.entries(NOVEL_STATUS).map(([value, meta]) => el("option", { value }, meta.label))
  );
  statusSelect.value = novel?.status && NOVEL_STATUS[novel.status] ? novel.status : "draft";

  const form = el(
    "form",
    { class: "form-grid", onsubmit: (event) => event.preventDefault() },
    el("div", { class: "field field--full" }, el("span", { class: "field__label" }, "รูปปก"), coverPicker.element),
    el(
      "div",
      { class: "field field--full" },
      el("span", { class: "field__label" }, "ชื่อเรื่อง"),
      titleInput,
      el("span", { class: "field__hint" }, "จำเป็นต้องกรอก · ไม่เกิน 120 ตัวอักษร")
    ),
    formField("หมวดหมู่", genreSelect),
    formField("สถานะเรื่อง", statusSelect),
    el(
      "div",
      { class: "field field--full" },
      el("span", { class: "field__label" }, "คำโปรย"),
      synopsisInput,
      el("span", { class: "field__hint" }, "สรุปเนื้อหาแบบไม่สปอยล์ ไม่เกิน 1,000 ตัวอักษร")
    )
  );

  openModal({
    title: isEdit ? "แก้ไขข้อมูลนิยาย" : "สร้างนิยายเรื่องใหม่",
    description: isEdit ? "ปรับรายละเอียดของเรื่องได้ทุกเมื่อ" : "เริ่มต้นเรื่องใหม่ แล้วค่อย ๆ เติมตอนเข้าไปทีละตอน",
    size: "lg",
    content: form,
    actions: [
      { label: "ยกเลิก", variant: "ghost" },
      {
        label: isEdit ? "บันทึกการแก้ไข" : "สร้างเรื่อง",
        variant: "primary",
        onClick: async () => {
          const title = titleInput.value.trim();
          if (!title) {
            toast("กรุณากรอกชื่อเรื่องก่อนบันทึก", { type: "warning" });
            titleInput.focus();
            return false;
          }
          const payload = {
            title,
            synopsis: synopsisInput.value.trim(),
            genre: genreSelect.value,
            status: statusSelect.value,
            cover: coverPicker.getValue(),
          };
          try {
            if (isEdit) {
              await repository.updateNovel(novel.id, payload);
              toastSuccess("บันทึกข้อมูลนิยายเรียบร้อยแล้ว");
              if (onDone) onDone();
            } else {
              const created = await repository.createNovel(payload);
              toastSuccess("สร้างนิยายเรื่องใหม่แล้ว เริ่มเพิ่มตอนแรกได้เลย");
              if (onDone) onDone();
              router.navigate(`/novel/${created.id}/chapters`);
            }
          } catch (error) {
            toastFirestoreError(error, "บันทึกข้อมูลไม่สำเร็จ");
            return false;
          }
        },
      },
    ],
  });
}

function openImportModal(payload, filename, router, onDone) {
  const summary = summarizeBackup(payload);
  const modeName = "novelist-import-mode";

  const mergeRadio = el("input", { type: "radio", name: modeName, value: "merge", checked: true });
  const replaceRadio = el("input", { type: "radio", name: modeName, value: "replace" });

  const optionCard = (radio, title, description) =>
    el(
      "label",
      { class: "import-option" },
      el("div", { class: "import-option__head" }, radio, el("strong", {}, title)),
      el("p", { class: "import-option__desc" }, description)
    );

  const info = el(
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
  );

  const body = el(
    "div",
    { class: "stack" },
    info,
    el(
      "div",
      { class: "stack", style: { gap: "10px" } },
      optionCard(mergeRadio, "รวมเข้ากับข้อมูลเดิม", "เก็บนิยายที่มีอยู่ไว้ทั้งหมด แล้วเพิ่มเรื่องจากไฟล์เป็นชุดใหม่ (แนะนำ)"),
      optionCard(replaceRadio, "แทนที่ข้อมูลทั้งหมด", "ลบนิยายทุกเรื่องในเครื่องนี้ก่อน แล้วนำเข้าเฉพาะข้อมูลจากไฟล์")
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
            if (onDone) onDone();
            router.navigate("/");
          } catch (error) {
            toastFirestoreError(error, "นำเข้าข้อมูลไม่สำเร็จ");
            return false;
          }
        },
      },
    ],
  });
}

