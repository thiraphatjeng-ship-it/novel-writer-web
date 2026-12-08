/**
 * novel-detail-view.js — หน้ารายละเอียดนิยาย: ปก เรื่องย่อ สารบัญ และคอมเมนต์ท้ายเรื่อง
 */

import { el, icon, emptyState, formatNumber, formatRelative } from "../utils/dom.js";
import { NOVEL_STATUS } from "../store/schema.js";
import { settings } from "../services/settings-service.js";
import { novelService } from "../services/novel-service.js";
import { engagement } from "../services/engagement-service.js";
import { auth } from "../auth/auth-service.js";
import { createCommentSection } from "../components/comments.js";
import { openNovelForm } from "./novel-form.js";
import { toast, toastSuccess } from "../components/toast.js";
import { toastFirestoreError } from "../utils/firestore-help.js";

const SOURCE_LABEL = {
  sample: "นิยายตัวอย่าง",
  local: "นิยายในเบราว์เซอร์",
  cloud: "นิยายออนไลน์",
};

export async function novelDetailView({ params, router }) {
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

  const isOwner = novelService.isOwner(novel);
  const allChapters = await novelService.listChapters(novel);
  const visibleChapters = allChapters.filter(
    (chapter) => chapter.status === "published" || isOwner
  );

  const lastReadId = settings.getLastRead(novel.id);
  const resumeChapter =
    visibleChapters.find((chapter) => chapter.id === lastReadId) ||
    visibleChapters.find((chapter) => chapter.status === "published") ||
    visibleChapters[0] ||
    null;

  await engagement.recordView(novel);
  const [viewCount, likeCount, isLiked, isBookmarked] = await Promise.all([
    engagement.viewCount(novel),
    engagement.likeCount(novel),
    engagement.isLiked(novel),
    engagement.isBookmarked(novel),
  ]);

  const status = NOVEL_STATUS[novel.status] || NOVEL_STATUS.draft;

  /* --------------------------------- องค์ประกอบ --------------------------------- */

  const likeButton = el(
    "button",
    {
      type: "button",
      class: `btn btn--ghost${isLiked ? " is-active" : ""}`,
      "aria-pressed": isLiked ? "true" : "false",
      html: `${icon("heart", { size: 16 })}<span class="like-label">ถูกใจ ${formatNumber(likeCount)}</span>`,
    }
  );

  const bookmarkButton = el(
    "button",
    {
      type: "button",
      class: `btn btn--ghost${isBookmarked ? " is-active" : ""}`,
      "aria-pressed": isBookmarked ? "true" : "false",
      html: `${icon("bookmark", { size: 16 })}<span class="bookmark-label">${isBookmarked ? "ติดตามแล้ว" : "ติดตามเรื่องนี้"}</span>`,
    }
  );

  const readButton = el(
    "button",
    {
      type: "button",
      class: "btn btn--primary",
      html: `${icon("book", { size: 16 })}<span>${lastReadId && resumeChapter && resumeChapter.id === lastReadId ? "อ่านต่อ" : "เริ่มอ่าน"}</span>`,
    }
  );

  const cover = el("div", { class: "novel-detail__cover" });
  if (novel.cover) {
    cover.appendChild(el("img", { src: novel.cover, alt: `ปกของ ${novel.title}` }));
  } else {
    cover.appendChild(
      el("div", { class: "cover-fallback" }, el("span", { html: icon("book", { size: 40 }) }), el("span", {}, "ยังไม่มีรูปปก"))
    );
  }

  const actionRow = el(
    "div",
    { class: "novel-detail__actions" },
    readButton,
    likeButton,
    bookmarkButton,
    el(
      "button",
      {
        type: "button",
        class: "btn btn--ghost",
        html: `${icon("share", { size: 16 })}<span>แชร์</span>`,
        onclick: shareNovel,
      }
    ),
    isOwner
      ? el(
          "button",
          {
            type: "button",
            class: "btn btn--soft",
            html: `${icon("edit", { size: 16 })}<span>แก้ไขข้อมูล</span>`,
            onclick: () => openNovelForm({ novel, router, onDone: () => router.render() }),
          }
        )
      : null,
    isOwner
      ? el(
          "button",
          {
            type: "button",
            class: "btn btn--soft",
            html: `${icon("list", { size: 16 })}<span>จัดการตอน</span>`,
            onclick: () => router.navigate(`/novel/${novel.id}/chapters`),
          }
        )
      : null
  );

  const tocHost = el(
    "ol",
    { class: "toc-list", "aria-label": "สารบัญ" }
  );

  const hero = el(
    "header",
    { class: "novel-detail__hero" },
    cover,
    el(
      "div",
      { class: "novel-detail__info" },
      el(
        "div",
        { class: "badge-row" },
        el("span", { class: `badge ${status.className}` }, status.label),
        el("span", { class: "badge badge--soft" }, novel.genre || "อื่น ๆ"),
        el("span", { class: "badge badge--soft" }, SOURCE_LABEL[novel.source] || "นิยาย"),
        novel.visibility === "public" ? el("span", { class: "badge badge--published" }, "สาธารณะ") : el("span", { class: "badge badge--draft" }, "ส่วนตัว")
      ),
      el("h1", { class: "novel-detail__title" }, novel.title),
      el("p", { class: "novel-detail__author" }, `โดย ${novel.authorName || "ไม่ระบุนามปากกา"}`),
      el(
        "div",
        { class: "novel-detail__stats" },
        stat("eye", formatNumber(viewCount), "เข้าชม"),
        stat("heart", formatNumber(likeCount), "ถูกใจ"),
        stat("message", formatNumber(novel.commentCount), "คอมเมนต์"),
        stat("list", `${formatNumber(novel.publishedCount || visibleChapters.length)}/${formatNumber(allChapters.length)}`, "ตอนที่เผยแพร่"),
        stat("clock", formatRelative(novel.updatedAt), "อัปเดตล่าสุด")
      ),
      el("p", { class: "novel-detail__synopsis" }, novel.synopsis || "เรื่องนี้ยังไม่มีคำโปรย"),
      novel.tags?.length
        ? el("div", { class: "tag-list" }, novel.tags.map((tag) => el("span", { class: "tag" }, tag)))
        : null,
      actionRow
    )
  );

  /* --------------------------------- สารบัญ --------------------------------- */

  const tocSection = el(
    "section",
    { class: "detail-section" },
    el(
      "div",
      { class: "section-head" },
      el("div", {}, el("h2", { class: "section-head__title" }, "สารบัญ"), el("p", { class: "section-head__sub" }, `${formatNumber(allChapters.length)} ตอนในเรื่องนี้`)),
      isOwner
        ? el("button", { type: "button", class: "btn btn--sm btn--soft", onclick: () => router.navigate(`/novel/${novel.id}/chapters`) }, "จัดการตอน")
        : null
    )
  );

  if (!visibleChapters.length) {
    tocHost.replaceWith(
      el("div", { class: "toc-empty" }, "ยังไม่มีตอนที่เผยแพร่ — กลับมาใหม่หลังนักเขียนอัปเดตตอนแรก")
    );
  } else {
    visibleChapters.forEach((chapter, index) => {
      const isDraft = chapter.status !== "published";
      const isCurrent = lastReadId === chapter.id;
      tocHost.appendChild(
        el(
          "li",
          {},
          el(
            "a",
            {
              class: `toc-item${isCurrent ? " is-current" : ""}${isDraft ? " is-draft" : ""}`,
              href: `#/read/${novel.id}/${chapter.id}`,
              onclick: (event) => {
                event.preventDefault();
                router.navigate(`/read/${novel.id}/${chapter.id}`);
              },
            },
            el("span", { class: "toc-item__index" }, String(index + 1)),
            el("span", { class: "toc-item__title" }, chapter.title),
            isDraft ? el("span", { class: "badge badge--draft" }, "ร่าง") : null,
            isCurrent ? el("span", { class: "toc-item__current" }, "อ่านล่าสุด") : null,
            el("span", { class: "toc-item__meta" }, `${formatNumber(chapter.wordCount)} คำ`),
            el("span", { class: "toc-item__arrow", html: icon("chevron-right", { size: 14 }) })
          )
        )
      );
    });
    tocSection.appendChild(tocHost);
  }

  /* -------------------------------- คอมเมนต์ -------------------------------- */

  const comments = createCommentSection({
    novel,
    chapterId: "",
    title: "ความคิดเห็นท้ายเรื่อง",
    emptyText: "ยังไม่มีความคิดเห็นเกี่ยวกับเรื่องนี้ มาเริ่มบทสนทนากันเลย",
  });

  const element = el(
    "section",
    { class: "novel-detail" },
    el(
      "nav",
      { class: "detail-back" },
      el(
        "a",
        {
          class: "back-link",
          href: "#/",
          onclick: (event) => {
            event.preventDefault();
            router.navigate("/");
          },
        },
        htmlIcon(icon("arrow-left", { size: 16 }), "กลับหน้าหลัก")
      )
    ),
    hero,
    tocSection,
    comments.element
  );

  readButton.addEventListener("click", () => {
    if (resumeChapter) router.navigate(`/read/${novel.id}/${resumeChapter.id}`);
    else router.navigate(`/novel/${novel.id}/chapters`);
  });

  likeButton.addEventListener("click", async () => {
    if (!auth.user) {
      auth.requireLogin({
        message: "เข้าสู่ระบบเพื่อกดถูกใจนิยายเรื่องนี้",
        onSuccess: () => likeButton.click(),
      });
      return;
    }
    try {
      const result = await engagement.toggleLike(novel);
      likeButton.classList.toggle("is-active", result.liked);
      likeButton.setAttribute("aria-pressed", result.liked ? "true" : "false");
      likeButton.querySelector(".like-label").textContent = `ถูกใจ ${formatNumber(result.count)}`;
      toast(result.liked ? "เพิ่มในรายการที่ถูกใจแล้ว" : "เอาออกจากรายการที่ถูกใจแล้ว", {
        type: "success",
        duration: 1800,
      });
    } catch (error) {
      toastFirestoreError(error, "กดถูกใจไม่สำเร็จ");
    }
  });

  bookmarkButton.addEventListener("click", async () => {
    if (!auth.user) {
      auth.requireLogin({
        message: "เข้าสู่ระบบเพื่อติดตามนิยายเรื่องนี้",
        onSuccess: () => bookmarkButton.click(),
      });
      return;
    }
    try {
      const bookmarked = await engagement.toggleBookmark(novel, resumeChapter?.id || "");
      bookmarkButton.classList.toggle("is-active", bookmarked);
      bookmarkButton.setAttribute("aria-pressed", bookmarked ? "true" : "false");
      bookmarkButton.querySelector(".bookmark-label").textContent = bookmarked
        ? "ติดตามแล้ว"
        : "ติดตามเรื่องนี้";
      toast(bookmarked ? "ติดตามนิยายเรื่องนี้แล้ว" : "เลิกติดตามนิยายเรื่องนี้แล้ว", {
        type: "success",
        duration: 1900,
      });
    } catch (error) {
      toastFirestoreError(error, "ติดตามนิยายไม่สำเร็จ");
    }
  });

  async function shareNovel() {
    const url = `${location.origin}${location.pathname}#/novel/${novel.id}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        toastSuccess("คัดลอกลิงก์นิยายแล้ว");
      } else {
        toast(url, { duration: 5000 });
      }
    } catch {
      toast(url, { duration: 5000 });
    }
  }

  return {
    element,
    destroy() {
      comments.destroy();
    },
  };
}

function stat(iconName, value, label) {
  return el(
    "span",
    { class: "detail-stat" },
    el("span", { class: "detail-stat__icon", html: icon(iconName, { size: 14 }) }),
    el("span", { class: "detail-stat__value" }, value),
    el("span", { class: "detail-stat__label" }, label)
  );
}

function htmlIcon(markup, text) {
  const node = el("span", { class: "row", style: { gap: "6px" } });
  node.innerHTML = markup;
  node.appendChild(document.createTextNode(text));
  return node;
}
