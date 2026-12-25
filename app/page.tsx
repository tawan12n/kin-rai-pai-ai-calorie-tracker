"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_FREQUENT, FOODS, FOOD_CATS, type Food } from "@/lib/foods";
import {
  itemTotals,
  per100FromDb,
  quickKey,
  sumTotals,
  type GoalEntry,
  type Meal,
  type MealItem,
  type QuickSettings,
  type CustomFood,
  type CustomCat,
} from "@/lib/types";
import PickFoods from "./PickFoods";
import ScanPanel from "./ScanPanel";
import MacroFill from "./MacroFill";
import MealEditor from "./MealEditor";
import { localDate, localTime, newId, resizeImage, store, type Preset } from "@/lib/storage";
import { GOALS, calcPlan, dayTarget, finishDate, macrosFor, type Profile } from "@/lib/profile";
import { AuthError, authRequest, cachedData, flushOutbox, loadData, pendingCount, persist, saveSetting, upsertById, type AccountUser, type AppData, type Backend, type Mutation, type Snapshot } from "@/lib/data";
import { AccountPanel, AuthScreen } from "./AuthScreen";
import { registerExercises, type CustomExercise, type ProgramCustom } from "@/lib/training";
import type { Workout } from "@/lib/exercise";
import ExerciseTab from "./ExerciseTab";
import ConfirmButton from "./ConfirmButton";
import CalcBreakdown from "./CalcBreakdown";
import QuickManager, { shortName } from "./QuickManager";
import RefinePanel from "./RefinePanel";
import GoalWizard from "./GoalWizard";
import History from "./History";
import Dashboard from "./Dashboard";
import CalendarPicker from "./CalendarPicker";

type Draft = { title: string; items: MealItem[]; notes: string };

const r = Math.round;

function shiftDate(date: string, days: number) {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() + days);
  return localDate(d);
}

