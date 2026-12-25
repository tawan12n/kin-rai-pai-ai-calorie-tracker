// คำนวณ BMR / TDEE / เป้าแคล / เป้าสารอาหาร จากข้อมูลร่างกายและเป้าหมาย
// สูตร BMR: Mifflin-St Jeor (นิยมใช้และแม่นที่สุดในกลุ่มสูตรทั่วไปสำหรับผู้ใหญ่)
import { planBurn, type ExercisePlan } from "./exercise";

export type Lifestyle = "desk" | "standing" | "onfeet" | "labor";

// กิจกรรมประจำวัน (NEAT) ไม่รวมการออกกำลังกาย
export const LIFESTYLES: { id: Lifestyle; label: string; desc: string; factor: number }[] = [
  { id: "desk", label: "นั่งทำงานเป็นหลัก", desc: "ออฟฟิศ เรียน เดินน้อยกว่า 5,000 ก้าว/วัน", factor: 1.2 },
  { id: "standing", label: "ยืน/เดินบ้าง", desc: "ครู พนักงานขาย ประมาณ 5,000–8,000 ก้าว/วัน", factor: 1.3 },
  { id: "onfeet", label: "เดินทั้งวัน", desc: "พยาบาล ไรเดอร์ เกิน 10,000 ก้าว/วัน", factor: 1.45 },
  { id: "labor", label: "ใช้แรงงาน", desc: "ก่อสร้าง ยกของ งานเกษตร", factor: 1.6 },
];

// ตัวคูณ BMR → TDEE (ไม่รวมออกกำลังกาย ถ้าใช้ lifestyle)
export function activityFactor(p: Pick<Profile, "lifestyle" | "activity">) {
  if (p.lifestyle) return LIFESTYLES.find((l) => l.id === p.lifestyle)?.factor ?? 1.2;
  return ACTIVITIES.find((a) => a.id === p.activity)?.factor ?? 1.2;
}

export type Sex = "male" | "female";
export type Goal = "lose" | "recomp" | "gain" | "maintain" | "health";
export type Activity = "sedentary" | "light" | "moderate" | "active" | "very_active";

export type Profile = {
  goal: Goal;
  reason: string; // เหตุผลที่อยากนับแคล (ผู้ใช้พิมพ์เอง)
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity?: Activity; // รุ่นเก่า: ระดับกิจกรรมที่รวมการออกกำลังกายไว้แล้ว
  lifestyle?: Lifestyle; // รุ่นใหม่: กิจกรรมประจำวัน ไม่รวมออกกำลังกาย (แยกไปคิดใน exercise)
  exercise?: ExercisePlan; // แผนออกกำลังกายต่อสัปดาห์
  eatBackPct?: number; // กินชดเชยแคลที่เผาจากการออกกำลังกายกี่ % (0 / 50 / 100) — ใช้เฉพาะโหมด eatback
  // daily (ค่าเริ่มต้น) = กินได้ = ที่ใช้จริงวันนั้นทั้งหมด − ส่วนที่ขาด (ออกกำลังกาย/เดินเพิ่ม = กินได้เพิ่มเต็มจำนวน)
  // average = กินเท่ากันทุกวัน: TDEE รวมออกกำลังกายเฉลี่ย − ส่วนที่ขาด
  // eatback = (รุ่นเก่า) เหมือน daily แต่กินชดเชยตาม eatBackPct
  targetMode?: "daily" | "average" | "eatback";
  rateKgPerWeek: number; // ความเร็วที่อยากเพิ่ม (ใช้เฉพาะ gain)
  deficitKcal?: number; // กินขาดจาก TDEE ต่อวัน (ใช้เฉพาะ lose, ค่าเริ่มต้น 650)
  recompDeficitKcal?: number; // กินขาดต่อวันสำหรับ recomp ที่ผู้ใช้ตั้งเอง (ไม่ใส่ = คำนวณอัตโนมัติ)
  surplusKcal?: number; // เพิ่มน้ำหนัก: กินเกิน TDEE วันละกี่ kcal (ไม่ใส่ = คิดจาก rateKgPerWeek)
  targetWeightKg: number | null;
  startedAt?: string; // วันที่เริ่มแผน (YYYY-MM-DD) ใช้คำนวณวันที่คาดว่าจะถึงเป้า
};

// "12 สัปดาห์ (~2.8 เดือน)"
export function durationText(weeks: number) {
  const w = Math.ceil(weeks);
  return w > 8 ? `${w} สัปดาห์ (~${(weeks / 4.345).toFixed(1)} เดือน)` : `${w} สัปดาห์`;
}

