"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ACTIVITY_DEFS,
  DEFAULT_EXERCISE,
  INTENSITIES,
  activityDef,
  cardioAmountText,
  cardioBurn,
  cardioUnitOf,
  stepsBurn,
  STEPS_GOAL,
  planBurn,
  type Intensity,
  type Workout,
  type WorkoutKind,
} from "@/lib/exercise";
import { ACTIVITIES, LIFESTYLES, bodyNumbers, calcPlan, type Profile } from "@/lib/profile";
import { localDate, newId } from "@/lib/storage";
import ExerciseDays from "./ExerciseDays";
import ConfirmButton from "./ConfirmButton";
import { LiftStats, SetsSummary, TodayWorkout } from "./Training";
import type { CustomExercise, ProgramCustom } from "@/lib/training";

const fmt = (n: number) => Math.round(n).toLocaleString();

type Props = {
  profile: Profile | null;
  workouts: Workout[];
  date: string;
  dateLabel: string;
  onSaveWorkout: (w: Workout) => void;
  onDeleteWorkout: (id: string) => void;
  onSavePlan: (p: Profile) => void;
  onOpenWizard: () => void;
  program: ProgramCustom;
  onSaveProgram: (c: ProgramCustom) => void;
  customExercises: CustomExercise[];
  onSaveExercises: (list: CustomExercise[]) => void;
};

function weekStart(date: string) {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return localDate(d);
}

export default function ExerciseTab(props: Props) {
  const { profile, workouts, date, dateLabel } = props;
  if (!profile) {
    return (
      <section className="card empty">
        <div className="empty-icon">🏋️</div>
        <div>ตั้งเป้าจากข้อมูลร่างกายก่อน แอปถึงจะคำนวณแคลที่เผาตามน้ำหนัก อายุ และเพศของคุณได้</div>
        <button className="primary" style={{ marginTop: 12 }} onClick={props.onOpenWizard}>
          ตั้งเป้าหมาย
        </button>
      </section>
    );
  }
  const needsSetup = !profile.lifestyle || !profile.exercise;
  return (
    <div className="extab">
      {needsSetup ? (
        <PlanCard profile={profile} onSave={props.onSavePlan} firstTime />
      ) : (
        <>
          {profile.exercise!.weightDays > 0 && (
            <TodayWorkout
              plan={profile.exercise!}
              bmr={bodyNumbers(profile).bmr}
              date={date}
              dateLabel={dateLabel}
              custom={props.program}
              workouts={workouts}
              onSave={props.onSaveWorkout}
              onSaveCustom={props.onSaveProgram}
              exercises={props.customExercises}
              onSaveExercises={props.onSaveExercises}
            />
          )}
          <StepsCard
            profile={profile}
            date={date}
            dateLabel={dateLabel}
            record={workouts.find((w) => w.date === date && w.kind === "steps") ?? null}
            onSave={props.onSaveWorkout}
            onDelete={props.onDeleteWorkout}
          />
          <DayList
            workouts={workouts.filter((w) => w.date === date && w.kind !== "steps")}
            dateLabel={dateLabel}
            onDelete={props.onDeleteWorkout}
          />
          <LogCard profile={profile} date={date} dateLabel={dateLabel} onSave={props.onSaveWorkout} />
          <WeekCard profile={profile} workouts={workouts} date={date} />
          <LiftStats workouts={workouts} date={date} />
          {/* key: ข้อมูลร่างกายเปลี่ยน → เริ่มฟอร์มใหม่จากค่าล่าสุด ไม่ค้างค่าเก่า */}
          <PlanCard key={JSON.stringify(profile)} profile={profile} onSave={props.onSavePlan} />
        </>
      )}
    </div>
  );
}

