/**
 * account-menu.js — พื้นที่บัญชีผู้ใช้บน header
 * Guest: ปุ่มเข้าสู่ระบบ/สมัครสมาชิก | สมาชิก: เมนูโปรไฟล์
 */

import { el, icon } from "../utils/dom.js";
import { auth } from "../auth/auth-service.js";
import { openAuthModal } from "./auth-modal.js";
import { confirmDialog } from "./modal.js";
import { toastSuccess, toastError } from "./toast.js";

export function mountAccountMenu(container, { router } = {}) {
  if (!container) return () => {};
  let open = false;
  let dropdown = null;

  function closeMenu() {
    if (!open) return;
    open = false;
    if (dropdown) dropdown.classList.remove("is-open");
    document.removeEventListener("click", onDocumentClick);
    document.removeEventListener("keydown", onKeydown);
  }

  function onDocumentClick(event) {
    if (!container.contains(event.target)) closeMenu();
  }

  function onKeydown(event) {
    if (event.key === "Escape") closeMenu();
  }

  function navigate(path) {
    closeMenu();
    if (router) router.navigate(path);
    else window.location.hash = `#${path}`;
  }

  function render() {
    closeMenu();
    container.replaceChildren();

    if (!auth.user) {
      container.appendChild(
        el("div", { class: "auth-actions" },
          el(
            "button",
            {
              type: "button",
              class: "btn btn--sm btn--ghost auth-actions__login",
              onclick: () => openAuthModal({ mode: "login" }),
            },
            "เข้าสู่ระบบ"
          ),
          el(
            "button",
            {
              type: "button",
              class: "btn btn--sm btn--primary",
              onclick: () => openAuthModal({ mode: "register" }),
            },
            "สมัครสมาชิก"
          )
        )
      );
      return;
    }

    const name = auth.displayName;
    const trigger = el(
      "button",
      {
        type: "button",
        class: "account__trigger",
        "aria-haspopup": "menu",
        "aria-expanded": "false",
        onclick: (event) => {
          event.stopPropagation();
          open = !open;
          trigger.setAttribute("aria-expanded", open ? "true" : "false");
          if (dropdown) dropdown.classList.toggle("is-open", open);
          if (open) {
            setTimeout(() => {
              document.addEventListener("click", onDocumentClick);
              document.addEventListener("keydown", onKeydown);
            }, 0);
          } else {
            document.removeEventListener("click", onDocumentClick);
            document.removeEventListener("keydown", onKeydown);
          }
        },
      },
      el("span", { class: "account__avatar", "aria-hidden": "true" }, initial(name)),
      el("span", { class: "account__name" }, name),
      el("span", { class: "account__chevron", html: icon("chevron-down", { size: 14 }) })
    );

    dropdown = el(
      "div",
      { class: "account__dropdown", role: "menu" },
      el(
        "div",
        { class: "account__summary" },
        el("strong", {}, name),
        el("span", { class: "small faint" }, auth.user.email)
      ),
      el("div", { class: "account__divider" }),
      menuItem("สตูดิโอของฉัน", "edit", () => navigate("/studio")),
      menuItem("บัญชีของฉัน", "user", () => navigate("/account")),
      menuItem("นิยายที่ติดตาม", "bookmark", () => navigate("/studio?tab=bookmarks")),
      el("div", { class: "account__divider" }),
      el(
        "button",
        {
          type: "button",
          class: "account__item account__item--danger",
          role: "menuitem",
          onclick: async () => {
            closeMenu();
            const ok = await confirmDialog({
              title: "ออกจากระบบ?",
              message: "คุณสามารถเข้าสู่ระบบกลับมาได้ทุกเมื่อ ข้อมูลนิยายยังอยู่ครบ",
              confirmText: "ออกจากระบบ",
              danger: true,
            });
            if (!ok) return;
            try {
              await auth.logout();
              toastSuccess("ออกจากระบบแล้ว");
              if (router) router.navigate("/");
            } catch (error) {
              toastError(error?.message || "ออกจากระบบไม่สำเร็จ");
            }
          },
        },
        el("span", { html: icon("logout", { size: 16 }) }),
        el("span", {}, "ออกจากระบบ")
      )
    );

    container.append(el("div", { class: "account" }, trigger, dropdown));
  }

  function menuItem(label, iconName, onClick) {
    return el(
      "button",
      {
        type: "button",
        class: "account__item",
        role: "menuitem",
        onclick: onClick,
      },
      el("span", { html: icon(iconName, { size: 16 }) }),
      el("span", {}, label)
    );
  }

  const unsubscribe = auth.onChange(() => render());
  render();

  return () => {
    closeMenu();
    unsubscribe();
    container.replaceChildren();
  };
}

function initial(name) {
  const text = String(name || "?").trim();
  return text ? text.slice(0, 1).toUpperCase() : "?";
}