// วันที่คาดว่าจะถึงเป้า เช่น "15 มี.ค. 2570"
export function finishDate(weeks: number, from?: string) {
  const d = from ? new Date(from + "T12:00:00") : new Date();
  d.setDate(d.getDate() + Math.ceil(weeks * 7));
  return d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
}

export const GOALS: { id: Goal; label: string; desc: string }[] = [
  { id: "lose", label: "ลดน้ำหนัก", desc: "กินน้อยกว่าที่ร่างกายใช้ เน้นให้น้ำหนักลง" },
  {
    id: "recomp",
    label: "ลดไขมัน + สร้างกล้ามเนื้อ",
    desc: "ขาดแคลตามไขมันที่มี (ไม่ให้เสียกล้าม) โปรตีนสูง เล่นเวท หุ่นเปลี่ยนแม้น้ำหนักลดช้า",
  },
  { id: "gain", label: "เพิ่มกล้ามเนื้อ / เพิ่มน้ำหนัก", desc: "กินมากกว่าที่ร่างกายใช้เล็กน้อย" },
  { id: "maintain", label: "คุมน้ำหนักเดิม", desc: "กินเท่ากับที่ร่างกายใช้" },
  { id: "health", label: "ดูแลสุขภาพ / อยากรู้ว่ากินเท่าไหร่", desc: "ดูภาพรวม ไม่เน้นลดหรือเพิ่ม" },
];

export const ACTIVITIES: { id: Activity; label: string; desc: string; factor: number }[] = [
  { id: "sedentary", label: "นั่งทำงานเป็นหลัก", desc: "แทบไม่ได้ออกกำลังกาย", factor: 1.2 },
  { id: "light", label: "ขยับบ้าง", desc: "ออกกำลังกายเบาๆ 1–3 วัน/สัปดาห์", factor: 1.375 },
  { id: "moderate", label: "ปานกลาง", desc: "ออกกำลังกาย 3–5 วัน/สัปดาห์", factor: 1.55 },
  { id: "active", label: "หนัก", desc: "ออกกำลังกายหนัก 6–7 วัน/สัปดาห์", factor: 1.725 },
  { id: "very_active", label: "หนักมาก", desc: "งานใช้แรง หรือซ้อมวันละ 2 รอบ", factor: 1.9 },
];

// ลดน้ำหนัก: ขาดจาก TDEE วันละ 600–700 kcal (≈ 0.55–0.65 กก./สัปดาห์)
export const LOSE_DEFICITS = [600, 650, 700];
export const LOSE_DEFICIT_MIN = 600;
export const LOSE_DEFICIT_MAX = 700;
export const DEFAULT_DEFICIT = 650;
export const GAIN_RATES = [0.25, 0.5];

const KCAL_PER_KG = 7700; // ไขมัน 1 กก. ≈ 7,700 kcal

export type Plan = {
  bmi: number;
  bmiLabel: string;
  bmr: number;
  tdee: number; // TDEE ที่ใช้ตั้งเป้า (โหมดเท่ากันทุกวัน = รวมออกกำลังกายเฉลี่ย, โหมดกินชดเชย = ไม่รวม)
  tdeeBase: number; // BMR × กิจกรรมประจำวัน (ไม่รวมออกกำลังกาย)
  targetMode: "daily" | "average";
  exerciseDaily: number; // แคลจากแผนออกกำลังกาย เฉลี่ยต่อวัน
  tdeeTotal: number; // TDEE รวมออกกำลังกายเฉลี่ย
  eatBackPct: number;
  effectiveDeficit: number; // ขาดจริงต่อวันโดยเฉลี่ย (รวมส่วนที่ออกกำลังกายแล้วไม่ได้กินชดเชย)
  target: number;
  targetRange: [number, number] | null; // ช่วงเป้า (ลดน้ำหนัก: TDEE−700 ถึง TDEE−600)
  adjust: number; // ส่วนต่างจาก TDEE ต่อวัน (ลบ = ขาด, บวก = เกิน)
  floorApplied: boolean;
  protein: number; // เป้าโปรตีน กรัม/วัน
  proteinMin: number; // 1.5 g/kg
  proteinMax: number; // 1.8 g/kg
  fat: number;
  carbs: number;
  weeksToTarget: number | null;
  muscleSafe: { maxDeficit: number; pctPerWeek: number; deficitPctPerWeek: number; ok: boolean } | null;
  deficit: number; // ส่วนที่ต้องการขาดต่อวัน (ก่อนชนขั้นต่ำ)
  dayAdjust: number; // ส่วนต่างจากที่ใช้ไปในแต่ละวันตามเป้า (ลดน้ำหนัก = −ขาด, เพิ่มน้ำหนัก = +เกิน, คงที่ = 0)
  floor: number; // ขั้นต่ำที่กินได้ (BMR หรือ 1,500/1,200)
  warnings: string[];
};

