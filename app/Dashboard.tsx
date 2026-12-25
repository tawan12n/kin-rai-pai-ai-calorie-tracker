"use client";

import { useMemo, useState } from "react";
import { adviceFor, dailyStats, weeklyStats, weighIns, weightTrend, type Trend, type Verdict } from "@/lib/analysis";
import { calcPlan, GOALS, type Profile } from "@/lib/profile";
import { localDate } from "@/lib/storage";
import type { GoalEntry, Meal } from "@/lib/types";
import type { Workout } from "@/lib/exercise";

const fmt = (n: number) => Math.round(n).toLocaleString();
const signed = (n: number, digits = 2) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(digits);
const shortDate = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("th-TH", { day: "numeric", month: "short" });

const VERDICT: Record<Verdict, { icon: string; label: string; cls: string }> = {
  too_fast: { icon: "⚠️", label: "เร็วเกินไป", cls: "bad" },
  fast: { icon: "⏩", label: "เร็วกว่าแผน", cls: "info" },
  on_track: { icon: "✅", label: "ตามแผน", cls: "good" },
  slow: { icon: "🐢", label: "ช้ากว่าแผน", cls: "info" },
  wrong_way: { icon: "↩️", label: "สวนทางเป้า", cls: "bad" },
  not_enough: { icon: "⏳", label: "ข้อมูลยังไม่พอ", cls: "muted" },
};

type Props = {
  meals: Meal[];
  goals: GoalEntry[];
  workouts: Workout[];
  profile: Profile | null;
  password: string;
  onOpenWizard: () => void;
};

export default function Dashboard({ meals, goals, workouts, profile, password, onOpenWizard }: Props) {
  const days = useMemo(() => dailyStats(meals, goals, workouts), [meals, goals, workouts]);
  const weeks = useMemo(() => weeklyStats(days, 8), [days]);
  const trend = useMemo(() => (profile ? weightTrend(goals, days, profile) : null), [goals, days, profile]);
  const tips = useMemo(() => (profile && trend ? adviceFor(profile, trend, weeks, days) : []), [profile, trend, weeks, days]);
  const plan = profile ? calcPlan(profile) : null;

  if (!profile || !plan || !trend) {
    return (
      <section className="card empty">
        <div className="empty-icon">📊</div>
        <div>ตั้งเป้าจากข้อมูลร่างกายก่อน แดชบอร์ดถึงจะคำนวณ TDEE และแคลที่ขาดได้</div>
        <button className="primary" style={{ marginTop: 12 }} onClick={onOpenWizard}>
          ตั้งเป้าหมาย
        </button>
      </section>
    );
  }

  // ภาพรวมตั้งแต่เริ่มเป้าปัจจุบัน
  const all = weighIns(goals);
  const startDate = journeyStart(goals, profile);
  const sinceStart = days.filter((d) => d.date >= startDate);
  const totalDeficit = sinceStart.reduce((s, d) => s + (d.tdee - d.intake), 0);
  const startW = all.find((w) => w.date >= startDate)?.kg ?? profile.weightKg;
  const weightChange = profile.weightKg - startW;
  const goalLabel = GOALS.find((g) => g.id === profile.goal)?.label;

  return (
    <div className="dash">
      <section className="card">
        <div className="review-head">
          <h2>ภาพรวมตั้งแต่ {shortDate(startDate)}</h2>
          <span className="muted small-nm">{goalLabel}</span>
        </div>
        <dl className="tiles">
          <div>
            <dt>{totalDeficit >= 0 ? "ขาดสะสม" : "เกินสะสม"}</dt>
            <dd>{fmt(Math.abs(totalDeficit))}</dd>
            <span>kcal · {sinceStart.length} วันที่บันทึก</span>
          </div>
          <div>
            <dt>เทียบเป็นไขมัน</dt>
            <dd>{(totalDeficit / 7700).toFixed(2)}</dd>
            <span>กก. (7,700 kcal = 1 กก.)</span>
          </div>
          <div>
            <dt>น้ำหนักจริง</dt>
            <dd>{signed(weightChange, 1)}</dd>
            <span>กก. ({startW} → {profile.weightKg})</span>
          </div>
        </dl>
      </section>

      <WeeklyCard weeks={weeks} />
      <WeightCard goals={goals} trend={trend} profile={profile} />

      <section className="card">
        <h2>ควรทำยังไงต่อ</h2>
        <ul className="tips">
          {tips.map((t) => (
            <li key={t.title} className={`tip ${t.level}`}>
              <strong>
                {t.level === "good" ? "✅ " : t.level === "warn" ? "⚠️ " : "💡 "}
                {t.title}
              </strong>
              <p>{t.detail}</p>
            </li>
          ))}
        </ul>
        <Coach
          password={password}
          summary={{
            goal: goalLabel,
            reason: profile.reason,
            profile: {
              sex: profile.sex,
              age: profile.age,
              heightCm: profile.heightCm,
              weightKg: profile.weightKg,
              targetWeightKg: profile.targetWeightKg,
              activity: profile.activity,
            },
            plan: {
              targetKcal: Math.round(plan.target),
              tdeeFormula: Math.round(plan.tdee),
              proteinRange: [Math.round(plan.proteinMin), Math.round(plan.proteinMax)],
            },
            weightTrend: {
              verdict: trend.verdict,
              actualKgPerWeek: trend.actualRate && +trend.actualRate.toFixed(2),
              plannedKgPerWeek: +trend.plannedRate.toFixed(2),
              muscleSafeMaxLossKgPerWeek: +trend.safeMaxLoss.toFixed(2),
              observedTdee: trend.observedTdee && Math.round(trend.observedTdee),
              weighIns: all.slice(-10),
              earlyPhase: trend.earlyPhase,
            },
            weeks: weeks.map((w) => ({
              weekStart: w.start,
              daysLogged: w.daysLogged,
              avgIntake: Math.round(w.avgIntake),
              totalDeficit: Math.round(w.deficit),
              plannedDeficit: Math.round(w.planned),
              proteinDaysOk: w.proteinDays,
            })),
            exercisePlan: profile.exercise
              ? { ...profile.exercise, lifestyle: profile.lifestyle, eatBackPct: plan.eatBackPct, avgDailyBurn: Math.round(plan.exerciseDaily) }
              : null,
            last14Days: days.slice(-14).map((d) => ({
              date: d.date,
              kcal: Math.round(d.intake),
              protein: Math.round(d.protein),
              exerciseKcal: Math.round(d.burned),
            })),
          }}
        />
      </section>
    </div>
  );
}

