# คู่มือตั้งค่า Firebase แบบละเอียด

คู่มือนี้พาคุณจากศูนย์ไปจนถึงเว็บ Novelist ที่มีระบบสมาชิกจริงบน Firebase
(Authentication + Cloud Firestore) โดยใช้เวลาประมาณ 15–25 นาที

> **สถานะปัจจุบัน:** โปรเจกต์นี้เชื่อมต่อ Firebase โปรเจกต์ `novelist-24d10`
> และกรอก config ไว้ใน `js/config/firebase-config.js` แล้ว
> เหลือเพียงเปิดใช้บริการใน Firebase Console, Publish Rules และสร้าง Index
> ตามขั้นตอนด้านล่าง

> **สำคัญ:** ถ้าเอา config ออกหรือเว้นว่าง เว็บจะกลับไปทำงานโหมด **Demo (LocalStorage)**
> อัตโนมัติ ทุกฟีเจอร์ยังลองได้ครบ แต่ข้อมูลจะอยู่เฉพาะเบราว์เซอร์เครื่องนั้น

---

## 1. สิ่งที่ต้องเตรียม

- บัญชี Google ที่เป็นเจ้าของโปรเจกต์ Firebase
- โปรเจกต์นี้รันผ่าน HTTP(S) แล้ว (เช่น `npx serve .`, VS Code Live Server หรือ GitHub Pages)
- ไม่จำเป็นต้องมี Node.js สำหรับการใช้งานปกติ (ใช้เฉพาะตอน deploy ด้วย Firebase CLI)
- อีเมลจริงสำหรับทดสอบรับลิงก์ยืนยันตัวตนและรีเซ็ตรหัสผ่าน

> เปิดไฟล์ผ่าน `file://` จะใช้ Firebase ไม่ได้ เพราะเบราว์เซอร์บล็อกโมดูลและ CORS
> แนะนำให้รันผ่าน local server เสมอ

---

## 2. ตรวจสอบโปรเจกต์ Firebase

1. ไปที่ <https://console.firebase.google.com/>
2. เลือกโปรเจกต์ **novelist-24d10**
3. ถ้ายังไม่มี ให้กด **Add project / สร้างโปรเจกต์** แล้วตั้งชื่อ `novelist-24d10`

---

## 3. ตรวจสอบ Web App และ Config

1. ในหน้า Project Overview กดไอคอน **`</>`** (Web)
2. ถ้ายังไม่มีแอป ให้ตั้งชื่อ เช่น `novelist-web` แล้วกด **Register app**
3. ตรวจว่า `js/config/firebase-config.js` มีค่าตรงกับ Console:

