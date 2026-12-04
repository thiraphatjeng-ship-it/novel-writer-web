/**
 * account-view.js — หน้าบัญชีของฉัน: โปรไฟล์ สถิติ และการออกจากระบบ
 */

import { el, icon, formatNumber, formatDate } from "../utils/dom.js";
import { auth } from "../auth/auth-service.js";
import { novelService } from "../services/novel-service.js";
import { engagement } from "../services/engagement-service.js";
import { openAuthModal } from "../components/auth-modal.js";
import { confirmDialog } from "../components/modal.js";
import { toast, toastSuccess, toastError } from "../components/toast.js";

export async function accountView({ router }) {
  if (!auth.user) {
    return { element: buildGuest(router) };
  }

  const user = auth.user;
  const [stats, bookmarks] = await Promise.all([
    novelService.getOwnStats(user.uid),
    engagement.listBookmarks(user.uid),
  ]);

  const penNameInput = el("input", {
    class: "input",
    type: "text",
    maxlength: "40",
    value: user.penName || "",
    placeholder: "นามปากกาของคุณ",
  });
  const bioInput = el("textarea", {
    class: "textarea",
    rows: "4",
    maxlength: "300",
    placeholder: "แนะนำตัวสั้น ๆ ให้นักอ่านรู้จักคุณ…",
  });
  bioInput.value = user.bio || "";

  const saveButton = el(
    "button",
    {
      type: "submit",
      class: "btn btn--primary",
      html: `${icon("save", { size: 16 })}<span>บันทึกโปรไฟล์</span>`,
    }
  );

  const form = el(
    "form",
    { class: "stack" },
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
      el("span", { class: "field__label" }, "แนะนำตัว"),
      bioInput,
      el("span", { class: "field__hint" }, "ไม่เกิน 300 ตัวอักษร")
    ),
    el("div", { class: "row" }, saveButton)
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    saveButton.disabled = true;
    try {
      await auth.updateProfile({
        penName: penNameInput.value.trim(),
        bio: bioInput.value.trim(),
      });
      toastSuccess("บันทึกโปรไฟล์แล้ว");
    } catch (error) {
      toastError(error?.message || "บันทึกโปรไฟล์ไม่สำเร็จ");
    } finally {
      saveButton.disabled = false;
    }
  });

  const modeLabel = auth.isFirebase ? "Firebase (ออนไลน์)" : "Demo (LocalStorage)";
  const modeHint = auth.isFirebase
    ? "บัญชีและนิยายของคุณซิงก์ผ่าน Firestore จึงเปิดอ่านจากอุปกรณ์อื่นได้"
    : "โหมดสาธิต: บัญชีและนิยายเก็บในเบราว์เซอร์นี้เท่านั้น รหัสผ่านถูกเข้ารหัสแบบพื้นฐานเพื่อการสาธิต";

  const verified = auth.isFirebase ? user.emailVerified === true : true;
  const verifyCard = auth.isFirebase ? buildVerificationCard({ user, verified, router }) : null;

  const element = el(
    "section",
    { class: "account-page" },
    el(
      "div",
      { class: "page-head" },
      el(
        "div",
        { class: "page-head__titles" },
        el("h1", {}, "บัญชีของฉัน"),
        el("p", {}, "จัดการโปรไฟล์และดูภาพรวมผลงานของคุณ")
      ),
      el(
        "div",
        { class: "page-head__actions" },
        el(
          "button",
          {
            type: "button",
            class: "btn btn--ghost",
            html: `${icon("library", { size: 16 })}<span>ไปที่สตูดิโอ</span>`,
            onclick: () => router.navigate("/studio"),
          }
        )
      )
    ),
    el(
      "div",
      { class: "account-grid" },
      el(
        "div",
        { class: "account-card" },
        el(
          "div",
          { class: "account-card__profile" },
          el("span", { class: "account-avatar", "aria-hidden": "true" }, initial(user.penName)),
          el(
            "div",
            {},
            el("h2", { class: "account-card__name" }, user.penName),
            el("p", { class: "small muted" }, user.email),
            el(
              "div",
              { class: "row", style: { gap: "6px", flexWrap: "wrap" } },
              el("span", { class: "badge badge--soft" }, modeLabel),
              auth.isFirebase
                ? el(
                    "span",
                    { class: `badge ${verified ? "badge--published" : "badge--draft"}` },
                    verified ? "ยืนยันอีเมลแล้ว" : "ยังไม่ยืนยันอีเมล"
                  )
                : null
            )
          )
        ),
        el("p", { class: "small faint" }, modeHint),
        el(
          "div",
          { class: "account-mini-stats" },
          miniStat("นิยาย", formatNumber(stats.novels)),
          miniStat("ตอน", formatNumber(stats.chapters)),
          miniStat("จำนวนคำ", formatNumber(stats.words)),
          miniStat("ติดตาม", formatNumber(bookmarks.length))
        ),
        el(
          "div",
          { class: "account-facts" },
          fact("อีเมล", user.email),
          fact("นามปากกา", user.penName),
          fact("สมัครเมื่อ", user.createdAt ? formatDate(user.createdAt) : "-"),
          fact("โหมดการทำงาน", modeLabel),
          auth.isFirebase ? fact("สถานะอีเมล", verified ? "ยืนยันแล้ว" : "ยังไม่ยืนยัน") : null
        )
      ),
      el("div", { class: "account-card" }, el("h2", { class: "account-card__title" }, "แก้ไขโปรไฟล์"), form)
    ),
    verifyCard,
    el(
      "div",
      { class: "account-danger" },
      el(
        "div",
        {},
        el("strong", {}, "ออกจากระบบ"),
        el("p", { class: "small muted" }, "ข้อมูลนิยายและรายการติดตามยังอยู่ครบเมื่อคุณกลับมาเข้าสู่ระบบอีกครั้ง")
      ),
      el(
        "button",
        {
          type: "button",
          class: "btn btn--danger",
          html: `${icon("logout", { size: 16 })}<span>ออกจากระบบ</span>`,
          onclick: async () => {
            const ok = await confirmDialog({
              title: "ออกจากระบบ?",
              message: "คุณสามารถเข้าสู่ระบบกลับมาได้ทุกเมื่อ",
              confirmText: "ออกจากระบบ",
              danger: true,
            });
            if (!ok) return;
            try {
              await auth.logout();
              toastSuccess("ออกจากระบบแล้ว");
              router.navigate("/");
            } catch (error) {
              toastError(error?.message || "ออกจากระบบไม่สำเร็จ");
            }
          },
        }
      )
    )
  );

  const unsubscribe = auth.onChange((next) => {
    if (!next) router.render();
  });

  return {
    element,
    destroy() {
      unsubscribe();
    },
  };
}