/**
 * กินได้วันนี้ (โหมด daily) = ใช้ไปทั้งวัน − ส่วนที่ขาด แต่ไม่ต่ำกว่าขั้นต่ำ (BMR)
 * ใช้ไปทั้งวัน = กิจกรรมประจำวัน + ที่เผาจริงจากการออกกำลังกาย/ก้าวเดิน
 * โหมดอื่นคืนเป้าเดิม + ส่วนกินชดเชย
 */
/**
 * แบ่งสารอาหารจากแคลที่กินได้วันนั้น
 * โปรตีนคงที่ตามน้ำหนักตัว, ไขมันคงที่ตามเป้าหมาย (ดู fatTarget), คาร์บ = ที่เหลือทั้งหมด
 * (แคลที่ได้เพิ่มจากการออกกำลังกายไปลงคาร์บทั้งหมด)
 */
/**
 * ไขมันต่อวัน (กรัม) ตามหลักโภชนาการทั่วไป: ไขมันควรอยู่ที่ 20–35% ของพลังงาน (AMDR)
 * - ลดน้ำหนัก / ลดไขมันสร้างกล้าม: 25% (เน้นโปรตีน เหลือคาร์บไว้มีแรงเล่น)
 * - เพิ่มน้ำหนัก / คุมน้ำหนัก / สุขภาพ: 30% (กินให้ถึงแคลง่ายขึ้น ดีต่อฮอร์โมน)
 * - ไม่ต่ำกว่า 0.6 g/กก. (ขั้นต่ำสำหรับฮอร์โมนและการดูดซึมวิตามิน)
 * คิดจากเป้าแคลวันพัก แล้วคงที่ทุกวัน (แคลที่ได้เพิ่มจากการออกกำลังกายไปลงคาร์บ)
 */
export const FAT_PCT: Record<Goal, number> = { lose: 0.25, recomp: 0.25, gain: 0.3, maintain: 0.3, health: 0.3 };
export const FAT_MIN_PER_KG = 0.6;
export function fatTarget(p: Pick<Profile, "goal" | "weightKg">, baseKcal: number) {
  return Math.round(Math.max(FAT_MIN_PER_KG * p.weightKg, ((FAT_PCT[p.goal] ?? 0.3) * baseKcal) / 9));
}
export function macrosFor(kcal: number, proteinG: number, fatG: number) {
  // ถ้าแคลน้อยจนไม่พอ ไขมันลดลงตาม (โปรตีนมาก่อน)
  const fat = Math.min(fatG, Math.max(0, (kcal - proteinG * 4) / 9));
  const carbs = Math.max(0, (kcal - proteinG * 4 - fat * 9) / 4);
  return { protein: proteinG, fat, carbs };
}

export function dayTarget(plan: Plan, burned: number) {
  if (plan.targetMode === "daily") {
    // ใช้ไปทั้งวัน ± ส่วนต่างตามเป้า (ลด: −ขาด, เพิ่ม: +เกิน) แต่ไม่ต่ำกว่าขั้นต่ำ
    return Math.max(plan.floor, plan.tdeeBase + burned + plan.dayAdjust);
  }
  return plan.target + burned * (plan.eatBackPct / 100);
}

// ลดไขมัน + สร้างกล้าม: ขาดแคลตามสัดส่วนน้ำหนักตัว ยิ่งไขมันเยอะ ยิ่งขาดได้มาก
// โดยยังรักษาและสร้างกล้ามได้ (เพราะร่างกายมีไขมันสะสมพอให้ดึงมาใช้)
// - BMI < 25:  ลด ~0.35% ของน้ำหนักตัว/สัปดาห์ ไม่เกิน 15% ของ TDEE
// - BMI 25–30: ลด ~0.5%  ของน้ำหนักตัว/สัปดาห์ ไม่เกิน 20% ของ TDEE
// - BMI ≥ 30:  ลด ~0.75% ของน้ำหนักตัว/สัปดาห์ ไม่เกิน 25% ของ TDEE
export function recompDeficit(weightKg: number, bmi: number, tdee: number) {
  const [pctPerWeek, capPct] = bmi < 25 ? [0.0035, 0.15] : bmi < 30 ? [0.005, 0.2] : [0.0075, 0.25];
  const byWeight = (weightKg * pctPerWeek * KCAL_PER_KG) / 7;
  const cap = tdee * capPct;
  return { kcal: Math.min(byWeight, cap), pctPerWeek, capPct, capped: byWeight > cap };
}