```js
export const firebaseConfig = {
  apiKey: "AIzaSyBqUC_yqlCkEVaih57ElHiqpP0Ld9HHw0c",
  authDomain: "novelist-24d10.firebaseapp.com",
  projectId: "novelist-24d10",
  storageBucket: "novelist-24d10.firebasestorage.app",
  messagingSenderId: "147015665688",
  appId: "1:147015665688:web:c9fd709c362e745516db6d",
  measurementId: "G-PENP8WXC1R",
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

> **สำคัญที่สุด:** ถ้าขั้นตอนนี้ยังไม่ทำ การสมัคร/เข้าสู่ระบบจะขึ้น
> `auth/operation-not-allowed` หรือข้อความ
> “ยังไม่ได้เปิดใช้ Email/Password ใน Firebase Console”
> ไม่ว่าจะใช้อีเมลจริงหรืออีเมลสมมติก็สมัครไม่ได้ เพราะ Firebase ปิดprovider ไว้
>
> เปิดลิงก์ตรงนี้ได้เลย:
> <https://console.firebase.google.com/project/novelist-24d10/authentication/providers>

1. เมนูซ้าย → **Build → Authentication**
2. ถ้ายังไม่เคยใช้ กด **Get started**
3. แท็บ **Sign-in method** → เลือก **Email/Password**
4. เปิด **Enable** แล้วกด **Save**
5. กลับมาเว็บแล้วรอประมาณ 1–2 นาที จากนั้นลองสมัคร/เข้าสู่ระบบใหม่
6. (ไม่ต้องเปิด Email link หรือ Google ในรอบนี้)

### 4.1 ตั้งเทมเพลตอีเมลภาษาไทย (แนะนำ)

1. Authentication → แท็บ **Templates**
2. เลือก **Email address verification**
   - เปลี่ยน Subject เช่น `ยืนยันอีเมลสำหรับบัญชี Novelist`
   - แก้ข้อความให้เป็นภาษาไทย และตรวจว่ามีลิงก์ `%LINK%` อยู่
3. เลือก **Password reset**
   - เปลี่ยน Subject เช่น `ตั้งรหัสผ่านใหม่สำหรับบัญชี Novelist`
   - ตรวจว่ามีลิงก์ `%LINK%` อยู่
4. กด **Save**

> Firebase จะส่งอีเมลจากโดเมนของ Firebase โดยอัตโนมัติ
> ผู้ใช้จะได้รับลิงก์ยืนยัน/ตั้งรหัสใหม่จริงเมื่อสมัครหรือกด "ลืมรหัสผ่าน?"

### 4.2 อีเมลเจ้าของนิยายตั้งต้น

ใน `js/config/firebase-config.js` มีค่าคงที่:

```js
export const SAMPLE_OWNER_EMAIL = "thiraphatsawatchai@gmail.com";
```

บัญชีที่สมัครด้วยอีเมลนี้จะได้เป็นเจ้าของนิยายตั้งต้นทั้งสองเรื่อง
(`ตำนานหลัวหมิง` และ `คลังข้อมูลประกอบ`) โดยอัตโนมัติเมื่อล็อกอินครั้งแรก
**หลังยืนยันอีเมลแล้ว** (Rules กำหนดให้อีเมลเจ้าของต้องมี
`email_verified == true` เพื่อป้องกันการอ้างสิทธิ์ก่อนเจ้าตัวจริง)

> **หมายเหตุ:** ข้อความจากผู้ใช้อาจพิมพ์ตกจุดในโดเมน (`gmailcom`)
> โค้ดใช้โดเมนที่ถูกต้องคือ `gmail.com`
> หากอีเมลจริงต่างจากนี้ ให้แก้ทั้งใน `firebase-config.js`
> และใน `firestore.rules` (ฟังก์ชัน `seedOwnerEmail()`) ให้ตรงกัน

---

## 5. สร้าง Firestore Database

1. เมนูซ้าย → **Build → Firestore Database**
2. ถ้ายังไม่เคยใช้ กด **Create database**
3. เลือก **Production mode** (จะใช้ rules ของเราเอง)
4. เลือก location ใกล้ผู้ใช้ เช่น `asia-southeast1` (Singapore)
5. กด **Create**

---

## 6. วาง Security Rules

1. ใน Firestore → แท็บ **Rules**
2. เปิดไฟล์ `firestore.rules` ในโปรเจกต์นี้
3. คัดลอกทั้งหมดไปวางแทนของเดิม
4. กด **Publish**

> ถ้าไม่สะดวกเปิดไฟล์ในเครื่อง ให้เปิดหน้า `firebase-help.html` ของเว็บ
> (ลิงก์ “ดูวิธีแก้ไข” ใน toast) แล้วกด **คัดลอก Rules** จากหน้านั้นได้เลย

หรือใช้ Firebase CLI:

```bash
firebase deploy --only firestore:rules
```

Rules นี้กำหนดว่า

- **ทุกคนอ่านนิยาย/ตอน/เนื้อหา/คอมเมนต์ได้** (`allow read: if true`) ตามข้อกำหนด
- เจ้าของเรื่องเท่านั้นแก้ไข/ลบนิยายและตอน
  โดยตรวจ `request.auth.uid == resource.data.authorId`
  (รองรับเอกสารเก่าที่มีเฉพาะ `ownerId`)
- การสร้างนิยายต้องมี `authorId` และ `ownerId` เป็น UID ของผู้สร้าง
  และ `authorEmail` ตรงกับอีเมลใน token
- สมาชิกที่ล็อกอินสร้างคอมเมนต์และกดถูกใจได้
- เจ้าของคอมเมนต์หรือเจ้าของนิยายลบคอมเมนต์ได้
- ตัวนับ `viewCount` / `likeCount` / `commentCount` เปลี่ยนได้ทีละ ±1
  โดยแอปเขียนเป็นค่าจริง (ไม่ใช้ `FieldValue.increment` ซึ่ง Rules ตรวจไม่ได้)
- เจ้าของอีเมลตั้งต้นอ้างสิทธิ์นิยายที่ยังเป็น `authorId == "sample"` ได้ครั้งเดียว
- ID ของนิยายตั้งต้น (`nvl_seed_main`, `nvl_seed_world`) ถูกจองไว้
  ให้เฉพาะบัญชีเจ้าของที่ยืนยันอีเมลแล้ว เพื่อกันการสร้างเอกสารทับก่อนเจ้าตัวจริง

> **ความเป็นส่วนตัว:** การเปิด `allow read: if true` ทำให้ "นิยายส่วนตัว"
> ถูกอ่านได้ผ่าน API หากต้องการซ่อนภายหลัง ให้เปลี่ยนเป็น
> `allow read: if resource.data.visibility == 'public' || isNovelOwner(novelId);`
> (มีคอมเมนต์ไว้ในไฟล์ rules แล้ว)

---

## 7. สร้าง Index ที่จำเป็น

แอปมี query ที่ต้องใช้ composite index (ระบุไว้ใน `firestore.indexes.json`)

### วิธีที่ง่ายที่สุด: กดลิงก์จาก Console

เมื่อรันแอปครั้งแรกแล้วเปิด Console ของเบราว์เซอร์ (F12)
ถ้าเจอ error ประมาณ

```
The query requires an index. You can create it here: https://console.firebase.google.com/...
```

ให้กดลิงก์นั้นแล้วกด **Create index** ทำทีละตัวจนครบ

### วิธีอัตโนมัติด้วย Firebase CLI

โปรเจกต์มี `firebase.json` และ `.firebaserc` พร้อมใช้แล้ว:

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules,firestore:indexes
```

