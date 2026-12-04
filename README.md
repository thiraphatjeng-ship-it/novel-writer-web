# Novelist · อ่านและเขียนนิยายออนไลน์

แพลตฟอร์มอ่าน/เขียนนิยายที่ทำงานบนเบราว์เซอร์ 100%
รองรับทั้ง **โหมด Demo (LocalStorage)** ที่เปิดใช้ได้ทันที
และ **โหมด Firebase** (Authentication + Firestore) สำหรับใช้งานออนไลน์จริง

> Vanilla JavaScript ES Modules · ไม่มี build step · Hash Routing · 3 ธีม

---

## ฟีเจอร์หลัก

### สำหรับนักอ่าน

- **หน้าหลัก (Discover)** — แบนเนอร์แนะนำ, อัปเดตล่าสุด, หมวดหมู่ยอดนิยม, ค้นหา/ตัวกรอง
- **หน้ารายละเอียดนิยาย** — ปก, เรื่องย่อ, แท็ก, สถิติ, สารบัญ, คอมเมนต์ท้ายเรื่อง
- **โหมดอ่าน** — ตอนก่อนหน้า/ถัดไป, สารบัญด่วน, 3 ธีม, ปรับขนาดฟอนต์,
  จำตำแหน่งอ่านล่าสุด, ความคืบหน้าการอ่าน, คอมเมนต์ท้ายตอน
- **ถูกใจ / ติดตาม** — เก็บรายการโปรดและกลับไปอ่านต่อได้ง่าย
- **Guest อ่านได้ทุกตอน** และปรับค่าหน้าอ่านได้ โดยไม่ต้องสมัคร

### สำหรับนักเขียน

- **สตูดิโอ 2 แท็บ** — นิยายของฉัน และรายการติดตาม/คั่นหน้า
- **สร้าง/แก้ไขนิยาย** — ปก (บีบอัดอัตโนมัติ), หมวด, สถานะ, แท็ก, การมองเห็น
- **จัดการตอน** — เพิ่ม/แก้ไข/ลบ/เปลี่ยนชื่อ/สลับเผยแพร่/ลากจัดลำดับ
- **หน้าเขียน** — ตัวนับคำ, Auto-save, Ctrl/Cmd+S, โหมดโฟกัส, ปรับฟอนต์/ธีม
- **เผยแพร่สาธารณะ** — เรื่องของคุณขึ้นหน้าหลักและค้นหาได้ทันที
- **สำรอง/นำเข้า JSON** และ **โหลดนิยายตั้งต้น** จากชุดข้อมูลตัวอย่าง

### ระบบสมาชิก

- สมัคร/เข้าสู่ระบบด้วยอีเมล + รหัสผ่าน
- **ส่งอีเมลยืนยันตัวตนอัตโนมัติ** หลังสมัคร และมีปุ่มส่งซ้ำ/ตรวจสอบสถานะที่หน้าบัญชี
- **ลืมรหัสผ่าน** — ส่งอีเมลตั้งรหัสใหม่ผ่าน Firebase
- โปรไฟล์นามปากกาและคำแนะนำตัว
- สิทธิ์จัดการเฉพาะเจ้าของนิยาย (ตรวจทั้ง UI และ Firestore Rules ด้วย `authorId`)
- **ซ่อนปุ่มแก้ไข/เพิ่มตอน/ลบตอนทันที** เมื่อ UID ไม่ตรงกับเจ้าของเรื่อง
- Guest ถูกบล็อกการสร้าง/แก้ไข/คอมเมนต์ และจะถูกชวนให้เข้าสู่ระบบ
- บัญชีเจ้าของนิยายตั้งต้น (`SAMPLE_OWNER_EMAIL`) ได้รับสิทธิ์เรื่องตัวอย่างโดยอัตโนมัติ

---

## โหมดการทำงาน

