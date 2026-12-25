import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { db, dbConfigured } from "./db";
import { authConfigured, currentUser, userDb, type SessionUser } from "./session";

/**
 * ด่านตรวจของทุก API route
 * 1. ต้องล็อกอิน (cookie เซสชันที่ตรวจลายเซ็นแล้ว) ไม่อย่างนั้นปฏิเสธ
 * 2. ตรวจ Origin: คำขอที่มาจากเว็บอื่นถูกปฏิเสธ
 * 3. จำกัดจำนวนครั้งต่อผู้ใช้ + โควตา AI รวมทั้งระบบต่อวัน (ทุกคนใช้ API key ของเจ้าของ)
 * 4. คืน client ฐานข้อมูลที่ทำงานในนามผู้ใช้ (RLS บังคับให้เห็นเฉพาะข้อมูลตัวเอง)
 *
 * ตัวนับเก็บในตาราง rate_limits ของ Supabase (ใช้ได้บน Vercel) ถ้าไม่มีตารางใช้หน่วยความจำแทน
 */

export type Bucket = "ai" | "data" | "lookup";

const LIMITS: Record<Bucket, { perMin: number; perDay: number | null }> = {
  ai: { perMin: 10, perDay: 100 }, // ต่อคน: เรียก Claude เสียเงินจริง
  data: { perMin: 120, perDay: null },
  lookup: { perMin: 30, perDay: 1000 },
};
const GLOBAL_AI_PER_DAY = 600; // ทุกบัญชีรวมกัน
export const MAX_FAILS = 8; // ล็อกอินผิดต่อ IP หรือต่ออีเมล ใน 15 นาที
export const GLOBAL_MAX_FAILS = 40; // ล็อกอินผิดรวมทั้งระบบ ใน 15 นาที
export const LOCK_SEC = 15 * 60;
const DAY_SEC = 86_400;

// ---------- ที่เก็บตัวนับ (fixed window) ----------
export type Store = {
  hit(key: string, windowSec: number): Promise<number>;
  peek(keys: string[]): Promise<Record<string, number>>;
  clear(key: string): Promise<void>;
};

const mem = new Map<string, { n: number; reset: number }>();
const memoryStore: Store = {
  async hit(key, windowSec) {
    const now = Date.now();
    const cur = mem.get(key);
    const next = !cur || cur.reset < now ? { n: 1, reset: now + windowSec * 1000 } : { n: cur.n + 1, reset: cur.reset };
    mem.set(key, next);
    if (mem.size > 5000) for (const [k, v] of mem) if (v.reset < now) mem.delete(k);
    return next.n;
  },
  async peek(keys) {
    const now = Date.now();
    return Object.fromEntries(keys.map((k) => [k, (mem.get(k)?.reset ?? 0) > now ? mem.get(k)!.n : 0]));
  },
  async clear(key) {
    mem.delete(key);
  },
};

let dbStoreBroken = false;
const supabaseStore: Store = {
  async hit(key, windowSec) {
    const { data, error } = await db().rpc("hit_rate_limit", { p_key: key, p_window_seconds: windowSec });
    if (error) throw error;
    return Number(data);
  },
  async peek(keys) {
    const { data, error } = await db().from("rate_limits").select("key,count,reset_at").in("key", keys);
    if (error) throw error;
    const now = Date.now();
    const out: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
    for (const r of data ?? []) if (Date.parse(r.reset_at) > now) out[r.key] = r.count;
    return out;
  },
  async clear(key) {
    await db().from("rate_limits").delete().eq("key", key);
  },
};

export async function withStore<T>(fn: (s: Store) => Promise<T>): Promise<T> {
  if (dbConfigured() && !dbStoreBroken) {
    try {
      return await fn(supabaseStore);
    } catch (e) {
      dbStoreBroken = true;
      setTimeout(() => (dbStoreBroken = false), 5 * 60_000);
      console.warn("[security] ใช้ตัวนับในหน่วยความจำแทน (รัน supabase/add-security.sql):", e instanceof Error ? e.message : e);
    }
  }
  return fn(memoryStore);
}