Index ที่ต้องมี

| Collection | Fields | ใช้กับ |
|---|---|---|
| `novels` | `visibility` ASC, `updatedAt` DESC | หน้าหลัก (นิยายสาธารณะล่าสุด) |
| `comments` | `chapterKey` ASC, `createdAt` DESC | คอมเมนต์ท้ายเรื่อง/ท้ายตอน |

> Query `novels where authorId == uid` (สตูดิโอ) และ `ownerId == uid`
> (ข้อมูลเวอร์ชันเก่า) ใช้ single-field index อัตโนมัติของ Firestore
> และเรียงลำดับฝั่ง client จึงไม่ต้องสร้าง composite index เพิ่ม
>
> Index ใช้เวลาสร้าง 1–5 นาที สถานะจะเปลี่ยนเป็น **Enabled** ใน Console

---

## 8. เพิ่ม Authorized Domains

Firebase Auth อนุญาตเฉพาะโดเมนที่ระบุ

1. Authentication → แท็บ **Settings**
2. หัวข้อ **Authorized domains**
3. ตรวจว่ามี
   - `localhost` (มักมีให้อยู่แล้ว)
   - `127.0.0.1` (ถ้าใช้ local server แบบ IP)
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

2. เปิด `http://localhost:3000` (หรือพอร์ตที่เซิร์ฟเวอร์ใช้)
3. ดูข้อความท้ายเว็บ ต้องขึ้นว่า **โหมด Firebase**
4. กด **สมัครสมาชิก** มุมขวาบน
5. กรอกอีเมลจริง รหัสผ่าน (6 ตัวขึ้นไป) และนามปากกา
6. ตรวจว่ามีอีเมล **ยืนยันตัวตน** ส่งเข้าถล่องจดหมาย (และโฟลเดอร์สแปม)
7. เปิด Firebase Console → Authentication → Users ต้องเห็นบัญชีใหม่
8. Firestore → `users/{uid}` ต้องมีเอกสารโปรไฟล์
9. ไปที่ **บัญชีของฉัน** → ต้องเห็นป้าย "ยังไม่ยืนยันอีเมล"
   และปุ่ม "ส่งอีเมลยืนยันอีกครั้ง" / "ฉันยืนยันแล้ว"
10. กดลิงก์ในอีเมล แล้วกลับมากด "ฉันยืนยันแล้ว" → ป้ายต้องเปลี่ยนเป็น "ยืนยันแล้ว"
11. ทดสอบ **ลืมรหัสผ่าน?** ที่กล่องเข้าสู่ระบบ → ต้องมีอีเมลตั้งรหัสใหม่
12. ไปที่สตูดิโอ → สร้างนิยาย → เพิ่มตอน → เผยแพร่
13. กลับหน้าหลัก ต้องเห็นนิยายเรื่องใหม่
14. ลองกดถูกใจ/ติดตาม/คอมเมนต์ แล้วตรวจว่าเอกสารใน Firestore ถูกสร้าง

