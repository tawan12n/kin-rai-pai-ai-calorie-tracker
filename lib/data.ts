"use client";

import { newId, store } from "./storage";
import type { Workout } from "./exercise";
import type { GoalEntry, Meal, Preset } from "./types";

// ชั้นจัดการข้อมูลของแอป
// - Supabase เป็นข้อมูลหลัก ในเครื่องเก็บสำเนาไว้ดูตอนไม่มีเน็ต
// - ทุกการบันทึกเข้า "คิวรอส่ง" (outbox) ในเครื่องก่อน แล้วค่อยส่งขึ้นเซิร์ฟเวอร์
//   ส่งไม่ได้ (เน็ตหลุด/เซิร์ฟเวอร์มีปัญหา) ก็ค้างในคิวไว้ และส่งใหม่เองทีหลัง ข้อมูลจึงไม่หาย

export type Backend = "cloud" | "local";

export type Snapshot = { meals: Meal[]; presets: Preset[]; goals: GoalEntry[]; workouts: Workout[] };

export type AppData = Snapshot & {
  backend: Backend;
  settings: Record<string, unknown>;
  warning?: string;
  user?: AccountUser;
};

export class AuthError extends Error {}

export type AccountUser = { id: string; email: string };

function localData(warning?: string): AppData {
  return {
    // เคยล็อกอินในเครื่องนี้แล้ว = ยังนับเป็น cloud (แค่ตอนนี้ต่อไม่ได้) บันทึกจะเข้าคิวรอส่ง
    backend: store.getUserId() ? "cloud" : "local",
    meals: store.getMeals(),
    presets: store.getPresets(),
    goals: store.getGoals(),
    workouts: store.getWorkouts(),
    settings: store.getSettings(),
    warning,
  };
}

function cacheLocally(d: Snapshot) {
  store.setMeals(d.meals);
  store.setPresets(d.presets);
  store.setGoals(d.goals);
  store.setWorkouts(d.workouts);
}

/** ข้อมูลที่เก็บไว้ในเครื่องจากครั้งก่อน ใช้แสดงทันทีระหว่างรอเซิร์ฟเวอร์ (null = ยังไม่เคยล็อกอินในเครื่องนี้) */
export function cachedData(): AppData | null {
  return store.getUserId() ? localData() : null;
}

export async function loadData(): Promise<AppData> {
  const since = sent.length; // จำไว้ว่าเริ่มโหลดตอนไหน เผื่อผู้ใช้บันทึกอะไรระหว่างรอ
  let res: Response;
  try {
    res = await fetch("/api/data", { cache: "no-store" });
  } catch {
    return localData("ออฟไลน์อยู่ ใช้ข้อมูลในเครื่องไปก่อน");
  }
  const body = await res.json().catch(() => ({}));
  // ยังไม่ล็อกอิน / เซสชันหมดอายุ / ระบบยังไม่พร้อม: ห้ามแอบใช้โหมดในเครื่อง (จะดูเหมือนบันทึกแล้วแต่ไม่ขึ้นฐานข้อมูล)
  if (res.status === 401 || res.status === 503) {
    throw new AuthError(body.error || "กรุณาเข้าสู่ระบบ");
  }
  if (!res.ok) return localData(body.error || "เชื่อมฐานข้อมูลไม่ได้ ใช้ข้อมูลในเครื่องไปก่อน");
  if (!body.configured) return localData();

  // เปลี่ยนบัญชีในเครื่องเดิม: ล้างสำเนาของคนก่อนออกก่อน
  if (body.user?.id && store.getUserId() !== body.user.id) {
    store.clearAll();
    store.setUserId(body.user.id);
  }

  const server: AppData = {
    user: body.user,
    backend: "cloud",
    meals: body.meals,
    presets: body.presets,
    goals: body.goals,
    // ถ้ายังไม่ได้สร้างตาราง workouts ใช้สำเนาในเครื่องไปก่อน
    workouts: body.workoutsMissing ? store.getWorkouts() : mergeDetails(body.workouts),
    settings: { ...store.getSettings(), ...(body.settings ?? {}) },
    warning: body.workoutsError,
  };
  // รายการที่ยังส่งไม่สำเร็จ: วางทับข้อมูลจากเซิร์ฟเวอร์ ไม่อย่างนั้นจะหายจากหน้าจอ
  // รวมถึงรายการที่เพิ่งบันทึกระหว่างรอ: ส่งสำเร็จแล้วแต่คำตอบนี้อาจอ่านก่อนหน้านั้น
  const data = applyPending(server, [...store.getOutbox(), ...sent.slice(since)]);
  store.setSettings(data.settings);
  cacheLocally(data);
  return data;
}

// ถ้าฐานข้อมูลยังไม่มีคอลัมน์ details: ดึงรายละเอียดเซตจากสำเนาในเครื่องมาเติม
function mergeDetails(remote: Workout[]): Workout[] {
  const local = new Map(store.getWorkouts().map((w) => [w.id, w]));
  return remote.map((w) => (w.details || !local.get(w.id)?.details ? w : { ...w, details: local.get(w.id)!.details }));
}

// ---------- การเขียน: บันทึกในเครื่องทันที → เข้าคิว → ส่งขึ้น Supabase ----------