function thaiDate(date: string) {
  if (date === localDate()) return "วันนี้";
  if (date === shiftDate(localDate(), -1)) return "เมื่อวาน";
  return new Date(date + "T12:00:00").toLocaleDateString("th-TH", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export default function Home() {
  const [ready, setReady] = useState(false);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [goals, setGoals] = useState<GoalEntry[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [program, setProgram] = useState<ProgramCustom>({});
  const [quick, setQuick] = useState<QuickSettings>({ pinned: [], hidden: [] });
  const [customFoods, setCustomFoods] = useState<CustomFood[]>([]);
  const [customCats, setCustomCats] = useState<CustomCat[]>([]);
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([]);
  const [manageQuick, setManageQuick] = useState(false);
  const [backend, setBackend] = useState<Backend>("local");
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  // ยังไม่ได้ล็อกอิน: แสดงหน้าเข้าสู่ระบบแทนแอป (null = เข้าแล้ว)
  const [locked, setLocked] = useState<string | null>(null);
  const [account, setAccount] = useState<AccountUser | null>(null);
  const [date, setDate] = useState(localDate());
  const [showWizard, setShowWizard] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const [view, setView] = useState<"home" | "exercise" | "dashboard">("home");
  const [showCal, setShowCal] = useState(false);
  const [showCalc, setShowCalc] = useState(false);
  const [fillMacro, setFillMacro] = useState<"protein" | "carbs" | "fat" | null>(null);
  const [addMode, setAddMode] = useState<"type" | "photo" | "pick" | "scan">("type");

  // เป้าปัจจุบัน = แถวล่าสุดในประวัติเป้าหมาย
  const currentGoal = goals.at(-1) ?? null;
  const goal = currentGoal?.targetKcal ?? 2000;
  const profile = useMemo(
    () => [...goals].reverse().find((g) => g.profile)?.profile ?? null,
    [goals],
  );

  const [image, setImage] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingMeal, setEditingMeal] = useState<string | null>(null); // id มื้อที่กำลังแก้
  const [savePreset, setSavePreset] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function show(d: AppData) {
    setMeals(d.meals);
    setPresets(d.presets);
    setGoals(d.goals);
    setWorkouts(d.workouts);
    setProgram((d.settings.program as ProgramCustom) ?? {});
    const q = d.settings.quick as Partial<QuickSettings> | undefined;
    setQuick({ pinned: q?.pinned ?? [], hidden: q?.hidden ?? [] });
    setCustomFoods((d.settings.customFoods as CustomFood[]) ?? []);
    setCustomCats((d.settings.customCats as CustomCat[]) ?? []);
    const ex = (d.settings.customExercises as CustomExercise[]) ?? [];
    registerExercises(ex);
    setCustomExercises(ex);
    setBackend(d.backend);
  }

  async function reload() {
    try {
      const d = await loadData();
      show(d);
      setAccount(d.user ?? null);
      setLocked(null);
      setSyncMsg(d.warning ?? null);
      if (!d.goals.some((g) => g.profile)) setShowWizard(true); // ครั้งแรก: ถามเป้าหมายก่อน
      if (d.user && pendingCount() > 0) setSyncMsg((await flushOutbox()) ?? d.warning ?? null); // ส่งรายการที่ค้างจากครั้งก่อน
    } catch (e) {
      if (e instanceof AuthError) {
        setLocked(e.message);
        return;
      }
    } finally {
      setReady(true);
    }
  }

  useEffect(() => {
    // แสดงข้อมูลที่เก็บไว้ในเครื่องทันที ไม่ปล่อยจอว่างรอเน็ต แล้วค่อยอัปเดตจากฐานข้อมูล
    const cached = cachedData();
    if (cached?.goals.some((g) => g.profile)) {
      show(cached);
      setReady(true);
    }
    reload();
  }, []);

  // แอปเปิดค้างข้ามคืน: ถ้ากำลังดู "วันนี้" อยู่ ให้เลื่อนไปวันใหม่เอง (ไม่อย่างนั้นมื้อเช้าจะลงเป็นของเมื่อวาน)
  // และส่งรายการที่ค้างเมื่อกลับมาออนไลน์หรือกลับมาเปิดแอป
  const todayRef = useRef(localDate());
  useEffect(() => {
    if (locked !== null || !ready) return;
    const checkDay = () => {
      const now = localDate();
      const prev = todayRef.current;
      if (now === prev) return;
      todayRef.current = now;
      setDate((d) => (d === prev ? now : d));
    };
    const send = async () => {
      if (pendingCount() > 0) setSyncMsg(await flushOutbox());
    };
    const onShow = () => {
      if (document.visibilityState !== "visible") return;
      checkDay();
      send();
    };
    checkDay();
    const t = setInterval(checkDay, 30_000);
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("online", send);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("online", send);
    };
  }, [locked, ready]);

  async function logout() {
    // ออกจากระบบจะล้างข้อมูลในเครื่อง ถ้ายังมีรายการที่ไม่ได้ส่ง ให้ส่งก่อน ไม่อย่างนั้นหาย
    if (pendingCount() > 0) await flushOutbox();
    if (pendingCount() > 0) {
      setSyncMsg(`ยังออกจากระบบไม่ได้ มี ${pendingCount()} รายการที่ยังไม่ได้ส่งขึ้นฐานข้อมูล ต่อเน็ตแล้วลองใหม่`);
      return;
    }
    await authRequest("logout").catch(() => {});
    store.clearAll(); // ไม่ทิ้งข้อมูลไว้ในเครื่องให้คนต่อไปเห็น
    setMeals([]);
    setPresets([]);
    setGoals([]);
    setWorkouts([]);
    setProgram({});
    setQuick({ pinned: [], hidden: [] });
    setCustomFoods([]);
    setCustomCats([]);
    registerExercises([]);
    setCustomExercises([]);
    setAccount(null);
    setDraft(null);
    setShowSettings(false);
    setShowWizard(false);
    setLocked("ออกจากระบบแล้ว");
  }

  const plan = useMemo(() => (profile ? calcPlan(profile) : null), [profile]);

  // บันทึกการเปลี่ยนแปลง: อัปเดตหน้าจอทันที แล้วส่งขึ้นฐานข้อมูล
  async function commit(
    next: Partial<Snapshot>,
    mutation: Mutation,
  ) {
    const all: Snapshot = {
      meals: next.meals ?? meals,
      presets: next.presets ?? presets,
      goals: next.goals ?? goals,
      workouts: next.workouts ?? workouts,
    };
    if (next.meals) setMeals(next.meals);
    if (next.presets) setPresets(next.presets);
    if (next.goals) setGoals(next.goals);
    if (next.workouts) setWorkouts(next.workouts);
    const err = await persist(all, mutation);
    setSyncMsg(err);
  }

  function addGoal(targetKcal: number, prof: Profile | null) {
    const entry: GoalEntry = { id: newId(), createdAt: new Date().toISOString(), targetKcal, profile: prof };
    commit({ goals: [...goals, entry] }, { action: "addGoal", goal: entry });
  }

  function saveWorkout(w: Workout) {
    commit({ workouts: upsertById(workouts, w) }, { action: "saveWorkout", workout: w });
  }
  function deleteWorkout(id: string) {
    commit({ workouts: workouts.filter((w) => w.id !== id) }, { action: "deleteWorkout", id });
  }
  // แก้แผนออกกำลังกาย → คำนวณเป้าแคลใหม่ แล้วเก็บเป็นแถวใหม่ในประวัติเป้าหมาย
  function saveExercisePlan(p: Profile) {
    addGoal(Math.round(calcPlan(p).target), p);
  }

  function finishWizard(input: Profile, target: number) {
    addGoal(target, { ...input, startedAt: localDate() });
    setShowWizard(false);
    setShowSettings(false);
  }

  // ---------- อัปเดตน้ำหนัก ----------
  const [weightInput, setWeightInput] = useState<string | null>(null);
  const newWeight = Number(weightInput);
  const validWeight = newWeight >= 25 && newWeight <= 300;

  // น้ำหนักเริ่มต้นของเป้าปัจจุบัน: ย้อนดูประวัติจนกว่าเป้า/น้ำหนักเป้าหมายจะเปลี่ยน
  const journey = useMemo(() => {
    if (!profile?.targetWeightKg) return null;
    let start = profile.weightKg;
    for (let i = goals.length - 1; i >= 0; i--) {
      const p = goals[i].profile;
      if (!p) continue;
      if (p.goal !== profile.goal || p.targetWeightKg !== profile.targetWeightKg) break;
      start = p.weightKg;
    }
    const losing = profile.targetWeightKg < start;
    const total = Math.abs(start - profile.targetWeightKg);
    const done = losing ? start - profile.weightKg : profile.weightKg - start;
    return { start, total, done, losing, pct: total > 0 ? (done / total) * 100 : 0 };
  }, [goals, profile]);

  const lastWeighDays = useMemo(() => {
    const last = [...goals].reverse().find((g) => g.profile);
    if (!last) return null;
    const d = new Date(localDate(new Date(last.createdAt)) + "T12:00:00");
    return Math.round((new Date(localDate() + "T12:00:00").getTime() - d.getTime()) / 86400000);
  }, [goals]);

  function updateWeight() {
    if (!profile || !validWeight) return;
    // น้ำหนักเปลี่ยน → BMR/TDEE เปลี่ยน → คำนวณเป้า kcal ใหม่ และนับระยะเวลาจากวันนี้
    const next: Profile = { ...profile, weightKg: Math.round(newWeight * 10) / 10, startedAt: localDate() };
    addGoal(Math.round(calcPlan(next).target), next);
    setWeightInput(null);
  }

  function saveGoalInput() {
    const g = Math.round(Number(goalInput));
    setGoalInput("");
    if (g >= 800 && g <= 8000 && g !== goal) addGoal(g, profile);
  }

  const dayMeals = useMemo(
    () => meals.filter((m) => m.date === date).sort((a, b) => a.time.localeCompare(b.time)),
    [meals, date],
  );
  const dayTotals = useMemo(() => sumTotals(dayMeals.flatMap((m) => m.items)), [dayMeals]);
  const dayBurn = useMemo(
    () => workouts.filter((w) => w.date === date).reduce((s, w) => s + w.kcal, 0),
    [workouts, date],
  );


  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setImage(await resizeImage(file));
    } catch {
      setError("เปิดรูปไม่ได้ ลองรูปอื่น");
    }
  }

  // คำนวณใหม่จากรายละเอียดที่ผู้ใช้ใส่เพิ่ม (ใช้รูปเดิมถ้ามี)
  async function refine(detail: string) {
    await analyze(detail);
  }

  async function analyze(override?: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          image,
          note: override ?? note,
          userFoods: customFoods.map((f) => ({ id: f.id, name: f.name, unit: f.unit, grams: f.grams, per100: f.per100 })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) setLocked("เซสชันหมดอายุ เข้าสู่ระบบอีกครั้ง");
        throw new Error(data.error || "เกิดข้อผิดพลาด");
      }
      setDraft({ title: data.title, items: data.items, notes: data.notes });
      if (data.items.length === 0) setError(data.notes || "ไม่พบอาหารในรูป");
    } catch (e) {
      setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }

  function updateItem(i: number, patch: Partial<MealItem>) {
    if (!draft) return;
    setDraft({ ...draft, items: draft.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  }

  function addDbItem(foodId: string) {
    const food = FOODS.find((f) => f.id === foodId);
    const per100 = per100FromDb(foodId);
    if (!food || !per100) return;
    const grams = "gramsPerUnit" in food ? food.gramsPerUnit : 100;
    addMealItem({ foodId, name: food.name, grams, weighed: true, per100 });
  }

  function addMealItem(item: MealItem) {
    setDraft((d) => (d ? { ...d, items: [...d.items, item] } : { title: item.name, items: [item], notes: "" }));
    setTimeout(() => document.getElementById("add-meal")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  // ---------- กินบ่อย: ปักหมุดเอง + อัตโนมัติจากประวัติ ----------
  function saveQuick(q: QuickSettings) {
    setQuick(q);
    saveSetting("quick", q).then((e) => e && setSyncMsg(e));
  }
  const isPinned = (it: MealItem) => quick.pinned.some((p) => quickKey(p) === quickKey(it));
  function togglePin(it: MealItem) {
    const key = quickKey(it);
    if (isPinned(it)) saveQuick({ ...quick, pinned: quick.pinned.filter((p) => quickKey(p) !== key) });
    else
      saveQuick({
        pinned: [...quick.pinned, { ...it, weighed: true }],
        hidden: quick.hidden.filter((h) => h !== key), // ปักหมุดแล้วไม่ซ่อน
      });
  }
  function hideAuto(key: string) {
    saveQuick({ ...quick, hidden: [...new Set([...quick.hidden, key])] });
  }
  function movePin(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= quick.pinned.length) return;
    const next = [...quick.pinned];
    [next[i], next[j]] = [next[j], next[i]];
    saveQuick({ ...quick, pinned: next });
  }

  // อาหารที่กินบ่อย (อัตโนมัติ): นับจากประวัติ ใช้น้ำหนักค่ากลาง ถ้ายังมีน้อยเติมด้วยเมนูพื้นฐาน
  // ไม่รวมรายการที่ปักหมุดไว้แล้ว หรือที่ผู้ใช้ซ่อน
  const frequent = useMemo(() => {
    const skip = new Set([...quick.hidden, ...quick.pinned.map(quickKey)]);
    const map = new Map<string, { item: MealItem; count: number; grams: number[] }>();
    for (const m of meals) {
      for (const it of m.items) {
        const key = quickKey(it);
        if (skip.has(key)) continue;
        const e = map.get(key) ?? { item: it, count: 0, grams: [] };
        e.count += 1;
        e.grams.push(it.grams);
        e.item = it; // ใช้ค่าล่าสุด
        map.set(key, e);
      }
    }
    const list = [...map.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 8)
      .map(([key, e]) => {
        const sorted = [...e.grams].sort((a, b) => a - b);
        const grams = Math.round(sorted[Math.floor(sorted.length / 2)]); // ค่ากลาง
        return { key, item: { ...e.item, grams, weighed: true } };
      });
    for (const id of DEFAULT_FREQUENT) {
      if (list.length + quick.pinned.length >= 6) break;
      if (list.some((x) => x.key === id) || skip.has(id)) continue;
      const food = FOODS.find((f) => f.id === id);
      const per100 = per100FromDb(id);
      if (!food || !per100) continue;
      const f: Food = food;
      list.push({ key: id, item: { foodId: id, name: f.name, grams: f.gramsPerUnit ?? 100, weighed: true, per100 } });
    }
    return list;
  }, [meals, quick]);

  function saveDraft() {
    if (!draft || draft.items.length === 0) return;
    const now = new Date();
    const meal: Meal = {
      id: newId(),
      date,
      time: localTime(now),
      title: draft.title || "มื้ออาหาร",
      items: draft.items.filter((it) => it.grams > 0),
    };
    const preset: Preset | null = savePreset ? { id: newId(), title: meal.title, items: meal.items } : null;
    const all = { meals: [...meals, meal], presets: preset ? [...presets, preset] : presets, goals, workouts };
    setMeals(all.meals);
    setPresets(all.presets);
    (async () => {
      let err = await persist(all, { action: "saveMeal", meal });
      if (preset) err = await persist(all, { action: "savePreset", preset });
      setSyncMsg(err);
    })();
    resetInput();
  }

  function resetInput() {
    setDraft(null);
    setImage(null);
    setNote("");
    setError(null);
    setSavePreset(false);
  }

  function applyPreset(p: Preset) {
    setDraft({ title: p.title, items: p.items.map((it) => ({ ...it })), notes: "" });
  }

  function deletePreset(id: string) {
    commit({ presets: presets.filter((p) => p.id !== id) }, { action: "deletePreset", id });
  }

  function updateMeal(m: Meal) {
    commit({ meals: upsertById(meals, m) }, { action: "saveMeal", meal: m });
    setEditingMeal(null);
  }

  function deleteMeal(id: string) {
    commit({ meals: meals.filter((m) => m.id !== id) }, { action: "deleteMeal", id });
  }

  if (!ready) return null;

  if (showWizard) {
    return (
      <main>
        <header className="top">
          <h1>กินไรไป</h1>
        </header>
        {!profile && (
          <p className="intro">
            ก่อนเริ่ม ขอถามสั้นๆ 4 ข้อ เพื่อคำนวณว่าคุณควรกินวันละกี่ kcal
          </p>
        )}
        <GoalWizard
          initial={profile}
          onDone={finishWizard}
          onCancel={profile ? () => setShowWizard(false) : undefined}
        />
        {!profile && (
          <button className="ghost skip" onClick={() => setShowWizard(false)}>
            ข้ามไปก่อน (ใช้เป้า {goal.toLocaleString()} kcal)
          </button>
        )}
      </main>
    );
  }


  // แคลที่ได้กินเพิ่มจากการออกกำลังกาย (ตาม % กินชดเชย)
  const eatBack = plan && profile?.lifestyle && profile.exercise ? plan.eatBackPct / 100 : 0;
  // กินได้วันนี้: โหมด daily = max(BMR, ใช้ไปทั้งวัน − ส่วนที่ขาด)
  // (ถ้าตั้งเป้าเองในหน้าตั้งค่า จะเลื่อนตามส่วนต่างนั้น)
  const dayGoal =
    plan && plan.targetMode === "daily" && profile?.lifestyle && profile.exercise
      ? dayTarget(plan, dayBurn) + (goal - Math.round(plan.target))
      : goal + dayBurn * eatBack;
  const exerciseBonus = Math.round(dayGoal - goal) || 0; // || 0 กันแสดง "-0"
  const remaining = dayGoal - dayTotals.kcal;
  const over = remaining < 0;
  const draftTotals = draft ? sumTotals(draft.items) : null;
  const goalInfo = profile ? GOALS.find((g) => g.id === profile.goal) : null;
  // เป้าสารอาหารคิดจากแคลที่กินได้วันนั้น (รวมส่วนที่ได้เพิ่มจากการออกกำลังกาย)
  const macroTargets = plan
    ? macrosFor(dayGoal, plan.protein, plan.fat)
    : { protein: (dayGoal * 0.25) / 4, carbs: (dayGoal * 0.5) / 4, fat: (dayGoal * 0.25) / 9 };

  function openCamera() {
    if (draft) return;
    setAddMode("photo");
    document.getElementById("add-meal")?.scrollIntoView({ behavior: "smooth", block: "start" });
    fileRef.current?.click();
  }

  if (locked !== null) {
    return <AuthScreen notice={locked === "กรุณาเข้าสู่ระบบ" ? null : locked} onDone={() => reload()} />;
  }

  return (
    <main className="home">
      <header className="top">
        <div>
          <div className="brand">กินไรไป</div>
          <div className="today">{fullThaiDate(date)}</div>
        </div>
        <div className="top-actions">
          <div className="daynav" hidden={view === "dashboard"}>
            <button className="icon" onClick={() => setDate(shiftDate(date, -1))} aria-label="วันก่อนหน้า">‹</button>
            <button className="day-btn" onClick={() => setShowCal((s) => !s)} aria-label="เปิดปฏิทิน">
              📅 {thaiDate(date)}
            </button>
            <button
              className="icon"
              onClick={() => setDate(shiftDate(date, 1))}
              disabled={date >= localDate()}
              aria-label="วันถัดไป"
            >
              ›
            </button>
            {showCal && (
              <CalendarPicker
                value={date}
                meals={meals}
                goals={goals}
                onChange={setDate}
                onClose={() => setShowCal(false)}
              />
            )}
          </div>
          <button
            className={showSettings ? "icon on" : "icon"}
            onClick={() => setShowSettings((s) => !s)}
            aria-label="ตั้งค่า"
          >
            ⚙
          </button>
        </div>
      </header>

      {showSettings && (
        <section className="card settings">
          <h2>ตั้งค่า</h2>
          <button className="secondary wide" onClick={() => setShowWizard(true)}>
            {profile ? "แก้ข้อมูลร่างกาย / เป้าหมาย" : "คำนวณเป้าแคลจาก TDEE"}
          </button>
          <label className="field">
            เป้าหมายแคลต่อวัน (แก้เองได้){plan && ` · แผนแนะนำ ${r(plan.target).toLocaleString()}`}
            <input
              type="number"
              inputMode="numeric"
              placeholder={String(goal)}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              onBlur={saveGoalInput}
              onKeyDown={(e) => e.key === "Enter" && saveGoalInput()}
            />
          </label>
          <AccountPanel user={account} onLogout={logout} />
          <div className={backend === "cloud" ? "storage cloud" : "storage"}>
            {backend === "cloud"
              ? "☁️ บันทึกลงฐานข้อมูล Supabase (และสำรองไว้ในเครื่อง)"
              : "📱 บันทึกไว้ในเบราว์เซอร์นี้เท่านั้น ตั้งค่า Supabase เพื่อเก็บถาวร"}
          </div>
        </section>
      )}

      {syncMsg && (
        <div className="sync-msg" role="status">
          ⚠️ {syncMsg}
          <button className="ghost" onClick={() => setSyncMsg(null)} aria-label="ปิด">×</button>
        </div>
      )}

      <nav className="tabs" role="tablist">
        <button role="tab" aria-selected={view === "home"} className={view === "home" ? "on" : ""} onClick={() => setView("home")}>
          🍽️ อาหาร
        </button>
        <button
          role="tab"
          aria-selected={view === "exercise"}
          className={view === "exercise" ? "on" : ""}
          onClick={() => setView("exercise")}
        >
          🏋️ ออกกำลังกาย
        </button>
        <button
          role="tab"
          aria-selected={view === "dashboard"}
          className={view === "dashboard" ? "on" : ""}
          onClick={() => setView("dashboard")}
        >
          📊 แดชบอร์ด
        </button>
      </nav>

      {view === "dashboard" && (
        <Dashboard
          meals={meals}
          goals={goals}
          workouts={workouts}
          profile={profile}
          onOpenWizard={() => setShowWizard(true)}
        />
      )}

      {view === "exercise" && (
        <ExerciseTab
          profile={profile}
          workouts={workouts}
          date={date}
          dateLabel={thaiDate(date)}
          customExercises={customExercises}
          onSaveExercises={(list) => {
            registerExercises(list);
            setCustomExercises(list);
            saveSetting("customExercises", list).then(setSyncMsg);
          }}
          onSaveWorkout={saveWorkout}
          onDeleteWorkout={deleteWorkout}
          onSavePlan={saveExercisePlan}
          onOpenWizard={() => setShowWizard(true)}
          program={program}
          onSaveProgram={(c) => {
            setProgram(c);
            saveSetting("program", c).then(setSyncMsg);
          }}
        />
      )}

      <div hidden={view !== "home"}>
      {/* สรุปแคลของวัน */}
      <section className="card hero">
        <div className="hero-top">
          <button
            className="ring-btn"
            onClick={() => (profile ? setShowCalc((s) => !s) : setShowWizard(true))}
            aria-label="ดูที่มาของตัวเลข"
            aria-expanded={showCalc}
          >
            <Ring value={dayTotals.kcal} max={dayGoal} over={over}>
              <div className="ring-num">{fmt(Math.abs(remaining))}</div>
              <div className="ring-label">{over ? "kcal เกินเป้า" : "kcal เหลือ"}</div>
              <div className="ring-hint">{showCalc ? "▲ ซ่อน" : "ⓘ ดูที่มา"}</div>
            </Ring>
          </button>
          <dl className="hero-stats">
            <div>
              <dt>เป้าหมาย</dt>
              <dd>{fmt(goal)}</dd>
            </div>
            <div>
              <dt>กินไปแล้ว</dt>
              <dd>{dayTotals.kcal >= 0.5 ? `−${fmt(dayTotals.kcal)}` : "0"}</dd>
            </div>
            <div>
              {plan?.targetMode === "daily" ? (
                <>
                  <dt>
                    กินเพิ่มได้
                    {dayBurn > 0 && <small className="muted"> (เผา {fmt(dayBurn)})</small>}
                  </dt>
                  <dd className={exerciseBonus > 0 ? "accent-t" : ""}>{exerciseBonus > 0 ? "+" : ""}{fmt(exerciseBonus)}</dd>
                </>
              ) : (
                <>
                  <dt>
                    เผาวันนี้ <small className="muted">(รวมในเป้าแล้ว)</small>
                  </dt>
                  <dd className={dayBurn > 0 ? "accent-t" : ""}>{fmt(dayBurn)}</dd>
                </>
              )}
            </div>
          </dl>
        </div>
        <div className="macros3">
          {(
            [
              ["protein", "โปรตีน", dayTotals.protein, macroTargets.protein],
              ["carbs", "คาร์บ", dayTotals.carbs, macroTargets.carbs],
              ["fat", "ไขมัน", dayTotals.fat, macroTargets.fat],
            ] as const
          ).map(([key, label, val, tgt]) => (
            <div
              key={key}
              role="button"
              tabIndex={0}
              className={`macro ${key} tappable${fillMacro === key ? " sel" : ""}`}
              onClick={() => setFillMacro(fillMacro === key ? null : key)}
              onKeyDown={(e) => e.key === "Enter" && setFillMacro(fillMacro === key ? null : key)}
            >
              <div className="macro-head">
                <span className="macro-dot" />
                {label}
                <span className={val > tgt ? "macro-left over" : "macro-left"}>
                  {val > tgt ? `เกิน ${r(val - tgt)}g` : `ขาด ${r(tgt - val)}g`}
                </span>
              </div>
              <div className="macro-val">
                <strong>{r(val)}</strong>
                <span>/{r(tgt)}g</span>
              </div>
              <div className="track">
                <div className="fill" style={{ width: `${Math.min(100, (val / tgt) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
        {fillMacro ? (
          <MacroFill
            key={fillMacro}
            macro={fillMacro}
            need={macroTargets[fillMacro] - dayTotals[fillMacro]}
            kcalLeft={remaining}
            customFoods={customFoods}
            onAdd={(it) => addMealItem({ ...it })}
            onClose={() => setFillMacro(null)}
          />
        ) : (
          <p className="muted small macro-hint">แตะโปรตีน / คาร์บ / ไขมัน เพื่อดูว่าต้องกินอะไรอีกเท่าไหร่ถึงจะครบ</p>
        )}
      </section>

      {showCalc && profile && (
        <CalcBreakdown
          profile={profile}
          goal={goal}
          eaten={dayTotals.kcal}
          burned={dayBurn}
          eatBackPct={Math.round(eatBack * 100)}
          onClose={() => setShowCalc(false)}
        />
      )}

      {/* เป้าหมาย */}
      {profile && plan && goalInfo ? (
        <section className="card goal-card">
          <div className="goal-head">
            <span className="goal-badge">🎯 {goalInfo.label}</span>
            <button className="ghost goal-edit" onClick={() => setShowWizard(true)}>แก้ไข ›</button>
          </div>
          {plan.weeksToTarget != null && profile.targetWeightKg ? (
            <div className="goal-journey">
              <div>
                <div className="gj-num">{profile.weightKg}</div>
                <div className="gj-label">ตอนนี้ (กก.)</div>
              </div>
              <div className="gj-line">
                <span>{Math.ceil(plan.weeksToTarget)} สัปดาห์</span>
              </div>
              <div>
                <div className="gj-num accent">{profile.targetWeightKg}</div>
                <div className="gj-label">เป้าหมาย (กก.)</div>
              </div>
            </div>
          ) : null}

          {journey && journey.total > 0 && (
            <div className="progress">
              <div className="track">
                <div className="fill" style={{ width: `${Math.max(0, Math.min(100, journey.pct))}%` }} />
              </div>
              <div className="progress-text">
                {journey.done > 0
                  ? `${journey.losing ? "ลด" : "เพิ่ม"}ไปแล้ว ${journey.done.toFixed(1)} กก. จาก ${journey.total.toFixed(1)} กก. (${Math.round(journey.pct)}%)`
                  : `เริ่มต้น ${journey.start} กก. · ยังไม่มีความเปลี่ยนแปลง`}
                {journey.done > 0 && <span className="muted"> · เริ่ม {journey.start} กก.</span>}
              </div>
            </div>
          )}

          {weightInput === null ? (
            <button className="secondary weigh-btn" onClick={() => setWeightInput("")}>
              ⚖️ อัปเดตน้ำหนักวันนี้
              {lastWeighDays !== null && <span className="muted"> · ล่าสุด {lastWeighDays === 0 ? "วันนี้" : `${lastWeighDays} วันก่อน`}</span>}
            </button>
          ) : (
            <form
              className="weigh-form"
              onSubmit={(e) => {
                e.preventDefault();
                updateWeight();
              }}
            >
              <div className="gram-input">
                <input
                  autoFocus
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  placeholder={String(profile.weightKg)}
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                />
                <span>กก.</span>
              </div>
              <button type="button" className="secondary" onClick={() => setWeightInput(null)}>ยกเลิก</button>
              <button type="submit" className="primary" disabled={!validWeight}>บันทึก</button>
            </form>
          )}
          <div className="goal-chips">
            {plan.adjust < -10 && <span className="chip-s">ขาด {fmt(-plan.adjust)} kcal/วัน</span>}
            {plan.adjust > 10 && <span className="chip-s">เกิน {fmt(plan.adjust)} kcal/วัน</span>}
            {plan.weeksToTarget != null && (
              <span className="chip-s">ถึงเป้า {finishDate(plan.weeksToTarget, profile.startedAt)}</span>
            )}
            <span className="chip-s">โปรตีน {r(plan.proteinMin)}–{r(plan.proteinMax)}g</span>
            {plan.muscleSafe && (
              <span className={plan.muscleSafe.ok ? "chip-s good" : "chip-s bad"}>
                {plan.muscleSafe.ok ? "💪 ไม่เสียกล้าม" : "⚠️ เสี่ยงเสียกล้าม"}
              </span>
            )}
          </div>
          {profile.reason && <div className="goal-reason">“{profile.reason}”</div>}
        </section>
      ) : (
        <button className="card goal-card empty" onClick={() => setShowWizard(true)}>
          <span className="goal-badge">🎯 ยังไม่ได้ตั้งเป้าจากข้อมูลร่างกาย</span>
          <span className="goal-edit">คำนวณ TDEE ›</span>
        </button>
      )}

      {/* เพิ่มมื้อ */}
      {!draft && (
        <section className="card" id="add-meal">
          <h2>เพิ่มมื้อ</h2>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onPickFile} />

          {/* กินบ่อย + เมนูประจำ: กดครั้งเดียวเพิ่มเลย */}
          <div className="quick">
            <div className="quick-head">
              <span className="section-label">⚡ กินบ่อย (กดเพื่อเพิ่ม)</span>
              <button className="ghost goal-edit" onClick={() => setManageQuick(!manageQuick)}>
                {manageQuick ? "เสร็จ" : "✎ จัดการ"}
              </button>
            </div>

            {manageQuick ? (
              <QuickManager
                quick={quick}
                presets={presets}
                onMove={movePin}
                onUnpin={(it) => togglePin(it)}
                onRestore={(key) => saveQuick({ ...quick, hidden: quick.hidden.filter((h) => h !== key) })}
                onDeletePreset={deletePreset}
              />
            ) : (
              <div className="quick-row">
                {presets.map((p) => (
                  <span key={p.id} className="qchip x-chip preset">
                    <button onClick={() => applyPreset(p)}>
                      ⭐ {p.title} <em>{r(sumTotals(p.items).kcal)}</em>
                    </button>
                    <ConfirmButton className="x" label="×" ariaLabel="ลบเมนูประจำ" confirmLabel="ลบ?" onConfirm={() => deletePreset(p.id)} />
                  </span>
                ))}
                {quick.pinned.map((it) => (
                  <span key={quickKey(it)} className="qchip x-chip pinned">
                    <button onClick={() => addMealItem({ ...it })}>
                      📌 {shortName(it.name)}{" "}
                      <em>
                        {it.grams}g · {r(itemTotals(it).kcal)}
                      </em>
                    </button>
                    <button className="x" onClick={() => togglePin(it)} aria-label="เลิกปักหมุด" title="เลิกปักหมุด">
                      ×
                    </button>
                  </span>
                ))}
                {frequent.map((f) => (
                  <span key={f.key} className="qchip x-chip">
                    <button onClick={() => addMealItem({ ...f.item })}>
                      {shortName(f.item.name)}{" "}
                      <em>
                        {f.item.grams}g · {r(itemTotals(f.item).kcal)}
                      </em>
                    </button>
                    <button className="x" onClick={() => hideAuto(f.key)} aria-label="ซ่อน" title="ซ่อนรายการนี้">
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="tabs inner add-modes">
            <button className={addMode === "type" ? "on" : ""} onClick={() => setAddMode("type")}>
              <span className="am-i">✍️</span> <span className="am-t">พิมพ์บอก</span>
            </button>
            <button className={addMode === "photo" ? "on" : ""} onClick={() => setAddMode("photo")}>
              <span className="am-i">📷</span> <span className="am-t">ถ่ายรูป</span>
            </button>
            <button className={addMode === "pick" ? "on" : ""} onClick={() => setAddMode("pick")}>
              <span className="am-i">📋</span> <span className="am-t">เลือกเอง</span>
            </button>
            <button className={addMode === "scan" ? "on" : ""} onClick={() => setAddMode("scan")}>
              <span className="am-i">🔍</span> <span className="am-t">สแกน</span>
            </button>
          </div>

          {addMode === "type" && (
            <>
              <textarea
                rows={3}
                className="type-box"
                placeholder={"พิมพ์ว่ากินอะไร AI จะคำนวณให้\nเช่น ข้าวมันไก่ 1 จาน + น้ำซุป, ชาเย็นหวานน้อย 1 แก้ว"}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <div className="example-row">
                {["ข้าวมันไก่ 1 จาน", "ก๋วยเตี๋ยวต้มยำ 1 ชาม", "ข้าว 150g อกไก่ 120g", "กาแฟเย็น 1 แก้ว", "เวย์ 1 สกู๊ป"].map((ex) => (
                  <button key={ex} className="pchip" onClick={() => setNote(note.trim() ? `${note.trim()}, ${ex}` : ex)}>
                    + {ex}
                  </button>
                ))}
              </div>
              {image ? (
                <div className="preview small">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt="รูปอาหาร" />
                  <button className="preview-x" onClick={() => setImage(null)} aria-label="ลบรูป">×</button>
                </div>
              ) : (
                <button className="ghost attach" onClick={() => fileRef.current?.click()}>
                  📎 แนบรูปด้วย (ไม่บังคับ)
                </button>
              )}
            </>
          )}

          {addMode === "photo" && (
            <>
              {image ? (
                <div className="preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt="รูปอาหาร" />
                  <button className="preview-x" onClick={() => setImage(null)} aria-label="ลบรูป">×</button>
                </div>
              ) : (
                <button className="dropzone" onClick={() => fileRef.current?.click()}>
                  <span className="dz-icon">📷</span>
                  <span className="dz-title">ถ่ายรูป หรือเลือกรูปอาหาร</span>
                  <span className="dz-sub">AI จะแยกเมนูและคำนวณแคลให้</span>
                </button>
              )}
              <textarea
                rows={2}
                placeholder="ใส่น้ำหนักถ้าชั่งได้ เช่น ข้าว 150g หมูสับ 80g ไข่ดาว 1 ฟอง"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </>
          )}

          {(addMode === "type" || addMode === "photo") && (
            <>
              {error && <p className="error">{error}</p>}
              <button className="primary" onClick={() => analyze()} disabled={loading || (!image && !note.trim())}>
                {loading ? (
                  <>
                    <span className="spinner" /> กำลังคำนวณ…
                  </>
                ) : addMode === "type" ? (
                  "✨ ให้ AI คำนวณ"
                ) : (
                  "✨ วิเคราะห์รูป"
                )}
              </button>
            </>
          )}

          {addMode === "scan" && (
            <ScanPanel
              customFoods={customFoods}
              cats={[...FOOD_CATS, ...customCats]}
              onSaveFood={(f) => {
                const v = customFoods.some((x) => x.id === f.id) ? customFoods.map((x) => (x.id === f.id ? f : x)) : [...customFoods, f];
                setCustomFoods(v);
                saveSetting("customFoods", v).then((e) => e && setSyncMsg(e));
              }}
              onAdd={(it) => addMealItem({ ...it })}
            />
          )}

          {addMode === "pick" && (
            <PickFoods
              customFoods={customFoods}
              customCats={customCats}
              onSaveFoods={(v) => {
                setCustomFoods(v);
                saveSetting("customFoods", v).then((e) => e && setSyncMsg(e));
              }}
              onSaveCats={(v) => {
                setCustomCats(v);
                saveSetting("customCats", v).then((e) => e && setSyncMsg(e));
              }}
              onAdd={(it) => addMealItem({ ...it })}
              isPinned={isPinned}
              togglePin={togglePin}
            />
          )}
        </section>
      )}

      {/* ตรวจผลก่อนบันทึก */}
      {draft && draftTotals && (
        <section className="card review" id="add-meal">
          <div className="review-head">
            <h2>ตรวจสอบก่อนบันทึก</h2>
            <span className="review-kcal">{fmt(draftTotals.kcal)} kcal</span>
          </div>
          <input className="title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <ul className="items">
            {draft.items.map((it, i) => (
              <li key={i}>
                <div className="name">
                  <input value={it.name} onChange={(e) => updateItem(i, { name: e.target.value })} />
                  <button
                    className={isPinned(it) ? "pin-btn inline on" : "pin-btn inline"}
                    onClick={() => togglePin(it)}
                    aria-label={isPinned(it) ? "เลิกปักหมุด" : "ปักหมุดไว้ในกินบ่อย"}
                    title={isPinned(it) ? "เลิกปักหมุด" : `ปักหมุด ${it.grams}g ไว้ในกินบ่อย`}
                  >
                    {isPinned(it) ? "★" : "☆"}
                  </button>
                  <button
                    className="icon small"
                    onClick={() => setDraft({ ...draft, items: draft.items.filter((_, j) => j !== i) })}
                    aria-label="ลบรายการ"
                  >
                    ×
                  </button>
                </div>
                <div className="row">
                  <div className="gram-input">
                    <input
                      type="number"
                      inputMode="decimal"
                      value={it.grams}
                      onChange={(e) => updateItem(i, { grams: Number(e.target.value) || 0, weighed: true })}
                    />
                    <span>g</span>
                  </div>
                  <span className={it.weighed ? "tag ok" : "tag guess"}>{it.weighed ? "ชั่ง/ระบุ" : "ประมาณ"}</span>
                  {!it.foodId && <span className="tag guess">AI ประมาณ</span>}
                  <span className="kcal">{r(itemTotals(it).kcal)} kcal</span>
                </div>
              </li>
            ))}
          </ul>
          <select className="secondary-select" value="" onChange={(e) => e.target.value && addDbItem(e.target.value)}>
            <option value="">+ เพิ่มรายการ</option>
            {FOODS.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
          {draft.notes && <p className="note">💡 {draft.notes}</p>}
          <RefinePanel
            key={draft.title + "|" + draft.items.map((i) => i.foodId ?? i.name).join(",")}
            title={draft.title}
            items={draft.items}
            loading={loading}
            error={error}
            onRefine={refine}
          />
          <div className="macro-pills">
            <span className="pill protein">P {r(draftTotals.protein)}g</span>
            <span className="pill carbs">C {r(draftTotals.carbs)}g</span>
            <span className="pill fat">F {r(draftTotals.fat)}g</span>
          </div>
          <label className="check">
            <input type="checkbox" checked={savePreset} onChange={(e) => setSavePreset(e.target.checked)} />
            บันทึกเป็นเมนูประจำด้วย
          </label>
          <div className="actions">
            <button className="secondary" onClick={resetInput}>ยกเลิก</button>
            <button className="primary" onClick={saveDraft} disabled={draft.items.length === 0}>บันทึกมื้อนี้</button>
          </div>
        </section>
      )}

      {/* มื้อของวัน */}
      <section className="card">
        <div className="review-head">
          <h2>มื้อของ{thaiDate(date)}</h2>
          {dayMeals.length > 0 && <span className="muted">{fmt(dayTotals.kcal)} kcal</span>}
        </div>
        {dayMeals.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">🍽️</div>
            <div>ยังไม่มีบันทึก</div>
            <div className="muted small">ถ่ายรูปมื้อแรกของวันได้เลย</div>
          </div>
        ) : (
          <ul className="meals">
            {dayMeals.map((m) => {
              const t = sumTotals(m.items);
              return (
                <li key={m.id}>
                  <details>
                    <summary>
                      <span className="time">{m.time}</span>
                      <span className="mt">
                        {m.title}
                        {m.items.length > 1 && (
                          <small className="meal-parts">{m.items.map((it) => `${it.name} ${r(it.grams)}g`).join(" · ")}</small>
                        )}
                        <span className="meal-macros">
                          <span className="mm grams">{r(m.items.reduce((g, it) => g + it.grams, 0)).toLocaleString()}g</span>
                          <span className="mm protein">โปรตีน {r(t.protein)}g</span>
                          <span className="mm carbs">คาร์บ {r(t.carbs)}g</span>
                          <span className="mm fat">ไขมัน {r(t.fat)}g</span>
                        </span>
                      </span>
                      <span className="kcal">{fmt(t.kcal)}</span>
                    </summary>
                    {editingMeal === m.id ? (
                      <MealEditor meal={m} customFoods={customFoods} onSave={updateMeal} onCancel={() => setEditingMeal(null)} />
                    ) : (
                      <>
                    <table className="meal-table">
                      <thead>
                        <tr>
                          <th>รายการ</th>
                          <th>กรัม</th>
                          <th>kcal</th>
                          <th className="c-p">P</th>
                          <th className="c-c">C</th>
                          <th className="c-f">F</th>
                        </tr>
                      </thead>
                      <tbody>
                        {m.items.map((it, i) => {
                          const x = itemTotals(it);
                          return (
                            <tr key={i}>
                              <td>{it.name}</td>
                              <td>{r(it.grams)}</td>
                              <td>{r(x.kcal)}</td>
                              <td>{r(x.protein)}</td>
                              <td>{r(x.carbs)}</td>
                              <td>{r(x.fat)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td>รวม</td>
                          <td>{r(m.items.reduce((g, it) => g + it.grams, 0))}</td>
                          <td>{r(t.kcal)}</td>
                          <td>{r(t.protein)}</td>
                          <td>{r(t.carbs)}</td>
                          <td>{r(t.fat)}</td>
                        </tr>
                      </tfoot>
                    </table>
                    <div className="meal-actions">
                      <button className="secondary" onClick={() => setEditingMeal(m.id)}>
                        ✎ แก้ไขมื้อนี้
                      </button>
                      <ConfirmButton
                        className="ghost danger"
                        label="ลบมื้อนี้"
                        confirmLabel="กดอีกครั้งเพื่อลบ"
                        onConfirm={() => deleteMeal(m.id)}
                      />
                    </div>
                      </>
                    )}
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <History meals={meals} goals={goals} selected={date} onSelect={setDate} />
      </div>

      {!draft && view === "home" && (
        <button className="fab" onClick={openCamera} aria-label="ถ่ายรูปอาหาร">
          📷 <span>ถ่ายรูปอาหาร</span>
        </button>
      )}
    </main>
  );
}

const fmt = (n: number) => Math.round(n).toLocaleString();

function fullThaiDate(date: string) {
  return new Date(date + "T12:00:00").toLocaleDateString("th-TH", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

// วงแหวนแสดงแคลที่กินไปเทียบกับเป้า
function Ring({
  value,
  max,
  over,
  children,
}: {
  value: number;
  max: number;
  over: boolean;
  children: React.ReactNode;
}) {
  const size = 148;
  const stroke = 13;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} className="ring-bg" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className={over ? "ring-fg over" : "ring-fg"}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}
