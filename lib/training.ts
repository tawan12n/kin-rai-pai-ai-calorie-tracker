// โปรแกรมเวทเทรนนิ่ง: คลังท่า, ตารางแบ่งส่วน (split) ตามจำนวนวัน, สถิติน้ำหนัก

import { localDate } from "./storage";

// ---------- คลังท่า ----------

export type Muscle =
  | "chest" | "back" | "shoulders" | "quads" | "hamstrings" | "glutes" | "calves" | "biceps" | "triceps" | "core";

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: "อก",
  back: "หลัง",
  shoulders: "ไหล่",
  quads: "ต้นขาหน้า",
  hamstrings: "ต้นขาหลัง",
  glutes: "ก้น",
  calves: "น่อง",
  biceps: "หน้าแขน",
  triceps: "หลังแขน",
  core: "แกนกลาง",
};

export type ExerciseInfo = {
  id: string;
  name: string;
  muscle: Muscle;
  equip: string;
  bodyweight?: boolean;
  iso?: boolean; // ท่าแยกกล้ามเนื้อ (isolation) → ค่าเริ่มต้น 3×10-15, ไม่งั้น 3×6-10
};

export const EXERCISES: ExerciseInfo[] = [
  // ---- ท่าที่ผู้ใช้เลือกเล่น ----
  { id: "smith_incline", name: "Smith Machine Incline Bench Press", muscle: "chest", equip: "สมิธแมชชีน" },
  { id: "cable_bench_fly", name: "Cable Bench Chest Fly", muscle: "chest", equip: "เคเบิล", iso: true },
  { id: "cable_hl_fly", name: "Cable High-to-Low Fly", muscle: "chest", equip: "เคเบิล", iso: true },
  { id: "cable_lateral", name: "Cable Low Single Arm Lateral Raise", muscle: "shoulders", equip: "เคเบิล", iso: true },
  { id: "smith_ohp", name: "Smith Machine Seated Overhead Press", muscle: "shoulders", equip: "สมิธแมชชีน" },
  { id: "cable_rear_row", name: "Cable Single Arm Rear Delt Row", muscle: "shoulders", equip: "เคเบิล", iso: true },
  { id: "vbar_pushdown", name: "Machine Cable V Bar Push Downs", muscle: "triceps", equip: "เคเบิล", iso: true },
  { id: "oh_bar_ext", name: "Cable Overhead Straight Bar Extensions", muscle: "triceps", equip: "เคเบิล", iso: true },
  { id: "tbar_row", name: "Chest-Supported T-Bar Row", muscle: "back", equip: "เครื่อง" },
  { id: "machine_row", name: "Machine Seated Cable Row", muscle: "back", equip: "เครื่อง" },
  { id: "machine_preacher", name: "Machine Preacher Curl", muscle: "biceps", equip: "เครื่อง", iso: true },
  { id: "rope_hammer", name: "Cable Rope Hammer Curl", muscle: "biceps", equip: "เคเบิล", iso: true },
  { id: "seated_db_curl", name: "Seated Dumbbell Curl", muscle: "biceps", equip: "ดัมเบล", iso: true },
  { id: "smith_squat", name: "Smith Machine Squat", muscle: "quads", equip: "สมิธแมชชีน" },
  { id: "smith_sumo_rdl", name: "Smith Machine Sumo Romanian Deadlift", muscle: "hamstrings", equip: "สมิธแมชชีน" },
  // ---- ท่ามาตรฐาน ----
  // อก
  { id: "bench", name: "Bench Press", muscle: "chest", equip: "บาร์เบล" },
  { id: "incline_db", name: "Incline Dumbbell Press", muscle: "chest", equip: "ดัมเบล" },
  { id: "db_bench", name: "Dumbbell Bench Press", muscle: "chest", equip: "ดัมเบล" },
  { id: "chest_press", name: "Chest Press Machine", muscle: "chest", equip: "เครื่อง" },
  { id: "pec_deck", name: "Pec Deck / Cable Fly", muscle: "chest", equip: "เครื่อง" },
  { id: "pushup", name: "Push-up", muscle: "chest", equip: "บอดี้เวท", bodyweight: true },
  { id: "dips", name: "Dips", muscle: "chest", equip: "บอดี้เวท", bodyweight: true },
  // หลัง
  { id: "lat_pulldown", name: "Lat Pulldown", muscle: "back", equip: "เครื่อง" },
  { id: "pullup", name: "Pull-up", muscle: "back", equip: "บอดี้เวท", bodyweight: true },
  { id: "barbell_row", name: "Barbell Row", muscle: "back", equip: "บาร์เบล" },
  { id: "cable_row", name: "Seated Cable Row", muscle: "back", equip: "เคเบิล" },
  { id: "db_row", name: "One-arm Dumbbell Row", muscle: "back", equip: "ดัมเบล" },
  { id: "deadlift", name: "Deadlift", muscle: "back", equip: "บาร์เบล" },
  // ไหล่
  { id: "ohp", name: "Overhead Press", muscle: "shoulders", equip: "บาร์เบล" },
  { id: "db_shoulder", name: "Dumbbell Shoulder Press", muscle: "shoulders", equip: "ดัมเบล" },
  { id: "lateral_raise", name: "Lateral Raise", muscle: "shoulders", equip: "ดัมเบล" },
  { id: "face_pull", name: "Face Pull / Rear Delt Fly", muscle: "shoulders", equip: "เคเบิล" },
  // ขา
  { id: "squat", name: "Back Squat", muscle: "quads", equip: "บาร์เบล" },
  { id: "leg_press", name: "Leg Press", muscle: "quads", equip: "เครื่อง" },
  { id: "goblet_squat", name: "Goblet Squat", muscle: "quads", equip: "ดัมเบล" },
  { id: "bulgarian", name: "Bulgarian Split Squat", muscle: "quads", equip: "ดัมเบล" },
  { id: "leg_ext", name: "Machine Leg Extension", muscle: "quads", equip: "เครื่อง", iso: true },
  { id: "rdl", name: "Romanian Deadlift", muscle: "hamstrings", equip: "บาร์เบล" },
  { id: "leg_curl", name: "Leg Curl", muscle: "hamstrings", equip: "เครื่อง" },
  { id: "hip_thrust", name: "Hip Thrust", muscle: "glutes", equip: "บาร์เบล" },
  { id: "calf_raise", name: "Calf Raise", muscle: "calves", equip: "เครื่อง" },
  // แขน
  { id: "bb_curl", name: "Barbell Curl", muscle: "biceps", equip: "บาร์เบล" },
  { id: "db_curl", name: "Dumbbell Curl", muscle: "biceps", equip: "ดัมเบล" },
  { id: "hammer_curl", name: "Hammer Curl", muscle: "biceps", equip: "ดัมเบล" },
  { id: "pushdown", name: "Triceps Pushdown", muscle: "triceps", equip: "เคเบิล" },
  { id: "oh_ext", name: "Overhead Triceps Extension", muscle: "triceps", equip: "ดัมเบล" },
  { id: "skull", name: "Skull Crusher", muscle: "triceps", equip: "บาร์เบล" },
  // แกนกลาง
  { id: "plank", name: "Plank (วินาที)", muscle: "core", equip: "บอดี้เวท", bodyweight: true },
  { id: "leg_raise", name: "Hanging Leg Raise", muscle: "core", equip: "บอดี้เวท", bodyweight: true },
  { id: "cable_crunch", name: "Cable Crunch", muscle: "core", equip: "เคเบิล" },
];

