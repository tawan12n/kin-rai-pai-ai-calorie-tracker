import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// ใช้เฉพาะฝั่งเซิร์ฟเวอร์: secret key เข้าถึงข้อมูลได้ทั้งหมด ห้ามส่งไปที่เบราว์เซอร์
let client: SupabaseClient | null = null;

export function dbConfigured() {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

export function db(): SupabaseClient {
  if (!dbConfigured()) throw new Error("Supabase ยังไม่ได้ตั้งค่า");
  // รับได้ทั้ง https://xxx.supabase.co และ https://xxx.supabase.co/rest/v1/ (ตัด path ทิ้ง)
  const url = new URL(process.env.SUPABASE_URL!).origin;
  client ??= createClient(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