// ขาดได้สูงสุดเท่าไหร่ถึงยังไม่เสียกล้ามเนื้อ (ต้องเล่นเวทและกินโปรตีน 1.6–2.2 g/kg ควบคู่)
// หลักจากงานวิจัยด้านกีฬา: ลดไม่เกิน 0.5–1% ของน้ำหนักตัวต่อสัปดาห์ ยิ่งผอมยิ่งต้องลดช้า
// (เช่น Helms et al. 2014, Garthe et al. 2011)
// - BMI < 25:  ไม่เกิน 0.5%/สัปดาห์
// - BMI 25–30: ไม่เกิน 0.75%/สัปดาห์
// - BMI ≥ 30:  ไม่เกิน 1%/สัปดาห์
export function muscleSafeMaxDeficit(weightKg: number, bmi: number) {
  const pctPerWeek = bmi < 25 ? 0.005 : bmi < 30 ? 0.0075 : 0.01;
  return { kcal: (weightKg * pctPerWeek * KCAL_PER_KG) / 7, pctPerWeek };
}

// ---------- ประเมินว่าแคลที่ตัด (ขาดจาก TDEE) เหมาะกับเป้าหมายไหม ----------

export type DeficitLevel = "too_low" | "good" | "high" | "too_high" | "below_floor";

export type DeficitCheck = {
  level: DeficitLevel;
  deficit: number;
  recommended: [number, number]; // ช่วงที่แนะนำสำหรับเป้านี้ (kcal/วัน)
  safeMax: number; // เกินนี้เสี่ยงเสียกล้าม
  floorMax: number; // ขาดได้มากสุดก่อนเป้าแคลจะต่ำกว่าขั้นต่ำปลอดภัย
  kgPerWeek: number;
  pctPerWeek: number; // % ของน้ำหนักตัวต่อสัปดาห์
  title: string;
  detail: string;
  daily: boolean; // โหมดกินตามที่เผาแต่ละวัน
  avg: number; // ขาดจริงเฉลี่ยต่อวัน (วันพักชนขั้นต่ำ BMR, วันเล่นขาดครบ) ใช้ตัดสินว่าดีไหม
  restTarget: number; // วันพักกินได้
  restDeficit: number; // วันพักขาดจริง
};

export function bodyNumbers(
  p: Pick<Profile, "sex" | "age" | "heightCm" | "weightKg" | "activity" | "lifestyle" | "exercise">,
) {
  const bmi = p.weightKg / (p.heightCm / 100) ** 2;
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "male" ? 5 : -161);
  const tdee = bmr * activityFactor(p); // พื้นฐาน (ไม่รวมออกกำลังกาย ถ้าใช้ lifestyle)
  const exerciseDaily = p.lifestyle && p.exercise ? planBurn(bmr, p.exercise).daily : 0;
  const floor = Math.max(bmr, p.sex === "male" ? 1500 : 1200);
  return { bmi, bmr, tdee, exerciseDaily, tdeeTotal: tdee + exerciseDaily, floor };
}

// ---------- เพิ่มน้ำหนัก: กินเกิน TDEE เท่าไหร่ถึงดี ----------
// หลักทั่วไป (lean bulk): เพิ่ม 0.25–0.5% ของน้ำหนักตัว/สัปดาห์ ได้กล้ามมากกว่าไขมัน (ต้องเล่นเวทควบคู่)
// - ผอม (BMI < 18.5): เพิ่มได้เร็วกว่า 0.35–0.75%/สัปดาห์
// - ปกติ (BMI < 25):  0.25–0.5%/สัปดาห์
// - น้ำหนักเกิน (BMI ≥ 25): 0.15–0.35%/สัปดาห์ (หรือพิจารณาเป้าลดไขมันสร้างกล้ามแทน)
// เกินช่วงแนะนำ = น้ำหนักขึ้นเร็ว แต่ส่วนใหญ่เป็นไขมัน
export type SurplusLevel = "too_low" | "good" | "high" | "too_high";
export type SurplusCheck = {
  level: SurplusLevel;
  surplus: number;
  recommended: [number, number];
  fatMax: number; // เกินนี้ ไขมันขึ้นเร็ว
  kgPerWeek: number;
  pctPerWeek: number;
  title: string;
  detail: string;
};

