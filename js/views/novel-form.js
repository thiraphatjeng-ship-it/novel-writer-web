/**
 * novel-form.js — กล่องสร้าง/แก้ไขข้อมูลนิยาย (ใช้ร่วมกันในสตูดิโอและหน้ารายละเอียด)
 */

import { el, formField } from "../utils/dom.js";
import { GENRES, NOVEL_STATUS, VISIBILITY } from "../store/schema.js";
import { auth } from "../auth/auth-service.js";
import { novelService } from "../services/novel-service.js";
import { openModal } from "../components/modal.js";
import { createCoverPicker } from "../components/cover-picker.js";
import { toast, toastSuccess, toastError } from "../components/toast.js";
import { toastFirestoreError } from "../utils/firestore-help.js";

export function openNovelForm({ novel = null, router, onDone = null, onCreated = null } = {}) {
  if (!auth.user) {
    auth.requireLogin({
      message: "กรุณาเข้าสู่ระบบก่อนสร้างหรือแก้ไขนิยาย",
      onSuccess: () => openNovelForm({ novel, router, onDone, onCreated }),
    });
    return;
  }

  const isEdit = Boolean(novel);
  if (isEdit && !novelService.isOwner(novel)) {
    toastError("คุณไม่มีสิทธิ์แก้ไขนิยายเรื่องนี้");
    return;
  }

  const coverPicker = createCoverPicker({ value: novel?.cover ?? "" });

  const titleInput = el("input", {
    class: "input",
    type: "text",
    maxlength: "120",
    placeholder: "เช่น ตำนานแห่งดวงดาว",
    value: novel?.title ?? "",
  });

  const synopsisInput = el("textarea", {
    class: "textarea",
    rows: "4",
    maxlength: "1000",
    placeholder: "เขียนคำโปรยสั้น ๆ เพื่อเชิญชวนนักอ่าน…",
  });
  synopsisInput.value = novel?.synopsis ?? "";

  const genreSelect = el(
    "select",
    { class: "select" },
    GENRES.map((genre) => el("option", { value: genre }, genre))
  );
  genreSelect.value = novel?.genre && GENRES.includes(novel.genre) ? novel.genre : "อื่น ๆ";

  const statusSelect = el(
    "select",
    { class: "select" },
    Object.entries(NOVEL_STATUS).map(([value, meta]) => el("option", { value }, meta.label))
  );
  statusSelect.value = novel?.status && NOVEL_STATUS[novel.status] ? novel.status : "draft";

  const visibilitySelect = el(
    "select",
    { class: "select" },
    Object.entries(VISIBILITY).map(([value, meta]) => el("option", { value }, `${meta.label} — ${meta.hint}`))
  );
  visibilitySelect.value = novel?.visibility === "public" ? "public" : "private";

  const tagsInput = el("input", {
    class: "input",
    type: "text",
    maxlength: "160",
    placeholder: "เช่น เซียน, ผจญภัย, แฟนตาซี",
    value: (novel?.tags || []).join(", "),
  });

  const authorNote = el(
    "p",
    { class: "small faint" },
    `นามปากกาที่จะแสดง: ${novel?.authorName || auth.displayName}`
  );

  const form = el(
    "form",
    { class: "form-grid", onsubmit: (event) => event.preventDefault() },
    el("div", { class: "field field--full" }, el("span", { class: "field__label" }, "รูปปก"), coverPicker.element),
    el(
      "div",
      { class: "field field--full" },
      el("span", { class: "field__label" }, "ชื่อเรื่อง"),
      titleInput,
      el("span", { class: "field__hint" }, "จำเป็นต้องกรอก · ไม่เกิน 120 ตัวอักษร")
    ),
    formField("หมวดหมู่", genreSelect),
    formField("สถานะเรื่อง", statusSelect),
    formField(
      "การมองเห็น",
      visibilitySelect,
      "เลือกสาธารณะเพื่อให้นิยายปรากฏบนหน้าหลักและค้นหาได้"
    ),
    el(
      "div",
      { class: "field field--full" },
      el("span", { class: "field__label" }, "คำโปรย"),
      synopsisInput,
      el("span", { class: "field__hint" }, "สรุปเนื้อหาแบบไม่สปอยล์ ไม่เกิน 1,000 ตัวอักษร")
    ),
    el(
      "div",
      { class: "field field--full" },
      el("span", { class: "field__label" }, "แท็ก (คั่นด้วยเครื่องหมายจุลภาค)"),
      tagsInput,
      el("span", { class: "field__hint" }, "ไม่เกิน 5 แท็ก ช่วยให้นักอ่านค้นหาเรื่องของคุณเจอง่ายขึ้น"),
      authorNote
    )
  );

  openModal({
    title: isEdit ? "แก้ไขข้อมูลนิยาย" : "สร้างนิยายเรื่องใหม่",
    description: isEdit
      ? "ปรับรายละเอียดของเรื่องได้ทุกเมื่อ"
      : "เริ่มต้นเรื่องใหม่ แล้วค่อย ๆ เติมตอนเข้าไปทีละตอน",
    size: "lg",
    content: form,
    actions: [
      { label: "ยกเลิก", variant: "ghost" },
      {
        label: isEdit ? "บันทึกการแก้ไข" : "สร้างเรื่อง",
        variant: "primary",
        onClick: async () => {
          const title = titleInput.value.trim();
          if (!title) {
            toast("กรุณากรอกชื่อเรื่องก่อนบันทึก", { type: "warning" });
            titleInput.focus();
            return false;
          }
          const payload = {
            title,
            synopsis: synopsisInput.value.trim(),
            genre: genreSelect.value,
            status: statusSelect.value,
            visibility: visibilitySelect.value === "public" ? "public" : "private",
            tags: tagsInput.value,
            cover: coverPicker.getValue(),
            authorName: novel?.authorName || auth.displayName,
          };
          try {
            if (isEdit) {
              await novelService.updateNovel(novel, payload);
              toastSuccess("บันทึกข้อมูลนิยายเรียบร้อยแล้ว");
              if (onDone) onDone();
            } else {
              const created = await novelService.createNovel(payload);
              toastSuccess("สร้างนิยายเรื่องใหม่แล้ว เริ่มเพิ่มตอนแรกได้เลย");
              if (onDone) onDone();
              if (onCreated) onCreated(created);
              if (router) router.navigate(`/novel/${created.id}/chapters`);
            }
          } catch (error) {
            console.error(error);
            toastFirestoreError(error, "บันทึกข้อมูลไม่สำเร็จ");
            return false;
          }
        },
      },
    ],
  });
}
