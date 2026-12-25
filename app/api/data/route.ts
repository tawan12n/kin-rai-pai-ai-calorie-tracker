import { z } from "zod";
import { guard, identify, readJson } from "@/lib/server/auth";
import { sumTotals, type GoalEntry, type Meal, type Preset } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------- รูปแบบข้อมูลที่รับเข้า ----------
// ตัวเลขต้องเป็นค่าจริงและอยู่ในช่วงที่เป็นไปได้ (กันค่าแปลกๆ ทำให้สถิติพัง)
const n = (max: number) => z.number().finite().min(0).max(max);
const Id = z.string().min(1).max(64).regex(/^[A-Za-z0-9_.:-]+$/);
const Per100 = z.object({ kcal: n(5000), protein: n(1000), carbs: n(1000), fat: n(1000) });
const Item = z.object({
  foodId: z.string().max(80).nullable(),
  name: z.string().max(200),
  grams: n(10000),
  weighed: z.boolean(),
  per100: Per100,
});
const MealSchema = z.object({
  id: Id,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  title: z.string().max(200),
  items: z.array(Item).max(50),
});
const PresetSchema = z.object({ id: Id, title: z.string().max(200), items: z.array(Item).max(50) });
const GoalSchema = z.object({
  id: Id,
  createdAt: z.string().max(40).refine((v) => !Number.isNaN(Date.parse(v)), "วันที่ไม่ถูกต้อง"),
  targetKcal: n(10000),
  profile: z.record(z.string(), z.unknown()).nullable(),
});

const WorkoutSchema = z.object({
  id: Id,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(["weights", "cardio", "steps"]),
  activity: z.string().max(40),
  minutes: z.number().int().min(0).max(1440),
  intensity: z.enum(["light", "moderate", "vigorous"]),
  kcal: n(20000),
  details: z
    .object({
      day: z.string().max(20).optional(),
      sets: z.array(z.object({ exercise: z.string().max(40), kg: n(1000), reps: n(1000) })).max(200).optional(),
      amount: n(1_000_000).optional(),
      unit: z.enum(["km", "steps", "m", "jumps", "min"]).optional(),
    })
    .nullable()
    .optional(),
});

// เก็บได้เฉพาะ setting ที่แอปใช้จริง และขนาดไม่เกิน 500KB ต่อรายการ
const SettingKey = z.enum(["program", "quick", "customFoods", "customCats", "customExercises"]);
const SettingValue = z.unknown().refine((v) => v !== undefined && JSON.stringify(v).length <= 500_000, "ใหญ่เกินไป");

const Action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("saveSetting"), key: SettingKey, value: SettingValue }),
  z.object({ action: z.literal("deleteSetting"), key: SettingKey }),
  z.object({ action: z.literal("saveWorkout"), workout: WorkoutSchema }),
  z.object({ action: z.literal("deleteWorkout"), id: Id }),
  z.object({ action: z.literal("saveMeal"), meal: MealSchema }),
  z.object({ action: z.literal("deleteMeal"), id: Id }),
  z.object({ action: z.literal("savePreset"), preset: PresetSchema }),
  z.object({ action: z.literal("deletePreset"), id: Id }),
  z.object({ action: z.literal("addGoal"), goal: GoalSchema }),
]);

// ---------- แปลงข้อมูลระหว่างแอปกับตาราง ----------
function mealRow(m: Meal) {
  const t = sumTotals(m.items);
  return {
    id: m.id,
    date: m.date,
    time: m.time,
    title: m.title,
    items: m.items,
    kcal: Math.round(t.kcal),
    protein: Math.round(t.protein * 10) / 10,
    carbs: Math.round(t.carbs * 10) / 10,
    fat: Math.round(t.fat * 10) / 10,
  };
}
const goalRow = (g: z.infer<typeof GoalSchema>) => ({
  id: g.id,
  created_at: g.createdAt,
  target_kcal: Math.round(g.targetKcal),
  profile: g.profile,
});

function fail(error: { message: string } | null) {
  if (!error) return null;
  console.error("[data]", error.message);
  const hint = /details|settings/i.test(error.message)
    ? " (ยังไม่ได้รัน supabase/add-training.sql ใน SQL Editor)"
    : /workouts/i.test(error.message)
    ? " (ยังไม่ได้รัน supabase/add-workouts.sql ใน SQL Editor)"
    : /relation .* does not exist|Could not find the table/i.test(error.message)
      ? " (ยังไม่ได้รัน supabase/schema.sql ใน SQL Editor)"
      : "";
  return Response.json({ error: "บันทึกลงฐานข้อมูลไม่สำเร็จ" + hint }, { status: 500 });
}

// Supabase ส่งได้ครั้งละไม่เกิน 1,000 แถว: หน้าแรกบอกจำนวนทั้งหมดมาด้วย แล้วดึงหน้าที่เหลือพร้อมกัน
// (ไม่อย่างนั้นมื้อใหม่ล่าสุดจะหายไป)
const PAGE = 1000;
type Rows = { data: unknown[] | null; error: { message: string } | null; count?: number | null };
async function allRows(page: (from: number, to: number) => PromiseLike<Rows>): Promise<Rows> {
  const first = await page(0, PAGE - 1);
  const total = first.count ?? first.data?.length ?? 0;
  if (first.error || total <= PAGE) return first;
  const rest = await Promise.all(
    Array.from({ length: Math.ceil(total / PAGE) - 1 }, (_, i) => page((i + 1) * PAGE, (i + 2) * PAGE - 1)),
  );
  const failed = rest.find((r) => r.error);
  if (failed) return failed;
  return { data: [first, ...rest].flatMap((r) => r.data ?? []), error: null };
}

