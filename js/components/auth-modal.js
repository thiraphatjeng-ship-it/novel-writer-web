/**
 * auth-modal.js — กล่องเข้าสู่ระบบ / สมัครสมาชิก
 */

import { el, icon } from "../utils/dom.js";
import { openModal } from "./modal.js";
import { auth } from "../auth/auth-service.js";
import { toast, toastSuccess } from "./toast.js";

let activeClose = null;

/**
 * @param {object} options
 * @param {"login"|"register"} [options.mode]
 * @param {string} [options.message] ข้อความเชิญชวน เช่น อธิบายว่าทำไมต้องล็อกอิน
 * @param {(user: object) => void} [options.onSuccess]
 */
import { firebaseConfig } from "../config/firebase-config.js";

export function openAuthModal({ mode = "login", message = "", onSuccess = null } = {}) {
  if (activeClose) {
    return null;
  }

  let currentMode = mode === "register" ? "register" : "login";
  let busy = false;

  const body = el("div", { class: "auth-modal" });
  const tabs = el("div", { class: "auth-modal__tabs", role: "tablist", "aria-label": "เลือกวิธีดำเนินการ" });
  const notice = message ? el("p", { class: "auth-modal__notice" }, message) : null;
  const errorBox = el("p", { class: "auth-modal__error", role: "alert", hidden: true });
  const formHost = el("div", { class: "auth-modal__form" });

  body.append(tabs);
  if (notice) body.appendChild(notice);
  body.append(errorBox, formHost);

  const modal = openModal({
    title: "ยินดีต้อนรับสู่ Novelist",
    description: "อ่านนิยายฟรี เขียนและแชร์เรื่องราวของคุณได้ทุกที่",
    size: "sm",
    content: body,
    onClose: () => {
      activeClose = null;
    },
  });
  activeClose = modal.close;

  function showError(text) {
    errorBox.hidden = !text;
    if (!text) {
      errorBox.replaceChildren();
      return;
    }
    const nodes = [document.createTextNode(text)];
    if (text.includes("Email/Password") || text.includes("Firebase Console")) {
      nodes.push(
        el("br"),
        el(
          "a",
          {
            class: "link-btn",
            href: `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`,
            target: "_blank",
            rel: "noopener noreferrer",
          },
          "เปิด Firebase Console → Authentication"
        )
      );
    }
    errorBox.replaceChildren(...nodes);
  }

  function renderTabs() {
    tabs.replaceChildren(
      el(
        "button",
        {
          type: "button",
          class: `auth-modal__tab${currentMode === "login" ? " is-active" : ""}`,
          role: "tab",
          "aria-selected": currentMode === "login" ? "true" : "false",
          onclick: () => switchMode("login"),
        },
        "เข้าสู่ระบบ"
      ),
      el(
        "button",
        {
          type: "button",
          class: `auth-modal__tab${currentMode === "register" ? " is-active" : ""}`,
          role: "tab",
          "aria-selected": currentMode === "register" ? "true" : "false",
          onclick: () => switchMode("register"),
        },
        "สมัครสมาชิก"
      )
    );
  }

  function switchMode(next) {
    if (busy || next === currentMode) return;
    currentMode = next;
    showError("");
    render();
  }

  function render() {
    renderTabs();
    formHost.replaceChildren();

    const emailInput = el("input", {
      class: "input",
      type: "email",
      autocomplete: "email",
      placeholder: "you@example.com",
      required: true,
    });
    const passwordInput = el("input", {
      class: "input",
      type: "password",
      autocomplete: currentMode === "register" ? "new-password" : "current-password",
      placeholder: "อย่างน้อย 6 ตัวอักษร",
      required: true,
    });

    const fields = el(
      "div",
      { class: "stack", style: { gap: "12px" } },
      el("label", { class: "field" }, el("span", { class: "field__label" }, "อีเมล"), emailInput),
      el("label", { class: "field" }, el("span", { class: "field__label" }, "รหัสผ่าน"), passwordInput)
    );

    let penNameInput = null;
    let confirmInput = null;

    if (currentMode === "register") {
      penNameInput = el("input", {
        class: "input",
        type: "text",
        maxlength: "40",
        autocomplete: "nickname",
        placeholder: "เช่น นักเขียนดาวรุ่ง",
        required: true,
      });
      confirmInput = el("input", {
        class: "input",
        type: "password",
        autocomplete: "new-password",
        placeholder: "พิมพ์รหัสผ่านอีกครั้ง",
        required: true,
      });
      fields.append(
        el(
          "label",
          { class: "field" },
          el("span", { class: "field__label" }, "นามปากกา"),
          penNameInput,
          el("span", { class: "field__hint" }, "ชื่อนี้จะแสดงบนนิยายและคอมเมนต์ของคุณ")
        ),
        el(
          "label",
          { class: "field" },
          el("span", { class: "field__label" }, "ยืนยันรหัสผ่าน"),
          confirmInput
        )
      );
    }

    const submit = el(
      "button",
      {
        type: "submit",
        class: "btn btn--primary btn--block",
        html:
          currentMode === "register"
            ? `${icon("user", { size: 16 })}<span>สร้างบัญชีฟรี</span>`
            : `${icon("logout", { size: 16 })}<span>เข้าสู่ระบบ</span>`,
      }
    );

    const form = el("form", { class: "stack", style: { gap: "16px" } }, fields, submit);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy) return;
      showError("");

      const email = emailInput.value.trim();
      const password = passwordInput.value;
      const penName = penNameInput ? penNameInput.value.trim() : "";

      if (currentMode === "register") {
        if (penName.length < 2) {
          showError("นามปากกาต้องมีอย่างน้อย 2 ตัวอักษร");
          penNameInput.focus();
          return;
        }
        if (confirmInput.value !== password) {
          showError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
          confirmInput.focus();
          return;
        }
      }

      busy = true;
      submit.disabled = true;
      const original = submit.innerHTML;
      submit.innerHTML = `${icon("clock", { size: 16 })}<span>กำลังดำเนินการ…</span>`;

      try {
        const user =
          currentMode === "register"
            ? await auth.register({ email, password, penName })
            : await auth.login({ email, password });

        if (auth.isFirebase && user.emailVerified === false) {
          const prefix =
            currentMode === "register"
              ? `สมัครสำเร็จ! เราได้ส่งอีเมลยืนยันไปที่ ${user.email} แล้ว`
              : `ยินดีต้อนรับกลับ ${user.penName} — อีเมลยังไม่ยืนยัน`;
          toast(`${prefix} กรุณาตรวจสอบกล่องจดหมาย (และโฟลเดอร์สแปม)`, {
            type: currentMode === "register" ? "success" : "warning",
            duration: 9000,
          });
        } else {
          toastSuccess(
            currentMode === "register" ? `ยินดีต้อนรับ ${user.penName}!` : `ยินดีต้อนรับกลับ ${user.penName}`
          );
        }

        modal.close("success");
        if (typeof onSuccess === "function") onSuccess(user);
      } catch (error) {
        showError(error?.message || "ดำเนินการไม่สำเร็จ กรุณาลองใหม่");
      } finally {
        busy = false;
        submit.disabled = false;
        submit.innerHTML = original;
      }
    });

    formHost.appendChild(form);

    if (currentMode === "login") {
      const demoNote = auth.isFirebase
        ? el(
            "p",
            { class: "auth-modal__hint" },
            "หากลืมรหัสผ่าน สามารถกดลิงก์ด้านล่างเพื่อรับอีเมลตั้งรหัสใหม่"
          )
        : el(
            "p",
            { class: "auth-modal__hint" },
            "โหมด Demo: บัญชีถูกเก็บไว้ในเบราว์เซอร์นี้เท่านั้น และรหัสผ่านถูกเข้ารหัสแบบพื้นฐานเพื่อการสาธิต"
          );

      const resetButton = auth.isFirebase
        ? el(
            "button",
            {
              type: "button",
              class: "link-btn",
              onclick: async () => {
                const email = emailInput.value.trim();
                if (!email) {
                  showError("กรุณากรอกอีเมลก่อนขอลิงก์รีเซ็ตรหัสผ่าน");
                  emailInput.focus();
                  return;
                }
                try {
                  await auth.resetPassword(email);
                  toast("ส่งลิงก์รีเซ็ตรหัสผ่านแล้ว กรุณาตรวจสอบอีเมล", { type: "success", duration: 6000 });
                } catch (error) {
                  showError(error?.message || "ส่งลิงก์รีเซ็ตไม่สำเร็จ");
                }
              },
            },
            "ลืมรหัสผ่าน?"
          )
        : null;

      formHost.appendChild(
        el("div", { class: "auth-modal__foot" }, demoNote, resetButton)
      );
    } else {
      formHost.appendChild(
        el(
          "p",
          { class: "auth-modal__hint" },
          auth.isFirebase
            ? "หลังสมัคร ระบบจะส่งอีเมลยืนยันตัวตนไปที่อีเมลของคุณ กรุณาตรวจสอบกล่องจดหมายและโฟลเดอร์สแปม · การสมัครถือว่าคุณยอมรับว่าจะไม่โพสต์เนื้อหาที่ผิดกฎหมายหรือละเมิดสิทธิ์ผู้อื่น"
            : "การสมัครถือว่าคุณยอมรับว่าจะไม่โพสต์เนื้อหาที่ผิดกฎหมายหรือละเมิดสิทธิ์ผู้อื่น"
        )
      );
    }

    setTimeout(() => emailInput.focus(), 30);
  }

  render();

  return modal;
}

export function openLoginModal(options = {}) {
  return openAuthModal({ ...options, mode: "login" });
}

export function openRegisterModal(options = {}) {
  return openAuthModal({ ...options, mode: "register" });
}