// ---------- แผนออกกำลังกาย / กิจกรรมประจำวัน ----------
function PlanCard({ profile, onSave, firstTime = false }: { profile: Profile; onSave: (p: Profile) => void; firstTime?: boolean }) {
  const [open, setOpen] = useState(firstTime);
  const [draft, setDraft] = useState<Profile>({
    ...profile,
    lifestyle: profile.lifestyle ?? "desk",
    exercise: profile.exercise ?? DEFAULT_EXERCISE,
    eatBackPct: profile.eatBackPct ?? 50,
    targetMode: profile.targetMode === "average" ? "average" : "daily",
  });
  const before = calcPlan(profile);
  const after = calcPlan({ ...draft, activity: undefined });
  const { bmr } = bodyNumbers(draft);

  if (!open) {
    const e = profile.exercise!;
    return (
      <section className="card">
        <div className="review-head">
          <h2>แผนต่อสัปดาห์</h2>
          <button className="ghost goal-edit" onClick={() => setOpen(true)}>แก้ไข ›</button>
        </div>
        <div className="goal-chips">
          <span className="chip-s">🏋️ เวท {e.weightDays} วัน × {e.weightMinutes} นาที</span>
          <span className="chip-s">🏃 คาร์ดิโอ {e.cardioDays} วัน × {e.cardioMinutes} นาที</span>
          <span className="chip-s">{LIFESTYLES.find((l) => l.id === profile.lifestyle)?.label}</span>
          <span className="chip-s">
            {profile.targetMode === "average" ? "กินเท่ากันทุกวัน" : "กินตามที่ใช้จริงแต่ละวัน"}
          </span>
        </div>
      </section>
    );
  }

  return (
    <section className="card">
      <h2>{firstTime ? "ตั้งแผนออกกำลังกาย" : "แก้แผนออกกำลังกาย"}</h2>
      {firstTime && profile.activity && (
        <p className="note">
          ตอนนี้แอปใช้ระดับกิจกรรม "{ACTIVITIES.find((a) => a.id === profile.activity)?.label}" ที่รวมการออกกำลังกายไว้ในตัวคูณ TDEE แล้ว ต่อจากนี้จะแยกเป็น
          กิจกรรมประจำวัน + แคลจากการออกกำลังกายจริงแต่ละวัน แม่นกว่าเดิม
        </p>
      )}
      <p className="muted small-q">ชีวิตประจำวัน (ไม่นับการออกกำลังกาย)</p>
      <div className="seg wrap">
        {LIFESTYLES.map((l) => (
          <button key={l.id} className={draft.lifestyle === l.id ? "on" : ""} onClick={() => setDraft({ ...draft, lifestyle: l.id })} title={l.desc}>
            {l.label}
          </button>
        ))}
      </div>
      <p className="muted small">{LIFESTYLES.find((l) => l.id === draft.lifestyle)?.desc}</p>

      <ExerciseDays plan={draft.exercise!} bmr={bmr} onChange={(exercise) => setDraft({ ...draft, exercise })} />

      <p className="muted small-q">ตั้งเป้าแคลแบบไหน?</p>
      <div className="options mode-opts">
        <button
          className={draft.targetMode !== "average" ? "opt on" : "opt"}
          onClick={() => setDraft({ ...draft, targetMode: "daily" })}
        >
          <strong>ตามที่ใช้จริงแต่ละวัน (แนะนำ)</strong>
          <span>กินได้ = ใช้ไปทั้งวัน − ส่วนที่ขาด ออกกำลังกายหรือเดินเพิ่ม ก็กินได้เพิ่มเต็มจำนวน</span>
        </button>
        <button
          className={draft.targetMode === "average" ? "opt on" : "opt"}
          onClick={() => setDraft({ ...draft, targetMode: "average" })}
        >
          <strong>กินเท่ากันทุกวัน</strong>
          <span>เฉลี่ยแคลออกกำลังกายทั้งสัปดาห์รวมไว้ในเป้า กินเท่ากันไม่ว่าวันนั้นจะเล่นหรือไม่</span>
        </button>
      </div>

      <dl className="tiles">
        <div>
          <dt>{draft.targetMode !== "average" ? "ใช้ไปวันที่พัก" : "TDEE รวมออกกำลัง"}</dt>
          <dd>{fmt(after.tdee)}</dd>
          <span>kcal/วัน</span>
        </div>
        <div>
          <dt>{draft.targetMode !== "average" ? "กินได้วันที่พัก" : "เป้ากินทุกวัน"}</dt>
          <dd>{fmt(after.target)}</dd>
          <span>{draft.targetMode !== "average" ? "วันที่เล่น + ที่เผาจริง" : "เท่ากันทุกวัน"}</span>
        </div>
        <div>
          <dt>ขาดจริงเฉลี่ย</dt>
          <dd>{fmt(after.effectiveDeficit)}</dd>
          <span>kcal/วัน (เดิม {fmt(before.effectiveDeficit)})</span>
        </div>
      </dl>
      {after.floorApplied && (
        <p className="note" style={{ marginTop: 10 }}>
          ℹ️ เป้าถูกปรับขึ้นเป็น {fmt(after.target)} kcal (= BMR) เพราะไม่ควรกินต่ำกว่านี้
        </p>
      )}
      {after.muscleSafe && !after.muscleSafe.ok && (
        <p className="warn" style={{ marginTop: 10 }}>
          ⚠️ รวมการออกกำลังกายแล้ว ขาดเฉลี่ย {fmt(after.effectiveDeficit)} kcal/วัน เกินขีดไม่เสียกล้าม ({fmt(after.muscleSafe.maxDeficit)})
          ลองกินชดเชยเพิ่ม หรือลดการตัดแคลในเป้าหมาย
        </p>
      )}

      <div className="actions" style={{ marginTop: 12 }}>
        {!firstTime && <button className="secondary" onClick={() => setOpen(false)}>ยกเลิก</button>}
        <button
          className="primary"
          onClick={() => {
            onSave({ ...draft, activity: undefined });
            setOpen(false);
          }}
        >
          บันทึกแผน
        </button>
      </div>
    </section>
  );
}