// ท่าที่ผู้ใช้สร้างเอง (เก็บใน settings: customExercises)
// hidden = ลบแล้ว: ไม่ให้เลือกอีก แต่ยังเก็บชื่อไว้แสดงในประวัติเก่า
export type CustomExercise = ExerciseInfo & { hidden?: boolean };
let customExercises: CustomExercise[] = [];
/** ให้ exerciseInfo รู้จักท่าที่สร้างเอง เรียกทุกครั้งที่รายการเปลี่ยน */
export function registerExercises(list: CustomExercise[]) {
  customExercises = list;
}
export const exerciseInfo = (id: string): ExerciseInfo | undefined =>
  EXERCISES.find((e) => e.id === id) ?? customExercises.find((e) => e.id === id);
/** ท่าทั้งหมดที่เลือกได้ (ท่าที่สร้างเองขึ้นก่อน) */
export const allExercises = (): ExerciseInfo[] => [...customExercises.filter((e) => !e.hidden), ...EXERCISES];

// ภาพท่าจาก free-exercise-db (github.com/yuhonas/free-exercise-db, Unlicense)
// แต่ละท่ามี 2 เฟรม: 0.jpg = ท่าเริ่ม, 1.jpg = ท่าจบ
const DEMO_FOLDER: Record<string, string> = {
  smith_incline: "Smith_Machine_Incline_Bench_Press",
  cable_bench_fly: "Flat_Bench_Cable_Flyes",
  cable_hl_fly: "Cable_Crossover",
  cable_lateral: "Cable_Seated_Lateral_Raise",
  smith_ohp: "Smith_Machine_Overhead_Shoulder_Press",
  cable_rear_row: "Cable_Rear_Delt_Fly",
  vbar_pushdown: "Triceps_Pushdown_-_V-Bar_Attachment",
  oh_bar_ext: "Cable_Rope_Overhead_Triceps_Extension",
  tbar_row: "T-Bar_Row_with_Handle",
  machine_row: "Seated_Cable_Rows",
  machine_preacher: "Machine_Preacher_Curls",
  rope_hammer: "Cable_Hammer_Curls_-_Rope_Attachment",
  seated_db_curl: "Seated_Dumbbell_Curl",
  smith_squat: "Smith_Machine_Squat",
  smith_sumo_rdl: "Sumo_Deadlift",
  bench: "Barbell_Bench_Press_-_Medium_Grip",
  incline_db: "Incline_Dumbbell_Press",
  db_bench: "Dumbbell_Bench_Press",
  chest_press: "Leverage_Chest_Press",
  pec_deck: "Butterfly",
  pushup: "Pushups",
  dips: "Dips_-_Chest_Version",
  lat_pulldown: "Wide-Grip_Lat_Pulldown",
  pullup: "Pullups",
  barbell_row: "Bent_Over_Barbell_Row",
  cable_row: "Seated_Cable_Rows",
  db_row: "One-Arm_Dumbbell_Row",
  deadlift: "Barbell_Deadlift",
  ohp: "Standing_Military_Press",
  db_shoulder: "Dumbbell_Shoulder_Press",
  lateral_raise: "Side_Lateral_Raise",
  face_pull: "Face_Pull",
  squat: "Barbell_Full_Squat",
  leg_press: "Leg_Press",
  goblet_squat: "Goblet_Squat",
  bulgarian: "Split_Squat_with_Dumbbells",
  leg_ext: "Leg_Extensions",
  rdl: "Romanian_Deadlift",
  leg_curl: "Lying_Leg_Curls",
  hip_thrust: "Barbell_Hip_Thrust",
  calf_raise: "Standing_Calf_Raises",
  bb_curl: "Barbell_Curl",
  db_curl: "Dumbbell_Bicep_Curl",
  hammer_curl: "Hammer_Curls",
  pushdown: "Triceps_Pushdown",
  oh_ext: "Standing_Dumbbell_Triceps_Extension",
  skull: "EZ-Bar_Skullcrusher",
  plank: "Plank",
  leg_raise: "Hanging_Leg_Raise",
  cable_crunch: "Cable_Crunch",
};