function buildVerificationCard({ user, verified, router }) {
  if (verified) {
    return el(
      "div",
      { class: "account-card account-card--verify is-ok" },
      el(
        "div",
        { class: "account-card__title-row" },
        el("h2", { class: "account-card__title" }, "สถานะอีเมล"),
        el("span", { class: "badge badge--published" }, "ยืนยันแล้ว")
      ),
      el("p", { class: "small muted" }, `อีเมล ${user.email} ได้รับการยืนยันแล้ว คุณพร้อมใช้งานทุกฟีเจอร์`)
    );
  }

  const resendButton = el(
    "button",
    {
      type: "button",
      class: "btn btn--primary btn--sm",
      html: `${icon("send", { size: 15 })}<span>ส่งอีเมลยืนยันอีกครั้ง</span>`,
    }
  );
  const refreshButton = el(
    "button",
    {
      type: "button",
      class: "btn btn--ghost btn--sm",
      html: `${icon("check", { size: 15 })}<span>ฉันยืนยันแล้ว</span>`,
    }
  );

  resendButton.addEventListener("click", async () => {
    resendButton.disabled = true;
    try {
      await auth.sendVerificationEmail();
      toastSuccess("ส่งอีเมลยืนยันอีกครั้งแล้ว กรุณาตรวจสอบกล่องจดหมายและโฟลเดอร์สแปม", {
        duration: 7000,
      });
    } catch (error) {
      toastError(error?.message || "ส่งอีเมลยืนยันไม่สำเร็จ");
    } finally {
      resendButton.disabled = false;
    }
  });

  refreshButton.addEventListener("click", async () => {
    refreshButton.disabled = true;
    try {
      const next = await auth.refreshUser();
      if (next?.emailVerified) {
        toastSuccess("ยืนยันอีเมลสำเร็จแล้ว");
        router.render();
      } else {
        toast("ยังไม่พบการยืนยัน — กรุณากดลิงก์ในอีเมลก่อน แล้วกดตรวจสอบอีกครั้ง", {
          type: "warning",
          duration: 6000,
        });
      }
    } catch (error) {
      toastError(error?.message || "ตรวจสอบสถานะอีเมลไม่สำเร็จ");
    } finally {
      refreshButton.disabled = false;
    }
  });

  return el(
    "div",
    { class: "account-card account-card--verify" },
    el(
      "div",
      { class: "account-card__title-row" },
      el("h2", { class: "account-card__title" }, "ยืนยันอีเมลของคุณ"),
      el("span", { class: "badge badge--draft" }, "ยังไม่ยืนยัน")
    ),
    el(
      "p",
      { class: "small muted" },
      `เราได้ส่งลิงก์ยืนยันไปที่ ${user.email} แล้ว กรุณาเปิดอีเมลและกดลิงก์เพื่อยืนยันตัวตน ` +
        "หากไม่พบอีเมล ให้ตรวจสอบโฟลเดอร์สแปมหรือกดส่งอีกครั้ง"
    ),
    el("div", { class: "row", style: { flexWrap: "wrap" } }, resendButton, refreshButton)
  );
}