// ---------- สรุปสัปดาห์นี้ ----------
function WeekCard({ profile, workouts, date }: { profile: Profile; workouts: Workout[]; date: string }) {
  const start = weekStart(date);
  const endD = new Date(start + "T12:00:00");
  endD.setDate(endD.getDate() + 6);
  const end = localDate(endD);
  // นับเฉพาะการออกกำลังกาย (ก้าวเดินทั้งวันแสดงแยกในการ์ดก้าวเดิน)
  const week = workouts.filter((w) => w.date >= start && w.date <= end && w.kind !== "steps");
  const days = (k: WorkoutKind) => new Set(week.filter((w) => w.kind === k).map((w) => w.date)).size;
  const burned = week.reduce((s, w) => s + w.kcal, 0);
  const e = profile.exercise!;
  const planned = planBurn(bodyNumbers(profile).bmr, e).weekly;

  const meter = (label: string, done: number, goal: number) => (
    <div className="ex-meter">
      <div className="ml">
        <span>{label}</span>
        <span>
          <strong>{done}</strong>/{goal} วัน
        </span>
      </div>
      <div className="day-dots">
        {Array.from({ length: Math.max(goal, done) }, (_, i) => (
          <i key={i} className={i < done ? "on" : ""} />
        ))}
      </div>
    </div>
  );

  return (
    <section className="card">
      <div className="review-head">
        <h2>สัปดาห์นี้</h2>
        <span className="muted">
          เผาไป <strong className="accent-t">{fmt(burned)}</strong> / {fmt(planned)} kcal
        </span>
      </div>
      <div className="track"><div className="fill" style={{ width: `${Math.min(100, planned ? (burned / planned) * 100 : 0)}%` }} /></div>
      <div className="ex-meters">
        {meter("🏋️ เวท", days("weights"), e.weightDays)}
        {meter("🏃 คาร์ดิโอ", days("cardio"), e.cardioDays)}
      </div>
      <p className="muted small">≈ ไขมัน {(burned / 7700).toFixed(2)} กก. จากการออกกำลังกายสัปดาห์นี้ (ก่อนหักส่วนที่กินชดเชย)</p>
    </section>
  );
}

