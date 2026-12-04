# โครงสร้างข้อมูล (Data Model) v2

เอกสารนี้อธิบายข้อมูลทั้งหมดของ Novelist ทั้งโหมด Demo (LocalStorage)
และโหมด Firebase (Firestore) เพื่อให้ต่อยอดหรือย้ายข้อมูลได้ง่าย

---

## 1. หลักการออกแบบ

1. **แยกแหล่งข้อมูลด้วย `source`** ของนิยาย
   - `sample` — นิยายตัวอย่างจาก `data/novels.json` (อ่านอย่างเดียว)
   - `local` — นิยายที่ผู้ใช้สร้างในเบราว์เซอร์ (Demo)
   - `cloud` — นิยายบน Firestore
2. **เนื้อหาแยกจากสารบัญ** เพื่อให้หน้าหลักโหลดเบา
3. **ทุก view เรียกผ่าน `novel-service.js`** ไม่แตะ storage โดยตรง
4. **Schema v2** เก็บ `authorId`, `authorEmail`, `ownerId`, `authorName`,
   `visibility`, `tags` และ migrates ข้อมูล v1 เดิมให้อัตโนมัติ
5. **`authorId` คือฟิลด์หลักของเจ้าของเรื่อง** ใช้ตรวจสิทธิ์ทั้งฝั่ง client
   (`novel-service.isOwner`) และ Firestore Rules
   ส่วน `ownerId` เก็บไว้เพื่อความเข้ากันได้กับข้อมูลเวอร์ชันก่อนหน้า

---

## 2. Schema v2 (JavaScript)

ไฟล์: `js/store/schema.js`

```js
export const SCHEMA_VERSION = 2;

export const KEYS = {
  META: "novelapp:meta",
  SETTINGS: "novelapp:settings",
  NOVELS: "novelapp:novels",
  chapters: (novelId) => `novelapp:chapters:${novelId}`,
  content: (chapterId) => `novelapp:content:${chapterId}`,
  comments: (novelId) => `novelapp:comments:${novelId}`,
  likes: (uid) => `novelapp:likes:${uid}`,
  bookmarks: (uid) => `novelapp:bookmarks:${uid}`,
  views: "novelapp:views",
  authUsers: "novelapp:auth:users",
  authSession: "novelapp:auth:session",
  prefix: "novelapp:",
};
```

### Novel

```js
{
  id,
  authorId,        // UID ของเจ้าของเรื่อง (ฟิลด์หลัก)
  authorEmail,     // อีเมลเจ้าของ ณ ตอนสร้าง (ตัวพิมพ์เล็ก)
  ownerId,         // สำเนา authorId เพื่อความเข้ากันได้
  authorName,
  title, synopsis, genre, tags: [],
  cover, coverThumb,
  status: "draft" | "ongoing" | "completed",
  visibility: "private" | "public",
  source: "sample" | "local" | "cloud",
  featured: boolean,
  chapterCount, publishedCount, wordCount,
  viewCount, likeCount, commentCount,
  createdAt, updatedAt, publishedAt
}
```

### Chapter (metadata)

```js
{
  id, novelId, title, order,
  status: "draft" | "published",
  wordCount, charCount, createdAt, updatedAt
}
```

### Comment

```js
{
  id, novelId,
  chapterId,        // "" = คอมเมนต์ท้ายเรื่อง
  chapterKey,       // chapterId || "novel"
  uid, authorName, text,
  createdAt
}
```

### User (Demo)

```js
{
  uid, email, penName, bio,
  salt, hash,       // เก็บเฉพาะ localStorage
  createdAt
}
```

---

## 3. LocalStorage (โหมด Demo)

| Key | เก็บอะไร |
|---|---|
| `novelapp:meta` | `schemaVersion`, `createdAt`, `updatedAt` |
| `novelapp:settings` | ธีม, ขนาดฟอนต์, `lastRead` |
| `novelapp:novels` | อาร์เรย์ข้อมูลนิยาย (ไม่มีเนื้อหา) |
| `novelapp:chapters:<novelId>` | อาร์เรย์ metadata ของตอน |
| `novelapp:content:<chapterId>` | `{ text }` |
| `novelapp:comments:<novelId>` | คอมเมนต์ทั้งเรื่อง (แยกด้วย chapterKey) |
| `novelapp:likes:<uid>` | `{ "<novelId>": true }` |
| `novelapp:bookmarks:<uid>` | `{ "<novelId>": { addedAt, lastReadChapterId } }` |
| `novelapp:views` | `{ "<novelId>": จำนวน }` |
| `novelapp:auth:users` | บัญชี Demo (มี salt/hash) |
| `novelapp:auth:session` | `{ uid, at }` |

