"use client";

import { store } from "./storage";
import type { Workout } from "./exercise";
import type { GoalEntry, Meal, Preset } from "./types";

// ชั้นจัดการข้อมูลของแอป
// - cloud: Supabase เป็นข้อมูลหลัก และเก็บสำเนาไว้ในเครื่องด้วย
// - local: ยังไม่ได้ตั้งค่า Supabase (หรือเชื่อมไม่ได้) ใช้ localStorage อย่างเดียว

export type Backend = "cloud" | "local";

export type Snapshot = { meals: Meal[]; presets: Preset[]; goals: GoalEntry[]; workouts: Workout[] };

export type AppData = Snapshot & {
  backend: Backend;
  settings: Record<string, unknown>;
  warning?: string;
  user?: AccountUser;
};

export class AuthError extends Error {}

// ยืนยันตัวตนด้วย cookie เซสชัน (httpOnly) ที่เบราว์เซอร์แนบให้เอง ไม่ต้องส่งรหัสผ่าน
// (พารามิเตอร์ password ยังคงไว้เพื่อไม่ต้องแก้ทุกจุดที่เรียก แต่ไม่ได้ใช้แล้ว)
function headers(_password?: string) {
  void _password;
  return { "content-type": "application/json" };
}

export type AccountUser = { id: string; email: string };

function localData(warning?: string): AppData {
  return {
    backend: "local",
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

export async function loadData(password: string): Promise<AppData> {
  let res: Response;
  try {
    res = await fetch("/api/data", { headers: headers(password), cache: "no-store" });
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

  const data: AppData = {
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
  store.setSettings(data.settings);

  cacheLocally(data);
  return data;
}

// ถ้าฐานข้อมูลยังไม่มีคอลัมน์ details: ดึงรายละเอียดเซตจากสำเนาในเครื่องมาเติม
function mergeDetails(remote: Workout[]): Workout[] {
  const local = new Map(store.getWorkouts().map((w) => [w.id, w]));
  return remote.map((w) => (w.details || !local.get(w.id)?.details ? w : { ...w, details: local.get(w.id)!.details }));
}

export async function saveSetting(backend: Backend, password: string, key: string, value: unknown) {
  store.setSettings({ ...store.getSettings(), [key]: value });
  if (backend !== "cloud") return null;
  try {
    const res = await fetch("/api/data", {
      method: "POST",
      headers: headers(password),
      body: JSON.stringify({ action: "saveSetting", key, value }),
    });
    if (res.ok) return null;
    const e = await res.json().catch(() => ({}));
    return e.error || "บันทึกการตั้งค่าไม่สำเร็จ";
  } catch {
    return "ออฟไลน์อยู่ บันทึกการตั้งค่าไว้ในเครื่องแล้ว";
  }
}

// ---------- การเขียน: บันทึกในเครื่องทันที แล้วส่งขึ้น Supabase ----------

type Mutation =
  | { action: "saveMeal"; meal: Meal }
  | { action: "deleteMeal"; id: string }
  | { action: "savePreset"; preset: Preset }
  | { action: "deletePreset"; id: string }
  | { action: "addGoal"; goal: GoalEntry }
  | { action: "saveWorkout"; workout: Workout }
  | { action: "deleteWorkout"; id: string };

export async function persist(
  backend: Backend,
  password: string,
  next: Snapshot,
  mutation: Mutation,
): Promise<string | null> {
  cacheLocally(next);
  if (backend !== "cloud") return null;
  try {
    const res = await fetch("/api/data", {
      method: "POST",
      headers: headers(password),
      body: JSON.stringify(mutation),
    });
    if (res.ok) return null;
    const e = await res.json().catch(() => ({}));
    return e.error || `บันทึกลงฐานข้อมูลไม่สำเร็จ (${res.status})`;
  } catch {
    return "ออฟไลน์อยู่ บันทึกไว้ในเครื่องแล้ว แต่ยังไม่ได้ส่งขึ้นฐานข้อมูล";
  }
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
