// วิเคราะห์ข้อมูลย้อนหลัง: แคลที่ขาดรายสัปดาห์ แนวโน้มน้ำหนัก และคำแนะนำ
import { calcPlan, dayTarget, muscleSafeMaxDeficit, type Profile } from "./profile";
import { localDate } from "./storage";
import { sumTotals, type GoalEntry, type Meal } from "./types";
import type { Workout } from "./exercise";

const KCAL_PER_KG = 7700;
const DAY = 86400000;

const toTime = (date: string) => new Date(date + "T12:00:00").getTime();
const addDays = (date: string, n: number) => localDate(new Date(toTime(date) + n * DAY));

// วันจันทร์ของสัปดาห์นั้น
function weekStart(date: string) {
  const d = new Date(date + "T12:00:00");
  const dow = (d.getDay() + 6) % 7; // จันทร์ = 0
  return addDays(date, -dow);
}

// เป้า kcal ที่ใช้อยู่ ณ วันนั้น
export function targetOn(goals: GoalEntry[], date: string) {
  let found = goals[0];
  for (const g of goals) if (localDate(new Date(g.createdAt)) <= date) found = g;
  return found?.targetKcal ?? 2000;
}

export type DayStat = {
  date: string;
  intake: number;
  protein: number;
  burned: number; // แคลจากการออกกำลังกายวันนั้น
  tdee: number; // TDEE วันนั้น (รวมแคลออกกำลังกายที่บันทึก ถ้าใช้แผนแบบแยก)
  target: number; // เป้ากินวันนั้น (รวมส่วนที่กินชดเชย)
  proteinMin: number;
};

/**
 * สรุปรายวัน: O(n) เมื่อ n = จำนวนมื้อ + การออกกำลังกาย + เป้าที่เคยตั้ง
 * - รวมยอดแต่ละวันในรอบเดียว
 * - ไล่วันกับเป้าไปพร้อมกันด้วยตัวชี้ (ทั้งคู่เรียงตามเวลา) ไม่ค้นเป้าใหม่ทุกวัน
 * - calcPlan คำนวณครั้งเดียวต่อเป้าหนึ่งชุด
 */
export function dailyStats(meals: Meal[], goals: GoalEntry[], workouts: Workout[] = []): DayStat[] {
  const byDate = new Map<string, { kcal: number; protein: number }>();
  for (const m of meals) {
    const t = sumTotals(m.items);
    const d = byDate.get(m.date);
    if (d) {
      d.kcal += t.kcal;
      d.protein += t.protein;
    } else byDate.set(m.date, { kcal: t.kcal, protein: t.protein });
  }
  const burnBy = new Map<string, number>();
  for (const w of workouts) burnBy.set(w.date, (burnBy.get(w.date) ?? 0) + w.kcal);

  const goalDates = goals.map((g) => localDate(new Date(g.createdAt)));
  // ก่อนตั้งเป้าครั้งแรก ใช้เป้า/ข้อมูลร่างกายชุดแรกที่มี
  let target = goals[0]?.targetKcal ?? 2000;
  let profile = goals.find((g) => g.profile)?.profile ?? null;
  let plan = profile ? calcPlan(profile) : null;
  let gi = 0;

  const out: DayStat[] = [];
  // ข้อมูลเรียงวันมาอยู่แล้ว การ sort รายการที่เรียงแล้วจึงผ่านรอบเดียว
  for (const [date, t] of [...byDate].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    for (; gi < goals.length && goalDates[gi] <= date; gi++) {
      target = goals[gi].targetKcal;
      const p = goals[gi].profile;
      if (p && p !== profile) {
        profile = p;
        plan = calcPlan(p);
      }
    }
    // แผนแบบแยก (lifestyle + exercise): TDEE พื้นฐาน + ที่เผาจริงวันนั้น
    // แผนรุ่นเก่า (activity factor): การออกกำลังกายรวมอยู่ในตัวคูณแล้ว ไม่บวกซ้ำ
    const separate = !!(profile?.lifestyle && profile.exercise);
    const burned = burnBy.get(date) ?? 0;
    out.push({
      date,
      intake: t.kcal,
      protein: t.protein,
      burned,
      // พลังงานที่ใช้จริงวันนั้น = กิจกรรมประจำวัน + ที่เผาจริงจากการออกกำลังกาย
      tdee: separate && plan ? plan.tdeeBase + burned : (plan?.tdee ?? target),
      target: separate && plan ? dayTarget(plan, burned) + (target - Math.round(plan.target)) : target,
      proteinMin: plan?.proteinMin ?? 0,
    });
  }
  return out;
}

