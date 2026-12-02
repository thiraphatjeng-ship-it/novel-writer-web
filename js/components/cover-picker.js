/**
 * cover-picker.js — ตัวเลือกรูปปก พร้อมบีบอัดรูปก่อนจัดเก็บ
 */

import { el, icon } from "../utils/dom.js";
import { processCoverFile } from "../utils/image.js";
import { toast } from "./toast.js";

export function createCoverPicker({ value = "", onChange = null } = {}) {
  let current = typeof value === "string" ? value : "";
  let busy = false;

  const preview = el("div", { class: "cover-picker__preview" });
  const fileInput = el("input", { type: "file", accept: "image/*", hidden: true });

  const uploadButton = el(
    "button",
    {
      type: "button",
      class: "btn btn--sm btn--soft",
      onclick: () => fileInput.click(),
      html: `${icon("upload", { size: 15 })}<span>อัปโหลดรูป</span>`,
    }
  );

  const removeButton = el(
    "button",
    {
      type: "button",
      class: "btn btn--sm btn--ghost",
      onclick: () => {
        if (!current) return;
        current = "";
        renderPreview();
        if (onChange) onChange(current);
      },
      html: `${icon("trash", { size: 15 })}<span>ลบรูป</span>`,
    }
  );

  const element = el(
    "div",
    { class: "cover-picker" },
    preview,
    el(
      "div",
      { class: "cover-picker__actions" },
      el("div", { class: "cover-picker__hint" }, "แนะนำขนาดแนวตั้ง 2:3 ระบบจะย่อและบีบอัดให้อัตโนมัติ"),
      el("div", { class: "row", style: { gap: "8px" } }, uploadButton, removeButton)
    )
  );

  function renderPreview() {
    preview.textContent = "";
    if (current) {
      preview.appendChild(el("img", { src: current, alt: "รูปปกนิยาย" }));
      preview.classList.remove("is-empty");
    } else {
      preview.appendChild(
        el(
          "div",
          { class: "cover-picker__placeholder" },
          el("span", { html: icon("image", { size: 26 }) }),
          el("span", {}, "ยังไม่มีรูปปก")
        )
      );
      preview.classList.add("is-empty");
    }
  }

  function setBusy(next) {
    busy = next;
    uploadButton.disabled = busy;
    uploadButton.querySelector("span").textContent = busy ? "กำลังประมวลผล…" : "อัปโหลดรูป";
  }

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file || busy) return;
    try {
      setBusy(true);
      const result = await processCoverFile(file);
      current = result.dataUrl;
      renderPreview();
      if (onChange) onChange(current);
      toast("อัปโหลดรูปปกเรียบร้อยแล้ว", { type: "success" });
    } catch (error) {
      toast(error?.message || "อัปโหลดรูปไม่สำเร็จ", { type: "error" });
    } finally {
      setBusy(false);
    }
  });

  renderPreview();

  return {
    element,
    getValue: () => current,
    setValue: (next) => {
      current = typeof next === "string" ? next : "";
      renderPreview();
    },
  };
}