export function surplusRange(weightKg: number, bmi: number): { recommended: [number, number]; fatMax: number; pct: [number, number] } {
  const pct: [number, number] = bmi < 18.5 ? [0.0035, 0.0075] : bmi < 25 ? [0.0025, 0.005] : [0.0015, 0.0035];
  const kcal = (x: number) => (weightKg * x * KCAL_PER_KG) / 7;
  const lo = Math.max(100, Math.round(kcal(pct[0]) / 10) * 10);
  const hi = Math.max(lo + 50, Math.min(600, Math.round(kcal(pct[1]) / 10) * 10));
  return { recommended: [lo, hi], fatMax: Math.max(hi + 100, Math.round((hi * 1.5) / 10) * 10), pct };
}

export function checkSurplus(p: Profile, surplus: number): SurplusCheck {
  const { bmi } = bodyNumbers(p);
  const { recommended, fatMax } = surplusRange(p.weightKg, bmi);
  const kgPerWeek = (surplus * 7) / KCAL_PER_KG;
  const pctPerWeek = (kgPerWeek / p.weightKg) * 100;
  const r = (n: number) => Math.round(n).toLocaleString();
  const range = `${r(recommended[0])}–${r(recommended[1])}`;
  const heavy = bmi >= 25 ? " · BMI เกิน 25 แล้ว ลองพิจารณาเป้า 'ลดไขมันสร้างกล้าม' แทน" : "";

  let level: SurplusLevel;
  let title: string;
  let detail: string;
  if (surplus > fatMax + 1) {
    level = "too_high";
    title = "เยอะเกินไป ไขมันขึ้นเร็ว";
    detail = `เพิ่ม ${kgPerWeek.toFixed(2)} กก./สัปดาห์ (${pctPerWeek.toFixed(2)}% ของน้ำหนักตัว) ร่างกายสร้างกล้ามได้จำกัด ส่วนที่เกินจะกลายเป็นไขมัน แนะนำ +${range} kcal${heavy}`;
  } else if (surplus > recommended[1] + 1) {
    level = "high";
    title = "ค่อนข้างเยอะ";
    detail = `เพิ่ม ${kgPerWeek.toFixed(2)} กก./สัปดาห์ น้ำหนักขึ้นเร็ว แต่จะได้ไขมันมากกว่ากล้าม ถ้าอยากได้กล้ามเป็นหลัก แนะนำ +${range} kcal${heavy}`;
  } else if (surplus < recommended[0] - 1) {
    level = "too_low";
    title = "น้อยไป ผลจะช้า";
    detail = `เพิ่มได้แค่ ${kgPerWeek.toFixed(2)} กก./สัปดาห์ ทำได้ไม่ผิด แต่ความคลาดเคลื่อนของการนับแคลอาจกลบส่วนที่เกินไปหมด แนะนำ +${range} kcal`;
  } else {
    level = "good";
    title = "กำลังดี";
    detail = `เพิ่ม ${kgPerWeek.toFixed(2)} กก./สัปดาห์ (${pctPerWeek.toFixed(2)}% ของน้ำหนักตัว) ได้กล้ามมากกว่าไขมัน ต้องเล่นเวทและกินโปรตีนให้ถึงเป้า${heavy}`;
  }
  return { level, surplus, recommended, fatMax, kgPerWeek, pctPerWeek, title, detail };
}

