/**
 * novel-card.js — การ์ดนิยายที่ใช้ร่วมกันในหน้าหลัก สตูดิโอ และรายการติดตาม
 */

import { el, icon, formatNumber, formatRelative } from "../utils/dom.js";
import { NOVEL_STATUS } from "../store/schema.js";
import { auth } from "../auth/auth-service.js";

const SOURCE_BADGE = {
  sample: { label: "ตัวอย่าง", className: "badge--soft" },
  local: { label: "ในเครื่อง", className: "badge--soft" },
  cloud: { label: "ออนไลน์", className: "badge--soft" },
};

/**
 * @param {object} novel
 * @param {object} options
 * @param {object} options.router
 * @param {Node[]} [options.actions] ปุ่มเสริมท้ายการ์ด (จะหยุด event ไม่ให้ทะลุไปเปิดรายละเอียด)
 * @param {boolean} [options.compact] แสดงข้อมูลย่อ
 */
export function novelCard(novel, { router, actions = [], compact = false } = {}) {
  const status = NOVEL_STATUS[novel.status] || NOVEL_STATUS.draft;
  const isOwn =
    novel.source !== "sample" &&
    auth.user &&
    Boolean(novel.authorId || novel.ownerId) &&
    (novel.authorId || novel.ownerId) === auth.user.uid;
  const source = SOURCE_BADGE[novel.source] || SOURCE_BADGE.local;

  const cover = el("div", { class: "novel-card__cover" });
  const coverSrc = novel.coverThumb || novel.cover;
  if (coverSrc) {
    cover.appendChild(
      el("img", {
        src: coverSrc,
        alt: `ปกของ ${novel.title}`,
        loading: "lazy",
      })
    );
  } else {
    cover.appendChild(
      el(
        "div",
        { class: "cover-fallback" },
        el("span", { html: icon("book", { size: 28 }) }),
        el("span", {}, "ยังไม่มีรูปปก")
      )
    );
  }

  const badges = el("div", { class: "novel-card__badges" });
  if (isOwn) badges.appendChild(el("span", { class: "badge badge--own" }, "ของคุณ"));
  else badges.appendChild(el("span", { class: `badge ${source.className}` }, source.label));
  badges.appendChild(el("span", { class: `badge ${status.className}` }, status.label));
  cover.appendChild(badges);

  const body = el(
    "div",
    { class: "novel-card__body" },
    el("h3", { class: "novel-card__title" }, novel.title),
    el(
      "p",
      { class: "novel-card__author" },
      novel.authorName || "ไม่ระบุนามปากกา"
    ),
    compact
      ? null
      : el("p", { class: "novel-card__desc" }, novel.synopsis || "ยังไม่มีคำโปรย"),
    el(
      "div",
      { class: "novel-card__meta" },
      el("span", { class: "badge badge--soft" }, novel.genre || "อื่น ๆ"),
      el("span", { class: "dot" }),
      el("span", {}, `${formatNumber(novel.publishedCount || novel.chapterCount)} ตอน`),
      el("span", { class: "dot" }),
      el("span", { html: icon("eye", { size: 12 }) }),
      el("span", {}, formatNumber(novel.viewCount))
    ),
    compact
      ? null
      : el(
          "div",
          { class: "novel-card__meta" },
          el("span", { html: icon("heart", { size: 12 }) }),
          el("span", {}, formatNumber(novel.likeCount)),
          el("span", { class: "dot" }),
          el("span", { html: icon("clock", { size: 12 }) }),
          el("span", {}, `อัปเดต ${formatRelative(novel.updatedAt)}`)
        )
  );

  const node = el(
    "article",
    {
      class: "novel-card",
      tabindex: "0",
      role: "link",
      "aria-label": `เปิดรายละเอียด ${novel.title}`,
      onclick: () => router.navigate(`/novel/${novel.id}`),
      onkeydown: (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          router.navigate(`/novel/${novel.id}`);
        }
      },
    },
    cover,
    body
  );

  if (actions.length) {
    const row = el("div", { class: "novel-card__actions" });
    for (const action of actions) {
      if (!action) continue;
      if (action instanceof Node) {
        action.addEventListener("click", (event) => event.stopPropagation());
        row.appendChild(action);
      } else {
        row.appendChild(action);
      }
    }
    node.appendChild(row);
  }

  return node;
}
