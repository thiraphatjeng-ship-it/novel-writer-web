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
- โปรไฟล์นามปากกาและคำแนะนำตัว
- สิทธิ์จัดการเฉพาะเจ้าของนิยาย (ตรวจทั้ง UI และ Firestore Rules)
- Guest ถูกบล็อกการสร้าง/แก้ไข/คอมเมนต์ และจะถูกชวนให้เข้าสู่ระบบ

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

อ่านคู่มือทีละขั้นแบบละเอียดที่
**[`docs/firebase-setup.md`](docs/firebase-setup.md)**

สรุปสั้น ๆ

1. สร้างโปรเจกต์ Firebase → เพิ่ม Web App → คัดลอก config
2. วาง config ใน `js/config/firebase-config.js`
3. เปิด **Authentication → Email/Password**
4. สร้าง **Firestore Database**
5. Publish [`firestore.rules`](firestore.rules)
6. สร้าง index จาก [`firestore.indexes.json`](firestore.indexes.json)
7. เพิ่ม Authorized domains (เช่น `localhost`, `<user>.github.io`)
8. รีเฟรชเว็บ → footer ต้องขึ้น “โหมด Firebase”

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
│  │     └─ engagement-store.js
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
└─ firestore.indexes.json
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
  - Public novel อ่านได้โดยไม่ต้องล็อกอิน
  - Private novel เห็นเฉพาะเจ้าของ
  - เขียนตอน/เนื้อหาได้เฉพาะเจ้าของ
  - คอมเมนต์/ถูกใจต้องล็อกอิน และลบได้ตามสิทธิ์
  - ตัวนับเปลี่ยนได้ทีละ ±1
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
