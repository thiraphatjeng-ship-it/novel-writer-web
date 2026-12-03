/**
 * home-view.js — หน้าหลัก (Discover) สำหรับนักอ่าน
 * แบนเนอร์แนะนำ · หมวดหมู่ยอดนิยม · อ่านต่อ · อัปเดตล่าสุด · ค้นหา/ตัวกรอง
 */

import { el, icon, formatNumber, formatRelative, emptyState } from "../utils/dom.js";
import { GENRES } from "../store/schema.js";
import { settings } from "../services/settings-service.js";
import { novelService } from "../services/novel-service.js";
import { auth } from "../auth/auth-service.js";
import { novelCard } from "../components/novel-card.js";
import { openAuthModal } from "../components/auth-modal.js";

export async function homeView({ router }) {
  const state = { search: "", genre: "all", sort: "updated" };
  let allNovels = [];

  try {
    allNovels = await novelService.listHome();
  } catch (error) {
    console.warn("[Novelist] โหลดหน้าหลักไม่สำเร็จ", error);
  }

  const grid = el("div", { class: "novel-grid" });
  const resultInfo = el("p", { class: "small muted" });
  const chipsHost = el("div", { class: "genre-chips", role: "group", "aria-label": "หมวดหมู่ยอดนิยม" });
  const continueSection = el("section", { class: "home-section", hidden: true });

  const searchInput = el("input", {
    class: "input",
    type: "search",
    placeholder: "ค้นหาชื่อเรื่อง คำโปรย หรือแท็ก…",
    "aria-label": "ค้นหานิยาย",
  });

  const genreSelect = el(
    "select",
    { class: "select", "aria-label": "กรองตามหมวดหมู่", style: { width: "172px" } },
    el("option", { value: "all" }, "ทุกหมวดหมู่"),
    GENRES.map((genre) => el("option", { value: genre }, genre))
  );

  const sortSelect = el(
    "select",
    { class: "select", "aria-label": "เรียงลำดับ", style: { width: "172px" } },
    el("option", { value: "updated" }, "อัปเดตล่าสุด"),
    el("option", { value: "views" }, "ยอดอ่านมากสุด"),
    el("option", { value: "likes" }, "ถูกใจมากสุด"),
    el("option", { value: "title" }, "ชื่อ ก-ฮ")
  );

  const heroSection = await buildHero();
  const continueNodes = await buildContinue();

  if (continueNodes.length) {
    continueSection.hidden = false;
    continueSection.append(
      el(
        "div",
        { class: "section-head" },
        el("div", {}, el("h2", { class: "section-head__title" }, "อ่านต่อจากที่ค้างไว้"), el("p", { class: "section-head__sub" }, "กลับไปตามหาตอนที่คุณหยุดอ่าน"))
      ),
      el("div", { class: "continue-grid" }, continueNodes)
    );
  }

  const element = el(
    "section",
    { class: "home", "aria-label": "หน้าหลัก Novelist" },
    heroSection,
    continueSection,
    el(
      "section",
      { class: "home-section" },
      el(
        "div",
        { class: "section-head" },
        el("div", {}, el("h2", { class: "section-head__title" }, "หมวดหมู่ยอดนิยม"), el("p", { class: "section-head__sub" }, "เลือกแนวที่ชอบแล้วค้นพบเรื่องใหม่ ๆ")),
        el("span", { class: "small faint" }, `${formatNumber(allNovels.length)} เรื่องบนชั้น`)
      ),
      chipsHost
    ),
    el(
      "section",
      { class: "home-section" },
      el(
        "div",
        { class: "section-head" },
        el("div", {}, el("h2", { class: "section-head__title" }, "อัปเดตล่าสุด"), el("p", { class: "section-head__sub" }, "นิยายที่เพิ่งมีตอนใหม่หรือเพิ่งเผยแพร่")),
        resultInfo
      ),
      el(
        "div",
        { class: "home-toolbar" },
        el("div", { class: "search" }, el("span", { class: "search__icon", html: icon("search", { size: 17 }) }), searchInput),
        genreSelect,
        sortSelect
      ),
      grid
    )
  );

  buildChips();

  searchInput.addEventListener("input", () => {
    state.search = searchInput.value;
    renderGrid();
  });
  genreSelect.addEventListener("change", () => {
    state.genre = genreSelect.value;
    syncChips();
    renderGrid();
  });
  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    renderGrid();
  });

  function buildChips() {
    const counts = new Map();
    for (const novel of allNovels) {
      const genre = novel.genre || "อื่น ๆ";
      counts.set(genre, (counts.get(genre) || 0) + 1);
    }
    const ordered = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

    chipsHost.replaceChildren();
    chipsHost.appendChild(chip("ทั้งหมด", allNovels.length, "all"));
    for (const [genre, count] of ordered) {
      chipsHost.appendChild(chip(genre, count, genre));
    }
  }

  function chip(label, count, value) {
    return el(
      "button",
      {
        type: "button",
        class: `genre-chip${state.genre === value ? " is-active" : ""}`,
        "aria-pressed": state.genre === value ? "true" : "false",
        onclick: () => {
          state.genre = value;
          genreSelect.value = value;
          syncChips();
          renderGrid();
          grid.scrollIntoView({ behavior: "smooth", block: "start" });
        },
      },
      el("span", { class: "genre-chip__label" }, label),
      el("span", { class: "genre-chip__count" }, formatNumber(count))
    );
  }

  function syncChips() {
    for (const node of chipsHost.querySelectorAll(".genre-chip")) {
      const label = node.querySelector(".genre-chip__label")?.textContent || "";
      const value = label === "ทั้งหมด" ? "all" : label;
      const active = value === state.genre;
      node.classList.toggle("is-active", active);
      node.setAttribute("aria-pressed", active ? "true" : "false");
    }
  }

  function filterList() {
    const keyword = state.search.trim().toLowerCase();
    const filtered = allNovels.filter((novel) => {
      if (state.genre !== "all" && novel.genre !== state.genre) return false;
      if (!keyword) return true;
      const haystack = `${novel.title} ${novel.synopsis} ${novel.authorName} ${novel.genre} ${(novel.tags || []).join(" ")}`.toLowerCase();
      return haystack.includes(keyword);
    });
    const sorters = {
      updated: (a, b) => b.updatedAt - a.updatedAt,
      views: (a, b) => b.viewCount - a.viewCount,
      likes: (a, b) => b.likeCount - a.likeCount,
      title: (a, b) => a.title.localeCompare(b.title, "th"),
    };
    return filtered.sort(sorters[state.sort] || sorters.updated);
  }

  function renderGrid() {
    const novels = filterList();
    grid.replaceChildren();

    if (!novels.length) {
      const filtering = Boolean(state.search.trim()) || state.genre !== "all";
      grid.appendChild(
        emptyState({
          iconName: "search",
          title: filtering ? "ไม่พบนิยายที่ตรงกับเงื่อนไข" : "ยังไม่มีนิยายสาธารณะ",
          message: filtering
            ? "ลองเปลี่ยนคำค้นหาหรือเลือกหมวดหมู่อื่น"
            : "เป็นคนแรกที่เผยแพร่นิยายบน Novelist แล้วเรื่องของคุณจะปรากฏที่นี่",
          action: filtering
            ? null
            : el("button", { type: "button", class: "btn btn--primary", onclick: startCreate }, "เริ่มเขียนนิยาย"),
        })
      );
      resultInfo.textContent = "";
      return;
    }

    for (const novel of novels) {
      grid.appendChild(novelCard(novel, { router }));
    }
    resultInfo.textContent = `แสดง ${formatNumber(novels.length)} เรื่อง`;
  }

  function startCreate() {
    if (auth.user) {
      router.navigate("/studio");
      return;
    }
    openAuthModal({
      mode: "register",
      message: "สมัครสมาชิกฟรีเพื่อเริ่มเขียนนิยายเรื่องแรกของคุณ",
      onSuccess: () => router.navigate("/studio"),
    });
  }

  async function buildHero() {
    const featured = allNovels.find((novel) => novel.featured) || allNovels[0];
    if (!featured) {
      return el(
        "section",
        { class: "home-hero home-hero--empty" },
        el(
          "div",
          { class: "home-hero__content" },
          el("span", { class: "home-hero__eyebrow", html: `${icon("sparkles", { size: 15 })}<span>ยินดีต้อนรับ</span>` }),
          el("h1", { class: "home-hero__title" }, "ที่ที่เรื่องราวของคุณเริ่มต้น"),
          el("p", { class: "home-hero__desc" }, "อ่านนิยายฟรีจากนักเขียนหลากหลาย หรือสร้างเรื่องของคุณเองแล้วแชร์ให้ทุกคนได้อ่าน"),
          el(
            "div",
            { class: "home-hero__actions" },
            el("button", { type: "button", class: "btn btn--primary", onclick: startCreate }, "เริ่มเขียนนิยาย"),
            el("a", { class: "btn btn--ghost", href: "#/studio" }, "ไปที่สตูดิโอ")
          )
        )
      );
    }

    let firstChapterId = "";
    try {
      const chapters = await novelService.listChapters(featured);
      firstChapterId = chapters.find((chapter) => chapter.status === "published")?.id || "";
    } catch {
      /* ใช้ลิงก์ไปหน้ารายละเอียดแทน */
    }

    const cover = el("div", { class: "home-hero__cover" });
    if (featured.cover) {
      cover.appendChild(el("img", { src: featured.cover, alt: `ปกของ ${featured.title}` }));
    } else {
      cover.appendChild(
        el("div", { class: "cover-fallback" }, el("span", { html: icon("book", { size: 34 }) }), el("span", {}, "Novelist"))
      );
    }

    return el(
      "section",
      { class: "home-hero" },
      el(
        "div",
        { class: "home-hero__content" },
        el("span", { class: "home-hero__eyebrow", html: `${icon("sparkles", { size: 15 })}<span>แนะนำสำหรับคุณ</span>` }),
        el("h1", { class: "home-hero__title" }, featured.title),
        el(
          "p",
          { class: "home-hero__byline" },
          `โดย ${featured.authorName || "Novelist Official"}`,
          el("span", { class: "dot" }),
          `${formatNumber(featured.publishedCount || featured.chapterCount)} ตอน`,
          el("span", { class: "dot" }),
          `อัปเดต ${formatRelative(featured.updatedAt)}`
        ),
        el("p", { class: "home-hero__desc" }, featured.synopsis || "เรื่องราวที่น่าติดตามรอคุณอยู่"),
        featured.tags?.length
          ? el("div", { class: "tag-list" }, featured.tags.slice(0, 4).map((tag) => el("span", { class: "tag" }, tag)))
          : null,
        el(
          "div",
          { class: "home-hero__actions" },
          el(
            "button",
            {
              type: "button",
              class: "btn btn--primary",
              html: `${icon("book", { size: 16 })}<span>เริ่มอ่านเลย</span>`,
              onclick: () => router.navigate(firstChapterId ? `/read/${featured.id}/${firstChapterId}` : `/novel/${featured.id}`),
            }
          ),
          el(
            "button",
            {
              type: "button",
              class: "btn btn--ghost",
              onclick: () => router.navigate(`/novel/${featured.id}`),
            },
            "ดูรายละเอียด"
          )
        )
      ),
      cover
    );
  }

  async function buildContinue() {
    const lastRead = settings.get("lastRead") || {};
    const entries = Object.entries(lastRead)
      .filter(([, chapterId]) => Boolean(chapterId))
      .slice(-6)
      .reverse();

    const nodes = [];
    for (const [novelId, chapterId] of entries.slice(0, 4)) {
      const novel = allNovels.find((item) => item.id === novelId) || (await novelService.getNovel(novelId));
      if (!novel) continue;
      let chapterTitle = "ตอนล่าสุด";
      let chapterOk = false;
      try {
        const chapters = await novelService.listChapters(novel);
        const chapter = chapters.find((item) => item.id === chapterId);
        if (chapter) {
          chapterTitle = chapter.title;
          chapterOk = true;
        }
      } catch {
        /* ไม่เป็นไร ใช้ข้อความกลาง */
      }
      if (!chapterOk) continue;

      const cover = el("div", { class: "continue-card__cover" });
      if (novel.coverThumb || novel.cover) {
        cover.appendChild(el("img", { src: novel.coverThumb || novel.cover, alt: "", loading: "lazy" }));
      } else {
        cover.appendChild(el("div", { class: "cover-fallback" }, el("span", { html: icon("book", { size: 22 }) })));
      }

      nodes.push(
        el(
          "button",
          {
            type: "button",
            class: "continue-card",
            onclick: () => router.navigate(`/read/${novel.id}/${chapterId}`),
          },
          cover,
          el(
            "div",
            { class: "continue-card__body" },
            el("strong", { class: "continue-card__title" }, novel.title),
            el("span", { class: "continue-card__chapter" }, chapterTitle),
            el("span", { class: "continue-card__cta", html: `${icon("arrow-right", { size: 14 })}<span>อ่านต่อ</span>` })
          )
        )
      );
    }
    return nodes;
  }

  renderGrid();

  return { element };
}

export function homeFallback() {
  return emptyState({
    iconName: "book",
    title: "โหลดหน้าหลักไม่สำเร็จ",
    message: "กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่",
  });
}
