# Novelist · เว็บบันทึกและแต่งนิยายออนไลน์

เว็บแอปสำหรับเขียน จัดการ และอ่านนิยายที่ทำงานได้ทันทีในเบราว์เซอร์ **ไม่ต้องมีเซิร์ฟเวอร์หรือฐานข้อมูล**
ข้อมูลทั้งหมดถูกจัดเก็บไว้ใน `localStorage` ของผู้ใช้ พร้อมระบบสำรองข้อมูลเป็นไฟล์ JSON

- HTML5 + CSS3 + Vanilla JavaScript (ES Modules) — ไม่มี dependency, ไม่มีขั้นตอน build
- Responsive รองรับมือถือ แท็บเล็ต และเดสก์ท็อป
- 3 ธีม: สว่าง / ถนอมสายตา / มืด

---

## วิธีเปิดใช้งานในเครื่อง

เบราว์เซอร์บล็อก ES Modules เมื่อเปิดผ่าน `file://` จึงต้องเปิดผ่าน local server (ง่ายและใช้เวลาไม่ถึงนาที)

### วิธีที่ 1 — VS Code Live Server (แนะนำ)
1. เปิดโฟลเดอร์ `C:\TestOpenCode` ใน VS Code
2. ติดตั้งส่วนขยาย **Live Server**
3. คลิกขวาที่ `index.html` → **Open with Live Server**

### วิธีที่ 2 — npx serve
```bash
cd C:\TestOpenCode
npx serve .
```
แล้วเปิดลิงก์ที่โปรแกรมแสดง (เช่น `http://localhost:3000`)

### วิธีที่ 3 — Python
```bash
cd C:\TestOpenCode
python -m http.server 8080
```
เปิด `http://localhost:8080`

> ระหว่างพัฒนา แนะนำให้เปิด DevTools (F12) ไว้เพื่อดู error ใน Console

---

## วิธีนำขึ้นเว็บโฮสติ้ง

อัปโหลด **ทั้งโฟลเดอร์** (index.html, css/, js/, assets/) ขึ้นโฮสติ้งได้เลย ไม่ต้องตั้งค่าเพิ่ม

| บริการ | วิธี |
| --- | --- |
| Netlify | ลากโฟลเดอร์ไปวางที่ app.netlify.com/drop |
| GitHub Pages | อัปโหลดเข้า repository → Settings → Pages → เลือก branch |
| Vercel | `vercel` หรือ Import Project จาก repository |
| cPanel / FTP | อัปโหลดเข้า `public_html` ผ่าน File Manager หรือ FileZilla |

ใช้ **hash routing** (`#/...`) จึงไม่ต้องตั้งค่า rewrite rule ใด ๆ

---

## ฟีเจอร์

### 1. ชั้นหนังสือ (Dashboard)
- แสดงการ์ดนิยายพร้อมรูปปก สถานะ หมวดหมู่ จำนวนตอน จำนวนคำ และเวลาที่แก้ไขล่าสุด
- สร้าง / แก้ไข / ลบนิยาย (ยืนยันก่อนลบ)
- ค้นหาแบบทันทีและกรองตามหมวดหมู่ พร้อมเรียงลำดับได้ 5 แบบ
- สถิติรวม: จำนวนเรื่อง จำนวนตอน จำนวนคำ และพื้นที่จัดเก็บที่ใช้

### 2. จัดการตอน (Chapter Manager)
- เพิ่ม / เปลี่ยนชื่อ / ลบตอน
- **เรียงลำดับด้วยการลากวาง** หรือใช้ปุ่มลูกศรขึ้น–ลง (รองรับมือถือและคีย์บอร์ด)
- สลับสถานะ **แบบร่าง / เผยแพร่แล้ว** ได้ในคลิกเดียว

### 3. หน้าเขียน (Writer Editor)
- พื้นที่เขียนสบายตา ปรับขนาดตัวอักษร 14–30px และระยะบรรทัด
- ตัวนับคำ ตัวอักษร และเวลาอ่าน โดยใช้ `Intl.Segmenter` เพื่อนับคำภาษาไทยอย่างถูกต้อง
- **บันทึกอัตโนมัติ** (หน่วง 0.7 วินาที) + บันทึกเมื่อออกจากหน้า + `Ctrl/Cmd + S`
- สลับธีมหน้ากระดาษได้ระหว่างเขียน และมีโหมดโฟกัส (ซ่อนเมนู)

### 4. โหมดอ่าน (Reader Mode)
- จำลองหน้าอ่านจริง แสดงเฉพาะตอนที่เผยแพร่แล้ว (มีสวิตช์ดูตอนร่าง)
- ปุ่มตอนก่อนหน้า/ถัดไป, สารบัญแบบเลื่อนออกด้านข้าง, แถบความคืบหน้าการอ่าน
- จำตอนที่อ่านล่าสุดไว้ให้อัตโนมัติ และใช้ปุ่มลูกศรซ้าย–ขวาเปลี่ยนตอนได้