// บันทึกคาร์ดิโอเป็นหน่วยจริง (เวทเทรนนิ่งใช้การ์ด "การฝึกวันนี้" ด้านบน)
function LogCard({
  profile,
  date,
  dateLabel,
  onSave,
}: {
  profile: Profile;
  date: string;
  dateLabel: string;
  onSave: (w: Workout) => void;
}) {
  const e = profile.exercise!;
  const [open, setOpen] = useState(e.weightDays === 0);
  const [activity, setActivity] = useState(e.cardioActivity);
  const unit = cardioUnitOf(activity);
  const [amountText, setAmountText] = useState(String(cardioUnitOf(e.cardioActivity).quick[1]));
  const [intensity, setIntensity] = useState<Intensity>(e.intensity);
  const { bmr } = bodyNumbers(profile);
  const amount = Number(amountText) || 0;
  const body = { bmr, weightKg: profile.weightKg, heightCm: profile.heightCm, sex: profile.sex };
  const burn = useMemo(
    () => cardioBurn(body, activity, amount, intensity),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bmr, profile.weightKg, profile.heightCm, profile.sex, activity, amount, intensity],
  );
  const kind: WorkoutKind = "cardio";

  function pickActivity(id: string) {
    setActivity(id);
    setAmountText(String(cardioUnitOf(id).quick[1]));
  }

  if (!open) {
    return (
      <button className="card cardio-open" onClick={() => setOpen(true)}>
        <span className="cardio-icon">🏃</span>
        <span>
          <strong>บันทึกคาร์ดิโอ</strong>
          <span className="muted small-nm"> · วิ่ง (กม.) เดิน (ก้าว) ปั่น ว่ายน้ำ ฯลฯ</span>
        </span>
        <span className="goal-edit">＋</span>
      </button>
    );
  }

  const explain =
    activity === "run"
      ? `วิ่ง ≈ 1 kcal × น้ำหนักตัว ${profile.weightKg} กก. × ${amount} กม.`
      : activity === "walk"
        ? `${amount.toLocaleString()} ก้าว ≈ ${burn.km?.toFixed(2)} กม. (ก้าวละ ~${Math.round(profile.heightCm * (profile.sex === "male" ? 0.415 : 0.413))} ซม.) × 0.5 kcal × ${profile.weightKg} กก.`
        : `≈ ${burn.minutes} นาที × MET ${(activityDef(activity).met * (INTENSITIES.find((i) => i.id === intensity)?.factor ?? 1)).toFixed(1)} × BMR ${fmt(bmr)}`;

  return (
    <section className="card">
      <div className="review-head">
        <h2>🏃 คาร์ดิโอ · {dateLabel}</h2>
        {e.weightDays > 0 && (
          <button className="ghost goal-edit" onClick={() => setOpen(false)}>
            ปิด
          </button>
        )}
      </div>
      <div className="cardio-types">
        {ACTIVITY_DEFS.filter((a) => a.kind === kind).map((a) => (
          <button key={a.id} className={activity === a.id ? "pchip on" : "pchip"} onClick={() => pickActivity(a.id)}>
            {a.label}
          </button>
        ))}
      </div>
      <div className="gram-input big-input cardio-amount">
        <input
          type="number"
          inputMode="decimal"
          step={unit.step}
          value={amountText}
          onChange={(ev) => setAmountText(ev.target.value)}
        />
        <span>{unit.label}</span>
      </div>
      <div className="ex-min">
        {unit.quick.map((q) => (
          <button key={q} className={amount === q ? "pchip on" : "pchip"} onClick={() => setAmountText(String(q))}>
            {q.toLocaleString()}
          </button>
        ))}
      </div>
      {unit.usesIntensity && (
        <>
          <div className="seg">
            {INTENSITIES.map((i) => (
              <button key={i.id} className={intensity === i.id ? "on" : ""} onClick={() => setIntensity(i.id)}>
                {i.label}
              </button>
            ))}
          </div>
          <p className="muted small">{INTENSITIES.find((i) => i.id === intensity)?.desc}</p>
        </>
      )}
      <div className="burn">
        <div>
          <div className="burn-num">−{fmt(burn.kcal)} <small>kcal</small></div>
          <div className="muted small-nm">{explain}</div>
        </div>
        <button
          className="primary"
          disabled={amount <= 0}
          onClick={() => {
            onSave({
              id: newId(),
              date,
              kind,
              activity,
              minutes: burn.minutes,
              intensity,
              kcal: Math.round(burn.kcal),
              details: { amount, unit: unit.unit },
            });
            if (e.weightDays > 0) setOpen(false);
          }}
        >
          บันทึก
        </button>
      </div>
    </section>
  );
}

function DayList({ workouts, dateLabel, onDelete }: { workouts: Workout[]; dateLabel: string; onDelete: (id: string) => void }) {
  if (workouts.length === 0) return null;
  const total = workouts.reduce((s, w) => s + w.kcal, 0);
  return (
    <section className="card">
      <div className="review-head">
        <h2>ออกกำลังกาย{dateLabel}</h2>
        <span className="accent-t">−{fmt(total)} kcal</span>
      </div>
      <ul className="meals">
        {workouts.map((w) =>
          w.kind === "weights" && w.details ? (
            <li key={w.id}>
              <SetsSummary w={w} onDelete={() => onDelete(w.id)} />
            </li>
          ) : (
          <li key={w.id}>
            <div className="wk-row">
              <span className="time">{w.kind === "weights" ? "🏋️" : "🏃"}</span>
              <span className="mt">
                {activityDef(w.activity).label}
                <small>
                  {cardioAmountText(w)}
                  {cardioUnitOf(w.activity).usesIntensity && ` · ${INTENSITIES.find((i) => i.id === w.intensity)?.label}`}
                </small>
              </span>
              <span className="kcal">−{fmt(w.kcal)}</span>
              <ConfirmButton label="×" ariaLabel="ลบ" onConfirm={() => onDelete(w.id)} />
            </div>
          </li>
          ),
        )}
      </ul>
    </section>
  );
}

