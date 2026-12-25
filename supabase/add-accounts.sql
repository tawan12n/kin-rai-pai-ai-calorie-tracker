-- ระบบบัญชีผู้ใช้: แต่ละคนเห็น/แก้ได้เฉพาะข้อมูลของตัวเอง
-- รันใน Supabase → SQL Editor ครั้งเดียว (รันซ้ำได้)
-- ข้อมูลเดิม (ยังไม่มีเจ้าของ) จะถูกย้ายเข้าบัญชีแรกที่สมัครโดยอัตโนมัติ

-- 1) คอลัมน์เจ้าของข้อมูล (ลบบัญชี = ลบข้อมูลของคนนั้นด้วย)
alter table public.meals    add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.presets  add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.goals    add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.workouts add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.settings add column if not exists user_id uuid references auth.users(id) on delete cascade;

-- เพิ่มแถวใหม่: ใส่เจ้าของเป็นผู้ใช้ที่ล็อกอินอยู่ให้อัตโนมัติ
alter table public.meals    alter column user_id set default auth.uid();
alter table public.presets  alter column user_id set default auth.uid();
alter table public.goals    alter column user_id set default auth.uid();
alter table public.workouts alter column user_id set default auth.uid();
alter table public.settings alter column user_id set default auth.uid();

create index if not exists meals_user_date_idx    on public.meals (user_id, date);
create index if not exists presets_user_idx       on public.presets (user_id);
create index if not exists goals_user_created_idx on public.goals (user_id, created_at);
create index if not exists workouts_user_date_idx on public.workouts (user_id, date);

-- 2) settings: เดิม 1 key ต่อทั้งแอป → เปลี่ยนเป็น 1 key ต่อผู้ใช้
alter table public.settings drop constraint if exists settings_pkey;
create unique index if not exists settings_user_key_idx on public.settings (user_id, key) nulls not distinct;

-- 3) Row Level Security: เห็น/แก้ได้เฉพาะแถวที่ user_id = ผู้ใช้ที่ล็อกอิน
do $$
declare t text;
begin
  foreach t in array array['meals', 'presets', 'goals', 'workouts', 'settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
