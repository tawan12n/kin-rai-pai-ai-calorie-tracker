"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { INTENSITIES, burnKcal, type ExercisePlan, type Intensity, type Workout } from "@/lib/exercise";
import { localDate, newId } from "@/lib/storage";
import {
  DAY_TEMPLATES,
  allExercises,
  defaultSlot,
  MUSCLE_LABEL,
  SPLIT_NAME,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  demoFrames,
  exerciseInfo,
  lastSetsFor,
  slotsFor,
  weekRange,
  weekdayOf,
  weeklyLiftStats,
  weeklySchedule,
  type DayKey,
  type Muscle,
  type CustomExercise,
  type ProgramCustom,
  type Slot,
  type SetEntry,
} from "@/lib/training";
import ConfirmButton from "./ConfirmButton";
import { MOVEKIT_VIDEO } from "@/lib/movekitVideos";
import ExerciseDemo from "./ExerciseDemo";

const fmt = (n: number) => Math.round(n).toLocaleString();
const kgText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

// ภาพเล็กของท่า: เฟรมหนึ่งจากวิดีโอ MoveKit (โหลดแค่ส่วนต้นของไฟล์) ถ้าโหลดไม่ได้ใช้ภาพสำรอง
function Thumb({ id, size = 52 }: { id: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const video = failed ? undefined : MOVEKIT_VIDEO[id];
  const image = demoFrames(id)?.[1];
  const style = { width: size, height: size };
  if (video) {
    return (
      <video
        key={id}
        className="thumb mk"
        src={`${video}#t=0.5`}
        muted
        playsInline
        preload="metadata"
        tabIndex={-1}
        aria-hidden
        style={style}
        onError={() => setFailed(true)}
      />
    );
  }
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="thumb" src={image} alt="" loading="lazy" style={style} />
  ) : (
    <span className="thumb thumb-none" style={style}>🏋️</span>
  );
}

// ท่าที่สร้างเอง: ใช้ได้จากทุกที่ที่เลือกท่า โดยไม่ต้องส่งต่อเป็นทอดๆ
const MyExercises = createContext<{ list: CustomExercise[]; save: (l: CustomExercise[]) => void }>({ list: [], save: () => {} });

function ExerciseOptions() {
  const all = allExercises();
  return Object.entries(MUSCLE_LABEL).map(([m, label]) => (
    <optgroup key={m} label={label}>
      {all.filter((x) => x.muscle === m).map((x) => (
        <option key={x.id} value={x.id}>
          {x.name}
          {x.equip && ` · ${x.equip}`}
        </option>
      ))}
    </optgroup>
  ));
}

const NEW = "__new";

function ExercisePicker({ onPick, onCancel }: { onPick: (id: string) => void; onCancel: () => void }) {
  const [creating, setCreating] = useState(false);
  if (creating) return <ExerciseForm onDone={onPick} onCancel={onCancel} />;
  return (
    <select
      autoFocus
      className="ex-picker"
      aria-label="เลือกท่า"
      value=""
      onChange={(e) => (e.target.value === NEW ? setCreating(true) : e.target.value ? onPick(e.target.value) : onCancel())}
      onBlur={onCancel}
    >
      <option value="">เลือกท่า…</option>
      <option value={NEW}>＋ สร้างท่าใหม่เอง</option>
      <ExerciseOptions />
    </select>
  );
}

