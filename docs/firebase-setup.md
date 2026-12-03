# คู่มือตั้งค่า Firebase แบบละเอียด

คู่มือนี้พาคุณจากศูนย์ไปจนถึงเว็บ Novelist ที่มีระบบสมาชิกจริงบน Firebase
(Authentication + Firestore) โดยใช้เวลาประมาณ 15–25 นาที

> **สำคัญ:** ถ้ายังไม่ตั้งค่า Firebase เว็บจะทำงานโหมด **Demo (LocalStorage)**
> อัตโนมัติ ทุกฟีเจอร์ยังลองได้ครบ แต่ข้อมูลจะอยู่เฉพาะเบราว์เซอร์เครื่องนั้น

---

## 1. สิ่งที่ต้องเตรียม

- บัญชี Google
- โปรเจกต์นี้รันผ่าน HTTP(S) แล้ว (เช่น `npx serve .`, VS Code Live Server หรือ GitHub Pages)
- ไม่จำเป็นต้องมี Node.js สำหรับการใช้งานปกติ (ใช้เฉพาะตอน deploy ด้วย Firebase CLI)

> เปิดไฟล์ผ่าน `file://` จะใช้ Firebase ไม่ได้ เพราะเบราว์เซอร์บล็อกโมดูลและ CORS
> แนะนำให้รันผ่าน local server เสมอ

---

## 2. สร้างโปรเจกต์ Firebase

1. ไปที่ <https://console.firebase.google.com/>
2. กด **Add project / สร้างโปรเจกต์**
3. ตั้งชื่อ เช่น `novelist-web` แล้วกด Continue
4. Google Analytics ไม่จำเป็นสำหรับโปรเจกต์นี้ (จะเปิดหรือปิดก็ได้)
5. รอสร้างเสร็จ แล้วกด **Continue**

---

## 3. เพิ่ม Web App และคัดลอก Config

