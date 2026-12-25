import { z } from "zod";
import { db } from "@/lib/server/db";
import { GLOBAL_MAX_FAILS, LOCK_SEC, MAX_FAILS, clientIp, deny, hashKey, originOk, readJson, withStore } from "@/lib/server/auth";
import { accessTokenCookie, authClient, authConfigured, clearSession, currentUser, setSession } from "@/lib/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * บัญชีผู้ใช้
 *   GET  /api/auth/me        ผู้ใช้ปัจจุบัน
 *   POST /api/auth/login     { email, password }
 *   POST /api/auth/signup    { email, password }   (เฉพาะอีเมลใน ALLOWED_EMAILS, สูงสุด MAX_USERS คน)
 *   POST /api/auth/logout
 *   POST /api/auth/password  { current, next }
 */

const Email = z.string().trim().toLowerCase().max(254).email();
const Password = z.string().min(8, "รหัสผ่านต้องยาวอย่างน้อย 8 ตัว").max(72, "รหัสผ่านยาวเกินไป");
const Creds = z.object({ email: Email, password: z.string().max(72) });
const SignUp = z.object({ email: Email, password: Password });
const ChangePw = z.object({ current: z.string().max(72), next: Password });

const OWNER_TABLES = ["meals", "presets", "goals", "workouts", "settings"] as const;