const DEMO_BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/";

export function demoFrames(id: string): [string, string] | null {
  const folder = DEMO_FOLDER[id];
  return folder ? [`${DEMO_BASE}${folder}/0.jpg`, `${DEMO_BASE}${folder}/1.jpg`] : null;
}

// โปรแกรมของผู้ใช้ (ท่าที่เลือกเล่นเอง)
export const MY_PROGRAM: ProgramCustom = {
  push: ["smith_incline", "cable_bench_fly", "cable_hl_fly", "smith_ohp", "cable_lateral", "vbar_pushdown", "oh_bar_ext"],
  pull: ["lat_pulldown", "tbar_row", "machine_row", "cable_rear_row", "machine_preacher", "rope_hammer", "seated_db_curl"],
  legs: ["smith_squat", "smith_sumo_rdl", "leg_ext"],
  upper: ["smith_incline", "lat_pulldown", "smith_ohp", "tbar_row", "cable_lateral", "vbar_pushdown", "machine_preacher"],
  lower: ["smith_squat", "smith_sumo_rdl", "leg_ext"],
};

// ลิงก์ค้นวิดีโอสอนบน YouTube (ส่งแค่ชื่อท่า)
export function videoSearchUrl(id: string) {
  const name = exerciseInfo(id)?.name.replace(/\(.*?\)/g, "").trim() ?? id;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} วิธีเล่น ท่าที่ถูกต้อง`)}`;
}