| | Demo | Firebase |
|---|---|---|
| ข้อมูล | LocalStorage | Firestore |
| บัญชี | จำลองในเบราว์เซอร์ (SHA-256 + salt) | Firebase Auth |
| ใช้ได้ทันที | ✅ | ต้องตั้งค่า |
| ใช้ข้ามอุปกรณ์ | ❌ | ✅ |
| เหมาะกับ | ทดลอง/ใช้งานส่วนตัว | ใช้งานจริง |

ระบบเลือกโหมดอัตโนมัติจาก `js/config/firebase-config.js`
ถ้าไม่ได้กรอก config จะไม่โหลด Firebase SDK เลย

---

## เริ่มใช้งาน (โหมด Demo)

ต้องรันผ่าน HTTP server (ไม่ใช่ `file://`)

```bash
# วิธีที่ 1
npx serve .

# วิธีที่ 2
python -m http.server 8000

# หรือใช้ VS Code Live Server
```

เปิด `http://localhost:3000` (หรือพอร์ตที่ server แสดง)

1. หน้าหลักจะแสดงนิยายตัวอย่างทันที
2. กด **สมัครสมาชิก** มุมขวาบนเพื่อสร้างบัญชี Demo
3. เข้า **สตูดิโอ** เพื่อสร้างนิยายหรือโหลดนิยายตั้งต้น
4. กด **เผยแพร่สาธารณะ** เพื่อให้นิยายขึ้นหน้าหลัก

> ข้อมูล Demo อยู่เฉพาะเบราว์เซอร์นี้ — ควรสำรองข้อมูลเป็น JSON เป็นระยะ

---

## ตั้งค่า Firebase

โปรเจกต์นี้เชื่อมต่อ Firebase โปรเจกต์ **`novelist-24d10`**
และกรอก config ไว้ใน [`js/config/firebase-config.js`](js/config/firebase-config.js) แล้ว

อ่านคู่มือทีละขั้นแบบละเอียดที่
**[`docs/firebase-setup.md`](docs/firebase-setup.md)**

สรุปสั้น ๆ

1. เปิด **Authentication → Email/Password**
2. ตั้งเทมเพลตอีเมลยืนยัน/รีเซ็ตรหัสผ่าน (แนะนำภาษาไทย)
3. สร้าง **Firestore Database**
4. Publish [`firestore.rules`](firestore.rules)
5. สร้าง index จาก [`firestore.indexes.json`](firestore.indexes.json)
6. เพิ่ม Authorized domains (เช่น `localhost`, `127.0.0.1`, `<user>.github.io`)
7. รีเฟรชเว็บ → footer ต้องขึ้น “โหมด Firebase”

### เจ้าของนิยายตั้งต้น

ค่าเริ่มต้นใน `js/config/firebase-config.js`:

```js
export const SAMPLE_OWNER_EMAIL = "thiraphatsawatchai@gmail.com";
```

เมื่อบัญชีนี้ล็อกอินและ **ยืนยันอีเมลแล้ว** ระบบจะติดตั้ง/อ้างสิทธิ์นิยายตั้งต้น
(`ตำนานหลัวหมิง` และ `คลังข้อมูลประกอบ`) ขึ้น Firestore
พร้อม `authorId` เป็น UID ของบัญชีนี้ ทำให้มีเพียงบัญชีนี้ที่แก้ไขได้

> หากอีเมลจริงต่างจากนี้ ให้แก้ทั้ง `firebase-config.js`
> และ `firestore.rules` (ฟังก์ชัน `seedOwnerEmail()`) ให้ตรงกัน

---

## เส้นทาง (Routes)

| Hash | หน้า |
|---|---|
| `#/` | หน้าหลัก / Discover |
| `#/novel/:novelId` | รายละเอียดนิยาย + สารบัญ + คอมเมนต์ท้ายเรื่อง |
| `#/novel/:novelId/chapters` | จัดการตอน (เจ้าของเท่านั้น) |
| `#/novel/:novelId/write/:chapterId` | หน้าเขียน (เจ้าของเท่านั้น) |
| `#/read/:novelId` | อ่านตอนล่าสุด/ตอนแรก |
| `#/read/:novelId/:chapterId` | อ่านตอนที่ระบุ |
| `#/studio` | สตูดิโอ (นิยายของฉัน / ติดตาม) |
| `#/studio?tab=bookmarks` | แท็บติดตามโดยตรง |
| `#/account` | บัญชีของฉัน |