export type WeekStat = {
  start: string;
  daysLogged: number;
  intake: number; // รวม kcal ที่กินในวันที่บันทึก
  avgIntake: number;
  deficit: number; // รวม (TDEE − ที่กิน) ของวันที่บันทึก; บวก = ขาด, ลบ = เกิน
  planned: number; // รวมส่วนที่ควรขาดตามแผน ของวันที่บันทึก
  fatKg: number; // deficit / 7700
  proteinDays: number; // วันที่โปรตีนถึงขั้นต่ำ
  current: boolean;
};

export function weeklyStats(days: DayStat[], weeks = 8, today = localDate()): WeekStat[] {
  const thisWeek = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(thisWeek, (i - weeks + 1) * 7);
    const end = addDays(start, 6);
    const ds = days.filter((d) => d.date >= start && d.date <= end);
    const intake = ds.reduce((s, d) => s + d.intake, 0);
    const deficit = ds.reduce((s, d) => s + (d.tdee - d.intake), 0);
    return {
      start,
      daysLogged: ds.length,
      intake,
      avgIntake: ds.length ? intake / ds.length : 0,
      deficit,
      planned: ds.reduce((s, d) => s + (d.tdee - d.target), 0),
      fatKg: deficit / KCAL_PER_KG,
      proteinDays: ds.filter((d) => d.proteinMin > 0 && d.protein >= d.proteinMin).length,
      current: start === thisWeek,
    };
  });
}

// ---------- น้ำหนัก ----------

export type WeighIn = { date: string; kg: number };

export function weighIns(goals: GoalEntry[]): WeighIn[] {
  const byDate = new Map<string, number>();
  for (const g of goals) if (g.profile) byDate.set(localDate(new Date(g.createdAt)), g.profile.weightKg);
  return [...byDate].map(([date, kg]) => ({ date, kg })).sort((a, b) => a.date.localeCompare(b.date));
}

// ความชันแบบ least squares (กก./สัปดาห์)
function slopePerWeek(points: WeighIn[]) {
  const t0 = toTime(points[0].date);
  const xs = points.map((p) => (toTime(p.date) - t0) / DAY);
  const ys = points.map((p) => p.kg);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? 0 : (num / den) * 7;
}

export type Verdict = "too_fast" | "fast" | "on_track" | "slow" | "wrong_way" | "not_enough";

export type Trend = {
  verdict: Verdict;
  spanDays: number;
  weighCount: number;
  actualRate: number | null; // กก./สัปดาห์ (ลบ = ลด)
  plannedRate: number; // ตามแผน (ลบ = ลด)
  intakeRate: number | null; // ที่ควรเป็นจากแคลที่บันทึกจริง
  safeMaxLoss: number; // ลดได้สูงสุดต่อสัปดาห์โดยไม่เสียกล้าม (กก.)
  observedTdee: number | null; // TDEE จริงที่คำนวณย้อนจากน้ำหนัก+อาหาร
  formulaTdee: number;
  logCoverage: number; // สัดส่วนวันที่บันทึกในช่วงที่ดู
  earlyPhase: boolean; // 3 สัปดาห์แรก น้ำหนักน้ำลดเร็วเป็นปกติ
};

