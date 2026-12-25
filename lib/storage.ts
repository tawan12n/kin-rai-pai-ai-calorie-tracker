"use client";

import type { GoalEntry, Meal, Preset } from "./types";
import type { Profile } from "./profile";
import type { Workout } from "./exercise";
import type { Pending } from "./data";

// สำเนาข้อมูลในเครื่อง (localStorage)
// - ถ้ายังไม่ตั้งค่า Supabase: ใช้เป็นที่เก็บหลัก
// - ถ้าตั้งค่าแล้ว: ใช้เป็นสำเนาสำรอง ข้อมูลจริงอยู่ใน Supabase

export type { Preset };

const KEYS = {
  meals: "krp.meals",
  presets: "krp.presets",
  goals: "krp.goals",
  workouts: "krp.workouts",
  outbox: "krp.outbox", // รายการที่ยังไม่ได้ส่งขึ้นฐานข้อมูล
  user: "krp.user",
  // รุ่นเก่า (ก่อนมีประวัติเป้าหมาย)
  goal: "krp.goal",
  profile: "krp.profile",
} as const;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

export const store = {
  getMeals: () => read<Meal[]>(KEYS.meals, []),
  setMeals: (m: Meal[]) => write(KEYS.meals, m),
  getPresets: () => read<Preset[]>(KEYS.presets, []),
  setPresets: (p: Preset[]) => write(KEYS.presets, p),
  getGoals: (): GoalEntry[] => {
    const goals = read<GoalEntry[] | null>(KEYS.goals, null);
    if (goals) return goals;
    // แปลงข้อมูลรุ่นเก่า (krp.profile + krp.goal) เป็นประวัติเป้าหมายแถวแรก
    const profile = read<Profile | null>(KEYS.profile, null);
    const target = read<number | null>(KEYS.goal, null);
    if (!profile && target === null) return [];
    return [
      {
        id: "legacy",
        // ใช้ต้นวัน (เวลาท้องถิ่น) ไม่ให้เวลาปลอมไปอยู่หลังเป้าที่ตั้งใหม่ในวันเดียวกัน
        createdAt: profile?.startedAt
          ? new Date(`${profile.startedAt}T00:00:00`).toISOString()
          : new Date(0).toISOString(),
        targetKcal: target ?? 2000,
        profile,
      },
    ];
  },
  setGoals: (g: GoalEntry[]) => write(KEYS.goals, g),
  getWorkouts: () => read<Workout[]>(KEYS.workouts, []),
  setWorkouts: (w: Workout[]) => write(KEYS.workouts, w),
  getSettings: () => read<Record<string, unknown>>("krp.settings", {}),
  setSettings: (s: Record<string, unknown>) => write("krp.settings", s),
  getOutbox: () => read<Pending[]>(KEYS.outbox, []),
  setOutbox: (p: Pending[]) => write(KEYS.outbox, p),
  getUserId: () => read<string>(KEYS.user, ""),
  setUserId: (id: string) => write(KEYS.user, id),
  /** ล้างข้อมูลทั้งหมดในเครื่อง (ออกจากระบบ / เปลี่ยนบัญชี) ไม่ให้คนต่อไปเห็นข้อมูลคนก่อน */
  clearAll: () => {
    for (const k of Object.keys(localStorage)) if (k.startsWith("krp.")) localStorage.removeItem(k);
  },
};

export function newId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function localDate(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function localTime(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

// ย่อรูปก่อนส่ง (ด้านยาวสุด 1024px, JPEG) ประหยัด token และอัปโหลดเร็วขึ้น
export async function resizeImage(file: File, maxSide = 1024): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}