1. ในหน้า Project Overview กดไอคอน **`</>`** (Web)
2. ตั้งชื่อแอป เช่น `novelist-web`
3. **ไม่ต้อง** ติ๊ก Firebase Hosting ในขั้นนี้ (จะใช้ GitHub Pages ก็ได้)
4. กด **Register app**
5. คัดลอกค่าต่อไปนี้จากช่อง `firebaseConfig`

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "novelist-web.firebaseapp.com",
  projectId: "novelist-web",
  storageBucket: "novelist-web.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef",
};
```

6. เปิดไฟล์ `js/config/firebase-config.js` แล้ววางค่าทับของเดิม

```js
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "novelist-web.firebaseapp.com",
  projectId: "novelist-web",
  storageBucket: "novelist-web.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef",
};
```

> ระบบตรวจว่ามี `apiKey` และ `projectId` ครบหรือไม่
> ถ้าครบจะโหลด Firebase SDK จาก CDN อัตโนมัติเมื่อเปิดเว็บ
> ถ้าไม่ครบจะใช้โหมด Demo โดยไม่โหลด SDK เลย

### ค่า Firebase Config ปลอดภัยหรือไม่?

ค่าเหล่านี้เป็น **public config** ของฝั่ง client ไม่ใช่รหัสลับ
ความปลอดภัยจริงอยู่ที่ **Firestore Security Rules** และการตั้งค่า Authorized domains
ห้ามนำ Service Account Key หรือ Admin SDK Key มาใส่ในไฟล์นี้เด็ดขาด

---

## 4. เปิดใช้ Email/Password Authentication

1. เมนูซ้าย → **Build → Authentication**
2. กด **Get started**
3. แท็บ **Sign-in method** → เลือก **Email/Password**
4. เปิด **Enable** แล้วกด **Save**
5. (ไม่ต้องเปิด Email link หรือ Google ในรอบนี้)

---

## 5. สร้าง Firestore Database

1. เมนูซ้าย → **Build → Firestore Database**
2. กด **Create database**
3. เลือก **Production mode** (จะใช้ rules ของเราเอง)
4. เลือก location ใกล้ผู้ใช้ เช่น `asia-southeast1` (Singapore)
5. กด **Create**

---

## 6. วาง Security Rules

1. ใน Firestore → แท็บ **Rules**
2. เปิดไฟล์ `firestore.rules` ในโปรเจกต์นี้
3. คัดลอกทั้งหมดไปวางแทนของเดิม
4. กด **Publish**

Rules นี้กำหนดว่า

- ทุกคนอ่านนิยายที่ `visibility == "public"` ได้
- เฉพาะเจ้าของอ่านนิยายส่วนตัวได้
- เจ้าของเท่านั้นเพิ่ม/แก้/ลบตอนและเนื้อหา
- สมาชิกที่ล็อกอินสร้างคอมเมนต์และกดถูกใจได้
- เจ้าของคอมเมนต์หรือเจ้าของนิยายลบคอมเมนต์ได้
- ตัวนับ `viewCount` / `likeCount` / `commentCount` เปลี่ยนได้ทีละ ±1
  โดยผู้ใช้ที่ล็อกอิน (ป้องกันการเขียนทับค่าอื่น)

---

## 7. สร้าง Index ที่จำเป็น

แอปมี query ที่ต้องใช้ composite index 3 ตัว (ระบุไว้ใน `firestore.indexes.json`)

### วิธีที่ง่ายที่สุด: กดลิงก์จาก Console

เมื่อรันแอปครั้งแรกแล้วเปิด Console ของเบราว์เซอร์ (F12)
ถ้าเจอ error ประมาณ

```
The query requires an index. You can create it here: https://console.firebase.google.com/...
```

ให้กดลิงก์นั้นแล้วกด **Create index** ทำทีละตัวจนครบ

### วิธีอัตโนมัติด้วย Firebase CLI

```bash
npm install -g firebase-tools
firebase login
firebase init firestore
# เลือกโปรเจกต์เดิม และใช้ไฟล์ firestore.rules / firestore.indexes.json ที่มีอยู่
firebase deploy --only firestore:rules,firestore:indexes
```

Index ที่ต้องมี

| Collection | Fields |
|---|---|
| `novels` | `visibility` ASC, `updatedAt` DESC |
| `novels` | `ownerId` ASC, `updatedAt` DESC |
| `comments` | `chapterKey` ASC, `createdAt` DESC |

> Index ใช้เวลาสร้าง 1–5 นาที สถานะจะเปลี่ยนเป็น **Enabled** ใน Console

---

## 8. เพิ่ม Authorized Domains

Firebase Auth อนุญาตเฉพาะโดเมนที่ระบุ

1. Authentication → แท็บ **Settings**
2. หัวข้อ **Authorized domains**
3. ตรวจว่ามี
   - `localhost` (มักมีให้อยู่แล้ว)
   - โดเมนจริง เช่น `thiraphatjeng-ship-it.github.io`
4. ถ้าใช้ GitHub Pages ให้กด **Add domain** แล้วใส่ `ชื่อผู้ใช้.github.io`
   (ไม่ต้องใส่ path ของ repository)

ถ้าไม่เพิ่ม จะเจอ error

```
auth/unauthorized-domain
```

---

## 9. ทดสอบครั้งแรก

1. รันเว็บผ่าน local server เช่น

   ```bash
   npx serve .
   ```

2. เปิด `http://localhost:3000`
3. ดูข้อความท้ายเว็บ ต้องขึ้นว่า **โหมด Firebase**
4. กด **สมัครสมาชิก** มุมขวาบน
5. กรอกอีเมล รหัสผ่าน (6 ตัวขึ้นไป) และนามปากกา
6. เปิด Firebase Console → Authentication → Users ต้องเห็นบัญชีใหม่
7. Firestore → `users/{uid}` ต้องมีเอกสารโปรไฟล์
8. ไปที่สตูดิโอ → สร้างนิยาย → เพิ่มตอน → เผยแพร่
9. กลับหน้าหลัก ต้องเห็นนิยายเรื่องใหม่
10. ลองกดถูกใจ/ติดตาม/คอมเมนต์ แล้วตรวจว่าเอกสารใน Firestore ถูกสร้าง

---

## 10. Deploy ขึ้น Firebase Hosting (ทางเลือก)

ถ้าไม่ใช้ GitHub Pages สามารถ deploy ด้วย Firebase Hosting

```bash
firebase login
firebase init hosting
# Public directory: .   (โฟลเดอร์รากของโปรเจกต์)
# Single-page app: Yes
# Set up automatic builds with GitHub: No
firebase deploy --only hosting
```

หลัง deploy จะได้ URL เช่น `https://novelist-web.web.app`
อย่าลบ `localhost` และโดเมนนี้ใน Authorized domains

> ถ้าใช้ GitHub Pages: อัปโหลดไฟล์ทั้งหมดขึ้น repository ตามปกติ
> Firebase SDK โหลดจาก CDN จึงทำงานบน HTTPS ได้เลย

---

## 11. โครงสร้างข้อมูลบน Firestore