export function weightTrend(goals: GoalEntry[], days: DayStat[], profile: Profile, today = localDate()): Trend {
  const plan = calcPlan(profile);
  const bmi = profile.weightKg / (profile.heightCm / 100) ** 2;
  const safe = muscleSafeMaxDeficit(profile.weightKg, bmi);
  const safeMaxLoss = (safe.kcal * 7) / KCAL_PER_KG;
  // ลด: ใช้การขาดจริงเฉลี่ย (รวมออกกำลังกายที่ไม่ได้กินชดเชย)
  const plannedRate = plan.adjust > 0 ? (plan.adjust * 7) / KCAL_PER_KG : (-plan.effectiveDeficit * 7) / KCAL_PER_KG;

  // ใช้น้ำหนัก 6 สัปดาห์ล่าสุด
  const from = addDays(today, -42);
  const all = weighIns(goals);
  const pts = all.filter((p) => p.date >= from);
  const points = pts.length >= 2 ? pts : all.slice(-2);
  const spanDays = points.length >= 2 ? (toTime(points.at(-1)!.date) - toTime(points[0].date)) / DAY : 0;

  const base = {
    spanDays,
    weighCount: points.length,
    plannedRate,
    safeMaxLoss,
    formulaTdee: plan.tdeeTotal,
    earlyPhase: all.length > 0 && (toTime(today) - toTime(all[0].date)) / DAY < 21,
  };

  const daysIn = points.length ? days.filter((d) => d.date >= points[0].date && d.date <= today) : [];
  const coverage = spanDays > 0 ? Math.min(1, daysIn.length / (spanDays + 1)) : 0;
  const avgIntake = daysIn.length ? daysIn.reduce((s, d) => s + d.intake, 0) / daysIn.length : null;
  const avgDeficit = daysIn.length ? daysIn.reduce((s, d) => s + (d.tdee - d.intake), 0) / daysIn.length : null;
  const intakeRate = avgDeficit !== null ? (-avgDeficit * 7) / KCAL_PER_KG : null;

  if (points.length < 2 || spanDays < 7) {
    return { ...base, verdict: "not_enough", actualRate: null, intakeRate, observedTdee: null, logCoverage: coverage };
  }

  const actualRate = slopePerWeek(points);
  // TDEE จริง = กินเฉลี่ย + พลังงานจากน้ำหนักที่ลดต่อวัน (ใช้ได้เมื่อบันทึกอาหารครบพอ)
  const observedTdee =
    avgIntake !== null && coverage >= 0.6 ? avgIntake - (actualRate / 7) * KCAL_PER_KG : null;

  let verdict: Verdict = "on_track";
  const losing = plannedRate < 0;
  const gaining = plannedRate > 0;
  if (losing) {
    const loss = -actualRate;
    const want = -plannedRate;
    if (loss < -0.1) verdict = "wrong_way";
    else if (loss > safeMaxLoss) verdict = "too_fast";
    else if (loss > want * 1.5) verdict = "fast";
    else if (loss < want * 0.5) verdict = "slow";
  } else if (gaining) {
    if (actualRate < -0.1) verdict = "wrong_way";
    else if (actualRate > plannedRate * 1.5) verdict = "fast";
    else if (actualRate < plannedRate * 0.5) verdict = "slow";
  } else if (Math.abs(actualRate) > 0.25) {
    verdict = actualRate < 0 ? "fast" : "slow";
  }

  return { ...base, verdict, actualRate, intakeRate, observedTdee, logCoverage: coverage };
}

// ---------- คำแนะนำ ----------

export type Tip = { level: "good" | "info" | "warn"; title: string; detail: string };

