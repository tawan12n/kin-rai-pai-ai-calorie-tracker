// คำนวณแคลจากการออกกำลังกาย
//
// ใช้ค่า MET จาก Compendium of Physical Activities (Ainsworth et al.)
// 1 MET = พลังงานตอนนั่งพัก ซึ่งแต่ละคนไม่เท่ากัน จึงใช้ BMR ของผู้ใช้เอง (คิดจากน้ำหนัก ส่วนสูง อายุ เพศ)
// แทนค่ามาตรฐาน 1 kcal/กก./ชม. ("corrected MET")
//
//   แคลที่เผาเพิ่ม = (MET − 1) × (BMR ÷ 24) × ชั่วโมง
//
// ลบ 1 MET ออก เพราะพลังงานตอนพักถูกนับใน TDEE อยู่แล้ว (ไม่นับซ้ำ)

export type WorkoutKind = "weights" | "cardio" | "steps";
export type Intensity = "light" | "moderate" | "vigorous";

export type ActivityDef = { id: string; kind: WorkoutKind; label: string; met: number };

// MET ที่ความหนักปานกลาง
export const ACTIVITY_DEFS: ActivityDef[] = [
  { id: "weights", kind: "weights", label: "เวทเทรนนิ่ง (ยกน้ำหนัก/เครื่อง)", met: 5.0 },
  { id: "bodyweight", kind: "weights", label: "บอดี้เวท (วิดพื้น สควอท ฯลฯ)", met: 3.8 },
  { id: "circuit", kind: "weights", label: "เซอร์กิต / ฟังก์ชันนัล", met: 6.0 },
  { id: "walk", kind: "cardio", label: "เดินเร็ว", met: 4.3 },
  { id: "run", kind: "cardio", label: "วิ่ง", met: 9.0 },
  { id: "cycle", kind: "cardio", label: "ปั่นจักรยาน", met: 7.0 },
  { id: "swim", kind: "cardio", label: "ว่ายน้ำ", met: 7.0 },
  { id: "elliptical", kind: "cardio", label: "เครื่องเดินวงรี / Stair", met: 6.0 },
  { id: "hiit", kind: "cardio", label: "HIIT", met: 8.0 },
  { id: "dance", kind: "cardio", label: "แอโรบิก / เต้น", met: 6.5 },
  { id: "rope", kind: "cardio", label: "กระโดดเชือก", met: 11.0 },
  { id: "sport", kind: "cardio", label: "กีฬา (ฟุตบอล แบด บาส)", met: 7.0 },
];

export const INTENSITIES: { id: Intensity; label: string; factor: number; desc: string }[] = [
  { id: "light", label: "เบา", factor: 0.75, desc: "คุยได้สบาย" },
  { id: "moderate", label: "ปานกลาง", factor: 1, desc: "เหนื่อยแต่พูดเป็นประโยคได้" },
  { id: "vigorous", label: "หนัก", factor: 1.3, desc: "พูดได้ทีละคำ" },
];

export function activityDef(id: string) {
  return ACTIVITY_DEFS.find((a) => a.id === id) ?? ACTIVITY_DEFS[0];
}

/** แคลที่เผาเพิ่มจากการออกกำลังกาย (ไม่รวมพลังงานตอนพัก) */
export function burnKcal(bmr: number, activityId: string, minutes: number, intensity: Intensity) {
  const met = activityDef(activityId).met * (INTENSITIES.find((i) => i.id === intensity)?.factor ?? 1);
  return Math.max(0, (met - 1) * (bmr / 24) * (minutes / 60));
}

// ---------- แผนออกกำลังกายรายสัปดาห์ ----------

export type ExercisePlan = {
  weightDays: number; // วัน/สัปดาห์
  weightMinutes: number;
  weightActivity: string;
  cardioDays: number;
  cardioMinutes: number;
  cardioActivity: string;
  intensity: Intensity;
};

export const DEFAULT_EXERCISE: ExercisePlan = {
  weightDays: 3,
  weightMinutes: 60,
  weightActivity: "weights",
  cardioDays: 2,
  cardioMinutes: 30,
  cardioActivity: "walk",
  intensity: "moderate",
};

export function planBurn(bmr: number, e: ExercisePlan) {
  const weightSession = burnKcal(bmr, e.weightActivity, e.weightMinutes, e.intensity);
  const cardioSession = burnKcal(bmr, e.cardioActivity, e.cardioMinutes, e.intensity);
  const weekly = weightSession * e.weightDays + cardioSession * e.cardioDays;
  return { weightSession, cardioSession, weekly, daily: weekly / 7 };
}

// ---------- การบันทึกการออกกำลังกาย ----------

export type Workout = {
  id: string;
  date: string; // YYYY-MM-DD
  kind: WorkoutKind;
  activity: string;
  minutes: number;
  intensity: Intensity;
  kcal: number; // แคลที่เผาเพิ่ม คำนวณตอนบันทึก
  details?: WorkoutDetails | null; // ท่าและเซต (เฉพาะเวท)
};

export type WorkoutDetails = {
  day?: string;
  sets?: { exercise: string; kg: number; reps: number }[];
  amount?: number; // คาร์ดิโอ: ปริมาณจริง เช่น 5 (km), 8000 (ก้าว)
  unit?: CardioUnit;
};

// ---------- คาร์ดิโอแบบหน่วยจริง ----------
//
// วิ่ง/เดิน: ใช้สมการ ACSM ซึ่งพลังงานต่อระยะทางแทบไม่ขึ้นกับความเร็ว
//   วิ่ง ≈ 1.0 kcal ต่อน้ำหนักตัว 1 กก. ต่อ 1 กม. (ไม่รวมพลังงานตอนพัก)
//   เดิน ≈ 0.5 kcal ต่อ กก. ต่อ กม.
//   ก้าว → ระยะทาง: ความยาวก้าว ≈ ส่วนสูง × 0.415 (ชาย) / 0.413 (หญิง)
// ปั่น/ว่าย/กระโดดเชือก: แปลงเป็นเวลาโดยประมาณจากความเร็วตามความหนัก แล้วใช้ MET × BMR