```
users/{uid}
  penName, bio, email, role, createdAt
  bookmarks/{novelId}
    addedAt, lastReadChapterId

novels/{novelId}
  ownerId, authorName, title, synopsis, genre, tags[]
  cover, coverThumb, status, visibility
  chapterCount, publishedCount, wordCount
  viewCount, likeCount, commentCount
  featured, createdAt, updatedAt, publishedAt
  source: "cloud"

  chapters/{chapterId}
    title, order, status, wordCount, charCount, createdAt, updatedAt

  chapterBodies/{chapterId}
    text

  comments/{commentId}
    chapterId, chapterKey, uid, authorName, text, createdAt

  likes/{uid}
    createdAt
```

รายละเอียดทั้งหมดอยู่ใน [`docs/data-model.md`](./data-model.md)

---

## 12. หมายเหตุและข้อจำกัดที่ควรรู้

### รูปปก

ระบบแปลงรูปเป็น Data URL และเก็บในเอกสารนิยายโดยตรง
Firestore จำกัดเอกสารละ **1 MiB** จึงควรใช้รูปแนวตั้งขนาดไม่ใหญ่
ตัวแปลงรูปใน `js/utils/image.js` จะย่อและบีบอัดให้ก่อนบันทึก

### ยอดเข้าชม

- โหมด Demo: นับยอดอ่านใน localStorage ของแต่ละเบราว์เซอร์
- โหมด Firebase: ระยะแรกนับเฉพาะผู้ใช้ที่ล็อกอิน (เพื่อไม่ให้ Rule เปิดกว้าง)
- Guest view แบบนับจริงบน Firestore ต้องใช้ Cloud Function ในอนาคต

### การค้นหา

Firestore ไม่มี full-text search ระบบจึงโหลดนิยายสาธารณะล่าสุด (สูงสุด 60 เรื่อง)
มากรองฝั่ง client ถ้าต้องการค้นหาขนาดใหญ่ในอนาคต แนะนำ Algolia/Meilisearch

### Offline

ระบบเปิด persistent local cache ของ Firestore ให้อัตโนมัติ
ถ้าเปิดไม่สำเร็จจะ fallback เป็นหน่วยความจำและแสดง warning ใน Console

### ความปลอดภัยของโหมด Demo

โหมด Demo เก็บรหัสผ่านแบบ hash SHA-256 + salt ใน localStorage
ใช้เพื่อการสาธิต/ใช้งานส่วนตัวเท่านั้น **ไม่ควรใช้เก็บข้อมูลอ่อนไหวจริง**

---

## 13. แก้ปัญหาที่พบบ่อย

| อาการ | สาเหตุ | วิธีแก้ |
|---|---|---|
| ขึ้นโหมด Demo ทั้งที่ใส่ config แล้ว | `apiKey` หรือ `projectId` ว่าง | ตรวจ `js/config/firebase-config.js` |
| `auth/operation-not-allowed` | ยังไม่เปิด Email/Password | Authentication → Sign-in method |
| `auth/unauthorized-domain` | โดเมนยังไม่อยู่ในรายการ | เพิ่มใน Authorized domains |
| `auth/invalid-api-key` | apiKey ผิด | คัดลอกจาก Console ใหม่ |
| โหลดหน้าหลักไม่เห็นนิยายใหม่ | ยังเป็น `visibility: private` | สตูดิโอ → เผยแพร่สาธารณะ |
| `The query requires an index` | ยังไม่สร้าง index | กดลิงก์ใน Console แล้ว Create |
| `Missing or insufficient permissions` | Rules ยังไม่ Publish หรือล็อกอินไม่ตรง | ตรวจ Rules และ uid |
| รูปปกอัปโหลดไม่สำเร็จ | ไฟล์ใหญ่เกิน/รูปแบบไม่รองรับ | ใช้ JPG/PNG/WebP ขนาดเล็ก |
| กดถูกใจแล้วยอดไม่ขึ้น | ไม่ได้ล็อกอิน หรือ Rules ไม่ผ่าน | ดู Console แท็บ Network/Errors |
| Firebase โหลดช้าแล้วเข้าโหมด Demo | CDN/เน็ตเวิร์กมีปัญหา | ระบบ fallback อัตโนมัติ ลองรีเฟรช |

---

## 14. เช็กลิสต์ก่อนใช้งานจริง

- [ ] ใส่ `firebaseConfig` ครบ
- [ ] เปิด Email/Password
- [ ] Publish `firestore.rules`
- [ ] สร้าง index ครบ 3 ตัว
- [ ] เพิ่ม Authorized domains
- [ ] ทดสอบสมัคร/ล็อกอิน/ออกจากระบบ
- [ ] ทดสอบสร้างนิยาย เผยแพร่ และอ่านด้วยบัญชีอื่น
- [ ] ทดสอบคอมเมนต์/ถูกใจ/ติดตาม
- [ ] ตั้ง Backup เป็นระยะ (สตูดิโอ → สำรองข้อมูล)