---

## โครงสร้างโปรเจกต์

```
.
├─ index.html
├─ css/
│  ├─ tokens.css          # design tokens + 3 ธีม
│  ├─ base.css            # reset / utilities
│  ├─ layout.css          # header / grid / footer
│  ├─ components.css      # ปุ่ม การ์ด modal ฯลฯ
│  └─ platform.css        # UI ของแพลตฟอร์ม v2
├─ js/
│  ├─ app.js              # boot flow + router + header
│  ├─ router.js           # hash router + leave guard
│  ├─ auth/
│  │  ├─ auth-service.js
│  │  ├─ local-auth-adapter.js
│  │  └─ firebase-auth-adapter.js
│  ├─ config/
│  │  └─ firebase-config.js
│  ├─ firebase/
│  │  └─ firebase-client.js
│  ├─ data/
│  │  ├─ sample-source.js
│  │  ├─ local-comment-store.js
│  │  ├─ local-engagement-store.js
│  │  └─ firestore/
│  │     ├─ novel-store.js
│  │     ├─ comment-store.js
│  │     ├─ engagement-store.js
│  │     └─ sample-seed.js     # ติดตั้ง/อ้างสิทธิ์นิยายตั้งต้น
│  ├─ services/
│  │  ├─ novel-service.js
│  │  ├─ engagement-service.js
│  │  ├─ backup-service.js
│  │  ├─ seed-service.js
│  │  ├─ settings-service.js
│  │  └─ autosave-service.js
│  ├─ store/
│  │  ├─ schema.js
│  │  ├─ repository.js
│  │  ├─ local-storage-adapter.js
│  │  └─ storage-adapter.js
│  ├─ components/
│  │  ├─ novel-card.js
│  │  ├─ comments.js
│  │  ├─ auth-modal.js
│  │  ├─ account-menu.js
│  │  ├─ modal.js
│  │  ├─ toast.js
│  │  └─ cover-picker.js
│  ├─ views/
│  │  ├─ home-view.js
│  │  ├─ novel-detail-view.js
│  │  ├─ studio-view.js
│  │  ├─ account-view.js
│  │  ├─ novel-form.js
│  │  ├─ chapters-view.js
│  │  ├─ writer-view.js
│  │  └─ reader-view.js
│  └─ utils/
├─ data/
│  ├─ novels.json              # แคตตาล็อกสาธารณะ
│  ├─ novel-content/*.json     # เนื้อหาแยกเรื่อง
│  └─ novelist-seed.json       # ชุดข้อมูลสำหรับนำเข้า Studio
├─ scripts/
│  ├─ build-seed.mjs
│  └─ build-public-catalog.mjs
├─ docs/
│  ├─ firebase-setup.md
│  ├─ data-model.md
│  └─ testing-checklist.md
├─ firestore.rules
├─ firestore.indexes.json
├─ firebase.json
└─ .firebaserc
```

---

## แหล่งข้อมูลของนิยาย

ทุก view เรียกผ่าน `js/services/novel-service.js` ซึ่งเลือก backend ตาม `novel.source`

| source | ที่เก็บ | อ่าน | เขียน |
|---|---|---|---|
| `sample` | `data/novels.json` + `data/novel-content/` | ทุกคน | ไม่ได้ |
| `local` | LocalStorage | เจ้าของ + ผู้ที่เปิดลิงก์ (เฉพาะที่เผยแพร่) | เจ้าของ |
| `cloud` | Firestore | ตาม Rules | เจ้าของ |

 Engagement (ถูกใจ/ติดตาม/คอมเมนต์/ยอดอ่าน) ใช้ `engagement-service.js`
โดยนิยาย `cloud` ไป Firestore และ `sample`/`local` ใช้ LocalStorage

---

## ข้อมูลตัวอย่าง

