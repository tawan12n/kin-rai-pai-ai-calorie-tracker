"use client";

import { ACTIVITY_DEFS, INTENSITIES, planBurn, type ExercisePlan } from "@/lib/exercise";

const fmt = (n: number) => Math.round(n).toLocaleString();
const DAYS = [0, 1, 2, 3, 4, 5, 6, 7];
const MINUTES = [20, 30, 45, 60, 90];

// เลือกว่าเล่นเวท/คาร์ดิโอกี่วันต่อสัปดาห์ ครั้งละกี่นาที
export default function ExerciseDays({
  plan,
  bmr,
  onChange,
  compact = false,
}: {
  plan: ExercisePlan;
  bmr: number | null;
  onChange: (p: ExercisePlan) => void;
  compact?: boolean;
}) {
  const set = (patch: Partial<ExercisePlan>) => onChange({ ...plan, ...patch });
  const burn = bmr ? planBurn(bmr, plan) : null;

  const row = (kind: "weight" | "cardio") => {
    const daysKey = kind === "weight" ? "weightDays" : "cardioDays";
    const minKey = kind === "weight" ? "weightMinutes" : "cardioMinutes";
    const actKey = kind === "weight" ? "weightActivity" : "cardioActivity";
    const session = kind === "weight" ? burn?.weightSession : burn?.cardioSession;
    return (
      <div className="ex-row">
        <div className="ex-title">
          <strong>{kind === "weight" ? "🏋️ เวทเทรนนิ่ง" : "🏃 คาร์ดิโอ"}</strong>
          {session !== undefined && plan[daysKey] > 0 && <span className="muted">≈ {fmt(session)} kcal/ครั้ง</span>}
        </div>
        <div className="day-chips" role="radiogroup" aria-label="วันต่อสัปดาห์">
          {DAYS.map((d) => (
            <button key={d} className={plan[daysKey] === d ? "dchip on" : "dchip"} onClick={() => set({ [daysKey]: d })}>
              {d}
            </button>
          ))}
          <span className="muted">วัน/สัปดาห์</span>
        </div>
        {plan[daysKey] > 0 && (
          <div className="ex-detail">
            <select value={plan[actKey]} onChange={(e) => set({ [actKey]: e.target.value })}>
              {ACTIVITY_DEFS.filter((a) => a.kind === (kind === "weight" ? "weights" : "cardio")).map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
            <select value={plan[minKey]} onChange={(e) => set({ [minKey]: Number(e.target.value) })}>
              {MINUTES.map((m) => (
                <option key={m} value={m}>{m} นาที</option>
              ))}
            </select>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={compact ? "exdays compact" : "exdays"}>
      {!compact && <p className="muted small-q">ออกกำลังกายกี่วันต่อสัปดาห์?</p>}
      {row("weight")}
      {row("cardio")}
      <div className="seg ex-int">
        {INTENSITIES.map((i) => (
          <button key={i.id} className={plan.intensity === i.id ? "on" : ""} onClick={() => set({ intensity: i.id })} title={i.desc}>
            {i.label}
          </button>
        ))}
      </div>
      {burn && burn.weekly > 0 && (
        <p className="ex-sum">
          เผาเพิ่ม ≈ <strong>{fmt(burn.weekly)} kcal/สัปดาห์</strong> (เฉลี่ย {fmt(burn.daily)}/วัน · ≈ ไขมัน{" "}
          {((burn.weekly * 4.345) / 7700).toFixed(1)} กก./เดือน)
        </p>
      )}
      {burn && burn.weekly === 0 && <p className="muted small">ไม่ได้ออกกำลังกาย ก็ใช้แอปได้ แต่ควรเล่นเวทอย่างน้อย 2 วัน/สัปดาห์ เพื่อรักษากล้าม</p>}
    </div>
  );
}