### 5. สำรองข้อมูล
- **สำรองข้อมูล** → ดาวน์โหลด `novelist-backup-YYYY-MM-DD.json` (รวมรูปปกและเนื้อหาทุกตอน)
- **นำเข้าข้อมูล** → เลือกโหมด *รวมเข้ากับข้อมูลเดิม* หรือ *แทนที่ทั้งหมด*

### 6. นิยายตั้งต้น (Seed)
- ปุ่ม **“โหลดนิยายตั้งต้น”** บนหน้าชั้นหนังสือ (และในหน้าว่าง) จะดาวน์โหลด `data/novelist-seed.json`
  แล้วให้เลือก *รวมเข้ากับข้อมูลเดิม* หรือ *แทนที่ทั้งหมด*
- ชุดข้อมูลนี้แปลงมาจาก Markdown ที่ export จาก Notion ด้วยสคริปต์ `scripts/build-seed.mjs`
- รายละเอียดเพิ่มเติมอยู่ใน [`data/README.md`](data/README.md)

---

## โครงสร้างไฟล์

```
TestOpenCode/
├── index.html
├── README.md
├── data/
│   ├── novelist-seed.json  นิยายตั้งต้น (สร้างอัตโนมัติ)
│   └── README.md
├── scripts/
│   └── build-seed.mjs      แปลง Markdown จาก Notion → JSON
├── css/
│   ├── tokens.css        ตัวแปรสี ระยะห่าง และ 3 ธีม
│   ├── base.css          Reset และ typography
│   ├── layout.css        Header, container, grid, footer
│   └── components.css    การ์ด, ปุ่ม, modal, toast, editor, reader
├── js/
│   ├── app.js            จุดเริ่มต้นของแอป
│   ├── router.js         Hash router + guard ก่อนออกจากหน้า
│   ├── store/
│   │   ├── storage-adapter.js        interface ของชั้นจัดเก็บ
│   │   ├── local-storage-adapter.js  adapter ที่ใช้ localStorage
│   │   ├── schema.js                 โครงข้อมูล + migration
│   │   └── repository.js             CRUD ทั้งหมด
│   ├── services/
│   │   ├── settings-service.js       ธีม ขนาดฟอนต์ ตำแหน่งอ่านล่าสุด
│   │   ├── autosave-service.js       บันทึกอัตโนมัติ
│   │   ├── backup-service.js         export / import JSON
│   │   └── seed-service.js           โหลดนิยายตั้งต้นจาก data/
│   ├── views/            dashboard, chapters, writer, reader
│   ├── components/       modal, toast, cover-picker
│   └── utils/            dom, id, debounce, text-stats, image
└── assets/
    └── placeholder-cover.svg
```

### โครงสร้างข้อมูลใน localStorage

| คีย์ | เนื้อหา |
| --- | --- |
| `novelapp:meta` | เวอร์ชัน schema |
| `novelapp:settings` | ค่าตั้งค่าผู้ใช้ |
| `novelapp:novels` | รายการนิยาย (ไม่รวมเนื้อหา) |
| `novelapp:chapters:<novelId>` | สารบัญตอนของเรื่องนั้น |
| `novelapp:content:<chapterId>` | เนื้อหาของแต่ละตอน |

แยกเนื้อหาออกจากสารบัญ ทำให้การบันทึกอัตโนมัติเขียนเฉพาะตอนที่กำลังแก้ (เร็วและปลอดภัยกว่า)

---

## การอัปเกรดไปใช้ฐานข้อมูลออนไลน์ในอนาคต

ทุกหน้าจอเรียกข้อมูลผ่าน `repository` เท่านั้น ซึ่งทำงานบน `StorageAdapter`
หากต้องการใช้ Firebase / Supabase / API ของคุณเอง:

1. สร้างคลาสใหม่ที่สืบทอด `StorageAdapter` (เช่น `FirebaseAdapter`)
2. implement method: `get`, `set`, `remove`, `keys`, `clear`, `usage`
3. เปลี่ยนบรรทัดสุดท้ายของ `js/store/repository.js`

```js
export const repository = new Repository(new LocalStorageAdapter());
// เปลี่ยนเป็น
export const repository = new Repository(new FirebaseAdapter(config));
```

ไม่ต้องแก้ไขไฟล์ views หรือ services ใด ๆ

---

## ข้อควรรู้

- **LocalStorage จำกัดราว 5MB ต่อโดเมน** — รูปปกถูกย่อและบีบอัดอัตโนมัติ (สูงสุด ~380KB/รูป) หากเต็ม ระบบจะแจ้งเตือนให้สำรองข้อมูลและลบเรื่องที่ไม่ใช้
- ข้อมูลผูกกับ **เบราว์เซอร์และโดเมน** ที่ใช้งาน — เปลี่ยนเครื่องหรือล้างข้อมูลเบราว์เซอร์แล้วข้อมูลจะหาย ควรสำรองเป็น JSON เป็นประจำ
- โหมดไม่ระบุตัวตน (Private Browsing) อาจไม่สามารถบันทึกข้อมูลได้
- ฟอนต์โหลดจาก Google Fonts หากออฟไลน์จะใช้ฟอนต์สำรองของระบบแทน