// สร้างหรือแก้ท่าของตัวเอง
function ExerciseForm({ initial, onDone, onCancel }: { initial?: CustomExercise; onDone: (id: string) => void; onCancel: () => void }) {
  const my = useContext(MyExercises);
  const [name, setName] = useState(initial?.name ?? "");
  const [muscle, setMuscle] = useState<Muscle>(initial?.muscle ?? "chest");
  const [equip, setEquip] = useState(initial?.equip ?? "");
  const [iso, setIso] = useState(!!initial?.iso);
  const clean = name.trim();
  const taken = allExercises().some((x) => x.id !== initial?.id && x.name.toLowerCase() === clean.toLowerCase());

  function save() {
    const ex: CustomExercise = { id: initial?.id ?? `x_${newId()}`, name: clean, muscle, equip: equip.trim(), iso };
    my.save(initial ? my.list.map((x) => (x.id === ex.id ? ex : x)) : [...my.list, ex]);
    onDone(ex.id);
  }

  return (
    <div className="ex-form">
      <strong>{initial ? "แก้ท่าของฉัน" : "สร้างท่าใหม่"}</strong>
      <label className="field">
        ชื่อท่า
        <input autoFocus maxLength={80} placeholder="เช่น Hack Squat" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="ex-form-row">
        <label className="field">
          กล้ามเนื้อหลัก
          <select value={muscle} onChange={(e) => setMuscle(e.target.value as Muscle)}>
            {Object.entries(MUSCLE_LABEL).map(([m, label]) => (
              <option key={m} value={m}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          อุปกรณ์ (ไม่บังคับ)
          <input maxLength={40} placeholder="เช่น เครื่อง" value={equip} onChange={(e) => setEquip(e.target.value)} />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={iso} onChange={(e) => setIso(e.target.checked)} />
        ท่าแยกกล้ามเนื้อ (เริ่มที่ 10–15 ครั้ง)
      </label>
      {taken && <p className="error">มีท่าชื่อนี้อยู่แล้ว</p>}
      <div className="actions">
        <button type="button" className="secondary" onClick={onCancel}>
          ยกเลิก
        </button>
        <button type="button" className="primary" disabled={!clean || taken} onClick={save}>
          {initial ? "บันทึก" : "สร้างและใช้ท่านี้"}
        </button>
      </div>
    </div>
  );
}

// =====================================================================
// การฝึกวันนี้: ตัวอย่าง → ระหว่างเล่น → สรุปผล
// =====================================================================

type SetRow = { kg: string; reps: string; done: boolean };
type ExRow = { exercise: string; target: string; sets: SetRow[] };
type Session = { date: string; day: DayKey; rows: ExRow[]; startedAt: number; intensity: Intensity };
type Summary = { day: DayKey; sets: number; volume: number; minutes: number; kcal: number; prs: { exercise: string; kg: number; prev: number }[] };

const SESSION_KEY = "krp.activeSession";
const loadSession = (): Session | null => {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null");
  } catch {
    return null;
  }
};
const storeSession = (s: Session | null) =>
  s ? localStorage.setItem(SESSION_KEY, JSON.stringify(s)) : localStorage.removeItem(SESSION_KEY);

type TodayProps = {
  plan: ExercisePlan;
  bmr: number;
  date: string;
  dateLabel: string;
  custom: ProgramCustom;
  workouts: Workout[];
  onSave: (w: Workout) => void;
  onSaveCustom: (c: ProgramCustom) => void;
};

export function TodayWorkout({
  exercises,
  onSaveExercises,
  ...rest
}: TodayProps & { exercises: CustomExercise[]; onSaveExercises: (l: CustomExercise[]) => void }) {
  return (
    <MyExercises.Provider value={{ list: exercises, save: onSaveExercises }}>
      <Today {...rest} />
    </MyExercises.Provider>
  );
}

function Today({
  plan,
  bmr,
  date,
  dateLabel,
  custom,
  workouts,
  onSave,
  onSaveCustom,
}: TodayProps) {
  const schedule = weeklySchedule(plan.weightDays, plan.cardioDays);
  const todayIdx = weekdayOf(date);
  const [selIdx, setSelIdx] = useState(todayIdx);
  const sel = schedule[selIdx];
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [summary, setSummary] = useState<Summary | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setSelIdx(weekdayOf(date));
    setEditing(false);
  }, [date]);

  const update = (s: Session | null) => {
    setSession(s);
    storeSession(s);
  };

  function buildRows(d: DayKey): ExRow[] {
    return slotsFor(d, custom).map((s) => newRow(s.exercise, `${s.sets}×${s.reps}`, s.sets, s.reps));
  }
  function newRow(exercise: string, target: string, sets: number, reps: string): ExRow {
    const last = lastSetsFor(workouts, exercise);
    const repTarget = reps.split("-").at(-1) ?? "10";
    return {
      exercise,
      target,
      sets: Array.from({ length: sets }, (_, i) => ({
        kg: last[i] ? kgText(last[i].kg) : last[0] ? kgText(last[0].kg) : "",
        reps: last[i] ? String(last[i].reps) : repTarget,
        done: false,
      })),
    };
  }

  if (summary) return <SummaryCard s={summary} onClose={() => setSummary(null)} />;

  if (session) {
    return (
      <SessionView
        session={session}
        plan={plan}
        bmr={bmr}
        workouts={workouts}
        onChange={update}
        onNewRow={newRow}
        program={slotsFor(session.day, custom)}
        onProgram={(slots) => onSaveCustom({ ...custom, [session.day]: slots })}
        onDiscard={() => update(null)}
        onFinish={(w, sum) => {
          onSave(w);
          update(null);
          setSummary(sum);
        }}
      />
    );
  }

  // ---------- ก่อนเริ่ม: แตะวันในแถบด้านบนเพื่อดูโปรแกรมของวันนั้น ----------
  const { start: wStart } = weekRange(date);
  const dateOf = (idx: number) => localDate(new Date(new Date(wStart + "T12:00:00").getTime() + idx * 86400000));
  const doneOn = (idx: number, kind: "weights" | "cardio") =>
    workouts.some((w) => w.date === dateOf(idx) && w.kind === kind);

  const day = sel.weight;
  const slots = day ? slotsFor(day, custom) : [];
  const totalSets = slots.reduce((s, x) => s + x.sets, 0);
  const muscles = Array.from(new Set(slots.map((s) => exerciseInfo(s.exercise)?.muscle).filter(Boolean))) as Muscle[];
  const doneSel = day ? doneOn(selIdx, "weights") : false;
  // ถ้าเลือกวันอื่นที่ไม่ใช่วันที่ดูอยู่ จะบันทึกลงวันที่ที่ดูอยู่ (เช่น เล่นชดเชย)
  const playDate = date;

  return (
    <section className="card today-wo">
      <div className="week-grid tw-strip" role="tablist" aria-label="เลือกวัน">
        {schedule.map((d) => {
          const isDone = (d.weight ? doneOn(d.weekday, "weights") : true) && (d.cardio ? doneOn(d.weekday, "cardio") : true) && !!(d.weight || d.cardio);
          return (
            <button
              key={d.weekday}
              role="tab"
              aria-selected={selIdx === d.weekday}
              className={`wd${d.weekday === todayIdx ? " today" : ""}${selIdx === d.weekday ? " sel" : ""}${!d.weight && !d.cardio ? " rest" : ""}${isDone ? " done" : ""}`}
              onClick={() => {
                setSelIdx(d.weekday);
                setEditing(false);
              }}
            >
              <span className="wd-name">{WEEKDAYS_SHORT[d.weekday]}</span>
              <span className="wd-icon">{isDone ? "✓" : d.weight ? "🏋️" : d.cardio ? "🏃" : "😴"}</span>
              <span className="wd-main">{d.weight ? DAY_TEMPLATES[d.weight].name.replace("Full Body", "Full") : d.cardio ? "คาร์ดิโอ" : "พัก"}</span>
            </button>
          );
        })}
      </div>

      <div className="tw-top">
        <div>
          <div className="tw-eyebrow">
            วัน{WEEKDAYS[selIdx]}
            {selIdx === todayIdx ? ` · ${dateLabel}` : ""}
            {doneSel && <span className="tw-done"> ✓ เล่นแล้ว</span>}
          </div>
          <h2 className="tw-title">{day ? DAY_TEMPLATES[day].name : sel.cardio ? "คาร์ดิโอ" : "วันพัก"}</h2>
          <div className="tw-focus">
            {day ? DAY_TEMPLATES[day].focus : sel.cardio ? `${plan.cardioMinutes} นาที · บันทึกได้ที่การ์ดคาร์ดิโอด้านล่าง` : "กล้ามเนื้อซ่อมแซมและโตในวันนี้ เดินเล่นเบาๆ ได้"}
          </div>
        </div>
        {day && (
          <button className="ghost goal-edit" onClick={() => setEditing(!editing)}>
            {editing ? "เสร็จ" : "✎ แก้ท่า"}
          </button>
        )}
      </div>
      <div className="tw-sub">
        {plan.weightDays > 0 && <span className="muted small-nm">{SPLIT_NAME[plan.weightDays]}</span>}
      </div>

      {day && (
        <>
          <div className="tw-meta">
            <span><strong>{slots.length}</strong> ท่า</span>
            <span><strong>{totalSets}</strong> เซต</span>
            <span>~<strong>{plan.weightMinutes}</strong> นาที</span>
            {sel.cardio && <span>+ คาร์ดิโอ</span>}
          </div>
          <div className="goal-chips">
            {muscles.map((m) => (
              <span key={m} className="chip-s">{MUSCLE_LABEL[m]}</span>
            ))}
          </div>

          {editing ? (
            <ProgramDay
              day={day}
              custom={custom}
              editing
              onChange={(slots) => onSaveCustom({ ...custom, [day]: slots })}
              onDeleteExercise={(id) =>
                // เอาออกจากโปรแกรมทุกวันที่ใช้ท่านี้
                onSaveCustom(
                  Object.fromEntries(
                    Object.entries(custom).map(([d, list]) => [d, list.filter((x) => (typeof x === "string" ? x : x.exercise) !== id)]),
                  ),
                )
              }
              onReset={() => {
                const next = { ...custom };
                delete next[day];
                onSaveCustom(next);
              }}
            />
          ) : (
            <ProgramDay day={day} custom={custom} editing={false} workouts={workouts} onChange={() => {}} onReset={() => {}} />
          )}

          <button
            className="primary tw-start"
            onClick={() => update({ date: playDate, day, rows: buildRows(day), startedAt: Date.now(), intensity: plan.intensity })}
          >
            ▶ เริ่มเล่น {DAY_TEMPLATES[day].name}
            {selIdx !== todayIdx && <small> (บันทึกเป็น{dateLabel})</small>}
          </button>
        </>
      )}
    </section>
  );
}