export function checkDeficit(p: Profile, deficit: number): DeficitCheck {
  const { bmi, tdee: tdeeBase, tdeeTotal, floor } = bodyNumbers(p);
  // ฐานที่ใช้ตัดแคล: โหมดกินชดเชย = ไม่รวมออกกำลังกาย, โหมดเท่ากันทุกวัน = รวมออกกำลังกายเฉลี่ย
  const daily = !!(p.lifestyle && p.exercise && p.targetMode !== "average");
  const tdee = daily ? tdeeBase : tdeeTotal;
  const safeMax = muscleSafeMaxDeficit(p.weightKg, bmi).kcal;
  const floorMax = Math.max(0, tdee - (daily ? (p.sex === "male" ? 1500 : 1200) : floor));
  const recomp = p.goal === "recomp";
  const auto = recompDeficit(p.weightKg, bmi, tdeeTotal).kcal;
  // ช่วงแนะนำ: ลดน้ำหนัก = ครึ่งหนึ่งถึงเต็มขีดไม่เสียกล้าม, ลดไขมันสร้างกล้าม = รอบๆ ค่าที่คำนวณอัตโนมัติ
  const rec: [number, number] = recomp
    ? [auto * 0.6, Math.min(auto * 1.15, safeMax)]
    : [safeMax * 0.5, safeMax];
  const recommended: [number, number] = [Math.min(rec[0], floorMax), Math.min(rec[1], floorMax)];
  // ขาดจริงเฉลี่ย: คิดแบบเดียวกับแผน (วันพักไม่ต่ำกว่า BMR, วันออกกำลังกายขาดครบ)
  const sim = calcPlan(recomp ? { ...p, recompDeficitKcal: deficit } : { ...p, deficitKcal: deficit });
  const avg = daily ? sim.effectiveDeficit : deficit;
  const restTarget = sim.target;
  const restDeficit = daily ? tdeeBase - sim.target : deficit;
  const kgPerWeek = (avg * 7) / KCAL_PER_KG;
  const pctPerWeek = (kgPerWeek / p.weightKg) * 100;
  const r = (n: number) => Math.round(n).toLocaleString();
  const range = `${r(recommended[0])}–${r(recommended[1])}`;

  let level: DeficitLevel;
  let title: string;
  let detail: string;
  if (deficit > floorMax + 1) {
    level = "below_floor";
    title = "ตัดเยอะเกินไป";
    detail = `เป้าแคลจะเหลือ ${r(tdee - deficit)} kcal ต่ำกว่าขั้นต่ำที่ปลอดภัย (${r(floor)}) แอปจะปรับขึ้นให้อัตโนมัติ แนะนำตัด ${range} kcal`;
  } else if (avg > safeMax + 1) {
    level = "too_high";
    title = "เยอะไป เสี่ยงเสียกล้ามเนื้อ";
    detail = `ลด ${kgPerWeek.toFixed(2)} กก./สัปดาห์ (${pctPerWeek.toFixed(2)}% ของน้ำหนักตัว) เกินขีด ${r(safeMax)} kcal ที่ไม่เสียกล้าม ร่างกายจะดึงกล้ามมาใช้ แรงตก และกลับมาอ้วนง่าย แนะนำ ${range} kcal`;
  } else if (avg > recommended[1] + 1) {
    level = "high";
    title = recomp ? "ค่อนข้างเยอะสำหรับการสร้างกล้าม" : "ค่อนข้างเยอะ";
    detail = recomp
      ? `ยังไม่เสียกล้าม แต่ขาดมากขนาดนี้จะสร้างกล้ามได้น้อย เหมาะกับเป้า "ลดน้ำหนัก" มากกว่า ถ้าอยากได้กล้ามด้วย แนะนำ ${range} kcal`
      : `ยังอยู่ในขีดที่ไม่เสียกล้าม แต่จะหิวและเหนื่อยง่าย ต้องกินโปรตีนให้ถึงและเล่นเวทสม่ำเสมอ`;
  } else if (avg < recommended[0] - 1) {
    level = "too_low";
    title = "น้อยไป ผลจะช้า";
    detail = `ลดได้แค่ ${kgPerWeek.toFixed(2)} กก./สัปดาห์ ทำได้ไม่ผิด แต่ความคลาดเคลื่อนของการนับแคลอาจกินส่วนที่ขาดไปหมด แนะนำ ${range} kcal`;
  } else {
    level = "good";
    title = "กำลังดี";
    detail = recomp
      ? `ลด ${kgPerWeek.toFixed(2)} กก./สัปดาห์ (${pctPerWeek.toFixed(2)}% ของน้ำหนักตัว) ไขมันลดได้และยังมีพลังงานพอสร้างกล้าม`
      : `ลด ${kgPerWeek.toFixed(2)} กก./สัปดาห์ (${pctPerWeek.toFixed(2)}% ของน้ำหนักตัว) อยู่ในช่วงที่ลดได้ดีโดยไม่เสียกล้าม`;
  }
  return { level, deficit, recommended, safeMax, floorMax, kgPerWeek, pctPerWeek, title, detail, daily, avg, restTarget, restDeficit };
}

// เกณฑ์ BMI สำหรับคนเอเชีย (WHO Asia-Pacific)
function bmiLabel(bmi: number) {
  if (bmi < 18.5) return "น้ำหนักน้อย";
  if (bmi < 23) return "ปกติ";
  if (bmi < 25) return "น้ำหนักเกิน";
  if (bmi < 30) return "อ้วนระดับ 1";
  return "อ้วนระดับ 2";
}

