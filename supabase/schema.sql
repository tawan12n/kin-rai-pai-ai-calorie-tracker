-- ตารางสำหรับแอป "กินไรไป"
-- วิธีใช้: Supabase Dashboard → SQL Editor → New query → วางทั้งไฟล์นี้ → Run
-- (ไม่เก็บรูปภาพ เก็บแค่ข้อมูลตัวอักษร/ตัวเลข)

-- มื้ออาหารที่บันทึก
create table if not exists public.meals (
  id          text primary key,
  date        date not null,              -- วันที่กิน (เวลาท้องถิ่น)
  time        text not null,              -- HH:MM
  title       text not null,
  items       jsonb not null,             -- รายการอาหาร (ชื่อ, กรัม, ค่าโภชนาการต่อ 100g)
  kcal        numeric not null default 0, -- ยอดรวม เก็บไว้เพื่อดูย้อนหลังได้เร็ว
  protein     numeric not null default 0,
  carbs       numeric not null default 0,
  fat         numeric not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists meals_date_idx on public.meals (date);

-- เมนูประจำ
create table if not exists public.presets (
  id          text primary key,
  title       text not null,
  items       jsonb not null,
  created_at  timestamptz not null default now()
);

-- ประวัติเป้าหมาย: ทุกครั้งที่ตั้ง/แก้เป้า จะเพิ่มแถวใหม่ (แถวล่าสุด = เป้าปัจจุบัน)
create table if not exists public.goals (
  id           text primary key,
  created_at   timestamptz not null default now(),
  target_kcal  integer not null,
  profile      jsonb                      -- ข้อมูลร่างกายและเป้าหมาย ณ ตอนนั้น (น้ำหนัก, เป้า, ฯลฯ)
);
create index if not exists goals_created_idx on public.goals (created_at);

-- การออกกำลังกาย
create table if not exists public.workouts (
  id          text primary key,
  date        date not null,
  kind        text not null,              -- weights | cardio
  activity    text not null,              -- เช่น weights, run, walk
  minutes     integer not null,
  intensity   text not null,              -- light | moderate | vigorous
  kcal        numeric not null,           -- แคลที่เผาเพิ่ม (คำนวณจาก BMR, MET, เวลา)
  details     jsonb,                      -- ท่าและเซตของเวทเทรนนิ่ง
  created_at  timestamptz not null default now()
);
create index if not exists workouts_date_idx on public.workouts (date);

-- การตั้งค่าแอป (เช่น ท่าที่เลือกเองในโปรแกรมเวท)
create table if not exists public.settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- เปิด Row Level Security และไม่สร้าง policy ใดๆ
-- = ไม่มีใครอ่าน/เขียนผ่าน key สาธารณะ (anon/publishable) ได้เลย
-- แอปเข้าถึงผ่านเซิร์ฟเวอร์ด้วย secret key เท่านั้น
alter table public.meals   enable row level security;
alter table public.presets enable row level security;
alter table public.goals   enable row level security;
alter table public.workouts enable row level security;
alter table public.settings enable row level security;

-- ให้สิทธิ์เฉพาะ service_role (ที่ secret key ใช้) อ่าน/เขียนตารางได้
-- โปรเจกต์ Supabase รุ่นใหม่ไม่ให้สิทธิ์ตารางที่สร้างใหม่โดยอัตโนมัติ
grant usage on schema public to service_role;
grant select, insert, update, delete
  on public.meals, public.presets, public.goals, public.workouts, public.settings to service_role;
-- ปิดไม่ให้ key สาธารณะเข้าถึง (เผื่อมีสิทธิ์ค้างจากค่าเริ่มต้น)
revoke all on public.meals, public.presets, public.goals, public.workouts, public.settings from anon, authenticated;