function buildGuest(router) {
  return el(
    "section",
    { class: "account-page" },
    el(
      "div",
      { class: "page-head" },
      el(
        "div",
        { class: "page-head__titles" },
        el("h1", {}, "บัญชีของฉัน"),
        el("p", {}, "เข้าสู่ระบบเพื่อดูโปรไฟล์และสถิติของคุณ")
      )
    ),
    el(
      "div",
      { class: "auth-gate" },
      el("div", { class: "auth-gate__icon", html: icon("user", { size: 30 }) }),
      el("h2", {}, "คุณยังไม่ได้เข้าสู่ระบบ"),
      el("p", { class: "muted" }, "เข้าสู่ระบบหรือสมัครสมาชิกฟรีเพื่อจัดการโปรไฟล์และผลงานของคุณ"),
      el(
        "div",
        { class: "row", style: { justifyContent: "center" } },
        el(
          "button",
          {
            type: "button",
            class: "btn btn--primary",
            onclick: () => openAuthModal({ mode: "login", onSuccess: () => router.render() }),
          },
          "เข้าสู่ระบบ"
        ),
        el(
          "button",
          {
            type: "button",
            class: "btn btn--ghost",
            onclick: () => openAuthModal({ mode: "register", onSuccess: () => router.render() }),
          },
          "สมัครสมาชิก"
        )
      )
    )
  );
}

function miniStat(label, value) {
  return el("div", { class: "mini-stat" }, el("span", { class: "mini-stat__value" }, value), el("span", { class: "mini-stat__label" }, label));
}

function fact(label, value) {
  return el("div", { class: "account-fact" }, el("span", { class: "account-fact__label" }, label), el("span", { class: "account-fact__value" }, value));
}

function initial(name) {
  const text = String(name || "?").trim();
  return text ? text.slice(0, 1).toUpperCase() : "?";
}