// ---------- ตัวช่วย ----------
export function clientIp(req: Request) {
  // บน Vercel: x-real-ip / x-forwarded-for ถูกตั้งโดย Vercel เอง (ปลอมไม่ได้)
  if (process.env.VERCEL) return req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

/** ใช้เป็นชื่อตัวนับแทนอีเมล (ไม่เก็บอีเมลตรงๆ ในตาราง rate_limits) */
export const hashKey = (s: string) => createHash("sha256").update(s.toLowerCase().trim(), "utf8").digest("hex").slice(0, 24);

export function deny(status: number, error: string, extra?: Record<string, string>) {
  return Response.json({ error }, { status, headers: { "cache-control": "no-store", ...extra } });
}

/** คำขอข้ามเว็บ (เว็บอื่นพยายามเรียก API ของเรา) */
export function originOk(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

export type Guarded = { ok: false; res: Response } | { ok: true; user: SessionUser; db: SupabaseClient };
type Identified = { ok: false; res: Response } | { ok: true; user: SessionUser; db: SupabaseClient; overLimit: Promise<Response | null> };

// ---------- ด่านตรวจ ----------
export async function guard(req: Request, bucket: Bucket): Promise<Guarded> {
  const g = await identify(req, bucket);
  if (!g.ok) return g;
  const over = await g.overLimit;
  return over ? { ok: false, res: over } : { ok: true, user: g.user, db: g.db };
}

/**
 * เหมือน guard แต่ไม่รอผลนับโควตา: ให้ผู้เรียกดึงข้อมูลไปพร้อมกัน แล้วเช็ก overLimit ก่อนตอบ
 * ใช้กับการอ่านเท่านั้น (การเขียนหรือเรียก AI ต้องรู้ผลก่อนลงมือ)
 */
export async function identify(req: Request, bucket: Bucket): Promise<Identified> {
  if (!originOk(req)) return { ok: false, res: deny(403, "ไม่อนุญาตคำขอจากเว็บอื่น") };
  if (!authConfigured()) {
    return { ok: false, res: deny(503, "เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า SUPABASE_PUBLISHABLE_KEY") };
  }

  const user = await currentUser();
  if (!user) return { ok: false, res: deny(401, "กรุณาเข้าสู่ระบบ") };

  return { ok: true, user, db: userDb(user.accessToken), overLimit: checkLimit(user.id, bucket) };
}

async function checkLimit(userId: string, bucket: Bucket): Promise<Response | null> {
  const lim = LIMITS[bucket];
  const counts = await withStore((s) =>
    Promise.all([
      s.hit(`${bucket}:m:${userId}`, 60),
      lim.perDay ? s.hit(`${bucket}:d:${userId}`, DAY_SEC) : Promise.resolve(0),
      bucket === "ai" ? s.hit("ai:d:global", DAY_SEC) : Promise.resolve(0),
    ]),
  );
  if (counts[0] > lim.perMin) return deny(429, "ใช้งานถี่เกินไป รอสักครู่แล้วลองใหม่", { "retry-after": "60" });
  if (lim.perDay && counts[1] > lim.perDay) return deny(429, "วันนี้คุณใช้ครบโควตาแล้ว ลองใหม่พรุ่งนี้");
  if (bucket === "ai" && counts[2] > GLOBAL_AI_PER_DAY) return deny(429, "วันนี้ระบบใช้ AI ครบโควตาแล้ว ลองใหม่พรุ่งนี้");
  return null;
}

/** อ่าน JSON โดยจำกัดขนาด (กันส่งข้อมูลใหญ่มากให้เซิร์ฟเวอร์ค้าง) */
export async function readJson(req: Request, maxBytes: number): Promise<{ ok: true; body: unknown } | { ok: false; res: Response }> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) return { ok: false, res: deny(413, "ข้อมูลใหญ่เกินไป") };
  let text: string;
  try {
    text = await req.text();
  } catch {
    return { ok: false, res: deny(400, "ข้อมูลที่ส่งมาไม่ถูกต้อง") };
  }
  if (text.length > maxBytes) return { ok: false, res: deny(413, "ข้อมูลใหญ่เกินไป") };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, res: deny(400, "ข้อมูลที่ส่งมาไม่ถูกต้อง") };
  }
}
