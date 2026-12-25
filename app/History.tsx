"use client";

import { useMemo, useState } from "react";
import { GOALS } from "@/lib/profile";
import { localDate } from "@/lib/storage";
import { sumTotals, type GoalEntry, type Meal } from "@/lib/types";

const DAYS = 14;
const fmt = (n: number) => Math.round(n).toLocaleString();

function shift(date: string, days: number) {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() + days);
  return localDate(d);
}

// เป้า kcal ที่ใช้อยู่ ณ วันนั้น (แถวเป้าหมายล่าสุดที่ตั้งก่อนหรือในวันนั้น)
function goalOn(goals: GoalEntry[], date: string) {
  let g = goals[0]?.targetKcal ?? 2000;
  for (const e of goals) {
    if (localDate(new Date(e.createdAt)) <= date) g = e.targetKcal;
  }
  return g;
}

type Props = {
  meals: Meal[];
  goals: GoalEntry[];
  selected: string;
  onSelect: (date: string) => void;
};

export default function History({ meals, goals, selected, onSelect }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const today = localDate();

  const days = useMemo(() => {
    const from = shift(today, 1 - DAYS);
    const byDate = new Map<string, Meal[]>();
    for (const m of meals) {
      if (m.date < from) continue;
      const list = byDate.get(m.date);
      if (list) list.push(m);
      else byDate.set(m.date, [m]);
    }
    return Array.from({ length: DAYS }, (_, i) => {
      const date = shift(today, i - DAYS + 1);
      const dayMeals = byDate.get(date) ?? [];
      const t = sumTotals(dayMeals.flatMap((m) => m.items));
      return { date, kcal: t.kcal, protein: t.protein, goal: goalOn(goals, date), logged: dayMeals.length > 0 };
    });
  }, [meals, goals, today]);

  const logged = days.filter((d) => d.logged);
  const avg = logged.length ? logged.reduce((s, d) => s + d.kcal, 0) / logged.length : 0;
  const avgProtein = logged.length ? logged.reduce((s, d) => s + d.protein, 0) / logged.length : 0;
  const onTarget = logged.filter((d) => d.kcal <= d.goal).length;
  const max = Math.max(...days.map((d) => Math.max(d.kcal, d.goal)), 1) * 1.08;

  const weights = goals.filter((g) => g.profile).map((g) => g.profile!.weightKg);
  const weightChange = weights.length > 1 ? weights.at(-1)! - weights[0] : null;

  const h = hover !== null ? days[hover] : null;

  return (
    <section className="card history">
      <h2>ย้อนหลัง {DAYS} วัน</h2>

      <dl className="hist-stats">
        <div>
          <dt>เฉลี่ย/วัน</dt>
          <dd>{logged.length ? fmt(avg) : "–"}</dd>
          <span>kcal</span>
        </div>
        <div>
          <dt>อยู่ในเป้า</dt>
          <dd>{logged.length ? `${onTarget}/${logged.length}` : "–"}</dd>
          <span>วันที่บันทึก</span>
        </div>
        <div>
          <dt>โปรตีนเฉลี่ย</dt>
          <dd>{logged.length ? `${Math.round(avgProtein)}g` : "–"}</dd>
          <span>ต่อวัน</span>
        </div>
      </dl>

      <div className="chart" onMouseLeave={() => setHover(null)}>
        <div className="chart-tip" style={{ visibility: h ? "visible" : "hidden" }}>
          {h && (
            <>
              <strong>
                {new Date(h.date + "T12:00:00").toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short" })}
              </strong>{" "}
              {h.logged ? `${fmt(h.kcal)} / ${fmt(h.goal)} kcal` : "ไม่ได้บันทึก"}
              {h.logged && h.kcal > h.goal && <span className="tip-over"> ▲ เกิน {fmt(h.kcal - h.goal)}</span>}
            </>
          )}
        </div>
        <div className="bars" role="list" aria-label="แคลต่อวัน 14 วันล่าสุด">
          {days.map((d, i) => (
            <button
              key={d.date}
              role="listitem"
              className={`bar-col${d.date === selected ? " sel" : ""}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onClick={() => {
                onSelect(d.date);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              aria-label={`${d.date}: ${d.logged ? fmt(d.kcal) + " kcal" : "ไม่ได้บันทึก"}`}
            >
              <span className="goal-tick" style={{ bottom: `${(d.goal / max) * 100}%` }} />
              <span
                className={`bar-fill${d.kcal > d.goal ? " over" : ""}`}
                style={{ height: `${(d.kcal / max) * 100}%` }}
              />
            </button>
          ))}
        </div>
        <div className="bar-labels">
          {days.map((d, i) => (
            <span key={d.date} className={d.date === today ? "today-lbl" : ""}>
              {i % 2 === (DAYS - 1) % 2 ? new Date(d.date + "T12:00:00").getDate() : ""}
            </span>
          ))}
        </div>
        <div className="chart-key">
          <span><i className="k-bar" /> kcal ที่กิน</span>
          <span><i className="k-tick" /> เป้าวันนั้น</span>
          <span><i className="k-over" /> เกินเป้า</span>
        </div>
      </div>

      {goals.length > 0 && (
        <>
          <h3 className="hist-h3">
            ประวัติเป้าหมาย
            {weightChange !== null && (
              <span className={weightChange <= 0 ? "wdelta down" : "wdelta up"}>
                น้ำหนัก {weightChange > 0 ? "+" : ""}
                {weightChange.toFixed(1)} กก.
              </span>
            )}
          </h3>
          <ul className="goal-hist">
            {[...goals].reverse().map((g, i) => (
              <li key={g.id} className={i === 0 ? "current" : ""}>
                <span className="gh-date">
                  {new Date(g.createdAt).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" })}
                </span>
                <span className="gh-main">
                  {g.profile ? GOALS.find((x) => x.id === g.profile!.goal)?.label : "ตั้งเป้าเอง"}
                  <small>
                    {g.profile && `${g.profile.weightKg} กก.`}
                    {g.profile?.targetWeightKg ? ` → ${g.profile.targetWeightKg} กก.` : ""}
                    {i === 0 && " · ปัจจุบัน"}
                  </small>
                </span>
                <span className="gh-kcal">{fmt(g.targetKcal)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