export function calcPlan(p: Profile): Plan {
  const warnings: string[] = [];
  const h = p.heightCm / 100;
  const bmi = p.weightKg / (h * h);

  // TDEE พื้นฐาน = BMR × กิจกรรมประจำวัน
  // ถ้าตั้งแผนออกกำลังกาย: แคลที่เผาแต่ละวันจะถูกบวกกลับในวันนั้นตาม % ที่กินชดเชย
  const { bmr, tdee: tdeeBase, exerciseDaily, tdeeTotal } = bodyNumbers(p);
  const separate = !!(p.lifestyle && p.exercise);
  // daily: เป้าพื้นฐาน = ใช้ไปวันนั้น (ไม่รวมออกกำลังกาย) − ส่วนที่ขาด แล้วบวกที่เผาจริงคืน 100%
  const eatbackMode = separate && p.targetMode !== "average";
  const tdee = eatbackMode ? tdeeBase : tdeeTotal;
  const eatBackPct = eatbackMode ? (p.targetMode === "eatback" ? (p.eatBackPct ?? 50) : 100) : separate ? 0 : 100;

  let adjust = 0;
  if (p.goal === "lose") adjust = -(p.deficitKcal ?? DEFAULT_DEFICIT);
  if (p.goal === "gain") adjust = p.surplusKcal ?? (p.rateKgPerWeek * KCAL_PER_KG) / 7;
  // เพิ่มกล้าม: ส่วนเกินไม่ควรเกิน ~500 kcal ไม่อย่างนั้นเพิ่มไขมันมากกว่ากล้าม
  if (p.goal === "gain" && p.surplusKcal === undefined) adjust = Math.min(adjust, 500);
  if (p.goal === "recomp") adjust = -(p.recompDeficitKcal ?? recompDeficit(p.weightKg, bmi, tdeeTotal).kcal);

  let target = tdee + adjust;

  // ขั้นต่ำที่ปลอดภัย: ไม่ต่ำกว่า BMR และไม่ต่ำกว่า 1,200 (หญิง) / 1,500 (ชาย)
  // โหมด daily: วันที่ไม่ได้ออกกำลังกายก็ไม่ต่ำกว่า BMR (ส่วนวันที่เล่น ดู dayTarget)
  const sexMin = p.sex === "male" ? 1500 : 1200;
  const floor = Math.max(bmr, sexMin);
  const deficit = Math.max(0, -adjust); // ส่วนที่ต้องการขาดต่อวัน (เช่น 700)
  const dayAdjust = adjust; // ลด = ติดลบ, เพิ่ม = บวก
  let floorApplied = false;
  if (target < floor) {
    target = floor;
    floorApplied = true;
    warnings.push(
      eatbackMode
        ? `วันที่ไม่ได้ออกกำลังกาย กินได้ไม่ต่ำกว่า BMR ${Math.round(floor).toLocaleString()} kcal จึงขาดแค่ ${Math.round(tdee - floor).toLocaleString()} kcal ส่วนวันที่ออกกำลังกายจะขาดครบ ${Math.round(deficit).toLocaleString()}`
        : `เป้าที่คำนวณได้ต่ำเกินไป จึงปรับเป็น ${Math.round(floor).toLocaleString()} kcal ซึ่งเป็นขั้นต่ำที่ปลอดภัย น้ำหนักจะลดช้ากว่าที่ตั้งไว้`,
    );
  }

  const targetRange: [number, number] | null =
    p.goal === "lose"
      ? [Math.max(floor, tdee - LOSE_DEFICIT_MAX), Math.max(floor, tdee - LOSE_DEFICIT_MIN)]
      : null;

  // โปรตีน 1.5–1.8 g ต่อน้ำหนักตัว 1 กก.
  // ช่วงลด/เพิ่มน้ำหนักหรือสร้างกล้าม ตั้งเป้าที่ 1.8 (รักษา/สร้างกล้ามเนื้อ) ส่วนเป้าอื่นใช้ 1.5
  // คิดจากน้ำหนักจริงเสมอ
  const proteinMin = 1.5 * p.weightKg;
  const proteinMax = 1.8 * p.weightKg;
  const protein = p.goal === "maintain" || p.goal === "health" ? proteinMin : proteinMax;
  const fat = macrosFor(target, protein, fatTarget(p, target)).fat; // ไขมันตามเป้าหมาย (คงที่ทุกวัน)
  const carbs = Math.max(0, (target - protein * 4 - fat * 9) / 4);

  // ขาดจริงโดยเฉลี่ย = ขาดจากอาหาร + แคลออกกำลังกายส่วนที่ไม่ได้กินชดเชย
  // โหมด daily: วันที่เล่น ขาดครบตามต้องการ, วันพักขาดน้อยลงถ้าชนขั้นต่ำ BMR
  const trainDays = separate && p.exercise ? Math.min(7, p.exercise.weightDays + p.exercise.cardioDays) : 0;
  const effectiveDeficit = eatbackMode
    ? p.targetMode === "eatback"
      ? tdeeBase - target + exerciseDaily * (1 - eatBackPct / 100)
      : // วันที่เล่น: ต่างจากที่ใช้ไปตามเป้าพอดี, วันพัก: ตามเป้าที่ (อาจ) ชนขั้นต่ำ
        (trainDays * -dayAdjust + (7 - trainDays) * (tdeeBase - target)) / 7
    : tdee - target;

  let weeksToTarget: number | null = null;
  if (p.targetWeightKg && (p.goal === "lose" || p.goal === "recomp" || p.goal === "gain")) {
    const diff = p.targetWeightKg - p.weightKg;
    const losing = p.goal !== "gain";
    const wrongWay = (losing && diff >= 0) || (!losing && diff <= 0);
    if (wrongWay) {
      warnings.push(
        losing
          ? "น้ำหนักเป้าหมายต้องน้อยกว่าน้ำหนักปัจจุบัน"
          : "น้ำหนักเป้าหมายต้องมากกว่าน้ำหนักปัจจุบัน",
      );
    } else {
      const realRate = (Math.abs(effectiveDeficit) * 7) / KCAL_PER_KG;
      if (realRate > 0) weeksToTarget = Math.abs(diff) / realRate;
    }
  }

  let muscleSafe: Plan["muscleSafe"] = null;
  const deficitNow = effectiveDeficit;
  if (deficitNow > 10) {
    const safe = muscleSafeMaxDeficit(p.weightKg, bmi);
    const deficitPctPerWeek = (deficitNow * 7) / KCAL_PER_KG / p.weightKg;
    muscleSafe = { maxDeficit: safe.kcal, pctPerWeek: safe.pctPerWeek, deficitPctPerWeek, ok: deficitNow <= safe.kcal + 1 };
  }

  if (p.age < 18) warnings.push("สูตรนี้ออกแบบสำหรับผู้ใหญ่ ถ้าอายุต่ำกว่า 18 ปี ควรปรึกษาแพทย์หรือนักโภชนาการก่อนคุมอาหาร");
  if (p.goal === "recomp")
    warnings.push("ต้องเล่นเวทหรือฝึกแรงต้านอย่างน้อย 2–4 วัน/สัปดาห์ ร่างกายถึงจะสร้างกล้ามเนื้อได้ ให้วัดรอบเอวหรือถ่ายรูปเทียบด้วย เพราะน้ำหนักอาจลดช้า");
  if (p.goal === "lose" && bmi < 18.5) warnings.push("BMI ต่ำกว่าเกณฑ์อยู่แล้ว ไม่แนะนำให้ลดน้ำหนักเพิ่ม ลองเลือกเป้า 'คุมน้ำหนักเดิม' หรือ 'เพิ่มกล้ามเนื้อ'");
  if (p.goal === "lose" && p.targetWeightKg && p.targetWeightKg / (h * h) < 18.5)
    warnings.push("น้ำหนักเป้าหมายทำให้ BMI ต่ำกว่า 18.5 ซึ่งต่ำกว่าเกณฑ์สุขภาพ");

  return {
    bmi,
    bmiLabel: bmiLabel(bmi),
    bmr,
    tdee,
    tdeeBase,
    targetMode: eatbackMode ? "daily" : "average",
    exerciseDaily,
    tdeeTotal,
    eatBackPct,
    effectiveDeficit,
    deficit,
    dayAdjust,
    floor,
    target,
    targetRange,
    adjust: target - tdee,
    floorApplied,
    protein,
    proteinMin,
    proteinMax,
    fat,
    carbs,
    weeksToTarget,
    muscleSafe,
    warnings,
  };
}

export function isValidProfile(p: Partial<Profile>): p is Profile {
  return (
    !!p.goal && !!p.sex && !!(p.activity || p.lifestyle) &&
    typeof p.age === "number" && p.age >= 10 && p.age <= 100 &&
    typeof p.heightCm === "number" && p.heightCm >= 100 && p.heightCm <= 230 &&
    typeof p.weightKg === "number" && p.weightKg >= 25 && p.weightKg <= 300
  );
}
