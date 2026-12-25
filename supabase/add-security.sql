-- ตัวนับสำหรับล็อกรหัสผิด / จำกัดความถี่การเรียก API
-- จำเป็นเมื่อ deploy บน Vercel (แต่ละคำขออาจรันคนละเครื่อง ตัวนับในหน่วยความจำจึงใช้ไม่ได้)
-- รันใน Supabase → SQL Editor ครั้งเดียว (รันซ้ำได้ ไม่เสียข้อมูล)

create table if not exists public.rate_limits (
  key text primary key,
  count integer not null default 0,
  reset_at timestamptz not null
);

-- เหมือนตารางอื่น: เปิด RLS ไม่มี policy เข้าได้เฉพาะเซิร์ฟเวอร์ (service_role)
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant select, insert, update, delete on public.rate_limits to service_role;

-- +1 แบบ atomic (หลายคำขอพร้อมกันนับไม่พลาด) คืนจำนวนครั้งในหน้าต่างเวลาปัจจุบัน
create or replace function public.hit_rate_limit(p_key text, p_window_seconds integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c integer;
begin
  insert into public.rate_limits as r (key, count, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update set
    count = case when r.reset_at <= now() then 1 else r.count + 1 end,
    reset_at = case when r.reset_at <= now() then now() + make_interval(secs => p_window_seconds) else r.reset_at end
  returning r.count into c;

  -- ล้างแถวที่หมดอายุนานแล้วเป็นครั้งคราว
  if random() < 0.01 then
    delete from public.rate_limits where reset_at < now() - interval '1 day';
  end if;

  return c;
end;
$$;

revoke execute on function public.hit_rate_limit(text, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer) to service_role;