export type Mutation =
  | { action: "saveMeal"; meal: Meal }
  | { action: "deleteMeal"; id: string }
  | { action: "savePreset"; preset: Preset }
  | { action: "deletePreset"; id: string }
  | { action: "addGoal"; goal: GoalEntry }
  | { action: "saveWorkout"; workout: Workout }
  | { action: "deleteWorkout"; id: string }
  | { action: "saveSetting"; key: string; value: unknown };

/** รายการในคิว: key ใช้แยกแต่ละรายการ, tries = จำนวนครั้งที่เซิร์ฟเวอร์ตอบว่าบันทึกไม่ได้ */
export type Pending = { key: string; tries: number; m: Mutation };

const MAX_TRIES = 5;

/** แทนที่ตัวที่ id เดิม หรือเพิ่มใหม่ถ้ายังไม่มี (แก้รายการเดิมต้องไม่กลายเป็น 2 รายการ) */
export function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

export function applyPending(data: AppData, pending: Pending[]): AppData {
  const d = { ...data, settings: { ...data.settings } };
  for (const { m } of pending) {
    switch (m.action) {
      case "saveMeal": d.meals = upsertById(d.meals, m.meal); break;
      case "deleteMeal": d.meals = d.meals.filter((x) => x.id !== m.id); break;
      case "savePreset": d.presets = upsertById(d.presets, m.preset); break;
      case "deletePreset": d.presets = d.presets.filter((x) => x.id !== m.id); break;
      case "addGoal": d.goals = upsertById(d.goals, m.goal); break;
      case "saveWorkout": d.workouts = upsertById(d.workouts, m.workout); break;
      case "deleteWorkout": d.workouts = d.workouts.filter((x) => x.id !== m.id); break;
      case "saveSetting": d.settings[m.key] = m.value; break;
    }
  }
  return d;
}

export const pendingCount = () => store.getOutbox().length;

// ทุกรายการที่บันทึกตั้งแต่เปิดแอป (ในหน่วยความจำ)
const sent: Pending[] = [];

function enqueue(m: Mutation) {
  // การตั้งค่าตัวเดียวกัน: เก็บเฉพาะค่าล่าสุด
  const box = store.getOutbox().filter((x) => !(m.action === "saveSetting" && x.m.action === "saveSetting" && x.m.key === m.key));
  const item: Pending = { key: newId(), tries: 0, m };
  sent.push(item);
  store.setOutbox([...box, item]);
}

async function sendAll(): Promise<string | null> {
  let problem: string | null = null;
  for (const { key } of store.getOutbox()) {
    // อ่านคิวใหม่ทุกรอบ เพราะระหว่างรอเน็ตอาจมีรายการเพิ่มหรือถูกแทนที่
    const item = store.getOutbox().find((x) => x.key === key);
    if (!item) continue;
    const drop = () => store.setOutbox(store.getOutbox().filter((x) => x.key !== key));

    let res: Response;
    try {
      res = await fetch("/api/data", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(item.m),
      });
    } catch {
      return "ไม่มีเน็ต บันทึกไว้ในเครื่องแล้ว จะส่งให้เองเมื่อกลับมาออนไลน์";
    }
    if (res.ok) {
      drop();
      continue;
    }
    const error: string = (await res.json().catch(() => ({}))).error || `บันทึกไม่สำเร็จ (${res.status})`;
    if (res.status === 401) return "เซสชันหมดอายุ บันทึกไว้ในเครื่องแล้ว ปิดแอปแล้วเปิดใหม่เพื่อเข้าสู่ระบบ";
    if (res.status === 429) return "บันทึกไว้ในเครื่องแล้ว จะส่งใหม่อีกครั้งในไม่ช้า";
    // ข้อมูลไม่ถูกต้อง ส่งกี่ครั้งก็ไม่ผ่าน: เอาออกจากคิว ไม่ให้ขวางรายการอื่น
    if (res.status < 500 || item.tries + 1 >= MAX_TRIES) {
      drop();
      problem = `มีรายการที่บันทึกขึ้นฐานข้อมูลไม่ได้: ${error}`;
    } else {
      store.setOutbox(store.getOutbox().map((x) => (x.key === key ? { ...x, tries: x.tries + 1 } : x)));
      problem = "เซิร์ฟเวอร์มีปัญหา บันทึกไว้ในเครื่องแล้ว จะส่งใหม่ให้เอง";
    }
  }
  return problem;
}

// ส่งทีละรอบต่อกัน ไม่ให้สองรอบส่งรายการเดียวกันพร้อมกัน
let chain: Promise<string | null> = Promise.resolve(null);
export function flushOutbox(): Promise<string | null> {
  chain = chain.then(sendAll, sendAll);
  return chain;
}

export async function persist(next: Snapshot, mutation: Mutation): Promise<string | null> {
  cacheLocally(next);
  enqueue(mutation);
  return flushOutbox();
}

export async function saveSetting(key: string, value: unknown): Promise<string | null> {
  store.setSettings({ ...store.getSettings(), [key]: value });
  enqueue({ action: "saveSetting", key, value });
  return flushOutbox();
}

// ---------- บัญชีผู้ใช้ ----------
export async function authRequest(action: "login" | "signup" | "logout" | "password", body?: unknown) {
  const res = await fetch(`/api/auth/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "เกิดข้อผิดพลาด ลองใหม่อีกครั้ง");
  return data as { ok: true; user?: AccountUser };
}