### 9.1 ทดสอบสิทธิ์เจ้าของ (Ownership)

1. สมัครบัญชี A แล้วสร้างนิยาย "ทดสอบสิทธิ์" (สาธารณะ)
2. ออกจากระบบ แล้วสมัคร/เข้าสู่ระบบบัญชี B
3. เปิดหน้ารายละเอียดนิยายของ A
   - ต้อง **ไม่เห็น** ปุ่ม "แก้ไขข้อมูล" และ "จัดการตอน"
   - ถ้าพิมพ์ URL `#/novel/<id>/chapters` เอง ต้องเห็นข้อความ "คุณไม่มีสิทธิ์จัดการนิยายเรื่องนี้"
4. เปิด Console (F12) → Network → ลองยิงคำสั่งเขียนผ่าน SDK
   ต้องได้ `Missing or insufficient permissions`
5. กลับเข้าเป็นบัญชี A → ต้องแก้ไข/เพิ่ม/ลบตอนได้ตามปกติ

### 9.2 ทดสอบนิยายตั้งต้นของเจ้าของ

1. สมัคร/เข้าสู่ระบบด้วยอีเมล `SAMPLE_OWNER_EMAIL` แล้วกดลิงก์ยืนยันอีเมลให้เรียบร้อย
2. ครั้งแรกที่ล็อกอิน (และอีเมลยืนยันแล้ว) ระบบจะติดตั้งนิยายตั้งต้น 2 เรื่องขึ้น Firestore
   โดยใช้ ID เดิม (`nvl_seed_main`, `nvl_seed_world`)
3. รอข้อความ "ติดตั้งนิยายตั้งต้นเข้าบัญชีของคุณแล้ว"
4. เปิดเรื่อง "ตำนานหลัวหมิง" → ต้องเห็นปุ่ม "แก้ไขข้อมูล" และ "จัดการตอน"
5. ล็อกอินด้วยบัญชีอื่น → ต้องไม่เห็นปุ่มเหล่านั้น
6. ตรวจ Firestore → `novels/nvl_seed_main` ต้องมี
   `authorId` เป็น UID ของบัญชีเจ้าของ และ `authorEmail` เป็นอีเมลนั้น

> ถ้าเคยมีเอกสาร `novels/nvl_seed_main` ที่ `authorId` เป็น `"sample"` อยู่แล้ว
> ระบบจะเปลี่ยนเจ้าของให้บัญชีนี้โดยไม่คัดลอกซ้ำ
> ถ้ามีเจ้าของคนอื่นอยู่แล้ว ระบบจะข้ามเพื่อไม่ให้ยึดข้อมูลผู้อื่น
>
> ถ้าการติดตั้งรอบก่อนล้มกลางทาง (เช่น ปิดหน้าเว็บระหว่างนำเข้า)
> เอกสารจะยังไม่มี `seedVersion` และระบบจะเติมเฉพาะตอนที่ยังขาดให้อัตโนมัติ
> เมื่อล็อกอินครั้งถัดไป โดยไม่เขียนทับตอนที่เจ้าของแก้ไขหรือลบไปแล้ว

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

หลัง deploy จะได้ URL เช่น `https://novelist-24d10.web.app`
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
  authorId, authorEmail, ownerId, authorName
  title, synopsis, genre, tags[]
  cover, coverThumb, status, visibility
  chapterCount, publishedCount, wordCount
  viewCount, likeCount, commentCount
  featured, createdAt, updatedAt, publishedAt
  source: "cloud"
  seedVersion (เฉพาะนิยายตั้งต้นที่ติดตั้งสำเร็จครบแล้ว)

  chapters/{chapterId}
    title, order, status, wordCount, charCount, createdAt, updatedAt

  chapterBodies/{chapterId}
    text

  comments/{commentId}
    chapterId, chapterKey, uid, authorName, text, createdAt

  likes/{uid}
    createdAt
