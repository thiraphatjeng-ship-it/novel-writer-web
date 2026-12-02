/**
 * modal.js — กล่องโต้ตอบ (Modal) พร้อมระบบโฟกัส, ปิดด้วย ESC และคลิกฉากหลัง
 */

import { el, icon } from "../utils/dom.js";
import { toast } from "./toast.js";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * @returns {{ close: (reason?: string) => void, element: HTMLElement, body: HTMLElement }}
 */
export function openModal({
  title = "",
  description = "",
  content = null,
  actions = [],
  size = "md",
  dismissible = true,
  onClose = null,
} = {}) {
  const root = document.getElementById("modal-root") || document.body;
  const previousActive = document.activeElement;
  let closed = false;

  const overlay = el("div", { class: "modal-overlay" });
  const dialog = el("div", {
    class: `modal modal--${size}`,
    role: "dialog",
    "aria-modal": "true",
    "aria-label": title || "หน้าต่างโต้ตอบ",
    tabindex: "-1",
  });

  const header = el(
    "div",
    { class: "modal__header" },
    el(
      "div",
      { class: "modal__heading" },
      title ? el("h2", { class: "modal__title" }, title) : null,
      description ? el("p", { class: "modal__desc" }, description) : null
    ),
    dismissible
      ? el("button", {
          type: "button",
          class: "icon-btn icon-btn--sm",
          "aria-label": "ปิดหน้าต่าง",
          html: icon("x", { size: 16 }),
          onclick: () => close("dismiss"),
        })
      : null
  );

  const body = el("div", { class: "modal__body" }, content);
  const footer = el("div", { class: "modal__footer" });

  for (const action of actions) {
    const variantClass =
      action.variant === "primary"
        ? "btn--primary"
        : action.variant === "danger"
          ? "btn--danger"
          : action.variant === "ghost"
            ? "btn--ghost"
            : "";
    const button = el(
      "button",
      {
        type: "button",
        class: `btn ${variantClass}`.trim(),
        onclick: async () => {
          if (button.disabled) return;
          if (typeof action.onClick !== "function") {
            close("action");
            return;
          }
          button.disabled = true;
          try {
            const result = await action.onClick(close);
            if (result !== false) close("action");
          } catch (error) {
            console.error("[Novelist] modal action error", error);
            toast(error?.message || "เกิดข้อผิดพลาด กรุณาลองใหม่", { type: "error" });
          } finally {
            button.disabled = false;
          }
        },
      },
      action.label
    );
    if (action.autofocus) button.dataset.autofocus = "true";
    footer.appendChild(button);
  }

  dialog.append(header, body);
  if (actions.length) dialog.appendChild(footer);
  overlay.appendChild(dialog);

  const onKeydown = (event) => {
    if (event.key === "Escape" && dismissible) {
      event.preventDefault();
      close("escape");
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = Array.from(dialog.querySelectorAll(FOCUSABLE)).filter(
      (node) => node.offsetParent !== null || node === document.activeElement
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  function close(reason = "close") {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKeydown);
    overlay.classList.remove("is-open");
    setTimeout(() => {
      overlay.remove();
      if (previousActive && typeof previousActive.focus === "function") {
        try {
          previousActive.focus();
        } catch {
          /* element เดิมอาจถูกถอดออกแล้ว */
        }
      }
      if (typeof onClose === "function") onClose(reason);
    }, 170);
  }

  overlay.addEventListener("mousedown", (event) => {
    if (event.target === overlay && dismissible) close("backdrop");
  });
  overlay.addEventListener("click", (event) => {
    event.stopPropagation();
  });
  document.addEventListener("keydown", onKeydown);

  root.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add("is-open"));

  const autofocus =
    dialog.querySelector("[data-autofocus]") ||
    dialog.querySelector("input, textarea, select") ||
    dialog.querySelector("button");
  setTimeout(() => {
    if (autofocus) autofocus.focus();
    else dialog.focus();
  }, 40);

  return { close, element: dialog, body, overlay };
}

/** กล่องยืนยันที่คืนค่าเป็น Promise<boolean> */
export function confirmDialog({
  title = "ยืนยันการทำรายการ",
  message = "",
  confirmText = "ยืนยัน",
  cancelText = "ยกเลิก",
  danger = false,
} = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (value) => {
      if (settled) return false;
      settled = true;
      resolve(value);
      return true;
    };

    openModal({
      title,
      size: "sm",
      content: el("p", { class: "modal__message" }, message),
      actions: [
        { label: cancelText, variant: "ghost", onClick: () => settle(false) },
        {
          label: confirmText,
          variant: danger ? "danger" : "primary",
          onClick: () => settle(true),
        },
      ],
      onClose: () => settle(false),
    });
  });
}