`data/novels.json` ถูกสร้างจาก `data/novelist-seed.json`

```bash
# 1) (ถ้าต้นฉบับ Notion เปลี่ยน) สร้าง seed ใหม่
node scripts/build-seed.mjs

# 2) สร้างแคตตาล็อก + เนื้อหาแยกเรื่อง
node scripts/build-public-catalog.mjs
```

ผลลัพธ์

- `data/novels.json` — เรื่อง + สารบัญ (โหลดตอนเปิดหน้าหลัก)
- `data/novel-content/<novelId>.json` — เนื้อหา (โหลดเมื่อเปิดอ่าน)

นิยายตัวอย่างใช้ผู้แต่ง `Novelist Official` และขึ้นหน้าหลักเสมอ

---

## ความปลอดภัย

- **Demo:** รหัสผ่านถูก hash ด้วย SHA-256 + salt ใน localStorage
  ใช้เพื่อสาธิตเท่านั้น ไม่ใช่ระดับ production
- **Firebase:** ใช้ Firebase Auth + Firestore Security Rules
  - ทุกคนอ่านนิยาย/ตอน/คอมเมนต์ได้ (`allow read: if true` ตามข้อกำหนด)
  - เขียน/แก้ไข/ลบนิยายและตอนได้เฉพาะเจ้าของ (`authorId == request.auth.uid`)
  - UI ซ่อนปุ่มแก้ไข/จัดการทันทีเมื่อ UID ไม่ตรงกับ `authorId`
  - คอมเมนต์/ถูกใจต้องล็อกอิน และลบได้ตามสิทธิ์
  - ตัวนับเปลี่ยนได้ทีละ ±1
  - นิยายตั้งต้นอ้างสิทธิ์โดยอีเมลเจ้าของที่กำหนดเท่านั้น
- **หมายเหตุความเป็นส่วนตัว:** การเปิด `allow read: if true` ทำให้เอกสารนิยาย
  (รวมที่ตั้งเป็น private) ถูกอ่านผ่าน API ได้ หากต้องการซ่อนภายหลัง
  ให้แก้ Rules ตามคอมเมนต์ใน `firestore.rules`
- ห้ามใส่ Service Account Key / Admin SDK Key ฝั่ง client

---

## เอกสารเพิ่มเติม

- [คู่มือตั้งค่า Firebase](docs/firebase-setup.md)
- [โครงสร้างข้อมูล v2](docs/data-model.md)
- [เช็กลิสต์ทดสอบ](docs/testing-checklist.md)

---

## ข้อจำกัดในเวอร์ชันนี้

- ใช้ Email/Password เท่านั้น (ยังไม่มี Google Login)
- ยังไม่มี Firebase Storage (รูปปกเก็บเป็น Data URL ในเอกสาร)
- ยอดเข้าชมบน Firestore นับเฉพาะสมาชิก (Guest view รอ Cloud Function)
- ค้นหาฝั่ง client จากนิยายสาธารณะล่าสุด (Firestore ไม่มี full-text search)
- ยังไม่มี real-time notification, moderation, payment, ranking algorithm
- ยังไม่มีหน้า author สาธารณะแบบเต็ม

## แผนพัฒนาต่อ

- Cloud Functions สำหรับ guest view, นับยอดแบบ transaction และ moderation
- Firebase Storage + รูปปกหลายขนาด
- ระบบแจ้งเตือนตอนใหม่และ real-time comments
- ค้นหาเต็มรูปแบบ (Algolia/Meilisearch)
- หน้าโปรไฟล์นักเขียนสาธารณะและระบบติดตามนักเขียน

---

## เทคโนโลยี

- Vanilla JavaScript (ES Modules) — ไม่มี framework, ไม่มี build step
- localStorage สำหรับโหมด Demo
- Firebase JS SDK v11 (dynamic import จาก CDN เฉพาะเมื่อมี config)
- CSS Variables + 3 ธีม
- Hash Router + Leave Guard
- GitHub Pages / Firebase Hosting พร้อมใช้