// วันที่เริ่มเป้าปัจจุบัน (ย้อนไปจนกว่าเป้า/น้ำหนักเป้าหมายจะเปลี่ยน)
function journeyStart(goals: GoalEntry[], profile: Profile) {
  let start = goals.at(-1)?.createdAt ?? new Date().toISOString();
  for (let i = goals.length - 1; i >= 0; i--) {
    const p = goals[i].profile;
    if (!p) continue;
    if (p.goal !== profile.goal || p.targetWeightKg !== profile.targetWeightKg) break;
    start = goals[i].createdAt;
  }
  return localDate(new Date(start));
}

// ---------- แคลที่ขาดรายสัปดาห์ ----------
function WeeklyCard({ weeks }: { weeks: ReturnType<typeof weeklyStats> }) {
  const [hover, setHover] = useState<number | null>(null);
  const vals = weeks.flatMap((w) => [w.deficit, w.planned, 0]);
  const top = Math.max(...vals, 1);
  const bottom = Math.min(...vals, 0);
  const range = top - bottom;
  const pos = (v: number) => ((v - bottom) / range) * 100; // % จากด้านล่าง
  const h = hover !== null ? weeks[hover] : null;

  return (
    <section className="card">
      <h2>แคลที่ขาดจาก TDEE รายสัปดาห์</h2>
      <div className="chart-tip">
        {h ? (
          <>
            <strong>สัปดาห์ {shortDate(h.start)}</strong>{" "}
            {h.daysLogged
              ? `${h.deficit >= 0 ? "ขาด" : "เกิน"} ${fmt(Math.abs(h.deficit))} kcal (แผน ${fmt(h.planned)}) · ${h.daysLogged} วัน`
              : "ไม่ได้บันทึก"}
          </>
        ) : (
          <span className="muted">แตะแท่งเพื่อดูรายละเอียด</span>
        )}
      </div>
      <div className="wbars" onMouseLeave={() => setHover(null)}>
        <span className="zero-line" style={{ bottom: `${pos(0)}%` }} />
        {weeks.map((w, i) => {
          const y0 = pos(0);
          const y1 = pos(w.deficit);
          return (
            <button
              key={w.start}
              className={`wcol${hover === i ? " hov" : ""}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onClick={() => setHover(i)}
              aria-label={`สัปดาห์ ${w.start}: ขาด ${Math.round(w.deficit)} kcal`}
            >
              {w.daysLogged > 0 && (
                <>
                  <span
                    className={`wfill${w.deficit < 0 ? " neg" : ""}`}
                    style={{ bottom: `${Math.min(y0, y1)}%`, height: `${Math.max(Math.abs(y1 - y0), 0.8)}%` }}
                  />
                  <span className="goal-tick" style={{ bottom: `${pos(w.planned)}%` }} />
                </>
              )}
            </button>
          );
        })}
      </div>
      <div className="wlabels">
        {weeks.map((w) => (
          <span key={w.start} className={w.current ? "today-lbl" : ""}>
            {w.current ? "สัปดาห์นี้" : shortDate(w.start)}
          </span>
        ))}
      </div>
      <div className="chart-key">
        <span><i className="k-bar" /> ขาดจริง</span>
        <span><i className="k-tick" /> ควรขาดตามแผน</span>
        <span><i className="k-over" /> กินเกิน TDEE</span>
      </div>

      <table className="wtable">
        <thead>
          <tr>
            <th>สัปดาห์</th>
            <th>บันทึก</th>
            <th>กินเฉลี่ย</th>
            <th>ขาดรวม</th>
            <th>≈ไขมัน</th>
          </tr>
        </thead>
        <tbody>
          {[...weeks].reverse().filter((w) => w.daysLogged > 0).map((w) => (
            <tr key={w.start}>
              <td>{w.current ? "สัปดาห์นี้" : shortDate(w.start)}</td>
              <td>{w.daysLogged}/7</td>
              <td>{fmt(w.avgIntake)}</td>
              <td className={w.deficit < 0 ? "neg" : ""}>{fmt(w.deficit)}</td>
              <td>{signed(-w.fatKg)} กก.</td>
            </tr>
          ))}
          {weeks.every((w) => w.daysLogged === 0) && (
            <tr>
              <td colSpan={5} className="muted">ยังไม่มีมื้อที่บันทึกใน 8 สัปดาห์ล่าสุด</td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="muted small">คิดเฉพาะวันที่บันทึก: ขาด = TDEE ณ วันนั้น − แคลที่กิน</p>
    </section>
  );
}

// ---------- น้ำหนักเทียบแผน ----------
function WeightCard({ goals, trend, profile }: { goals: GoalEntry[]; trend: Trend; profile: Profile }) {
  const pts = weighIns(goals).slice(-12);
  const v = VERDICT[trend.verdict];

  const W = 320;
  const H = 150;
  const pad = { l: 34, r: 10, t: 10, b: 20 };
  let chart = null;
  if (pts.length >= 1) {
    const t0 = new Date(pts[0].date + "T12:00:00").getTime();
    const today = localDate();
    const tEnd = Math.max(new Date(today + "T12:00:00").getTime(), t0 + 7 * 86400000);
    const planEnd = pts[0].kg + (trend.plannedRate * (tEnd - t0)) / (7 * 86400000);
    const ys = [...pts.map((p) => p.kg), planEnd, ...(profile.targetWeightKg ? [] : [])];
    const yMin = Math.floor(Math.min(...ys) - 0.5);
    const yMax = Math.ceil(Math.max(...ys) + 0.5);
    const x = (t: number) => pad.l + ((t - t0) / (tEnd - t0)) * (W - pad.l - pad.r);
    const y = (kg: number) => pad.t + ((yMax - kg) / (yMax - yMin)) * (H - pad.t - pad.b);
    const tp = (d: string) => new Date(d + "T12:00:00").getTime();
    chart = (
      <svg viewBox={`0 0 ${W} ${H}`} className="wchart" role="img" aria-label="กราฟน้ำหนักเทียบแผน">
        {[yMin, (yMin + yMax) / 2, yMax].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} className="grid" />
            <text x={pad.l - 6} y={y(g) + 4} className="axis" textAnchor="end">{g.toFixed(0)}</text>
          </g>
        ))}
        <line x1={x(t0)} y1={y(pts[0].kg)} x2={x(tEnd)} y2={y(planEnd)} className="plan-line" />
        <text
          x={(x(t0) + x(tEnd)) / 2}
          y={y((pts[0].kg + planEnd) / 2) + 14}
          className="axis"
          textAnchor="middle"
        >
          แผน
        </text>
        {pts.length > 1 && (
          <polyline points={pts.map((p) => `${x(tp(p.date))},${y(p.kg)}`).join(" ")} className="actual-line" />
        )}
        {pts.map((p) => (
          <circle key={p.date} cx={x(tp(p.date))} cy={y(p.kg)} r={4.5} className="actual-dot">
            <title>{`${shortDate(p.date)}: ${p.kg} กก.`}</title>
          </circle>
        ))}
        <text x={x(tp(pts.at(-1)!.date)) - 2} y={y(pts.at(-1)!.kg) - 9} className="axis strong" textAnchor="end">
          {pts.at(-1)!.kg}
        </text>
        <text x={pad.l} y={H - 4} className="axis">{shortDate(pts[0].date)}</text>
        <text x={W - pad.r} y={H - 4} className="axis" textAnchor="end">วันนี้</text>
      </svg>
    );
  }

  return (
    <section className="card">
      <div className="review-head">
        <h2>น้ำหนัก: เร็วไปหรือช้าไป?</h2>
        <span className={`verdict ${v.cls}`}>
          {v.icon} {v.label}
        </span>
      </div>
      {chart}
      <div className="chart-key">
        <span><i className="k-bar" /> น้ำหนักจริง</span>
        <span><i className="k-tick" /> ตามแผน</span>
      </div>
      <dl className="tiles rates">
        <div>
          <dt>จริง</dt>
          <dd>{trend.actualRate !== null ? signed(trend.actualRate) : "–"}</dd>
          <span>กก./สัปดาห์</span>
        </div>
        <div>
          <dt>แผน</dt>
          <dd>{signed(trend.plannedRate)}</dd>
          <span>กก./สัปดาห์</span>
        </div>
        <div>
          <dt>ขีดไม่เสียกล้าม</dt>
          <dd>−{trend.safeMaxLoss.toFixed(2)}</dd>
          <span>กก./สัปดาห์</span>
        </div>
      </dl>
      {trend.intakeRate !== null && (
        <p className="muted small">
          จากอาหารที่บันทึก ควรเปลี่ยน {signed(trend.intakeRate)} กก./สัปดาห์
          {trend.observedTdee && ` · TDEE จริงโดยประมาณ ${fmt(trend.observedTdee)} kcal (สูตร ${fmt(trend.formulaTdee)})`}
        </p>
      )}
      {trend.verdict === "not_enough" && (
        <p className="muted small">ต้องมีน้ำหนักอย่างน้อย 2 ครั้ง ห่างกัน 7 วันขึ้นไป (ตอนนี้มี {trend.weighCount} ครั้ง)</p>
      )}
    </section>
  );
}

// ---------- โค้ช AI ----------
function Coach({ summary, password }: { summary: unknown; password: string }) {
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function ask() {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "content-type": "application/json", "x-app-password": password },
        body: JSON.stringify({ summary }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "เกิดข้อผิดพลาด");
      setText(data.text);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="coach">
      {text && <div className="coach-text">{text}</div>}
      {err && <p className="error">{err}</p>}
      <button className="secondary wide" onClick={ask} disabled={loading}>
        {loading ? "กำลังวิเคราะห์…" : text ? "🔄 วิเคราะห์ใหม่" : "🤖 ให้ AI วิเคราะห์เชิงลึก"}
      </button>
    </div>
  );
}
