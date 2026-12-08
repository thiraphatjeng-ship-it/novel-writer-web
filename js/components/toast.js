/**
 * toast.js — แจ้งเตือนแบบไม่ขัดจังหวะ (non-blocking notification)
 */

const ICON_TEXT = {
  success: "✓",
  error: "!",
  warning: "!",
  info: "i",
};

/**
 * @param {string} message
 * @param {object} [options]
 * @param {"success"|"error"|"warning"|"info"} [options.type]
 * @param {number} [options.duration]
 * @param {{ label: string, href: string } | null} [options.action] ลิงก์ช่วยแก้ไข เช่น ไปหน้า Firebase Console
 */
export function toast(message, { type = "info", duration = 3400, action = null } = {}) {
  const root = document.getElementById("toast-root");
  if (!root) return () => {};

  const node = document.createElement("div");
  node.className = `toast toast--${type}`;
  node.setAttribute("role", type === "error" ? "alert" : "status");

  const badge = document.createElement("span");
  badge.className = "toast__icon";
  badge.textContent = ICON_TEXT[type] || ICON_TEXT.info;

  const body = document.createElement("div");
  body.className = "toast__body";

  const text = document.createElement("span");
  text.className = "toast__text";
  text.textContent = String(message ?? "");
  body.appendChild(text);

  if (action && action.href && action.label) {
    const link = document.createElement("a");
    link.className = "toast__action";
    link.href = action.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = action.label;
    body.appendChild(link);
  }

  const close = document.createElement("button");
  close.type = "button";
  close.className = "toast__close";
  close.setAttribute("aria-label", "ปิดการแจ้งเตือน");
  close.textContent = "×";

  node.append(badge, body, close);
  root.appendChild(node);

  let removed = false;
  const remove = () => {
    if (removed) return;
    removed = true;
    node.classList.remove("is-visible");
    node.classList.add("is-leaving");
    setTimeout(() => node.remove(), 240);
  };

  close.addEventListener("click", remove);
  requestAnimationFrame(() => node.classList.add("is-visible"));
  if (duration > 0) setTimeout(remove, duration);

  return remove;
}

export const toastSuccess = (message, options) => toast(message, { ...options, type: "success" });
export const toastError = (message, options) => toast(message, { ...options, type: "error" });
export const toastWarning = (message, options) => toast(message, { ...options, type: "warning" });