// ---------- วันฝึกแต่ละแบบ ----------

export type DayKey = "full_a" | "full_b" | "upper" | "lower" | "push" | "pull" | "legs" | "core";

export type Slot = { exercise: string; sets: number; reps: string };

export const DAY_TEMPLATES: Record<DayKey, { name: string; focus: string; slots: Slot[] }> = {
  full_a: {
    name: "Full Body A",
    focus: "ทั้งตัว เน้นขาหน้า อก หลัง",
    slots: [
      { exercise: "squat", sets: 3, reps: "6-8" },
      { exercise: "bench", sets: 3, reps: "6-8" },
      { exercise: "barbell_row", sets: 3, reps: "8-10" },
      { exercise: "lateral_raise", sets: 2, reps: "12-15" },
      { exercise: "plank", sets: 3, reps: "30-60" },
    ],
  },
  full_b: {
    name: "Full Body B",
    focus: "ทั้งตัว เน้นต้นขาหลัง ไหล่ หลัง",
    slots: [
      { exercise: "rdl", sets: 3, reps: "8-10" },
      { exercise: "ohp", sets: 3, reps: "6-8" },
      { exercise: "lat_pulldown", sets: 3, reps: "8-12" },
      { exercise: "leg_press", sets: 2, reps: "10-12" },
      { exercise: "db_curl", sets: 2, reps: "10-12" },
      { exercise: "pushdown", sets: 2, reps: "10-12" },
    ],
  },
  upper: {
    name: "Upper",
    focus: "อก หลัง ไหล่ แขน",
    slots: [
      { exercise: "bench", sets: 3, reps: "6-8" },
      { exercise: "barbell_row", sets: 3, reps: "6-8" },
      { exercise: "db_shoulder", sets: 3, reps: "8-10" },
      { exercise: "lat_pulldown", sets: 3, reps: "10-12" },
      { exercise: "db_curl", sets: 2, reps: "10-12" },
      { exercise: "pushdown", sets: 2, reps: "10-12" },
    ],
  },
  lower: {
    name: "Lower",
    focus: "ต้นขา ก้น น่อง แกนกลาง",
    slots: [
      { exercise: "squat", sets: 3, reps: "6-8" },
      { exercise: "rdl", sets: 3, reps: "8-10" },
      { exercise: "leg_press", sets: 3, reps: "10-12" },
      { exercise: "leg_curl", sets: 3, reps: "10-12" },
      { exercise: "calf_raise", sets: 3, reps: "12-15" },
      { exercise: "plank", sets: 2, reps: "30-60" },
    ],
  },
  push: {
    name: "Push",
    focus: "อก ไหล่ หลังแขน",
    slots: [
      { exercise: "bench", sets: 4, reps: "6-8" },
      { exercise: "incline_db", sets: 3, reps: "8-10" },
      { exercise: "ohp", sets: 3, reps: "8-10" },
      { exercise: "lateral_raise", sets: 3, reps: "12-15" },
      { exercise: "pushdown", sets: 3, reps: "10-12" },
    ],
  },
  pull: {
    name: "Pull",
    focus: "หลัง ไหล่หลัง หน้าแขน",
    slots: [
      { exercise: "lat_pulldown", sets: 4, reps: "8-10" },
      { exercise: "barbell_row", sets: 3, reps: "6-8" },
      { exercise: "cable_row", sets: 3, reps: "10-12" },
      { exercise: "face_pull", sets: 3, reps: "12-15" },
      { exercise: "bb_curl", sets: 3, reps: "8-10" },
      { exercise: "hammer_curl", sets: 2, reps: "10-12" },
    ],
  },
  legs: {
    name: "Legs",
    focus: "ต้นขาหน้า-หลัง ก้น น่อง",
    slots: [
      { exercise: "squat", sets: 4, reps: "6-8" },
      { exercise: "rdl", sets: 3, reps: "8-10" },
      { exercise: "leg_press", sets: 3, reps: "10-12" },
      { exercise: "leg_ext", sets: 2, reps: "12-15" },
      { exercise: "leg_curl", sets: 3, reps: "10-12" },
      { exercise: "calf_raise", sets: 3, reps: "12-15" },
    ],
  },
  core: {
    name: "Core & Mobility",
    focus: "แกนกลาง ยืดเหยียด (วันเบา)",
    slots: [
      { exercise: "plank", sets: 3, reps: "30-60" },
      { exercise: "leg_raise", sets: 3, reps: "10-15" },
      { exercise: "cable_crunch", sets: 3, reps: "12-15" },
    ],
  },
};

