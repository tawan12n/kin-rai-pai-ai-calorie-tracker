"use client";

import { useState } from "react";
import { DEFAULT_EXERCISE } from "@/lib/exercise";
import ExerciseDays from "./ExerciseDays";
import ConfirmButton from "./ConfirmButton";
import {
  LIFESTYLES,
  bodyNumbers,
  DEFAULT_DEFICIT,
  GOALS,
  LOSE_DEFICITS,
  calcPlan,
  durationText,
  finishDate,
  isValidProfile,
  checkDeficit,
  checkSurplus,
  recompDeficit,
  type Profile,
} from "@/lib/profile";

const r = Math.round;
const fmt = (n: number) => r(n).toLocaleString();

type Props = {
  initial: Profile | null;
  onDone: (profile: Profile, targetKcal: number) => void;
  onCancel?: () => void;
};

const STEP_TITLES = ["ทำไมถึงอยากนับแคล?", "ข้อมูลร่างกาย", "กิจกรรมและการออกกำลังกาย", "ตั้งเป้า", "แผนของคุณ"];

const BLANK: Partial<Profile> = { reason: "", rateKgPerWeek: 0.25, deficitKcal: DEFAULT_DEFICIT, targetWeightKg: null };

export default function GoalWizard({ initial, onDone, onCancel }: Props) {
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Partial<Profile>>(initial ?? BLANK);
  // เริ่มใหม่: ล้างคำตอบทั้งหมด กลับไปขั้นแรก (เป้าที่บันทึกไว้ยังอยู่ จนกว่าจะกด "ใช้แผนนี้")
  function reset() {
    setP({ ...BLANK });
    setStep(0);
  }
  const set = (patch: Partial<Profile>) => setP((prev) => ({ ...prev, ...patch }));

  // ขั้น "ตั้งเป้า" (น้ำหนักที่ต้องการ + ระยะเวลา) สำหรับเป้าที่น้ำหนักต้องเปลี่ยน
  const needsRate = p.goal === "lose" || p.goal === "recomp" || p.goal === "gain";
  const bodyValid = isValidProfile({ ...p, lifestyle: p.lifestyle ?? "desk", goal: p.goal ?? "health" });

  function next() {
    let s = step + 1;
    if (s === 3 && !needsRate) s = 4;
    setStep(s);
  }
  function back() {
    let s = step - 1;
    if (s === 3 && !needsRate) s = 2;
    setStep(Math.max(0, s));
  }

  const canNext =
    (step === 0 && !!p.goal) || (step === 1 && bodyValid) || (step === 2 && !!p.lifestyle) || step === 3;

  const plan = isValidProfile(p) ? calcPlan(p) : null;
  const deficit = p.deficitKcal ?? DEFAULT_DEFICIT;
  const recomp = plan && p.weightKg ? recompDeficit(p.weightKg, plan.bmi, plan.tdeeTotal) : null;

  return (
    <section className="card wizard">
      <div className="wizard-top">
        <div className="steps">
          {STEP_TITLES.map((_, i) =>
            i === 3 && !needsRate ? null : <span key={i} className={i <= step ? "dot on" : "dot"} />,
          )}
        </div>
        <ConfirmButton
          className="ghost wizard-reset"
          label="↺ เริ่มใหม่"
          confirmLabel="ล้างทุกช่อง?"
          ariaLabel="ล้างคำตอบทั้งหมดแล้วเริ่มใหม่"
          onConfirm={reset}
        />
      </div>
      <h2>{STEP_TITLES[step]}</h2>

      {step === 0 && (
        <>
          <div className="options">
            {GOALS.map((g) => (
              <button key={g.id} className={p.goal === g.id ? "opt on" : "opt"} onClick={() => set({ goal: g.id })}>
                <strong>{g.label}</strong>
                <span>{g.desc}</span>
              </button>
            ))}
          </div>
          <label className="field">
            เล่าเพิ่มได้ (ไม่บังคับ) เช่น อยากใส่ชุดเดิมได้ หมอบอกไขมันสูง เตรียมวิ่งมาราธอน
            <textarea rows={2} value={p.reason ?? ""} onChange={(e) => set({ reason: e.target.value })} />
          </label>
        </>
      )}

      {step === 1 && (
        <>
          <div className="seg">
            <button className={p.sex === "male" ? "on" : ""} onClick={() => set({ sex: "male" })}>ชาย</button>
            <button className={p.sex === "female" ? "on" : ""} onClick={() => set({ sex: "female" })}>หญิง</button>
          </div>
          <p className="muted small">ใช้แค่ในสูตรคำนวณการเผาผลาญ ซึ่งแยกตามเพศโดยกำเนิด</p>
          <div className="grid3">
            <label className="field">
              อายุ (ปี)
              <input type="number" inputMode="numeric" value={p.age ?? ""} onChange={(e) => set({ age: Number(e.target.value) || undefined })} />
            </label>
            <label className="field">
              ส่วนสูง (ซม.)
              <input type="number" inputMode="decimal" value={p.heightCm ?? ""} onChange={(e) => set({ heightCm: Number(e.target.value) || undefined })} />
            </label>
            <label className="field">
              น้ำหนัก (กก.)
              <input type="number" inputMode="decimal" value={p.weightKg ?? ""} onChange={(e) => set({ weightKg: Number(e.target.value) || undefined })} />
            </label>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <p className="muted small-q">ชีวิตประจำวัน (ไม่นับการออกกำลังกาย)</p>
          <div className="options">
            {LIFESTYLES.map((a) => (
              <button
                key={a.id}
                className={p.lifestyle === a.id ? "opt on" : "opt"}
                onClick={() => set({ lifestyle: a.id, activity: undefined, exercise: p.exercise ?? DEFAULT_EXERCISE })}
              >
                <strong>{a.label}</strong>
                <span>{a.desc}</span>
              </button>
            ))}
          </div>
          {p.lifestyle && (
            <ExerciseDays
              plan={p.exercise ?? DEFAULT_EXERCISE}
              bmr={isValidProfile(p) ? bodyNumbers(p).bmr : null}
              onChange={(exercise) => set({ exercise })}
            />
          )}
        </>
      )}

      {step === 3 && needsRate && (
        <>
          {(p.goal === "lose" || p.goal === "recomp") && plan && recomp && isValidProfile(p) ? (
            <DeficitPicker
              profile={p}
              tdee={plan.tdee}
              value={p.goal === "lose" ? deficit : p.recompDeficitKcal ?? recomp.kcal}
              auto={p.goal === "recomp" ? recomp.kcal : null}
              isAuto={p.goal === "recomp" && p.recompDeficitKcal === undefined}
              presets={p.goal === "lose" ? LOSE_DEFICITS : []}
              onChange={(v) => (p.goal === "lose" ? set({ deficitKcal: v }) : set({ recompDeficitKcal: v }))}
            />
          ) : p.goal === "gain" && plan && isValidProfile(p) ? (
            <SurplusPicker
              profile={p}
              tdee={plan.tdee}
              value={p.surplusKcal ?? Math.min(500, r(((p.rateKgPerWeek ?? 0.25) * 7700) / 7 / 10) * 10)}
              onChange={(v) => set({ surplusKcal: v })}
            />
          ) : null}
          <label className="field target-field">
            <strong>น้ำหนักที่ต้องการ (กก.)</strong>
            <span className="muted small"> ตอนนี้ {p.weightKg} กก.</span>
            <input
              type="number"
              inputMode="decimal"
              placeholder={p.goal === "gain" ? `เช่น ${Math.round((p.weightKg ?? 60) + 5)}` : `เช่น ${Math.round((p.weightKg ?? 70) * 0.9)}`}
              value={p.targetWeightKg ?? ""}
              onChange={(e) => set({ targetWeightKg: Number(e.target.value) || null })}
            />
          </label>
          {plan && plan.weeksToTarget !== null && p.targetWeightKg && (
            <div className="eta">
              <div>
                {p.goal === "gain" ? "เพิ่ม" : "ลด"} {Math.abs(p.targetWeightKg - (p.weightKg ?? 0)).toFixed(1)} กก.
                ใช้เวลาประมาณ
              </div>
              <div className="eta-big">{durationText(plan.weeksToTarget)}</div>
              <div className="muted small">ถึงเป้าประมาณ {finishDate(plan.weeksToTarget)}</div>
            </div>
          )}
          {plan && p.targetWeightKg && plan.weeksToTarget === null && (
            <p className="warn">⚠️ {plan.warnings.find((w) => w.startsWith("น้ำหนักเป้าหมายต้อง"))}</p>
          )}
        </>
      )}

      {step === 4 && plan && (
        <div className="plan">
          <div className="target">
            <span className="muted">{plan.targetMode === "daily" && plan.deficit > 0 ? "วันพักควรกิน" : "ควรกินวันละ"}</span>
            <div className="big">{fmt(plan.target)} <small>kcal</small></div>
            {plan.targetMode === "daily" && plan.deficit > 0 ? (
              <span className="muted">
                วันพักขาด {fmt(plan.tdeeBase - plan.target)} · วันออกกำลังกายขาด {fmt(plan.deficit)} · เฉลี่ย {fmt(plan.effectiveDeficit)} kcal/วัน
              </span>
            ) : (
              plan.adjust < -10 && <span className="muted">ขาดจาก TDEE วันละ {fmt(-plan.adjust)} kcal</span>
            )}
            {plan.targetRange && !plan.floorApplied && (
              <div className="muted small">
                ช่วงที่ยังได้ผล {fmt(plan.targetRange[0])}–{fmt(plan.targetRange[1])} kcal (ขาด 600–700)
              </div>
            )}
            {plan.adjust > 10 && (
              <span className="muted">
                เกินจาก TDEE วันละ +{fmt(plan.adjust)} kcal
                {plan.targetMode === "daily" ? " · วันออกกำลังกายกินเพิ่มตามที่เผาไป" : ""}
              </span>
            )}
          </div>

          {p.goal === "gain" && isValidProfile(p) && plan.adjust > 0 && (() => {
            const c = checkSurplus(p, plan.adjust);
            const ui = LEVEL_UI[c.level];
            return (
              <div className={`deficit-verdict ${ui.cls}`}>
                <strong>
                  {ui.icon} +{fmt(c.surplus)} kcal: {c.title}
                </strong>
                <p>{c.detail}</p>
              </div>
            );
          })()}

          {(p.goal === "lose" || p.goal === "recomp") && isValidProfile(p) && plan.adjust < 0 && (() => {
            const c = checkDeficit(p, plan.targetMode === "daily" ? plan.deficit : -plan.adjust);
            const ui = LEVEL_UI[c.level];
            return (
              <div className={`deficit-verdict ${ui.cls}`}>
                <strong>
                  {ui.icon} −{fmt(c.deficit)} kcal{c.daily && Math.abs(c.avg - c.deficit) > 5 ? ` (เฉลี่ยจริง ${fmt(c.avg)})` : ""}: {c.title}
                </strong>
                <p>{c.detail}</p>
              </div>
            );
          })()}

          {plan.muscleSafe && (
            <div className={plan.muscleSafe.ok ? "safe ok" : "safe bad"}>
              <div>
                {plan.muscleSafe.ok ? "💪 ไม่เสียกล้ามเนื้อ" : "⚠️ เสี่ยงเสียกล้ามเนื้อ"}: ขาดเฉลี่ย {fmt(plan.effectiveDeficit)} จากสูงสุด{" "}
                <strong>{fmt(plan.muscleSafe.maxDeficit)} kcal/วัน</strong>
              </div>
              <div className="bar thin">
                <div
                  className={plan.muscleSafe.ok ? "fill" : "fill over"}
                  style={{ width: `${Math.min(100, (plan.effectiveDeficit / plan.muscleSafe.maxDeficit) * 100)}%` }}
                />
              </div>
              <div className="muted small">
                ลด {(plan.muscleSafe.deficitPctPerWeek * 100).toFixed(2)}% ของน้ำหนักตัว/สัปดาห์ · ขีดปลอดภัยสำหรับ BMI {plan.bmi.toFixed(1)} คือ{" "}
                {(plan.muscleSafe.pctPerWeek * 100).toFixed(2)}% · ต้องเล่นเวทและกินโปรตีนให้ถึงเป้าด้วย
              </div>
            </div>
          )}

          <dl className="stats">
            <div>
              <dt>TDEE</dt>
              <dd>{fmt(plan.tdeeTotal)}</dd>
              <span>
                {plan.exerciseDaily > 0
                  ? `${fmt(plan.tdeeBase)} + ออกกำลัง ~${fmt(plan.exerciseDaily)}`
                  : "พลังงานที่ใช้ทั้งวัน"}
              </span>
            </div>
            <div>
              <dt>BMR</dt>
              <dd>{fmt(plan.bmr)}</dd>
              <span>ใช้ตอนนอนเฉยๆ</span>
            </div>
            <div>
              <dt>BMI</dt>
              <dd>{plan.bmi.toFixed(1)}</dd>
              <span>{plan.bmiLabel}</span>
            </div>
          </dl>

          <h3>สารอาหารต่อวัน</h3>
          <dl className="stats">
            <div>
              <dt>โปรตีน</dt>
              <dd>{r(plan.protein)}g</dd>
              <span>ช่วง {r(plan.proteinMin)}–{r(plan.proteinMax)}g</span>
            </div>
            <div><dt>คาร์บ</dt><dd>{r(plan.carbs)}g</dd></div>
            <div><dt>ไขมัน</dt><dd>{r(plan.fat)}g</dd></div>
          </dl>

          {plan.weeksToTarget !== null && (
            <div className="eta">
              <div>🎯 {p.weightKg} → {p.targetWeightKg} กก.</div>
              <div className="eta-big">{durationText(plan.weeksToTarget)}</div>
              <div className="muted small">ถึงเป้าประมาณ {finishDate(plan.weeksToTarget)} ถ้าทำตามแผนสม่ำเสมอ</div>
            </div>
          )}

          {plan.warnings.map((w) => (
            <p key={w} className="warn">⚠️ {w}</p>
          ))}

          <details className="explain">
            <summary>ตัวเลขพวกนี้คืออะไร</summary>
            <p><strong>BMR</strong> คือพลังงานที่ร่างกายใช้ถ้านอนเฉยๆ ทั้งวัน คำนวณด้วยสูตร Mifflin-St Jeor</p>
            <p><strong>TDEE</strong> คือ BMR × ระดับกิจกรรม หรือพลังงานที่ใช้จริงต่อวัน ถ้ากินเท่านี้น้ำหนักจะคงที่</p>
            <p>ไขมัน 1 กก. ≈ 7,700 kcal ถ้ากินขาดวันละ 600–700 kcal จะลดได้ราว 0.55–0.65 กก./สัปดาห์</p>
            <p>
              <strong>โปรตีน</strong> ควรกิน 1.5–1.8 g ต่อน้ำหนักตัว 1 กก. ช่วยรักษาและสร้างกล้ามเนื้อ และทำให้อิ่มนาน
              ถ้าเป้าเป็นลดน้ำหนัก ลดไขมันสร้างกล้าม หรือเพิ่มกล้าม แอปตั้งเป้าไว้ที่ 1.8 g ส่วนเป้าอื่นใช้ 1.5 g            </p>
            <p>
              <strong>ไขมัน</strong> 25% ของแคล (ลดน้ำหนัก/ลดไขมันสร้างกล้าม) หรือ 30% (เป้าอื่น) และไม่ต่ำกว่า 0.6 g/กก.
              ตามหลักที่ให้ไขมันอยู่ที่ 20–35% ของพลังงาน (จำเป็นต่อฮอร์โมนและการดูดซึมวิตามิน) ส่วน <strong>คาร์บ</strong> คือแคลที่เหลือทั้งหมด
              วันที่ออกกำลังกายได้แคลเพิ่ม ก็ไปลงคาร์บซึ่งเป็นพลังงานหลักตอนเล่น
            </p>
            {p.goal === "recomp" && (
              <p>
                <strong>ลดไขมัน + สร้างกล้าม</strong> กินขาดตามสัดส่วนน้ำหนักตัว คนที่มีไขมันมากขาดได้มากกว่า โดยยังสร้างกล้ามได้
                เพราะร่างกายดึงไขมันสะสมมาใช้ได้เยอะ: BMI &lt; 25 ลด ~0.35%/สัปดาห์ (ไม่เกิน 15% ของ TDEE), BMI 25–30 ลด ~0.5% (ไม่เกิน 20%),
                BMI ≥ 30 ลด ~0.75% (ไม่เกิน 25%) ต้องกินโปรตีนสูงและเล่นเวทควบคู่ ตัวเลขบนตาชั่งอาจลดช้า ให้ดูรอบเอว รูปถ่าย และน้ำหนักที่ยกได้ประกอบด้วย
              </p>
            )}
            <p>ทุกค่าเป็นค่าประมาณ ให้ใช้เป็นจุดเริ่มต้น ชั่งน้ำหนักทุกสัปดาห์ ถ้า 2–3 สัปดาห์ไม่เปลี่ยนตามคาด ค่อยปรับเป้าขึ้นหรือลง 100–200 kcal</p>
            <p>ถ้ากำลังตั้งครรภ์ ให้นมบุตร หรือมีโรคประจำตัว ควรปรึกษาแพทย์ก่อน</p>
          </details>
        </div>
      )}

      <div className="actions">
        {step > 0 ? (
          <button className="ghost" onClick={back}>ย้อนกลับ</button>
        ) : (
          onCancel && <button className="ghost" onClick={onCancel}>ยกเลิก</button>
        )}
        {step < 4 ? (
          <button className="primary" onClick={next} disabled={!canNext}>ถัดไป</button>
        ) : (
          plan && isValidProfile(p) && (
            <button className="primary" onClick={() => onDone(p, r(plan.target))}>ใช้แผนนี้</button>
          )
        )}
      </div>
    </section>
  );
}