export type CardioUnit = "km" | "steps" | "m" | "jumps" | "min";

export const CARDIO_UNIT: Record<string, { unit: CardioUnit; label: string; quick: number[]; step: number; usesIntensity: boolean }> = {
  run: { unit: "km", label: "กม.", quick: [3, 5, 10, 21.1], step: 0.1, usesIntensity: false },
  walk: { unit: "steps", label: "ก้าว", quick: [3000, 5000, 8000, 10000], step: 100, usesIntensity: false },
  cycle: { unit: "km", label: "กม.", quick: [5, 10, 20, 40], step: 0.5, usesIntensity: true },
  swim: { unit: "m", label: "เมตร", quick: [250, 500, 1000, 1500], step: 50, usesIntensity: true },
  rope: { unit: "jumps", label: "ครั้ง", quick: [300, 500, 1000, 2000], step: 50, usesIntensity: true },
};
const DEFAULT_TIME_UNIT = { unit: "min" as CardioUnit, label: "นาที", quick: [15, 30, 45, 60], step: 5, usesIntensity: true };

export function cardioUnitOf(activityId: string) {
  return CARDIO_UNIT[activityId] ?? DEFAULT_TIME_UNIT;
}

type Body = { bmr: number; weightKg: number; heightCm: number; sex: "male" | "female" };

const strideM = (b: Body) => (b.heightCm / 100) * (b.sex === "male" ? 0.415 : 0.413);

/** แคลที่เผาเพิ่ม + เวลาโดยประมาณ จากปริมาณจริง */
export function cardioBurn(b: Body, activityId: string, amount: number, intensity: Intensity) {
  const f = INTENSITIES.find((i) => i.id === intensity)?.factor ?? 1;
  let km: number | null = null;
  let minutes: number;
  let kcal: number;
  switch (activityId) {
    case "run":
      km = amount;
      kcal = 1.0 * b.weightKg * km;
      minutes = km * 6.5; // ~6:30 นาที/กม.
      break;
    case "walk":
      km = (amount * strideM(b)) / 1000;
      kcal = 0.5 * b.weightKg * km;
      minutes = amount / 100; // ~100 ก้าว/นาที
      break;
    case "cycle":
      km = amount;
      minutes = (km / (f < 1 ? 15 : f > 1 ? 25 : 20)) * 60; // เบา 15 / กลาง 20 / หนัก 25 กม./ชม.
      kcal = burnKcal(b.bmr, activityId, minutes, intensity);
      break;
    case "swim":
      minutes = (amount / 100) * (f < 1 ? 3 : f > 1 ? 2 : 2.5); // นาทีต่อ 100 ม.
      kcal = burnKcal(b.bmr, activityId, minutes, intensity);
      break;
    case "rope":
      minutes = amount / (f < 1 ? 90 : f > 1 ? 140 : 120); // ครั้งต่อนาที
      kcal = burnKcal(b.bmr, activityId, minutes, intensity);
      break;
    default:
      minutes = amount;
      kcal = burnKcal(b.bmr, activityId, minutes, intensity);
  }
  return { kcal: Math.max(0, kcal), minutes: Math.max(1, Math.round(minutes)), km };
}

// ---------- ก้าวเดินทั้งวัน ----------
//
// TDEE คิดกิจกรรมประจำวันไว้แล้วตามไลฟ์สไตล์ที่เลือก (เช่น นั่งทำงาน ≈ 4,000 ก้าว)
// จึงนับแคลเฉพาะก้าวที่ "เกินจากปกติ" เพื่อไม่ให้นับซ้ำ
export const STEP_BASELINE: Record<string, number> = { desk: 4000, standing: 6500, onfeet: 10000, labor: 12000 };
export const STEPS_GOAL = 10000;

export function stepsBurn(b: Body, steps: number, lifestyle?: string) {
  const baseline = STEP_BASELINE[lifestyle ?? ""] ?? 5000;
  const km = (steps * strideM(b)) / 1000;
  const extraSteps = Math.max(0, steps - baseline);
  const extraKm = (extraSteps * strideM(b)) / 1000;
  return { km, baseline, extraSteps, kcal: 0.5 * b.weightKg * extraKm, minutes: Math.round(extraSteps / 100) };
}

export function cardioAmountText(w: { details?: WorkoutDetails | null; minutes: number }) {
  const d = w.details;
  if (d?.amount && d.unit && d.unit !== "min") {
    const n = d.unit === "km" ? d.amount.toFixed(d.amount % 1 ? 1 : 0) : Math.round(d.amount).toLocaleString();
    const label = { km: "กม.", steps: "ก้าว", m: "เมตร", jumps: "ครั้ง", min: "นาที" }[d.unit];
    return `${n} ${label} · ~${w.minutes} นาที`;
  }
  return `${w.minutes} นาที`;
}

// กินชดเชยแคลที่เผา: ตัวเลขจากสูตรมักสูงกว่าความจริง จึงแนะนำ 50%
export const EAT_BACK_OPTIONS = [
  { pct: 0, label: "ไม่กินชดเชย", desc: "ลดเร็วขึ้น" },
  { pct: 50, label: "ชดเชยครึ่งหนึ่ง", desc: "แนะนำ (สูตรมักประเมินสูงไป)" },
  { pct: 100, label: "ชดเชยทั้งหมด", desc: "ได้กินเพิ่มเต็มที่" },
];
