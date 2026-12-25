# คู่มือติดตั้ง

## รันในเครื่อง

1. `npm install`
2. คัดลอก `.env.local.example` เป็น `.env.local` แล้วใส่ค่า

   | ตัวแปร | ได้จาก |
   |---|---|
   | `ANTHROPIC_API_KEY` | https://console.anthropic.com |
   | `CLAUDE_MODEL`, `CLAUDE_EFFORT` | รุ่น AI และความละเอียดในการคิด (มีค่าเริ่มต้นให้) |
   | `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys |
   | `ALLOWED_EMAILS` | อีเมลที่สมัครได้ คั่นด้วยจุลภาค |
   | `MAX_USERS` | จำนวนบัญชีสูงสุด (ค่าเริ่มต้น 10) |

3. ใน Supabase → SQL Editor รันไฟล์ในโฟลเดอร์ `supabase/` ตามลำดับ
   1. `schema.sql`
   2. `add-security.sql` (ตัวนับสำหรับล็อกรหัสผิดและจำกัดความถี่)
   3. `add-accounts.sql` (แยกข้อมูลรายบัญชีด้วย Row Level Security)

   `add-workouts.sql` และ `add-training.sql` ใช้เฉพาะตอนอัปเกรดฐานข้อมูลรุ่นเก่า
4. ใน Supabase → Authentication → Sign In / Providers ปิด **Allow new users to sign up** (แอปสร้างบัญชีให้ผ่านเซิร์ฟเวอร์เอง)
5. `npm run dev` แล้วเปิด http://localhost:3000 คนแรกที่สมัครจะเป็นเจ้าของข้อมูลเดิมที่ยังไม่มีเจ้าของ

`npm run dev` เปิดเฉพาะเครื่องนี้ ถ้าจะลองจากมือถือในวง Wi-Fi เดียวกันใช้ `npm run dev:lan`

## Deploy บน Vercel

1. `npx vercel login` แล้ว `npx vercel link`
2. ใส่ตัวแปรทั้งหมดข้างบนใน Vercel → Settings → Environment Variables
3. `npx vercel deploy --prod`
4. ถ้าอยากให้ deploy อัตโนมัติ เชื่อม repo ด้วย `npx vercel git connect` จากนั้นทุกครั้งที่ push ขึ้น `main` เว็บจริงจะอัปเดตเอง ส่วน branch อื่นจะได้ลิงก์ preview แยก

region ตั้งเป็นโซล (`icn1`) ใน `vercel.json` ต้องเป็นภูมิภาคเดียวกับ Supabase ไม่อย่างนั้นทุกการโหลดจะช้าขึ้นหลายเท่า

## แอป Android

โปรเจกต์ใน `android/` สร้างด้วย [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (Trusted Web Activity)

1. แก้ `host` และ URL ใน `android/twa-manifest.json` ให้เป็นโดเมนของตัวเอง
2. สร้างกุญแจเซ็นแอปของตัวเอง (ไฟล์ `.keystore` อยู่ใน `.gitignore`)
3. `bubblewrap build`
4. ใส่ SHA-256 ของกุญแจใน `public/.well-known/assetlinks.json` แล้ว deploy เพื่อให้แอปเปิดเต็มจอ

## แก้ข้อมูลอาหาร

เพิ่มหรือแก้เมนูได้ที่ `lib/foods.ts` ค่าทั้งหมดเป็นต่อ 100 กรัม
