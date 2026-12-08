/**
 * comments.js — คอมเมนต์ท้ายเรื่อง/ท้ายตอน ใช้ร่วมกันทั้งหน้ารายละเอียดและหน้าอ่าน
 */

import { el, icon, formatRelative } from "../utils/dom.js";
import { auth } from "../auth/auth-service.js";
import { engagement } from "../services/engagement-service.js";
import { novelService } from "../services/novel-service.js";
import { confirmDialog } from "./modal.js";
import { toastSuccess } from "./toast.js";
import { toastFirestoreError } from "../utils/firestore-help.js";

/**
 * @param {object} options
 * @param {object} options.novel
 * @param {string} [options.chapterId] เว้นว่าง = คอมเมนต์ท้ายเรื่อง
 * @param {string} [options.title]
 * @param {string} [options.emptyText]
 */
export function createCommentSection({
  novel,
  chapterId = "",
  title = "ความคิดเห็น",
  emptyText = "ยังไม่มีความคิดเห็น มาเป็นคนแรกที่แสดงความคิดเห็นกันเลย",
  onCountChange = null,
} = {}) {
  const countEl = el("span", { class: "comments__count" }, "0");
  const composerHost = el("div", { class: "comments__composer" });
  const list = el("div", { class: "comments__list" });
  let destroyed = false;
  let busy = false;

  const root = el(
    "section",
    { class: "comments", "aria-label": title },
    el(
      "div",
      { class: "comments__head" },
      el("h2", { class: "comments__title" }, title),
      countEl
    ),
    composerHost,
    list
  );

  function renderComposer() {
    composerHost.replaceChildren();

    if (!auth.user) {
      const loginButton = el(
        "button",
        {
          type: "button",
          class: "btn btn--sm btn--primary",
          onclick: () => auth.requireLogin({ message: "เข้าสู่ระบบเพื่อร่วมแสดงความคิดเห็น" }),
        },
        "เข้าสู่ระบบเพื่อคอมเมนต์"
      );
      composerHost.appendChild(
        el(
          "div",
          { class: "comments__guest" },
          el(
            "div",
            { class: "comments__guest-text" },
            el("strong", {}, "อยากร่วมพูดคุยกับนักอ่านคนอื่นไหม?"),
            el("span", {}, "สมัครสมาชิกฟรี แล้วแสดงความคิดเห็นได้ทันที")
          ),
          loginButton
        )
      );
      return;
    }

    const input = el("textarea", {
      class: "textarea comments__input",
      rows: "3",
      maxlength: "1000",
      placeholder: `แสดงความคิดเห็นในนาม ${auth.displayName}…`,
      "aria-label": "ข้อความความคิดเห็น",
    });
    const counter = el("span", { class: "comments__hint" }, "0/1000");
    const submit = el(
      "button",
      {
        type: "button",
        class: "btn btn--sm btn--primary",
        html: `${icon("send", { size: 15 })}<span>ส่งความคิดเห็น</span>`,
      }
    );

    input.addEventListener("input", () => {
      counter.textContent = `${input.value.length}/1000`;
    });

    submit.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      submit.disabled = true;
      try {
        await engagement.addComment(novel, { chapterId, text: input.value });
        input.value = "";
        counter.textContent = "0/1000";
        toastSuccess("ส่งความคิดเห็นแล้ว");
        await loadList();
      } catch (error) {
        toastFirestoreError(error, "ส่งความคิดเห็นไม่สำเร็จ");
      } finally {
        busy = false;
        submit.disabled = false;
      }
    });

    composerHost.appendChild(
      el(
        "div",
        { class: "comments__editor" },
        el(
          "div",
          { class: "comments__editor-head" },
          el("span", { class: "comments__avatar", "aria-hidden": "true" }, initial(auth.displayName)),
          el("span", { class: "small muted" }, `แสดงความคิดเห็นในนาม ${auth.displayName}`)
        ),
        input,
        el("div", { class: "comments__actions" }, counter, submit)
      )
    );
  }

  async function loadList() {
    if (destroyed) return;
    list.replaceChildren(el("p", { class: "comments__loading" }, "กำลังโหลดความคิดเห็น…"));
    let comments = [];
    try {
      comments = await engagement.listComments(novel, chapterId);
    } catch (error) {
      console.warn("[Novelist] โหลดคอมเมนต์ไม่สำเร็จ", error);
    }
    if (destroyed) return;
    countEl.textContent = String(comments.length);
    if (typeof onCountChange === "function") {
      try {
        onCountChange(comments.length);
      } catch {
        /* ผู้เรียกอาจไม่สนใจ */
      }
    }

    list.replaceChildren();
    if (!comments.length) {
      list.appendChild(el("p", { class: "comments__empty" }, emptyText));
      return;
    }

    for (const comment of comments) {
      list.appendChild(buildComment(comment));
    }
  }

  function buildComment(comment) {
    const canDelete = auth.user && (comment.uid === auth.user.uid || novelService.isOwner(novel));
    const item = el(
      "article",
      { class: "comment" },
      el("span", { class: "comments__avatar", "aria-hidden": "true" }, initial(comment.authorName)),
      el(
        "div",
        { class: "comment__main" },
        el(
          "div",
          { class: "comment__head" },
          el("strong", { class: "comment__author" }, comment.authorName || "นักอ่าน"),
          el("span", { class: "comment__time" }, formatRelative(comment.createdAt)),
          canDelete
            ? el("button", {
                type: "button",
                class: "comment__delete",
                "aria-label": "ลบความคิดเห็นนี้",
                html: icon("trash", { size: 13 }),
                onclick: () => removeComment(comment),
              })
            : null
        ),
        el("p", { class: "comment__text" }, comment.text)
      )
    );
    return item;
  }

  async function removeComment(comment) {
    const ok = await confirmDialog({
      title: "ลบความคิดเห็นนี้?",
      message: "ข้อความจะถูกลบอย่างถาวร ไม่สามารถกู้คืนได้",
      confirmText: "ลบความคิดเห็น",
      danger: true,
    });
    if (!ok) return;
    try {
      await engagement.deleteComment(novel, comment);
      toastSuccess("ลบความคิดเห็นแล้ว");
      await loadList();
    } catch (error) {
      toastFirestoreError(error, "ลบความคิดเห็นไม่สำเร็จ");
    }
  }

  const unsubscribe = auth.onChange(() => {
    renderComposer();
    loadList();
  });

  renderComposer();
  loadList();

  return {
    element: root,
    refresh: loadList,
    destroy() {
      destroyed = true;
      unsubscribe();
    },
  };
}

function initial(name) {
  const text = String(name || "?").trim();
  return text ? text.slice(0, 1).toUpperCase() : "?";
}