// ---------- ระหว่างเล่น ----------
// เวลาพักระหว่างเซต (วินาที) ตัวแรกคือขั้นต่ำและค่าเริ่มต้น
const REST_OPTIONS = [180, 240, 300];

function SessionView({
  session,
  plan,
  bmr,
  workouts,
  onChange,
  onNewRow,
  program,
  onProgram,
  onDiscard,
  onFinish,
}: {
  session: Session;
  plan: ExercisePlan;
  bmr: number;
  workouts: Workout[];
  onChange: (s: Session) => void;
  onNewRow: (exercise: string, target: string, sets: number, reps: string) => ExRow;
  program: Slot[]; // โปรแกรมถาวรของวันนี้
  onProgram: (slots: Slot[]) => void;
  onDiscard: () => void;
  onFinish: (w: Workout, s: Summary) => void;
}) {
  const [now, setNow] = useState(Date.now());
  const [restEnd, setRestEnd] = useState<number | null>(null);
  const [restLen, setRestLen] = useState(REST_OPTIONS[0]);
  const [open, setOpen] = useState<number>(() => Math.max(0, session.rows.findIndex((r) => r.sets.some((s) => !s.done))));
  const [demo, setDemo] = useState<number | null>(null);
  const [swap, setSwap] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [minutesInput, setMinutesInput] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // หมดเวลาพัก: สั่นเบาๆ (ถ้าเครื่องรองรับ)
  useEffect(() => {
    if (restEnd && now >= restEnd) {
      setRestEnd(null);
      if ("vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
    }
  }, [now, restEnd]);

  const rows = session.rows;
  const setRows = (r: ExRow[]) => onChange({ ...session, rows: r });
  const total = rows.reduce((s, r) => s + r.sets.length, 0);
  const done = rows.reduce((s, r) => s + r.sets.filter((x) => x.done).length, 0);
  const elapsedMin = (now - session.startedAt) / 60000;
  const autoMinutes = elapsedMin >= 10 ? Math.round(elapsedMin) : plan.weightMinutes;
  const minutes = minutesInput !== null ? Math.round(Number(minutesInput)) || 0 : autoMinutes;
  const kcal = burnKcal(bmr, "weights", minutes, session.intensity);

  const doneSets: SetEntry[] = rows.flatMap((r) =>
    r.sets.filter((s) => s.done && Number(s.reps) > 0).map((s) => ({ exercise: r.exercise, kg: Number(s.kg) || 0, reps: Number(s.reps) })),
  );
  const volume = doneSets.reduce((s, x) => s + x.kg * x.reps, 0);

  // แก้โปรแกรมถาวรของท่าในแถวนี้ (หาตามตำแหน่งก่อน เผื่อมีท่าเดียวกันสองที่)
  function editProgram(ri: number, next: string | null) {
    const id = rows[ri].exercise;
    const at = program[ri]?.exercise === id ? ri : program.findIndex((x) => x.exercise === id);
    if (at < 0) {
      if (next) onProgram([...program, defaultSlot(next)]);
      return;
    }
    onProgram(next ? program.map((x, i) => (i === at ? { ...x, exercise: next } : x)) : program.filter((_, i) => i !== at));
  }

  function patchSet(ri: number, si: number, patch: Partial<SetRow>) {
    setRows(rows.map((r, i) => (i !== ri ? r : { ...r, sets: r.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) })));
  }

  function toggleDone(ri: number, si: number) {
    const s = rows[ri].sets[si];
    const nowDone = !s.done;
    patchSet(ri, si, { done: nowDone });
    if (nowDone) {
      setRestEnd(Date.now() + restLen * 1000);
      // เซตสุดท้ายของท่านี้ → เปิดท่าถัดไป
      const remaining = rows[ri].sets.filter((x, j) => j !== si && !x.done).length;
      if (remaining === 0 && ri < rows.length - 1) setOpen(ri + 1);
    }
  }

  function finish() {
    const before = workouts.filter((w) => w.date <= session.date);
    const maxBefore = (ex: string) => {
      const k = before.flatMap((w) => w.details?.sets ?? []).filter((s) => s.exercise === ex).map((s) => s.kg);
      return k.length ? Math.max(...k) : null;
    };
    const bestByEx = new Map<string, number>();
    for (const s of doneSets) bestByEx.set(s.exercise, Math.max(bestByEx.get(s.exercise) ?? 0, s.kg));
    const prs = [...bestByEx]
      .map(([exercise, kg]) => ({ exercise, kg, prev: maxBefore(exercise) }))
      .filter((p): p is { exercise: string; kg: number; prev: number } => p.prev !== null && p.kg > p.prev);

    onFinish(
      {
        id: newId(),
        date: session.date,
        kind: "weights",
        activity: "weights",
        minutes,
        intensity: session.intensity,
        kcal: Math.round(kcal),
        details: { day: session.day, sets: doneSets },
      },
      { day: session.day, sets: doneSets.length, volume, minutes, kcal, prs },
    );
  }

  const restLeft = restEnd ? restEnd - now : 0;

  return (
    <section className="card session-card">
      <div className="ss-head">
        <div>
          <div className="tw-eyebrow">กำลังเล่น{session.date !== localDate() ? ` · ${session.date}` : ""}</div>
          <h2 className="tw-title">{DAY_TEMPLATES[session.day].name}</h2>
        </div>
        <div className="ss-clock">
          <span className="ss-time">⏱ {mmss(now - session.startedAt)}</span>
          <ConfirmButton className="ghost danger small-btn" label="ยกเลิก" confirmLabel="ทิ้งการฝึกนี้?" onConfirm={onDiscard} />
        </div>
      </div>
      <div className="ss-progress">
        <div className="track">
          <div className="fill" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </div>
        <span>
          {done}/{total} เซต
        </span>
      </div>

      {rows.map((r, ri) => {
        const info = exerciseInfo(r.exercise);
        const last = lastSetsFor(workouts.filter((w) => w.date < session.date), r.exercise);
        const doneN = r.sets.filter((s) => s.done).length;
        const complete = doneN === r.sets.length && r.sets.length > 0;
        const isOpen = open === ri;
        return (
          <div key={ri} className={`exc${isOpen ? " open" : ""}${complete ? " complete" : ""}`}>
            <button className="exc-head" onClick={() => setOpen(isOpen ? -1 : ri)}>
              <Thumb id={r.exercise} />
              <div className="exc-title">
                <strong>{info?.name}</strong>
                <span className="muted small-nm">
                  {MUSCLE_LABEL[info?.muscle ?? "core"]} · เป้า {r.target}
                </span>
              </div>
              <span className={complete ? "exc-count ok" : "exc-count"}>
                {complete ? "✓" : `${doneN}/${r.sets.length}`}
              </span>
            </button>

            {isOpen && (
              <div className="exc-body">
                <div className="exc-tools">
                  <button className="pchip" onClick={() => setDemo(demo === ri ? null : ri)}>
                    {demo === ri ? "▲ ซ่อนท่า" : "▶ ดูท่า"}
                  </button>
                  <button className="pchip" onClick={() => setSwap(swap === ri ? null : ri)}>⇄ เปลี่ยนท่า</button>
                  <ConfirmButton
                    className="pchip"
                    label="ลบท่า"
                    confirmLabel="ลบออกจากโปรแกรม?"
                    onConfirm={() => {
                      editProgram(ri, null);
                      setRows(rows.filter((_, i) => i !== ri));
                      setOpen(-1);
                    }}
                  />
                </div>
                {swap === ri && (
                  <ExercisePicker
                    onPick={(id) => {
                      const fresh = onNewRow(id, r.target, r.sets.length, r.target.split("×")[1] ?? "8-12");
                      editProgram(ri, id);
                      setRows(rows.map((x, i) => (i === ri ? fresh : x)));
                      setSwap(null);
                    }}
                    onCancel={() => setSwap(null)}
                  />
                )}
                {demo === ri && <ExerciseDemo exercise={r.exercise} />}

                <div className="st st-head">
                  <span>เซต</span>
                  <span>ครั้งก่อน</span>
                  <span>{info?.bodyweight ? "+kg" : "kg"}</span>
                  <span>{r.exercise === "plank" ? "วินาที" : "ครั้ง"}</span>
                  <span />
                </div>
                {r.sets.map((s, si) => {
                  const prev = last[si] ?? null;
                  return (
                    <div key={si} className={s.done ? "st done" : "st"}>
                      <span className="st-no">{si + 1}</span>
                      <button
                        className="st-prev"
                        disabled={!prev}
                        onClick={() => prev && patchSet(ri, si, { kg: kgText(prev.kg), reps: String(prev.reps) })}
                        title="แตะเพื่อใช้ค่าครั้งก่อน"
                      >
                        {prev ? `${kgText(prev.kg)}×${prev.reps}` : "–"}
                      </button>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        placeholder="0"
                        value={s.kg}
                        onChange={(e) => patchSet(ri, si, { kg: e.target.value })}
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        value={s.reps}
                        onChange={(e) => patchSet(ri, si, { reps: e.target.value })}
                      />
                      <button className={s.done ? "st-check on" : "st-check"} onClick={() => toggleDone(ri, si)} aria-label="เสร็จเซตนี้">
                        ✓
                      </button>
                    </div>
                  );
                })}
                <div className="exc-foot">
                  <button
                    className="add-set"
                    onClick={() =>
                      setRows(rows.map((x, i) => (i !== ri ? x : { ...x, sets: [...x.sets, { ...(x.sets.at(-1) ?? { kg: "", reps: "10" }), done: false }] })))
                    }
                  >
                    + เพิ่มเซต
                  </button>
                  {r.sets.length > 1 && (
                    <button
                      className="add-set muted-btn"
                      onClick={() => setRows(rows.map((x, i) => (i !== ri ? x : { ...x, sets: x.sets.slice(0, -1) })))}
                    >
                      − ลบเซตสุดท้าย
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}

      <p className="muted small ss-perm">เปลี่ยน เพิ่ม หรือลบท่า จะจำไว้ใช้ครั้งต่อไปด้วย</p>
      {adding ? (
        <ExercisePicker
          onPick={(id) => {
            const slot = defaultSlot(id);
            onProgram([...program, slot]);
            setRows([...rows, onNewRow(id, `${slot.sets}×${slot.reps}`, slot.sets, slot.reps)]);
            setOpen(rows.length);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button className="secondary wide add-ex" onClick={() => setAdding(true)}>
          + เพิ่มท่า
        </button>
      )}

      {/* แถบล่าง: เวลาพัก + จบการฝึก */}
      <div className="ss-foot">
        {restEnd && restLeft > 0 ? (
          <div className="rest">
            <span className="rest-label">พัก</span>
            <span className="rest-time">{mmss(restLeft)}</span>
            <div className="rest-bar">
              <div style={{ width: `${Math.min(100, (restLeft / (restLen * 1000)) * 100)}%` }} />
            </div>
            <button className="pchip" onClick={() => setRestEnd(restEnd + 15000)}>+15</button>
            <button className="pchip" onClick={() => setRestEnd(null)}>ข้าม</button>
          </div>
        ) : (
          <div className="rest idle">
            <span className="muted small-nm">พักระหว่างเซต</span>
            {REST_OPTIONS.map((s) => (
              <button key={s} className={restLen === s ? "pchip on" : "pchip"} onClick={() => setRestLen(s)}>
                {s / 60} นาที
              </button>
            ))}
          </div>
        )}

        <div className="ss-finish">
          <div className="ss-stats">
            <div>
              <strong>{done}</strong>
              <span>เซต</span>
            </div>
            <div>
              <strong>{fmt(volume)}</strong>
              <span>kg รวม</span>
            </div>
            <div>
              <strong className="accent-t">−{fmt(kcal)}</strong>
              <span>kcal</span>
            </div>
          </div>
          <details className="ss-more">
            <summary>
              {minutes} นาที · {INTENSITIES.find((i) => i.id === session.intensity)?.label}
              {minutesInput === null && elapsedMin >= 10 && " (จับเวลาอัตโนมัติ)"}
            </summary>
            <div className="ex-min">
              <div className="gram-input">
                <input
                  type="number"
                  inputMode="numeric"
                  value={minutesInput ?? String(autoMinutes)}
                  onChange={(e) => setMinutesInput(e.target.value)}
                />
                <span>นาที</span>
              </div>
              <div className="seg" style={{ flex: 1, margin: 0 }}>
                {INTENSITIES.map((i) => (
                  <button
                    key={i.id}
                    className={session.intensity === i.id ? "on" : ""}
                    onClick={() => onChange({ ...session, intensity: i.id })}
                  >
                    {i.label}
                  </button>
                ))}
              </div>
            </div>
          </details>
          <button className="primary" disabled={doneSets.length === 0 || minutes <= 0} onClick={finish}>
            {doneSets.length === 0 ? "กด ✓ เซตที่เล่นเสร็จก่อน" : "✓ จบการฝึก"}
          </button>
        </div>
      </div>
    </section>
  );
}

// ---------- สรุปหลังเล่นจบ ----------
function SummaryCard({ s, onClose }: { s: Summary; onClose: () => void }) {
  return (
    <section className="card summary-card">
      <div className="sum-emoji">{s.prs.length ? "🏆" : "🎉"}</div>
      <h2 className="tw-title">เยี่ยม! จบ {DAY_TEMPLATES[s.day].name}</h2>
      <dl className="tiles">
        <div>
          <dt>เวลา</dt>
          <dd>{s.minutes}</dd>
          <span>นาที</span>
        </div>
        <div>
          <dt>เซต</dt>
          <dd>{s.sets}</dd>
          <span>ปริมาณ {fmt(s.volume)} kg</span>
        </div>
        <div>
          <dt>เผาเพิ่ม</dt>
          <dd>{fmt(s.kcal)}</dd>
          <span>kcal</span>
        </div>
      </dl>
      {s.prs.length > 0 && (
        <div className="pr-list">
          <strong>สถิติใหม่!</strong>
          {s.prs.map((p) => (
            <div key={p.exercise} className="pr-row">
              <span>🏆 {exerciseInfo(p.exercise)?.name}</span>
              <span>
                {kgText(p.prev)} → <strong>{kgText(p.kg)} kg</strong>
              </span>
            </div>
          ))}
        </div>
      )}
      <button className="secondary wide" style={{ marginTop: 12 }} onClick={onClose}>
        ปิด
      </button>
    </section>
  );
}

// =====================================================================
// ตารางประจำสัปดาห์
// =====================================================================
export function ScheduleCard({
  plan,
  date,
  custom,
  workouts,
  onSaveCustom,
}: {
  plan: ExercisePlan;
  date: string;
  custom: ProgramCustom;
  workouts: Workout[];
  onSaveCustom: (c: ProgramCustom) => void;
}) {
  const schedule = weeklySchedule(plan.weightDays, plan.cardioDays);
  const today = weekdayOf(date);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const sel = openDay !== null ? schedule[openDay] : null;

  // วันไหนของสัปดาห์นี้เล่นไปแล้ว
  const { start } = weekRange(date);
  const doneDays = new Set(
    workouts
      .filter((w) => w.date >= start && w.date <= localDate(new Date(new Date(start + "T12:00:00").getTime() + 6 * 86400000)))
      .map((w) => weekdayOf(w.date) * 10 + (w.kind === "weights" ? 1 : 2)),
  );

  return (
    <section className="card">
      <div className="review-head">
        <h2>ตารางสัปดาห์นี้</h2>
        {plan.weightDays > 0 && <span className="muted small-nm">{SPLIT_NAME[plan.weightDays]}</span>}
      </div>
      <div className="week-grid">
        {schedule.map((d) => {
          const wDone = doneDays.has(d.weekday * 10 + 1);
          const cDone = doneDays.has(d.weekday * 10 + 2);
          const isDone = (d.weight ? wDone : true) && (d.cardio ? cDone : true) && (d.weight || d.cardio);
          return (
            <button
              key={d.weekday}
              className={`wd${d.weekday === today ? " today" : ""}${openDay === d.weekday ? " sel" : ""}${!d.weight && !d.cardio ? " rest" : ""}${isDone ? " done" : ""}`}
              onClick={() => {
                setOpenDay(openDay === d.weekday ? null : d.weekday);
                setEditing(false);
              }}
            >
              <span className="wd-name">{WEEKDAYS_SHORT[d.weekday]}</span>
              <span className="wd-icon">{isDone ? "✓" : d.weight ? "🏋️" : d.cardio ? "🏃" : "😴"}</span>
              <span className="wd-main">{d.weight ? DAY_TEMPLATES[d.weight].name.replace("Full Body", "Full") : d.cardio ? "คาร์ดิโอ" : "พัก"}</span>
            </button>
          );
        })}
      </div>

      {sel && (
        <div className="day-detail">
          <div className="review-head">
            <strong>
              วัน{sel.label}: {sel.weight ? DAY_TEMPLATES[sel.weight].name : sel.cardio ? "คาร์ดิโอ" : "พัก"}
              {sel.weight && sel.cardio && " + คาร์ดิโอ"}
            </strong>
            {sel.weight && (
              <button className="ghost goal-edit" onClick={() => setEditing(!editing)}>
                {editing ? "เสร็จ" : "✎ เลือกท่า"}
              </button>
            )}
          </div>
          {sel.weight ? (
            <>
              <p className="muted small-nm">{DAY_TEMPLATES[sel.weight].focus}</p>
              <ProgramDay
                day={sel.weight}
                custom={custom}
                editing={editing}
                onChange={(ids) => onSaveCustom({ ...custom, [sel.weight!]: ids })}
                onReset={() => {
                  const next = { ...custom };
                  delete next[sel.weight!];
                  onSaveCustom(next);
                }}
              />
            </>
          ) : sel.cardio ? (
            <p className="muted small-nm">คาร์ดิโอ {plan.cardioMinutes} นาที</p>
          ) : (
            <p className="muted small-nm">วันพัก กล้ามเนื้อซ่อมแซมและโตในวันนี้ เดินเล่นเบาๆ ได้</p>
          )}
        </div>
      )}
      {plan.weightDays === 0 && <p className="muted small">ยังไม่ได้ตั้งวันเล่นเวท แก้ได้ที่ &quot;แผนต่อสัปดาห์&quot; ด้านล่าง</p>}
    </section>
  );
}

function ProgramDay({
  day,
  custom,
  editing,
  workouts = [],
  onChange,
  onReset,
  onDeleteExercise,
}: {
  day: DayKey;
  custom: ProgramCustom;
  editing: boolean;
  workouts?: Workout[];
  onChange: (slots: Slot[]) => void;
  onReset: () => void;
  onDeleteExercise?: (id: string) => void;
}) {
  const slots = slotsFor(day, custom);
  const [show, setShow] = useState<number | null>(null);
  if (editing) return <ProgramEditor slots={slots} isCustom={!!custom[day]} onChange={onChange} onReset={onReset} onDeleteExercise={onDeleteExercise} />;
  return (
    <ul className="tw-list prog-list">
      {slots.map((s, i) => {
        const info = exerciseInfo(s.exercise);
        return (
          <li key={i} className="prog-item">
              <>
                <button className="prog-row" onClick={() => setShow(show === i ? null : i)}>
                  <Thumb id={s.exercise} size={44} />
                  <div className="tw-ex">
                    <span className="tw-ex-name">{info?.name}</span>
                    <span className="muted small-nm">
                      {s.sets} × {s.reps}
                      {(() => {
                        const last = lastSetsFor(workouts, s.exercise);
                        const best = last.length ? last.reduce((a, b) => (b.kg > a.kg ? b : a)) : null;
                        return best ? ` · ล่าสุด ${kgText(best.kg)} kg` : ` · ${MUSCLE_LABEL[info?.muscle ?? "core"]}`;
                      })()}
                    </span>
                  </div>
                  <span className="demo-link">{show === i ? "▲" : "▶ ดูท่า"}</span>
                </button>
                {show === i && <ExerciseDemo exercise={s.exercise} compact />}
              </>
          </li>
        );
      })}
    </ul>
  );
}

const REPS_OK = /^\d{1,3}(-\d{1,3})?$/;

// ช่วงจำนวนครั้ง เช่น 8-12 หรือ 10: บันทึกเมื่อพิมพ์เสร็จ ถ้ารูปแบบผิดกลับเป็นค่าเดิม
function RepsInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    const v = (text ?? value).replace(/\s/g, "").replace("–", "-");
    if (REPS_OK.test(v) && v !== value) onChange(v);
    setText(null);
  };
  return (
    <input
      aria-label={label}
      maxLength={7}
      value={text ?? value}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

// แก้โปรแกรมของวัน: เปลี่ยน/เพิ่ม/ลบ/เรียงท่า และตั้งเซต × ครั้ง (บันทึกถาวรทันที)
function ProgramEditor({
  slots,
  isCustom,
  onChange,
  onReset,
  onDeleteExercise,
}: {
  slots: Slot[];
  isCustom: boolean;
  onChange: (slots: Slot[]) => void;
  onReset: () => void;
  onDeleteExercise?: (id: string) => void;
}) {
  const my = useContext(MyExercises);
  const mine = my.list.filter((x) => !x.hidden);
  const [adding, setAdding] = useState(false);
  const [creatingFor, setCreatingFor] = useState<number | null>(null);
  const [editEx, setEditEx] = useState<string | null>(null);

  const patch = (i: number, p: Partial<Slot>) => onChange(slots.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const move = (i: number, by: number) => {
    const next = [...slots];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };

  return (
    <>
      <p className="muted small">แก้แล้วบันทึกถาวรทันที ใช้กับทุกครั้งที่ถึงวันนี้</p>
      <ul className="tw-list prog-list">
        {slots.map((s, i) => {
          const name = exerciseInfo(s.exercise)?.name ?? "ท่านี้";
          return (
            <li key={i} className="prog-slot">
              {creatingFor === i ? (
                <ExerciseForm
                  onDone={(id) => {
                    patch(i, { exercise: id });
                    setCreatingFor(null);
                  }}
                  onCancel={() => setCreatingFor(null)}
                />
              ) : (
                <>
                  <div className="prog-edit">
                    <Thumb key={s.exercise} id={s.exercise} size={40} />
                    <select
                      aria-label={`ท่าที่ ${i + 1}`}
                      value={s.exercise}
                      onChange={(e) => (e.target.value === NEW ? setCreatingFor(i) : patch(i, { exercise: e.target.value }))}
                    >
                      <option value={NEW}>＋ สร้างท่าใหม่เอง</option>
                      <ExerciseOptions />
                    </select>
                    <button className="icon small" onClick={() => onChange(slots.filter((_, j) => j !== i))} aria-label={`เอา ${name} ออก`}>
                      ×
                    </button>
                  </div>
                  <div className="prog-nums">
                    <button className="icon small" disabled={s.sets <= 1} onClick={() => patch(i, { sets: s.sets - 1 })} aria-label="ลดเซต">
                      −
                    </button>
                    <span>
                      <b>{s.sets}</b> เซต
                    </span>
                    <button className="icon small" disabled={s.sets >= 10} onClick={() => patch(i, { sets: s.sets + 1 })} aria-label="เพิ่มเซต">
                      +
                    </button>
                    <span>×</span>
                    <RepsInput value={s.reps} onChange={(reps) => patch(i, { reps })} label={`จำนวนครั้งของ ${name}`} />
                    <span>{s.exercise === "plank" ? "วิ" : "ครั้ง"}</span>
                    <span className="prog-move">
                      <button className="icon small" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`เลื่อน ${name} ขึ้น`}>
                        ↑
                      </button>
                      <button className="icon small" disabled={i === slots.length - 1} onClick={() => move(i, 1)} aria-label={`เลื่อน ${name} ลง`}>
                        ↓
                      </button>
                    </span>
                  </div>
                </>
              )}
            </li>
          );
        })}
        <li className="prog-actions">
          {adding ? (
            <ExercisePicker
              onPick={(id) => {
                onChange([...slots, defaultSlot(id)]);
                setAdding(false);
              }}
              onCancel={() => setAdding(false)}
            />
          ) : (
            <>
              <button className="pchip" onClick={() => setAdding(true)}>
                + เพิ่มท่า
              </button>
              {isCustom && <ConfirmButton className="pchip" label="คืนค่าเริ่มต้น" confirmLabel="ทิ้งที่แก้ไว้?" onConfirm={onReset} />}
            </>
          )}
        </li>
      </ul>

      {mine.length > 0 && (
        <details className="my-ex">
          <summary>ท่าที่ฉันสร้าง ({mine.length})</summary>
          <ul className="tw-list">
            {mine.map((x) => (
              <li key={x.id}>
                {editEx === x.id ? (
                  <ExerciseForm initial={x} onDone={() => setEditEx(null)} onCancel={() => setEditEx(null)} />
                ) : (
                  <div className="my-ex-row">
                    <span>
                      {x.name}
                      <small className="muted">
                        {" "}
                        · {MUSCLE_LABEL[x.muscle]}
                        {x.equip && ` · ${x.equip}`}
                      </small>
                    </span>
                    <button className="pchip" onClick={() => setEditEx(x.id)}>
                      ✎ แก้
                    </button>
                    <ConfirmButton
                      className="pchip"
                      label="ลบ"
                      ariaLabel={`ลบ ${x.name}`}
                      confirmLabel="ลบจากทุกวัน?"
                      onConfirm={() => {
                        my.save(my.list.map((y) => (y.id === x.id ? { ...y, hidden: true } : y)));
                        onDeleteExercise?.(x.id);
                      }}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

// =====================================================================
// สถิติสัปดาห์นี้
// =====================================================================
export function LiftStats({ workouts, date }: { workouts: Workout[]; date: string }) {
  const s = useMemo(() => weeklyLiftStats(workouts, date), [workouts, date]);
  if (s.stats.length === 0) {
    return (
      <section className="card">
        <h2>สถิติเวทสัปดาห์นี้</h2>
        <div className="empty">
          <div className="empty-icon">📈</div>
          <div className="muted">บันทึกน้ำหนักแต่ละเซต แล้วจะเห็นว่าหนักสุดกี่ kg และทำลายสถิติหรือยัง</div>
        </div>
      </section>
    );
  }
  const volDiff = s.lastVolume > 0 ? ((s.volume - s.lastVolume) / s.lastVolume) * 100 : null;
  const prs = s.stats.filter((x) => x.isPR);
  return (
    <section className="card">
      <h2>สถิติเวทสัปดาห์นี้</h2>
      <dl className="tiles">
        <div>
          <dt>ปริมาณรวม</dt>
          <dd>{fmt(s.volume)}</dd>
          <span>
            kg{" "}
            {volDiff !== null && (
              <b className={volDiff >= 0 ? "up" : "down"}>
                {volDiff >= 0 ? "▲" : "▼"}
                {Math.abs(volDiff).toFixed(0)}%
              </b>
            )}
          </span>
        </div>
        <div>
          <dt>ท่าที่เล่น</dt>
          <dd>{s.stats.length}</dd>
          <span>ท่า</span>
        </div>
        <div>
          <dt>สถิติใหม่</dt>
          <dd>{prs.length}</dd>
          <span>ท่า 🏆</span>
        </div>
      </dl>

      <ul className="lift-list">
        {s.stats.map((x) => {
          const diff = x.prevBestKg !== null ? x.best.kg - x.prevBestKg : null;
          return (
            <li key={x.exercise} className={x.isPR ? "pr-item" : ""}>
              <Thumb id={x.exercise} size={40} />
              <div className="tw-ex">
                <span className="tw-ex-name">
                  {exerciseInfo(x.exercise)?.name}
                  {x.isPR && <span className="pr"> 🏆 PR</span>}
                </span>
                <span className="muted small-nm">
                  {x.sets} เซต · 1RM~ {fmt(x.bestE1rm)} kg
                  {x.prevBestKg !== null && ` · สัปดาห์ก่อน ${kgText(x.prevBestKg)}`}
                </span>
              </div>
              <div className="lift-best">
                <strong>{kgText(x.best.kg)}</strong>
                <span>kg × {x.best.reps}</span>
                {diff !== null && diff !== 0 && (
                  <b className={diff > 0 ? "up" : "down"}>
                    {diff > 0 ? "▲" : "▼"}
                    {kgText(Math.abs(diff))}
                  </b>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="muscle-sets">
        <span className="muted small-nm">เซตต่อกล้ามเนื้อ (แนะนำ 10–20 เซต/สัปดาห์)</span>
        <div className="mbars">
          {s.muscleSets.map(([m, n]) => (
            <div key={m} className="mbar">
              <span>{MUSCLE_LABEL[m]}</span>
              <div className="track">
                <div className={n >= 10 ? "fill" : "fill low"} style={{ width: `${Math.min(100, (n / 20) * 100)}%` }} />
              </div>
              <span className="mbar-n">{n}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// สรุปเซตในรายการออกกำลังกายของวัน
export function SetsSummary({ w, onDelete }: { w: Workout; onDelete: () => void }) {
  const sets = w.details?.sets ?? [];
  const byEx = new Map<string, { kg: number; reps: number }[]>();
  for (const s of sets) byEx.set(s.exercise, [...(byEx.get(s.exercise) ?? []), s]);
  return (
    <div className="sets-sum">
      <div className="wk-row">
        <span className="time">🏋️</span>
        <span className="mt">
          {w.details?.day ? DAY_TEMPLATES[w.details.day as DayKey]?.name ?? "เวทเทรนนิ่ง" : "เวทเทรนนิ่ง"}
          <small>
            {w.minutes} นาที · {sets.length} เซต
          </small>
        </span>
        <span className="kcal">−{fmt(w.kcal)}</span>
        <ConfirmButton label="×" ariaLabel="ลบ" onConfirm={onDelete} />
      </div>
      {byEx.size > 0 && (
        <ul className="sub">
          {[...byEx].map(([ex, list]) => (
            <li key={ex}>
              <span>{exerciseInfo(ex)?.name}</span>
              <span>{list.map((s) => `${kgText(s.kg)}×${s.reps}`).join(", ")}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