// แบ่งส่วนตามจำนวนวันที่เล่นต่อสัปดาห์
export function splitFor(days: number): DayKey[] {
  switch (Math.max(0, Math.min(7, days))) {
    case 0: return [];
    case 1: return ["full_a"];
    case 2: return ["full_a", "full_b"];
    case 3: return ["push", "pull", "legs"];
    case 4: return ["upper", "lower", "upper", "lower"];
    case 5: return ["push", "pull", "legs", "upper", "lower"];
    case 6: return ["push", "pull", "legs", "push", "pull", "legs"];
    default: return ["push", "pull", "legs", "push", "pull", "legs", "core"];
  }
}

export const SPLIT_NAME: Record<number, string> = {
  1: "Full Body สัปดาห์ละครั้ง",
  2: "Full Body A/B",
  3: "Push / Pull / Legs",
  4: "Upper / Lower ×2",
  5: "PPL + Upper / Lower",
  6: "Push / Pull / Legs ×2",
  7: "PPL ×2 + Core",
};

export const WEEKDAYS = ["จันทร์", "อังคาร", "พุธ", "พฤหัสฯ", "ศุกร์", "เสาร์", "อาทิตย์"];
export const WEEKDAYS_SHORT = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

// จัดวันในสัปดาห์ (จันทร์ = 0): กระจายวันเวทให้มีวันพักคั่น แล้ววางคาร์ดิโอในวันที่ว่าง
export function weeklySchedule(weightDays: number, cardioDays: number) {
  const split = splitFor(weightDays);
  const n = split.length;
  const weightIdx: number[] = [];
  for (let i = 0; i < n; i++) weightIdx.push(Math.min(6, Math.floor((i * 7) / n)));
  const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => !weightIdx.includes(d));
  // คาร์ดิโอ: ใช้วันว่างก่อน ถ้าไม่พอค่อยซ้อนกับวันเวท
  const cardioIdx = [...free, ...weightIdx].slice(0, Math.min(7, cardioDays));
  return WEEKDAYS.map((label, d) => ({
    weekday: d,
    label,
    weight: weightIdx.includes(d) ? split[weightIdx.indexOf(d)] : null,
    cardio: cardioIdx.includes(d),
  }));
}

export const weekdayOf = (date: string) => (new Date(date + "T12:00:00").getDay() + 6) % 7;

// โปรแกรมที่ผู้ใช้แก้เอง แยกตามวันฝึก (แบบเก่าเก็บแค่ id ท่า ยังอ่านได้)
export type ProgramCustom = Partial<Record<DayKey, (string | Slot)[]>>;