// ---------- ก้าวเดินทั้งวัน ----------
function StepsCard({
  profile,
  date,
  dateLabel,
  record,
  onSave,
  onDelete,
}: {
  profile: Profile;
  date: string;
  dateLabel: string;
  record: Workout | null;
  onSave: (w: Workout) => void;
  onDelete: (id: string) => void;
}) {
  const saved = record?.details?.amount ?? 0;
  const [text, setText] = useState<string>(saved ? String(saved) : "");
  const [editing, setEditing] = useState(!saved);
  useEffect(() => {
    setText(saved ? String(saved) : "");
    setEditing(!saved);
  }, [date, saved]);

  const { bmr } = bodyNumbers(profile);
  const body = { bmr, weightKg: profile.weightKg, heightCm: profile.heightCm, sex: profile.sex };
  const steps = Math.max(0, Math.round(Number(text) || 0));
  const shown = editing ? steps : saved;
  const r = stepsBurn(body, shown, profile.lifestyle);
  const pct = Math.min(100, (shown / STEPS_GOAL) * 100);
  const basePct = Math.min(100, (r.baseline / STEPS_GOAL) * 100);
  // แก้ค่าของวันเดิม = ใช้ id เดิม, วันใหม่ = id สุ่ม (เดิมใช้วันที่เป็น id ซึ่งชนกับบัญชีอื่น)
  const id = record?.id ?? newId();

  function save() {
    if (steps <= 0) {
      if (record) onDelete(record.id);
      setEditing(true);
      return;
    }
    const b = stepsBurn(body, steps, profile.lifestyle);
    onSave({
      id,
      date,
      kind: "steps",
      activity: "walk",
      minutes: Math.max(1, b.minutes),
      intensity: "light",
      kcal: Math.round(b.kcal),
      details: { amount: steps, unit: "steps" },
    });
    setEditing(false);
  }

  return (
    <section className="card steps-card">
      <div className="review-head">
        <h2>👟 ก้าวเดิน{dateLabel}</h2>
        {!editing && (
          <button className="ghost goal-edit" onClick={() => setEditing(true)}>
            แก้ไข
          </button>
        )}
      </div>

      {editing ? (
        <>
          <div className="steps-input">
            <div className="gram-input big-input">
              <input
                type="number"
                inputMode="numeric"
                placeholder="เช่น 8000"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && save()}
              />
              <span>ก้าว</span>
            </div>
            <button className="primary" onClick={save} disabled={!record && steps <= 0}>
              บันทึก
            </button>
          </div>
          <div className="ex-min">
            {[1000, 2000, 5000].map((n) => (
              <button key={n} className="pchip" onClick={() => setText(String(steps + n))}>
                +{n.toLocaleString()}
              </button>
            ))}
            {steps > 0 && (
              <button className="pchip" onClick={() => setText("")}>
                ล้าง
              </button>
            )}
          </div>
          <p className="muted small">ดูจำนวนก้าวได้จากแอปสุขภาพในมือถือ (Health / Google Fit) หรือนาฬิกา</p>
        </>
      ) : (
        <div className="steps-big">
          {saved.toLocaleString()} <small>ก้าว</small>
        </div>
      )}

      <div className="steps-bar" aria-hidden>
        <div className="steps-fill" style={{ width: `${pct}%` }} />
        <span className="steps-base" style={{ left: `${basePct}%` }} title="ปกติของไลฟ์สไตล์คุณ" />
      </div>
      <div className="steps-legend">
        <span>0</span>
        <span>ปกติ ~{r.baseline.toLocaleString()}</span>
        <span>เป้า {STEPS_GOAL.toLocaleString()}</span>
      </div>

      {shown > 0 && (
        <dl className="tiles steps-tiles">
          <div>
            <dt>ระยะทาง</dt>
            <dd>{r.km.toFixed(1)}</dd>
            <span>กม.</span>
          </div>
          <div>
            <dt>เกินจากปกติ</dt>
            <dd>{r.extraSteps.toLocaleString()}</dd>
            <span>ก้าว</span>
          </div>
          <div>
            <dt>เผาเพิ่ม</dt>
            <dd className="accent-t">−{fmt(r.kcal)}</dd>
            <span>kcal</span>
          </div>
        </dl>
      )}
      <p className="muted small">
        TDEE ของคุณคิดการเดินปกติ ~{r.baseline.toLocaleString()} ก้าว/วันไว้แล้ว ({LIFESTYLES.find((l) => l.id === profile.lifestyle)?.label ?? "ไลฟ์สไตล์"})
        จึงนับแคลเฉพาะก้าวที่เกินจากนี้ เพื่อไม่ให้นับซ้ำ
        {shown > 0 && shown < r.baseline && " · วันนี้เดินน้อยกว่าปกติ ลองเดินเพิ่มอีกนิด"}
      </p>
    </section>
  );
}