> `resetAll()` จะลบเฉพาะข้อมูลนิยาย/ตอน/คอมเมนต์/ถูกใจ/ติดตาม/ยอดอ่าน
> แต่ **ไม่ลบบัญชีผู้ใช้และ settings**

### Migration v1 → v2

- นิยายเดิมที่ไม่มี `authorId`/`ownerId` จะถูก “อ้างสิทธิ์” โดยบัญชี Demo แรกที่ล็อกอิน
  ผ่าน `repository.claimLegacyNovels()` (เติมทั้ง `authorId`, `ownerId`, `authorEmail`)
- `source` ของนิยายใน localStorage ถูกตั้งเป็น `local`
- `schemaVersion` ใน `novelapp:meta` ถูกอัปเดตเป็น 2

---

## 4. ไฟล์ Static สำหรับนิยายตัวอย่าง

```
data/novels.json                  // แคตตาล็อก + สารบัญ (ไม่มีเนื้อหา)
data/novel-content/<novelId>.json // เนื้อหาทุกตอนของเรื่องนั้น
data/novelist-seed.json           // ชุดข้อมูลตั้งต้นสำหรับนำเข้า Studio
```

### `data/novels.json`

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-...",
  "author": "Novelist Official",
  "novels": [
    {
      "id": "nvl_seed_main",
      "source": "sample",
      "authorId": "sample",
      "authorEmail": "thiraphatsawatchai@gmail.com",
      "ownerId": "sample",
      "authorName": "Novelist Official",
      "title": "...",
      "synopsis": "...",
      "genre": "แฟนตาซี",
      "tags": ["เซียน", "ผจญภัย"],
      "cover": "data:image/...",
      "coverThumb": "data:image/...",
      "visibility": "public",
      "status": "ongoing",
      "chapterCount": 82,
      "publishedCount": 81,
      "wordCount": 173773,
      "featured": true,
      "chapters": [
        { "id": "chp_...", "title": "ตอนที่ 1 ...", "order": 1, "status": "published", "wordCount": 2100 }
      ]
    }
  ]
}
```

> ไฟล์ `data/novels.json` ไม่ได้เก็บ `authorId`/`authorEmail` จริง
> `sample-source.js` จะเติม `authorId: "sample"` และ `authorEmail: SAMPLE_OWNER_EMAIL`
> ให้ตอนโหลด เพื่อให้ทราบว่าเป็นนิยายตั้งต้นที่ยังรอเจ้าของอ้างสิทธิ์

### `data/novel-content/<novelId>.json`

```json
{
  "novelId": "nvl_seed_main",
  "chapters": {
    "chp_...": "เนื้อหาตอน..."
  }
}
```

สร้างใหม่ได้ด้วย

```bash
node scripts/build-public-catalog.mjs
```

---

## 5. Firestore (โหมด Firebase)

```
users/{uid}
  penName, bio, email, role, createdAt
  └─ bookmarks/{novelId}
       addedAt, lastReadChapterId

novels/{novelId}
  authorId, authorEmail, ownerId, authorName
  title, synopsis, genre, tags[]
  cover, coverThumb, status, visibility, featured
  chapterCount, publishedCount, wordCount
  viewCount, likeCount, commentCount
  createdAt, updatedAt, publishedAt, source="cloud"
  ├─ chapters/{chapterId}
  │    title, order, status, wordCount, charCount, createdAt, updatedAt
  ├─ chapterBodies/{chapterId}
  │    text
  ├─ comments/{commentId}
  │    chapterId, chapterKey, uid, authorName, text, createdAt
  └─ likes/{uid}
       createdAt