```

- `authorId` = UID ของเจ้าของเรื่อง (ฟิลด์หลักที่ Rules ใช้)
- `ownerId` = สำเนาเพื่อความเข้ากันได้กับข้อมูลเวอร์ชันก่อนหน้า
- `authorEmail` = อีเมลเจ้าของ ณ ตอนสร้างเรื่อง (ใช้ตรวจสอบและแสดงผล)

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

### อีเมลยืนยันตัวตน

- ระบบส่งอีเมลยืนยันทันทีหลังสมัคร (best-effort)
- ผู้ใช้ยังเข้าสู่ระบบและใช้งานได้แม้ยังไม่ยืนยัน
  แต่จะเห็นป้ายเตือนและปุ่มส่งอีเมลอีกครั้งที่หน้าบัญชี
- หากต้องการ **บังคับ** ให้ยืนยันก่อนเขียนนิยาย
  สามารถเพิ่มเงื่อนไข `request.auth.token.email_verified == true`
  ใน `firestore.rules` ภายหลังได้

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
| ไม่ได้รับอีเมลยืนยัน | ไปอยู่ในสแปม / เทมเพลตไม่ถูก | ตรวจ Spam, Authentication → Templates, กดส่งอีกครั้งที่หน้าบัญชี |
| ลิงก์ยืนยันเปิดแล้วแต่สถานะไม่เปลี่ยน | ยังไม่กด "ฉันยืนยันแล้ว" | กลับมาที่หน้าบัญชีแล้วกดตรวจสอบอีกครั้ง |
| โหลดหน้าหลักไม่เห็นนิยายใหม่ | ยังเป็น `visibility: private` | สตูดิโอ → เผยแพร่สาธารณะ |
| `The query requires an index` | ยังไม่สร้าง index | กดลิงก์ใน Console แล้ว Create |
| `Missing or insufficient permissions` | Rules ยังไม่ Publish หรือล็อกอินไม่ตรง | เปิด `firebase-help.html` หรือตรวจ Rules และ `authorId` |
| เห็นปุ่มแก้ไขทั้งที่ไม่ใช่เจ้าของ | ข้อมูลเก่าไม่มี `authorId` | ตรวจว่าเอกสารมี `authorId` เป็น UID จริง |
| นิยายตั้งต้นยังแก้ไขไม่ได้ | ยังไม่ได้ล็อกอินด้วยอีเมลเจ้าของ | ตรวจ `SAMPLE_OWNER_EMAIL` และ Rules |
| รูปปกอัปโหลดไม่สำเร็จ | ไฟล์ใหญ่เกิน/รูปแบบไม่รองรับ | ใช้ JPG/PNG/WebP ขนาดเล็ก |
| กดถูกใจแล้วยอดไม่ขึ้น | ไม่ได้ล็อกอิน หรือ Rules ไม่ผ่าน | ดู Console แท็บ Network/Errors |
| Firebase โหลดช้าแล้วเข้าโหมด Demo | CDN/เน็ตเวิร์กมีปัญหา | ระบบ fallback อัตโนมัติ ลองรีเฟรช |
| ค้างที่ข้อความ “กำลังโหลด…” | โหลด Firebase SDK/ไฟล์ JS ไม่สำเร็จ หรือ GitHub Pages กำลัง deploy | รอสักครู่แล้วกด “ลองโหลดใหม่” ที่ระบบแสดงให้ ตรวจอินเทอร์เน็ต และปิดส่วนขยายที่บล็อกสคริปต์ |

---

## 14. เช็กลิสต์ก่อนใช้งานจริง

- [ ] ตรวจ `firebaseConfig` ครบและตรงกับ Console
- [ ] เปิด Email/Password
- [ ] ตั้งเทมเพลตอีเมลยืนยัน/รีเซ็ตรหัสผ่าน (ภาษาไทย)
- [ ] Publish `firestore.rules`
- [ ] สร้าง index ครบ 2 ตัวตาม `firestore.indexes.json`
- [ ] เพิ่ม Authorized domains (localhost, 127.0.0.1, GitHub Pages)
- [ ] ทดสอบสมัคร → ได้รับอีเมลยืนยัน
- [ ] ทดสอบลืมรหัสผ่าน → ได้รับอีเมลตั้งรหัสใหม่
- [ ] ทดสอบล็อกอิน/ออกจากระบบ
- [ ] ทดสอบสร้างนิยาย เผยแพร่ และอ่านด้วยบัญชีอื่น
- [ ] ทดสอบว่าบัญชีอื่นแก้ไข/ลบนิยายไม่ได้
- [ ] ทดสอบนิยายตั้งต้นกับบัญชีเจ้าของ
- [ ] ทดสอบคอมเมนต์/ถูกใจ/ติดตาม
- [ ] ตั้ง Backup เป็นระยะ (สตูดิโอ → สำรองข้อมูล)