// ---------- GET: โหลดข้อมูลทั้งหมด (ของผู้ใช้ที่ล็อกอินเท่านั้น: RLS กรองให้) ----------
export async function GET(req: Request) {
  const g = await identify(req, "data");
  if (!g.ok) return g.res;
  const db = g.db;

  const workoutCols = "id,date,kind,activity,minutes,intensity,kcal";
  const [over, meals, presets, goals, workoutsFull, settings] = await Promise.all([
    g.overLimit,
    allRows((a, b) => db.from("meals").select("id,date,time,title,items", { count: "exact" }).order("date").order("time").order("id").range(a, b)),
    db.from("presets").select("id,title,items").order("created_at"),
    allRows((a, b) => db.from("goals").select("id,created_at,target_kcal,profile", { count: "exact" }).order("created_at").order("id").range(a, b)),
    allRows((a, b) => db.from("workouts").select(workoutCols + ",details", { count: "exact" }).order("date").order("created_at").order("id").range(a, b)),
    db.from("settings").select("key,value"),
  ]);
  if (over) return over;
  const err = fail(meals.error ?? presets.error ?? goals.error);
  if (err) return err;

  let workouts: { data: unknown[] | null; error: { message: string } | null } = workoutsFull;
  let needsTrainingSql = false;
  if (workoutsFull.error && /details/i.test(workoutsFull.error.message)) {
    needsTrainingSql = true;
    workouts = await allRows((a, b) => db.from("workouts").select(workoutCols, { count: "exact" }).order("date").order("created_at").order("id").range(a, b));
  }
  if (workouts.error) console.error("[data] workouts:", workouts.error.message);
  if (settings.error) needsTrainingSql = true;

  const warning = workouts.error
    ? "ยังไม่ได้สร้างตาราง workouts (รัน supabase/add-workouts.sql)"
    : needsTrainingSql
      ? "ยังไม่ได้อัปเดตฐานข้อมูลสำหรับบันทึกท่าเวท (รัน supabase/add-training.sql)"
      : undefined;

  return Response.json(
    {
      configured: true,
      user: { id: g.user.id, email: g.user.email },
      workouts: workouts.error
        ? []
        : ((workouts.data ?? []) as { kcal: number | string }[]).map((w) => ({ ...w, kcal: Number(w.kcal) })),
      workoutsError: warning,
      workoutsMissing: !!workouts.error,
      settings: Object.fromEntries((settings.data ?? []).map((s) => [s.key, s.value])),
      meals: meals.data as Meal[],
      presets: presets.data as Preset[],
      goals: ((goals.data ?? []) as { id: string; created_at: string; target_kcal: number; profile: GoalEntry["profile"] }[]).map(
        (r): GoalEntry => ({ id: r.id, createdAt: r.created_at, targetKcal: r.target_kcal, profile: r.profile }),
      ),
    },
    { headers: { "cache-control": "no-store" } },
  );
}

// ---------- POST: บันทึก / ลบ (ทุกแถวผูกกับผู้ใช้ที่ล็อกอิน, RLS ตรวจซ้ำอีกชั้น) ----------
export async function POST(req: Request) {
  const g = await guard(req, "data");
  if (!g.ok) return g.res;
  const db = g.db;
  const user_id = g.user.id;

  const raw = await readJson(req, 4_400_000);
  if (!raw.ok) return raw.res;
  const parsed = Action.safeParse(raw.body);
  if (!parsed.success) return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  const body = parsed.data;
  const done = () => Response.json({ ok: true });

  switch (body.action) {
    case "saveSetting":
      return (
        fail(
          (
            await db
              .from("settings")
              .upsert({ user_id, key: body.key, value: body.value, updated_at: new Date().toISOString() }, { onConflict: "user_id,key" })
          ).error,
        ) ?? done()
      );
    case "deleteSetting":
      return fail((await db.from("settings").delete().eq("key", body.key)).error) ?? done();
    case "saveWorkout": {
      const row = { ...body.workout, kcal: Math.round(body.workout.kcal), user_id };
      let res = await db.from("workouts").upsert(row);
      if (res.error && /details/i.test(res.error.message)) {
        const { details: _omit, ...rest } = row;
        void _omit;
        res = await db.from("workouts").upsert(rest);
        if (!res.error) {
          return Response.json({ ok: true, warning: "บันทึกแล้ว แต่รายละเอียดท่า/เซตเก็บในเครื่องเท่านั้น (รัน supabase/add-training.sql)" });
        }
      }
      return fail(res.error) ?? done();
    }
    case "deleteWorkout":
      return fail((await db.from("workouts").delete().eq("id", body.id)).error) ?? done();
    case "saveMeal":
      return fail((await db.from("meals").upsert({ ...mealRow(body.meal), user_id })).error) ?? done();
    case "deleteMeal":
      return fail((await db.from("meals").delete().eq("id", body.id)).error) ?? done();
    case "savePreset":
      return fail((await db.from("presets").upsert({ ...body.preset, user_id })).error) ?? done();
    case "deletePreset":
      return fail((await db.from("presets").delete().eq("id", body.id)).error) ?? done();
    case "addGoal":
      return fail((await db.from("goals").upsert({ ...goalRow(body.goal), user_id })).error) ?? done();
  }
}
