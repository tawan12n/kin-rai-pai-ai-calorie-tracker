-- เพิ่มตารางออกกำลังกาย (สำหรับโปรเจกต์ที่รัน schema.sql ไปแล้ว)
-- Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run

create table if not exists public.workouts (
  id          text primary key,
  date        date not null,
  kind        text not null,
  activity    text not null,
  minutes     integer not null,
  intensity   text not null,
  kcal        numeric not null,
  created_at  timestamptz not null default now()
);
create index if not exists workouts_date_idx on public.workouts (date);

alter table public.workouts enable row level security;
grant select, insert, update, delete on public.workouts to service_role;
revoke all on public.workouts from anon, authenticated;