// ---------- เลือกแคลที่จะตัดจาก TDEE + บอกว่าดีไหม ----------
const LEVEL_UI = {
  good: { icon: "✅", cls: "good" },
  too_low: { icon: "🐢", cls: "info" },
  high: { icon: "⚠️", cls: "warnish" },
  too_high: { icon: "⛔", cls: "bad" },
  below_floor: { icon: "⛔", cls: "bad" },
} as const;

function DeficitPicker({
  profile,
  tdee,
  value,
  auto,
  isAuto,
  presets,
  onChange,
}: {
  profile: Profile;
  tdee: number;
  value: number;
  auto: number | null;
  isAuto: boolean;
  presets: number[];
  onChange: (v: number | undefined) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const check = checkDeficit(profile, value);
  const ui = LEVEL_UI[check.level];
  const r = Math.round;

  // สเกลของแถบ: 0 → เลยขีดไม่เสียกล้ามไปอีกนิด
  const end = Math.max(check.safeMax * 1.35, value * 1.1, check.recommended[1] * 1.3, 300);
  const pc = (v: number) => `${Math.min(100, Math.max(0, (v / end) * 100))}%`;
  const [recMin, recMax] = check.recommended;

  return (
    <div className="deficit">
      <label className="field">
        <strong>ต้องการลดจาก TDEE วันละกี่ kcal?</strong>
        <span className="muted small"> TDEE ของคุณ ≈ {r(tdee).toLocaleString()} kcal</span>
        <div className="gram-input big-input">
          <span className="minus">−</span>
          <input
            type="number"
            inputMode="numeric"
            step={50}
            value={text ?? String(r(value))}
            onChange={(e) => {
              setText(e.target.value);
              const v = Number(e.target.value);
              if (v > 0 && v < 3000) onChange(v);
            }}
            onBlur={() => setText(null)}
          />
          <span>kcal/วัน</span>
        </div>
      </label>

      <div className="preset-row">
        {auto !== null && (
          <button className={isAuto ? "pchip on" : "pchip"} onClick={() => { setText(null); onChange(undefined); }}>
            อัตโนมัติ ({r(auto)})
          </button>
        )}
        {presets.map((d) => (
          <button key={d} className={!isAuto && value === d ? "pchip on" : "pchip"} onClick={() => { setText(null); onChange(d); }}>
            −{d}
          </button>
        ))}
        <button className="pchip" onClick={() => { setText(null); onChange(r(((recMin + recMax) / 2) / 10) * 10); }}>
          แนะนำ ({r(recMin)}–{r(recMax)})
        </button>
      </div>

      <div className="gauge" aria-hidden>
        <span className="z low" style={{ left: 0, width: pc(recMin) }} />
        <span className="z ok" style={{ left: pc(recMin), width: `calc(${pc(recMax)} - ${pc(recMin)})` }} />
        <span className="z mid" style={{ left: pc(recMax), width: `calc(${pc(check.safeMax)} - ${pc(recMax)})` }} />
        <span className="z hi" style={{ left: pc(check.safeMax), right: 0 }} />
        {check.floorMax < end && <span className="floor" style={{ left: pc(check.floorMax) }} title="ขั้นต่ำปลอดภัย" />}
        <span className="marker" style={{ left: pc(check.avg) }} />
      </div>
      <div className="gauge-labels">
        <span>น้อย</span>
        <span>แนะนำ</span>
        <span>เยอะ</span>
        <span>เสียกล้าม</span>
      </div>

      <div className={`deficit-verdict ${ui.cls}`}>
        <strong>
          {ui.icon} −{r(value).toLocaleString()} kcal{check.daily && Math.abs(check.avg - value) > 5 ? ` (เฉลี่ยจริง ${r(check.avg).toLocaleString()})` : ""}: {check.title}
        </strong>
        <p>{check.detail}</p>
        <p className="dv-nums">
          {check.daily
            ? `วันพักกิน ${r(check.restTarget).toLocaleString()} (ขาด ${r(check.restDeficit).toLocaleString()}${check.restDeficit < value - 1 ? " เพราะไม่ต่ำกว่า BMR" : ""}) · วันออกกำลังกายขาดครบ ${r(value).toLocaleString()}`
            : `เหลือกินวันละ ${r(Math.max(tdee - value, tdee - check.floorMax)).toLocaleString()} kcal`}{" "}
          · ลด ≈ {check.kgPerWeek.toFixed(2)} กก./สัปดาห์ ·
          ขีดไม่เสียกล้าม {r(check.safeMax).toLocaleString()} kcal
        </p>
      </div>
    </div>
  );
}

// ---------- เพิ่มน้ำหนัก: เลือกแคลที่จะกินเกิน TDEE + บอกว่าดีไหม ----------
const GAIN_SURPLUSES = [250, 350, 500];

function SurplusPicker({
  profile,
  tdee,
  value,
  onChange,
}: {
  profile: Profile;
  tdee: number;
  value: number;
  onChange: (v: number) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const check = checkSurplus(profile, value);
  const ui = LEVEL_UI[check.level];
  const [recMin, recMax] = check.recommended;

  // สเกลของแถบ: 0 → เลยขีดไขมันขึ้นเร็วไปอีกนิด
  const end = Math.max(check.fatMax * 1.3, value * 1.1, 400);
  const pc = (v: number) => `${Math.min(100, Math.max(0, (v / end) * 100))}%`;

  return (
    <div className="deficit">
      <label className="field">
        <strong>ต้องการกินเกิน TDEE วันละกี่ kcal?</strong>
        <span className="muted small"> TDEE ของคุณ ≈ {r(tdee).toLocaleString()} kcal</span>
        <div className="gram-input big-input">
          <span className="minus">+</span>
          <input
            type="number"
            inputMode="numeric"
            step={50}
            value={text ?? String(r(value))}
            onChange={(e) => {
              setText(e.target.value);
              const v = Number(e.target.value);
              if (v > 0 && v < 2000) onChange(v);
            }}
            onBlur={() => setText(null)}
          />
          <span>kcal/วัน</span>
        </div>
      </label>

      <div className="preset-row">
        {GAIN_SURPLUSES.map((d) => (
          <button key={d} className={value === d ? "pchip on" : "pchip"} onClick={() => { setText(null); onChange(d); }}>
            +{d}
          </button>
        ))}
        <button className="pchip" onClick={() => { setText(null); onChange(r((recMin + recMax) / 2 / 10) * 10); }}>
          แนะนำ (+{r(recMin)}–{r(recMax)})
        </button>
      </div>

      <div className="gauge" aria-hidden>
        <span className="z low" style={{ left: 0, width: pc(recMin) }} />
        <span className="z ok" style={{ left: pc(recMin), width: `calc(${pc(recMax)} - ${pc(recMin)})` }} />
        <span className="z mid" style={{ left: pc(recMax), width: `calc(${pc(check.fatMax)} - ${pc(recMax)})` }} />
        <span className="z hi" style={{ left: pc(check.fatMax), right: 0 }} />
        <span className="marker" style={{ left: pc(value) }} />
      </div>
      <div className="gauge-labels">
        <span>น้อย</span>
        <span>แนะนำ</span>
        <span>เยอะ</span>
        <span>ไขมันขึ้น</span>
      </div>

      <div className={`deficit-verdict ${ui.cls}`}>
        <strong>
          {ui.icon} +{r(value).toLocaleString()} kcal: {check.title}
        </strong>
        <p>{check.detail}</p>
        <p className="dv-nums">
          {profile.lifestyle && profile.exercise
            ? `วันพักกิน ${r(tdee + value).toLocaleString()} kcal · วันออกกำลังกายกินเพิ่มตามที่เผา`
            : `กินวันละ ${r(tdee + value).toLocaleString()} kcal`}{" "}
          · เพิ่ม ≈ {check.kgPerWeek.toFixed(2)} กก./สัปดาห์ · ไม่ควรเกิน +{r(check.fatMax).toLocaleString()} kcal
        </p>
      </div>
    </div>
  );
}