/** เซต/ครั้งเริ่มต้นตามชนิดท่า (ท่าหลายข้อต่อ vs ท่าแยกกล้าม) */
export function defaultSlot(id: string): Slot {
  if (id === "plank") return { exercise: id, sets: 3, reps: "30-60" };
  return { exercise: id, sets: 3, reps: exerciseInfo(id)?.iso ? "10-15" : "6-10" };
}

export function slotsFor(day: DayKey, custom: ProgramCustom): Slot[] {
  const mine = custom[day];
  if (!mine) return DAY_TEMPLATES[day].slots;
  return mine.map((x) => (typeof x === "string" ? defaultSlot(x) : x));
}

// ---------- สถิติ ----------

export type SetEntry = { exercise: string; kg: number; reps: number };

// 1RM โดยประมาณ (สูตร Epley)
export const e1rm = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));

type WithSets = { date: string; details?: { day?: string; sets?: SetEntry[] } | null };

export function weekRange(date: string) {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() - weekdayOf(date));
  const start = localDate(d);
  d.setDate(d.getDate() + 6);
  return { start, end: localDate(d) };
}

export type ExerciseStat = {
  exercise: string;
  best: SetEntry; // เซตที่หนักที่สุดของสัปดาห์
  bestE1rm: number;
  prevBestKg: number | null; // หนักสุดสัปดาห์ก่อน
  allTimeBestKg: number | null; // หนักสุดก่อนสัปดาห์นี้
  isPR: boolean;
  sets: number;
  volume: number;
};

export function weeklyLiftStats(workouts: WithSets[], date: string) {
  const { start, end } = weekRange(date);
  const prevStart = localDate(new Date(new Date(start + "T12:00:00").getTime() - 7 * 86400000));
  const sets = (from: string, to: string) =>
    workouts.filter((w) => w.date >= from && w.date <= to).flatMap((w) => w.details?.sets ?? []).filter((s) => s.reps > 0);

  const thisWeek = sets(start, end);
  const lastWeek = sets(prevStart, localDate(new Date(new Date(start + "T12:00:00").getTime() - 86400000)));
  const before = sets("0000-01-01", localDate(new Date(new Date(start + "T12:00:00").getTime() - 86400000)));

  const byEx = new Map<string, SetEntry[]>();
  for (const s of thisWeek) byEx.set(s.exercise, [...(byEx.get(s.exercise) ?? []), s]);

  const maxKg = (list: SetEntry[], ex: string) => {
    const k = list.filter((s) => s.exercise === ex).map((s) => s.kg);
    return k.length ? Math.max(...k) : null;
  };

  const stats: ExerciseStat[] = [...byEx].map(([exercise, list]) => {
    const best = list.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a));
    const allTimeBestKg = maxKg(before, exercise);
    return {
      exercise,
      best,
      bestE1rm: Math.max(...list.map((s) => e1rm(s.kg, s.reps))),
      prevBestKg: maxKg(lastWeek, exercise),
      allTimeBestKg,
      isPR: best.kg > 0 && (allTimeBestKg === null ? false : best.kg > allTimeBestKg),
      sets: list.length,
      volume: list.reduce((s, x) => s + x.kg * x.reps, 0),
    };
  });

  const muscleSets = new Map<Muscle, number>();
  for (const s of thisWeek) {
    const m = exerciseInfo(s.exercise)?.muscle;
    if (m) muscleSets.set(m, (muscleSets.get(m) ?? 0) + 1);
  }

  return {
    stats: stats.sort((a, b) => b.best.kg - a.best.kg),
    volume: thisWeek.reduce((s, x) => s + x.kg * x.reps, 0),
    lastVolume: lastWeek.reduce((s, x) => s + x.kg * x.reps, 0),
    muscleSets: [...muscleSets].sort((a, b) => b[1] - a[1]),
  };
}

// น้ำหนักครั้งล่าสุดของท่านี้ (ไว้เติมค่าเริ่มต้น)
export function lastSetsFor(workouts: WithSets[], exercise: string): SetEntry[] {
  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date));
  for (const w of sorted) {
    const s = (w.details?.sets ?? []).filter((x) => x.exercise === exercise);
    if (s.length) return s;
  }
  return [];
}