const allowedEmails = () =>
  (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
const maxUsers = () => Math.max(1, Number(process.env.MAX_USERS) || 10);

const ok = (body: Record<string, unknown> = {}) => Response.json({ ok: true, ...body }, { headers: { "cache-control": "no-store" } });

export async function GET(_req: Request, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (action !== "me") return deny(404, "ไม่พบ");
  if (!authConfigured()) return deny(503, "เซิร์ฟเวอร์ยังไม่ได้ตั้งค่าระบบบัญชี");
  const user = await currentUser();
  return user ? ok({ user: { id: user.id, email: user.email } }) : deny(401, "กรุณาเข้าสู่ระบบ");
}

export async function POST(req: Request, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (!originOk(req)) return deny(403, "ไม่อนุญาตคำขอจากเว็บอื่น");
  if (!authConfigured()) return deny(503, "เซิร์ฟเวอร์ยังไม่ได้ตั้งค่าระบบบัญชี (SUPABASE_PUBLISHABLE_KEY)");

  switch (action) {
    case "login":
      return login(req);
    case "signup":
      return signup(req);
    case "logout": {
      const at = await accessTokenCookie();
      if (at) await db().auth.admin.signOut(at, "local").catch(() => {}); // ยกเลิก refresh token ของเครื่องนี้ (เครื่องอื่นยังอยู่ในระบบ)
      await clearSession();
      return ok();
    }
    case "password":
      return changePassword(req);
    default:
      return deny(404, "ไม่พบ");
  }
}

async function login(req: Request) {
  const raw = await readJson(req, 4_000);
  if (!raw.ok) return raw.res;
  const parsed = Creds.safeParse(raw.body);
  if (!parsed.success) return deny(400, "กรอกอีเมลและรหัสผ่านให้ถูกต้อง");
  const { email, password } = parsed.data;

  // กันสุ่มรหัส: ล็อกตาม IP, ตามอีเมล และทั้งระบบ
  const ipKey = `fail:${clientIp(req)}`;
  const emailKey = `fail:e:${hashKey(email)}`;
  const counts = await withStore((s) => s.peek([ipKey, emailKey, "fail:global"]));
  if (counts["fail:global"] >= GLOBAL_MAX_FAILS) return deny(429, "มีการเดารหัสผ่านจำนวนมาก ระบบล็อกชั่วคราว ลองใหม่ภายหลัง");
  if (counts[ipKey] >= MAX_FAILS || counts[emailKey] >= MAX_FAILS) {
    return deny(429, "ใส่รหัสผิดหลายครั้ง ลองใหม่ในอีก 15 นาที", { "retry-after": String(LOCK_SEC) });
  }

  const { data, error } = await authClient().auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    await withStore((s) => Promise.all([s.hit(ipKey, LOCK_SEC), s.hit(emailKey, LOCK_SEC), s.hit("fail:global", LOCK_SEC)]));
    return deny(401, "อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  }
  await withStore((s) => Promise.all([s.clear(ipKey), s.clear(emailKey)]));
  await setSession(data.session);
  return ok({ user: { id: data.user.id, email: data.user.email } });
}

async function signup(req: Request) {
  // จำกัดการสมัครต่อ IP (กันสแปม)
  const n = await withStore((s) => s.hit(`signup:${clientIp(req)}`, 3600));
  if (n > 10) return deny(429, "สมัครถี่เกินไป ลองใหม่ภายหลัง");

  const raw = await readJson(req, 4_000);
  if (!raw.ok) return raw.res;
  const parsed = SignUp.safeParse(raw.body);
  if (!parsed.success) return deny(400, parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง");
  const { email, password } = parsed.data;

  // เฉพาะอีเมลที่เจ้าของอนุญาต
  if (!allowedEmails().includes(email)) {
    return deny(403, "อีเมลนี้ยังไม่ได้รับอนุญาตให้สมัคร ติดต่อเจ้าของแอป");
  }

  const admin = db().auth.admin;
  const { data: list, error: listErr } = await admin.listUsers({ page: 1, perPage: 1000 });
  if (listErr) return deny(500, "ตรวจสอบบัญชีไม่สำเร็จ");
  const users = list.users;
  if (users.some((u) => u.email?.toLowerCase() === email)) return deny(409, "อีเมลนี้มีบัญชีแล้ว ไปที่เข้าสู่ระบบ");
  if (users.length >= maxUsers()) return deny(403, `ระบบรับได้สูงสุด ${maxUsers()} บัญชี`);

  const { data: created, error: createErr } = await admin.createUser({ email, password, email_confirm: true });
  if (createErr || !created.user) {
    console.error("[auth] createUser:", createErr?.message);
    return deny(400, "สมัครไม่สำเร็จ ลองรหัสผ่านอื่นที่เดายากขึ้น");
  }

  // บัญชีแรกของระบบ = เจ้าของ: ย้ายข้อมูลเดิม (ก่อนมีระบบบัญชี) เข้าบัญชีนี้
  if (users.length === 0) {
    for (const t of OWNER_TABLES) {
      const { error } = await db().from(t).update({ user_id: created.user.id }).is("user_id", null);
      if (error) console.error(`[auth] claim ${t}:`, error.message);
    }
  }

  const { data, error } = await authClient().auth.signInWithPassword({ email, password });
  if (error || !data.session) return deny(500, "สมัครสำเร็จ แต่เข้าสู่ระบบไม่สำเร็จ ลองเข้าสู่ระบบอีกครั้ง");
  await setSession(data.session);
  return ok({ user: { id: data.user.id, email: data.user.email } });
}

async function changePassword(req: Request) {
  const user = await currentUser();
  if (!user) return deny(401, "กรุณาเข้าสู่ระบบ");
  const raw = await readJson(req, 4_000);
  if (!raw.ok) return raw.res;
  const parsed = ChangePw.safeParse(raw.body);
  if (!parsed.success) return deny(400, parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง");

  const failKey = `fail:e:${hashKey(user.email)}`;
  if ((await withStore((s) => s.peek([failKey])))[failKey] >= MAX_FAILS) return deny(429, "ใส่รหัสผิดหลายครั้ง ลองใหม่ในอีก 15 นาที");

  // ยืนยันรหัสเดิมก่อน
  const check = await authClient().auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (check.error) {
    await withStore((s) => s.hit(failKey, LOCK_SEC));
    return deny(401, "รหัสผ่านเดิมไม่ถูกต้อง");
  }
  const { error } = await db().auth.admin.updateUserById(user.id, { password: parsed.data.next });
  if (error) return deny(400, "เปลี่ยนรหัสผ่านไม่สำเร็จ ลองรหัสที่เดายากขึ้น");

  const { data } = await authClient().auth.signInWithPassword({ email: user.email, password: parsed.data.next });
  if (data.session) await setSession(data.session);
  return ok();
}
