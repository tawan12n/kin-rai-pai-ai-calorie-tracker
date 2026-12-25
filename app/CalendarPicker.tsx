"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { targetOn } from "@/lib/analysis";
import { localDate } from "@/lib/storage";
import { sumTotals, type GoalEntry, type Meal } from "@/lib/types";

const WEEKDAYS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

type Props = {
  value: string;
  meals: Meal[];
  goals: GoalEntry[];
  onChange: (date: string) => void;
  onClose: () => void;
};

// ปฏิทินเลือกวัน: จุดเขียว = อยู่ในเป้า, จุดแดง = เกินเป้า
export default function CalendarPicker({ value, meals, goals, onChange, onClose }: Props) {
  const today = localDate();
  const [month, setMonth] = useState(value.slice(0, 7)); // YYYY-MM
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const kcalByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of meals) map.set(m.date, (map.get(m.date) ?? 0) + sumTotals(m.items).kcal);
    return map;
  }, [meals]);

  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const daysInMonth = new Date(y, m, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // จันทร์เป็นวันแรก
  const cells: (string | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => localDate(new Date(y, m - 1, i + 1))),
  ];

  const shiftMonth = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setMonth(localDate(d).slice(0, 7));
  };
  const canNext = month < today.slice(0, 7);

  const logged = cells.filter((d) => d && kcalByDate.has(d)).length;

  return (
    <div className="cal" ref={ref} role="dialog" aria-label="เลือกวัน">
      <div className="cal-head">
        <button className="icon small" onClick={() => shiftMonth(-1)} aria-label="เดือนก่อน">‹</button>
        <strong>{first.toLocaleDateString("th-TH", { month: "long", year: "numeric" })}</strong>
        <button className="icon small" onClick={() => shiftMonth(1)} disabled={!canNext} aria-label="เดือนถัดไป">›</button>
      </div>
      <div className="cal-grid">
        {WEEKDAYS.map((w) => (
          <span key={w} className="cal-wd">{w}</span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const kcal = kcalByDate.get(d);
          const status = kcal === undefined ? "" : kcal > targetOn(goals, d) ? "over" : "ok";
          const future = d > today;
          return (
            <button
              key={d}
              disabled={future}
              className={`cal-day${d === value ? " sel" : ""}${d === today ? " today" : ""}`}
              onClick={() => {
                onChange(d);
                onClose();
              }}
              title={kcal !== undefined ? `${Math.round(kcal).toLocaleString()} kcal` : undefined}
            >
              {Number(d.slice(8))}
              {status && <i className={`cal-dot ${status}`} />}
            </button>
          );
        })}
      </div>
      <div className="cal-foot">
        <span><i className="cal-dot ok" /> อยู่ในเป้า</span>
        <span><i className="cal-dot over" /> เกินเป้า</span>
        <span className="muted">บันทึก {logged} วัน</span>
      </div>
      <button
        className="secondary wide cal-today"
        onClick={() => {
          onChange(today);
          onClose();
        }}
      >
        ไปที่วันนี้
      </button>
    </div>
  );
}
