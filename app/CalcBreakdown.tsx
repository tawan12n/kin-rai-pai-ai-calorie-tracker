"use client";

import { ACTIVITIES, GOALS, LIFESTYLES, activityFactor, calcPlan, dayTarget, type Profile } from "@/lib/profile";

const fmt = (n: number) => Math.round(n).toLocaleString();
const signed = (n: number) => (n >= 0 ? `+${fmt(n)}` : `−${fmt(Math.abs(n))}`);

// มวลกายไร้ไขมัน (LBM) โดยประมาณ: สูตร Boer
function lbmBoer(p: Profile) {
  return p.sex === "male"
    ? 0.407 * p.weightKg + 0.267 * p.heightCm - 19.2
    : 0.252 * p.weightKg + 0.473 * p.heightCm - 48.3;
}

type Props = {
  profile: Profile;
  goal: number; // เป้าที่ใช้อยู่ (อาจตั้งเองในหน้าตั้งค่า)
  eaten: number;
  burned: number; // แคลที่เผาจากการออกกำลังกาย/ก้าวเดินของวันนั้น
  eatBackPct: number;
  onClose: () => void;
};

export default function CalcBreakdown({ profile: p, goal, eaten, burned, eatBackPct, onClose }: Props) {
  const plan = calcPlan(p);
  const factor = activityFactor(p);
  const lifestyle = p.lifestyle
    ? LIFESTYLES.find((l) => l.id === p.lifestyle)?.label
    : ACTIVITIES.find((a) => a.id === p.activity)?.label;
  const lbm = lbmBoer(p);
  const bodyFat = Math.max(0, (1 - lbm / p.weightKg) * 100);
  const katch = 370 + 21.6 * lbm;
  const eatback = plan.targetMode === "daily";
  const allowance = eatback ? dayTarget(plan, burned) + (goal - Math.round(plan.target)) : goal;
  const remaining = allowance - eaten;
  const usedToday = plan.tdeeBase + burned;
  const atFloor = eatback && usedToday - plan.deficit < plan.floor;
  void eatBackPct;
  const manual = Math.round(plan.target) !== Math.round(goal);
  const goalLabel = GOALS.find((g) => g.id === p.goal)?.label;

  return (
    <section className="card calc">
      <div className="review-head">
        <h2>ที่มาของตัวเลข</h2>
        <button className="ghost goal-edit" onClick={onClose}>
          ปิด
        </button>
      </div>

      {/* 1. ร่างกาย */}
      <div className="calc-step">
        <div className="calc-no">1</div>
        <div className="calc-body">
          <div className="calc-title">องค์ประกอบร่างกาย</div>
          <div className="calc-row">
            <span>น้ำหนัก · ส่วนสูง · อายุ</span>
            <b>
              {p.weightKg} กก. · {p.heightCm} ซม. · {p.age} ปี
            </b>
          </div>
          <div className="calc-row">
            <span>BMI</span>
            <b>
              {plan.bmi.toFixed(1)} ({plan.bmiLabel})
            </b>
          </div>
          <div className="calc-row">
            <span>
              LBM มวลกายไร้ไขมัน <small>(สูตร Boer)</small>
            </span>
            <b>{lbm.toFixed(1)} กก.</b>
          </div>
          <div className="calc-row">
            <span>ไขมันในร่างกายโดยประมาณ</span>
            <b>
              ~{bodyFat.toFixed(0)}% ({(p.weightKg - lbm).toFixed(1)} กก.)
            </b>
          </div>
          <div className="calc-formula">
            {p.sex === "male" ? "0.407" : "0.252"} × {p.weightKg} + {p.sex === "male" ? "0.267" : "0.473"} × {p.heightCm} −{" "}
            {p.sex === "male" ? "19.2" : "48.3"} = {lbm.toFixed(1)} กก.
          </div>
        </div>
      </div>

      {/* 2. BMR */}
      <div className="calc-step">
        <div className="calc-no">2</div>
        <div className="calc-body">
          <div className="calc-title">
            BMR พลังงานตอนพัก <span className="calc-val">{fmt(plan.bmr)}</span>
          </div>
          <div className="calc-formula">
            Mifflin-St Jeor: 10 × {p.weightKg} + 6.25 × {p.heightCm} − 5 × {p.age} {p.sex === "male" ? "+ 5" : "− 161"} ={" "}
            <b>{fmt(plan.bmr)} kcal</b>
          </div>
          <div className="calc-note">
            เทียบสูตร Katch-McArdle (ใช้ LBM): 370 + 21.6 × {lbm.toFixed(1)} = {fmt(katch)} kcal
          </div>
        </div>
      </div>

      {/* 3. TDEE */}
      <div className="calc-step">
        <div className="calc-no">3</div>
        <div className="calc-body">
          <div className="calc-title">
            TDEE พลังงานที่ใช้ทั้งวัน <span className="calc-val">{fmt(plan.tdeeTotal)}</span>
          </div>
          <div className="calc-row">
            <span>
              BMR × {factor} <small>({lifestyle})</small>
            </span>
            <b>{fmt(plan.tdeeBase)}</b>
          </div>
          {plan.exerciseDaily > 0 && (
            <div className="calc-row">
              <span>+ แผนออกกำลังกาย เฉลี่ยต่อวัน</span>
              <b>+{fmt(plan.exerciseDaily)}</b>
            </div>
          )}
          {plan.exerciseDaily > 0 && (
            <div className="calc-note">
              {eatback
                ? "แผนนี้ใช้ดูภาพรวมเท่านั้น เป้าแต่ละวันคิดจากที่เผาจริงวันนั้น (ขั้นที่ 5)"
                : "โหมดเท่ากันทุกวัน: เฉลี่ยแคลออกกำลังกายทั้งสัปดาห์รวมไว้ในเป้าแล้ว กินเท่ากันทุกวัน ไม่ว่าวันนั้นจะเล่นหรือไม่"}
            </div>
          )}
        </div>
      </div>

      {/* 4. เป้า */}
      <div className="calc-step">
        <div className="calc-no">4</div>
        <div className="calc-body">
          <div className="calc-title">
            {eatback ? "เป้าวันที่ไม่ได้ออกกำลังกาย" : "เป้ากินต่อวัน"} <span className="calc-val">{fmt(goal)}</span>
          </div>
          <div className="calc-row">
            <span>{eatback ? "ใช้ไปทั้งวัน (ไม่รวมออกกำลังกาย)" : "TDEE รวมออกกำลังกายเฉลี่ย"}</span>
            <b>{fmt(plan.tdee)}</b>
          </div>
          <div className="calc-row">
            <span>{plan.adjust <= 0 ? `ขาดตามเป้า "${goalLabel}"` : `เกินตามเป้า "${goalLabel}"`}</span>
            <b>{signed(plan.target - plan.tdee)}</b>
          </div>
          {plan.floorApplied && (
            <div className="calc-note warnish">
              เป้าที่คำนวณได้ต่ำกว่าขั้นต่ำปลอดภัย จึงปรับขึ้นเป็น {fmt(plan.target)} kcal
            </div>
          )}
          {manual && <div className="calc-note warnish">ตอนนี้ใช้เป้าที่ตั้งเองในหน้าตั้งค่า ({fmt(goal)}) แทนค่าตามสูตร ({fmt(plan.target)})</div>}
          <div className="calc-note">
            {plan.effectiveDeficit < 0 ? "เกิน" : "ขาด"}เฉลี่ย {fmt(Math.abs(plan.effectiveDeficit))} kcal/วัน ≈{" "}
            {((Math.abs(plan.effectiveDeficit) * 7) / 7700).toFixed(2)} กก./สัปดาห์
            {!eatback && plan.exerciseDaily > 0 && " (ถ้าเล่นตามแผน)"}
          </div>
        </div>
      </div>

      {/* 5. วันนี้ */}
      <div className="calc-step last">
        <div className="calc-no">5</div>
        <div className="calc-body">
          <div className="calc-title">
            เหลือกินได้ <span className="calc-val accent-t">{fmt(remaining)}</span>
          </div>
          <div className="calc-row">
            <span>{eatback ? "เป้ากินพื้นฐาน" : "เป้ากินต่อวัน"}</span>
            <b>{fmt(goal)}</b>
          </div>
          {eatback && (
            <>
              <div className="calc-row">
                <span>ใช้ไปทั้งวัน ({fmt(plan.tdeeBase)} + ออกกำลังกาย/ก้าวเดิน {fmt(burned)})</span>
                <b>{fmt(usedToday)}</b>
              </div>
              {Math.round(plan.dayAdjust) !== 0 && (
                <div className="calc-row">
                  <span>{plan.dayAdjust > 0 ? "+ กินเกินตามเป้า" : "− ขาด"}</span>
                  <b>{signed(plan.dayAdjust)}</b>
                </div>
              )}
              <div className="calc-row">
                <span>= กินได้วันนี้ {atFloor && <small>(ไม่ต่ำกว่า BMR {fmt(plan.floor)})</small>}</span>
                <b>{fmt(allowance)}</b>
              </div>
              {atFloor && (
                <div className="calc-note">
                  ใช้ไป − {fmt(plan.deficit)} = {fmt(usedToday - plan.deficit)} ต่ำกว่า BMR จึงกินได้ {fmt(plan.floor)} (วันนี้ขาด{" "}
                  {fmt(usedToday - plan.floor)})
                </div>
              )}
            </>
          )}
          <div className="calc-row">
            <span>− กินไปแล้ว</span>
            <b>−{fmt(eaten)}</b>
          </div>
          <div className="calc-row total">
            <span>= เหลือ</span>
            <b>{fmt(remaining)} kcal</b>
          </div>
          {!eatback && burned > 0 && (
            <div className="calc-note">วันนี้เผาไป {fmt(burned)} kcal จากการออกกำลังกาย/ก้าวเดิน ซึ่งคิดรวมในเป้าแล้ว จึงไม่บวกเพิ่ม</div>
          )}
        </div>
      </div>
    </section>
  );
}