```

### Query ที่ใช้

| หน้า | Query |
|---|---|
| หน้าหลัก | `novels where visibility == "public" orderBy updatedAt desc limit 60` |
| สตูดิโอ | `novels where authorId == uid limit 100` + `where ownerId == uid` (ข้อมูลเก่า) แล้วรวมและเรียง `updatedAt` ฝั่ง client |
| สารบัญ | `novels/{id}/chapters orderBy order asc` |
| คอมเมนต์ | `novels/{id}/comments where chapterKey == key orderBy createdAt desc limit 30` |

Index ที่ต้องสร้างอยู่ใน `firestore.indexes.json`

### การอ้างสิทธิ์นิยายตั้งต้น (Sample Ownership)

ไฟล์ `js/data/firestore/sample-seed.js` ทำงานเมื่อผู้ใช้ที่ล็อกอินมีอีเมล
ตรงกับ `SAMPLE_OWNER_EMAIL` ในโหมด Firebase:

1. อ่านนิยายตั้งต้นจาก `data/novels.json` + `data/novel-content/*.json`
2. ถ้า Firestore ยังไม่มี `novels/{id}` → สร้างเรื่อง + ทุกตอน + เนื้อหา
   โดยใช้ ID เดิม (`nvl_seed_main`, `nvl_seed_world`) และตั้ง
   `authorId`/`ownerId` เป็น UID ของเจ้าของ
3. ถ้ามีอยู่แล้วแต่ `authorId == "sample"` → เปลี่ยนเจ้าของเป็น UID นี้
4. ถ้ามีเจ้าของคนอื่นอยู่แล้ว → ข้าม ไม่แตะข้อมูลของผู้อื่น
5. เขียน `seedVersion` ลงเอกสารหลังติดตั้งตอนครบทุกตอนแล้วเท่านั้น
   ถ้าการติดตั้งรอบก่อนล้มกลางทาง (`seedVersion` ยังไม่มี) ระบบจะเติม
   **เฉพาะตอนที่ยังขาด** โดยไม่เขียนทับตอนที่เจ้าของแก้ไขหรือลบไปแล้ว

หลังอ้างสิทธิ์ หน้าเว็บจะให้ความสำคัญกับเวอร์ชันบน Firestore มากกว่าไฟล์ตัวอย่าง
(ดู `novel-service.getNovel` และ `listHome`) เจ้าของจึงแก้ไข/เพิ่ม/ลบตอนได้จริง

---

## 6. อัลกอริทึมตัวนับ (MVP)

| ตัวนับ | Demo | Firebase |
|---|---|---|
| `viewCount` | เพิ่มใน localStorage เมื่อเปิดหน้ารายละเอียด (ครั้งเดียวต่อ session) | อ่านค่าล่าสุดแล้วเขียนค่า +1 เฉพาะสมาชิกที่ล็อกอิน |
| `likeCount` | นับจากทุกบัญชี Demo ในเบราว์เซอร์ | batch: สร้าง/ลบ `likes/{uid}` + เขียนค่า `likeCount` ±1 |
| `commentCount` | นับจากอาร์เรย์คอมเมนต์ | เขียนค่า `commentCount` ±1 หลังเพิ่ม/ลบ |

> ใช้การเขียน **ค่าจริง** แทน `FieldValue.increment()` เพราะ Firestore Rules
> สามารถตรวจ `request.resource.data` เทียบกับ `resource.data` ได้เฉพาะค่าจริง
> (การตรวจส่วนต่าง ±1 จึงทำงานได้)

> ตัวนับเป็น **best-effort** ใน MVP หาก Rule ปฏิเสธการอัปเดต ระบบยังบันทึก liked/comment
> ได้และจะ log warning ไว้ใน Console (ไม่ทำให้ทั้ง batch ล้มเหลว)

---

## 7. รูปแบบไฟล์สำรอง (Backup)

```json
{
  "app": "novel-writer",
  "schemaVersion": 2,
  "exportedAt": "2026-...",
  "settings": { "theme": "light", "lastRead": {} },
  "novels": [
    {
      "id": "nvl_...",
      "title": "...",
      "chapters": [
        { "id": "chp_...", "title": "...", "content": "..." }
      ]
    }
  ]
}
```

- Demo export เฉพาะนิยายที่ผู้ใช้เป็นเจ้าของ
- Firebase export เฉพาะนิยาย `authorId == uid` พร้อมเนื้อหาทุกตอน
- Import รองรับ `merge` (เพิ่มเป็นเรื่องใหม่) และ `replace` (ลบของเดิมก่อน)
- ไฟล์ที่ `schemaVersion` สูงกว่าระบบจะถูกปฏิเสธ

---

## 8. การเลือก Backend ต่อ Novel

`js/services/novel-service.js` เลือกอัตโนมัติ

```js
sample → sampleSource          (data/*.json, อ่านอย่างเดียว)
local  → repository            (localStorage)
cloud  → firestoreNovelStore   (Firestore)
```

 Engagement (ถูกใจ/ติดตาม/คอมเมนต์/ยอดอ่าน) ใช้ `engagement-service.js`
โดยนิยาย `cloud` ไป Firestore และนิยาย `sample`/`local` ใช้ localStorage
แม้ผู้ใช้จะล็อกอินผ่าน Firebase ก็ตาม
