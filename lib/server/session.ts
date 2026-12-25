import { cookies } from "next/headers";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

/**
 * เซสชันผู้ใช้ (Supabase Auth)
 * - token เก็บใน cookie แบบ httpOnly: สคริปต์ในหน้าเว็บอ่านไม่ได้ (ต่อให้โดน XSS ก็ขโมย token ไม่ได้)
 * - SameSite=Strict: เว็บอื่นส่งคำขอพร้อม cookie ของเราไม่ได้ (กัน CSRF)
 * - การอ่าน/เขียนข้อมูลใช้ token ของผู้ใช้ → ฐานข้อมูลบังคับ RLS ให้เห็นเฉพาะแถวของตัวเอง
 */

const AT = "krp_at";
const RT = "krp_rt";
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30; // อยู่ในระบบได้ 30 วันถ้าไม่ได้ใช้งาน

export type SessionUser = { id: string; email: string; accessToken: string };

const supabaseUrl = () => new URL(process.env.SUPABASE_URL!).origin;
const publishableKey = () => process.env.SUPABASE_PUBLISHABLE_KEY ?? "";

export function authConfigured() {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY && publishableKey());
}

const noPersist = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } as const;

/** client สำหรับงาน auth (ล็อกอิน/ต่ออายุ/ตรวจ token) ไม่เก็บสถานะ */
export function authClient(): SupabaseClient {
  return createClient(supabaseUrl(), publishableKey(), { auth: noPersist });
}

/** client ที่ทำงาน "ในนามผู้ใช้" → ถูก RLS จำกัดให้เห็นเฉพาะข้อมูลของตัวเอง */
export function userDb(accessToken: string): SupabaseClient {
  return createClient(supabaseUrl(), publishableKey(), {
    auth: noPersist,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

export async function setSession(s: Pick<Session, "access_token" | "refresh_token" | "expires_in">) {
  const c = await cookies();
  const secure = process.env.NODE_ENV === "production";
  const base = { httpOnly: true, secure, sameSite: "strict" as const, path: "/" };
  c.set(AT, s.access_token, { ...base, maxAge: Math.max(60, s.expires_in ?? 3600) });
  c.set(RT, s.refresh_token, { ...base, maxAge: REFRESH_MAX_AGE });
}

export async function clearSession() {
  const c = await cookies();
  c.delete(AT);
  c.delete(RT);
}

export async function accessTokenCookie() {
  return (await cookies()).get(AT)?.value;
}

/** ผู้ใช้ที่ล็อกอินอยู่ (ตรวจลายเซ็น JWT) ถ้า token หมดอายุจะต่ออายุให้อัตโนมัติ */
export async function currentUser(): Promise<SessionUser | null> {
  const c = await cookies();
  const at = c.get(AT)?.value;
  const rt = c.get(RT)?.value;

  if (at) {
    const { data, error } = await authClient().auth.getClaims(at);
    const claims = data?.claims;
    if (!error && claims?.sub && (!claims.exp || claims.exp * 1000 > Date.now())) {
      return { id: claims.sub, email: String(claims.email ?? ""), accessToken: at };
    }
  }
  if (!rt) return null;

  const { data, error } = await authClient().auth.refreshSession({ refresh_token: rt });
  if (error || !data.session || !data.user) {
    await clearSession();
    return null;
  }
  await setSession(data.session);
  return { id: data.user.id, email: data.user.email ?? "", accessToken: data.session.access_token };
}
