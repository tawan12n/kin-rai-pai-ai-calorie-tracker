-- เพิ่มการเก็บท่าเวท/เซต และการตั้งค่าโปรแกรม
-- Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run

-- รายละเอียดเซตของแต่ละครั้ง: {"day":"push","sets":[{"exercise":"bench","kg":60,"reps":8}, ...]}
alter table public.workouts add column if not exists details jsonb;

-- การตั้งค่าทั่วไปของแอป (เช่น ท่าที่เลือกเองในแต่ละวันฝึก)
create table if not exists public.settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

alter table public.settings enable row level security;
grant select, insert, update, delete on public.settings to service_role;
revoke all on public.settings from anon, authenticated;