export function adviceFor(profile: Profile, trend: Trend, weeks: WeekStat[], days: DayStat[]): Tip[] {
  const tips: Tip[] = [];
  const plan = calcPlan(profile);
  const recent = weeks.slice(-2);
  const logged = recent.reduce((s, w) => s + w.daysLogged, 0);
  const possible = recent.reduce((s, w) => s + (w.current ? (new Date().getDay() + 6) % 7 + 1 : 7), 0);
  const last14 = days.slice(-14);
  const avgIntake = last14.length ? last14.reduce((s, d) => s + d.intake, 0) / last14.length : 0;
  const proteinHit = last14.length ? last14.filter((d) => d.protein >= d.proteinMin).length / last14.length : 0;
  const avgProtein = last14.length ? last14.reduce((s, d) => s + d.protein, 0) / last14.length : 0;
  const losing = plan.adjust < 0;
  const gaining = plan.adjust > 0;
  // เป้าเฉลี่ยของวันที่บันทึก (รวมส่วนที่กินเพิ่มได้จากการออกกำลังกาย) ไม่ใช่เป้าวันพัก
  const avgTarget = last14.length ? last14.reduce((s, d) => s + d.target, 0) / last14.length : plan.target;

  if (days.length === 0) {
    tips.push({ level: "info", title: "เริ่มบันทึกอาหาร", detail: "ยังไม่มีข้อมูลอาหาร บันทึกทุกมื้อสัก 1–2 สัปดาห์ แอปจะวิเคราะห์ได้แม่นขึ้นมาก" });
    return tips;
  }

  if (logged / possible < 0.7) {
    tips.push({
      level: "warn",
      title: "บันทึกให้ครบขึ้น",
      detail: `2 สัปดาห์ล่าสุดบันทึก ${logged}/${possible} วัน วันที่ไม่บันทึกมักเป็นวันที่กินเยอะ ทำให้ตัวเลขดูดีเกินจริง ลองบันทึกให้ได้อย่างน้อย 5–6 วัน/สัปดาห์`,
    });
  }

  // น้ำหนักเทียบแผน
  const r = (n: number) => Math.round(n);
  if (trend.verdict === "not_enough") {
    tips.push({
      level: "info",
      title: "ชั่งน้ำหนักต่อเนื่อง",
      detail: "ต้องมีน้ำหนักอย่างน้อย 2 ครั้ง ห่างกัน 7 วันขึ้นไป ถึงจะบอกได้ว่าเร็วหรือช้า แนะนำชั่งตอนเช้าหลังเข้าห้องน้ำ สัปดาห์ละ 2–3 ครั้ง",
    });
  } else if (trend.verdict === "too_fast") {
    const add = (((-trend.actualRate! - trend.safeMaxLoss) * KCAL_PER_KG) / 7);
    tips.push({
      level: trend.earlyPhase ? "info" : "warn",
      title: trend.earlyPhase ? "ลดเร็ว แต่ยังอยู่ช่วงเสียน้ำ" : "ลดเร็วเกินไป เสี่ยงเสียกล้าม",
      detail: trend.earlyPhase
        ? "2–3 สัปดาห์แรกน้ำหนักลดเร็วเพราะร่างกายเสียน้ำและไกลโคเจน เป็นเรื่องปกติ ดูต่ออีก 1–2 สัปดาห์ก่อนปรับ"
        : `ลดสัปดาห์ละ ${(-trend.actualRate!).toFixed(2)} กก. เกินขีดที่ปลอดภัย ${trend.safeMaxLoss.toFixed(2)} กก. ลองกินเพิ่มวันละประมาณ ${r(Math.max(150, add))} kcal (เน้นคาร์บรอบออกกำลังกาย) และดูว่ายังยกน้ำหนักได้เท่าเดิมไหม`,
    });
  } else if (gaining && trend.verdict === "fast") {
    tips.push({
      level: "info",
      title: "น้ำหนักขึ้นเร็วกว่าแผน",
      detail: `ขึ้นสัปดาห์ละ ${trend.actualRate!.toFixed(2)} กก. (แผน ${trend.plannedRate.toFixed(2)}) ส่วนที่เร็วเกินมักเป็นไขมัน ถ้าเป็นแบบนี้ต่ออีก 2 สัปดาห์ ลองลดเป้าวันละ 100–200 kcal`,
    });
  } else if (gaining && (trend.verdict === "slow" || trend.verdict === "wrong_way")) {
    const under = avgTarget - avgIntake;
    tips.push(
      under > 150
        ? {
            level: "warn",
            title: "น้ำหนักขึ้นช้า เพราะกินไม่ถึงเป้า",
            detail: `2 สัปดาห์ล่าสุดกินเฉลี่ย ${r(avgIntake).toLocaleString()} kcal/วัน ต่ำกว่าเป้า ${r(under)} kcal ลองเพิ่มมื้อว่างที่แคลสูงแต่กินง่าย เช่น นม กล้วย ถั่ว ให้ถึงเป้าก่อน`,
          }
        : {
            level: "info",
            title: "น้ำหนักขึ้นช้ากว่าแผน",
            detail: "กินได้ตามเป้าแล้วแต่น้ำหนักยังไม่ค่อยขึ้น ร่างกายอาจใช้พลังงานมากกว่าสูตร ถ้าอีก 2 สัปดาห์ยังช้า ให้เพิ่มเป้าวันละ 100–150 kcal",
          },
    );
  } else if (trend.verdict === "fast") {
    tips.push({
      level: "info",
      title: "เร็วกว่าแผน แต่ยังปลอดภัย",
      detail: trend.earlyPhase
        ? "ช่วงแรกน้ำหนักน้ำลดเร็วเป็นปกติ ทำตามแผนเดิมต่อได้"
        : "ถ้ารู้สึกเหนื่อย หิวมาก หรือแรงตก ให้กินเพิ่มวันละ 100–200 kcal ถ้ารู้สึกปกติก็ทำต่อได้",
    });
  } else if (trend.verdict === "slow" || trend.verdict === "wrong_way") {
    const overTarget = avgIntake - avgTarget;
    if (overTarget > 150) {
      tips.push({
        level: "warn",
        title: losing ? "น้ำหนักลดช้า เพราะกินเกินเป้า" : "ช้ากว่าแผน",
        detail: `2 สัปดาห์ล่าสุดกินเฉลี่ย ${r(avgIntake).toLocaleString()} kcal/วัน เกินเป้า ${r(overTarget)} kcal แผนเดิมยังใช้ได้ ลองคุมให้ใกล้เป้าเฉลี่ย ${r(avgTarget).toLocaleString()} kcal ก่อนลดเป้าลง`,
      });
    } else if (trend.observedTdee && trend.observedTdee < trend.formulaTdee - 150) {
      tips.push({
        level: "warn",
        title: "ร่างกายใช้พลังงานน้อยกว่าสูตร",
        detail: `จากอาหารที่บันทึกกับน้ำหนักจริง TDEE ของคุณน่าจะอยู่ราว ${r(trend.observedTdee).toLocaleString()} kcal (สูตรประมาณ ${r(trend.formulaTdee).toLocaleString()}) ลองลดเป้าลง 100–200 kcal หรือเดินเพิ่มวันละ 3,000–4,000 ก้าว แทนการลดอาหารอย่างเดียว`,
      });
    } else {
      tips.push({
        level: "info",
        title: "ช้ากว่าแผนเล็กน้อย",
        detail:
          "อาจเป็นน้ำหนักน้ำแกว่ง (เกลือ ประจำเดือน กล้ามที่เพิ่ม) หรือกะปริมาณอาหารต่ำไป ลองชั่งอาหารจริงสัก 1 สัปดาห์ แล้ววัดรอบเอวประกอบ ถ้าอีก 2 สัปดาห์ยังช้า ค่อยลดเป้า 100–150 kcal",
      });
    }
  } else {
    tips.push({ level: "good", title: "เป็นไปตามแผน 👍", detail: "น้ำหนักเปลี่ยนตามที่คาดไว้ ทำแบบเดิมต่อไป และอัปเดตน้ำหนักทุกสัปดาห์" });
  }

  // TDEE จริงต่างจากสูตรมาก (ใช้ปรับเป้าได้)
  if (trend.observedTdee && Math.abs(trend.observedTdee - trend.formulaTdee) > 250 && trend.verdict === "too_fast") {
    tips.push({
      level: "info",
      title: "TDEE จริงสูงกว่าสูตร",
      detail: `ข้อมูลบอกว่าร่างกายใช้พลังงานราว ${r(trend.observedTdee).toLocaleString()} kcal/วัน สูงกว่าสูตร จึงขาดมากกว่าที่ตั้งใจ`,
    });
  }

  // โปรตีน
  if (plan.proteinMin > 0 && last14.length >= 3) {
    if (proteinHit < 0.6) {
      tips.push({
        level: "warn",
        title: "โปรตีนยังไม่ถึง",
        detail: `เฉลี่ย ${r(avgProtein)}g/วัน (ควร ${r(plan.proteinMin)}–${r(plan.proteinMax)}g) ถึงเป้าแค่ ${Math.round(proteinHit * 100)}% ของวัน เพิ่มอกไก่ ไข่ ปลา เต้าหู้ หรือเวย์โปรตีนในทุกมื้อ มื้อละ 30–40g`,
      });
    } else {
      tips.push({ level: "good", title: "โปรตีนดี", detail: `ถึงเป้า ${Math.round(proteinHit * 100)}% ของวัน ช่วยรักษากล้ามเนื้อได้ดี` });
    }
  }

  if (profile.goal === "recomp") {
    tips.push({
      level: "info",
      title: "วัดผลมากกว่าตาชั่ง",
      detail: "เป้าลดไขมันสร้างกล้าม น้ำหนักอาจลดช้า ให้วัดรอบเอวทุก 2 สัปดาห์ และดูว่ายกน้ำหนักได้มากขึ้นไหม ถ้ารอบเอวลดแต่น้ำหนักนิ่ง ถือว่ามาถูกทาง",
    });
  }

  return tips;
}
