"use client";

import { useState } from "react";
import { FOODS, FOOD_CATS, catOf, type Food } from "@/lib/foods";
import { localDate } from "@/lib/storage";
import { itemTotals, per100FromDb, sumTotals, type CustomFood, type Meal, type MealItem, type Per100 } from "@/lib/types";

const r = Math.round;
const NUTRIENTS: { key: keyof Per100; label: string }[] = [
  { key: "kcal", label: "kcal" },
  { key: "protein", label: "โปรตีน" },
  { key: "carbs", label: "คาร์บ" },
  { key: "fat", label: "ไขมัน" },
];

// ช่องตัวเลข: ระหว่างพิมพ์เก็บเป็นข้อความ (พิมพ์จุดทศนิยมหรือลบจนว่างได้) ออกจากช่องแล้วแสดงค่าจริง
function NumField({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      aria-label={label}
      value={text ?? String(r(value * 10) / 10)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setText(e.target.value);
        onChange(Math.max(0, Number(e.target.value) || 0));
      }}
      onBlur={() => setText(null)}
    />
  );
}

// แก้มื้อที่บันทึกไว้แล้ว
export default function MealEditor({
  meal,
  customFoods,
  onSave,
  onCancel,
}: {
  meal: Meal;
  customFoods: CustomFood[];
  onSave: (m: Meal) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(meal.title);
  const [date, setDate] = useState(meal.date);
  const [time, setTime] = useState(meal.time);
  const [items, setItems] = useState<MealItem[]>(meal.items);
  const [open, setOpen] = useState<number | null>(null); // รายการที่เปิดแก้ค่าโภชนาการ

  const patch = (i: number, p: Partial<MealItem>) => setItems(items.map((it, j) => (j === i ? { ...it, ...p } : it)));

  function rename(i: number, name: string) {
    // มื้อที่ใช้ชื่ออาหารเป็นชื่อมื้อ: เปลี่ยนชื่อมื้อตามไปด้วย
    if (title === items[i].name) setTitle(name);
    patch(i, { name });
  }

  // ผู้ใช้กรอกค่าของ "ปริมาณที่กิน" แปลงเก็บเป็นต่อ 100g
  function setNutrient(i: number, key: keyof Per100, value: number) {
    const it = items[i];
    if (!(it.grams > 0)) return;
    // แก้ค่าเองแล้ว ไม่ใช่ข้อมูลจากฐานข้อมูลอีกต่อไป
    patch(i, { foodId: null, per100: { ...it.per100, [key]: (value * 100) / it.grams } });
  }

  function add(id: string) {
    if (!id) return;
    if (id.startsWith("u:")) {
      const f = customFoods.find((x) => `u:${x.id}` === id);
      if (f) setItems([...items, { foodId: id, name: f.name, grams: f.grams, weighed: true, per100: f.per100 }]);
      return;
    }
    const f: Food | undefined = FOODS.find((x) => x.id === id);
    const per100 = per100FromDb(id);
    if (f && per100) setItems([...items, { foodId: id, name: f.name, grams: f.gramsPerUnit ?? 100, weighed: true, per100 }]);
  }

  const t = sumTotals(items);
  const problem =
    items.length === 0
      ? "ต้องมีอย่างน้อย 1 รายการ ถ้าไม่ต้องการมื้อนี้แล้วให้ยกเลิกแล้วกดลบมื้อ"
      : items.some((it) => !it.name.trim())
        ? "ใส่ชื่ออาหารให้ครบ"
        : items.some((it) => !(it.grams > 0) || it.grams > 10000)
          ? "น้ำหนักต้องมากกว่า 0 และไม่เกิน 10,000 g"
          : items.some((it) => it.per100.kcal > 950 || it.per100.protein + it.per100.carbs + it.per100.fat > 105)
            ? "ค่าโภชนาการสูงเกินน้ำหนักอาหาร เช็กกรัมหรือตัวเลขอีกครั้ง"
            : !date || date > localDate() || !/^\d{2}:\d{2}$/.test(time)
              ? "เช็กวันที่และเวลาอีกครั้ง"
              : null;

  return (
    <div className="meal-edit">
      <label className="field">
        ชื่อมื้อ
        <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <div className="me-when">
        <label className="field">
          วันที่
          <input type="date" value={date} max={localDate()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field">
          เวลา
          <input type="time" value={time} onChange={(e) => setTime(e.target.value.slice(0, 5))} />
        </label>
      </div>

      <ul className="me-items">
        {items.map((it, i) => {
          const x = itemTotals(it);
          return (
            <li key={i}>
              <div className="me-name">
                <input value={it.name} maxLength={200} aria-label="ชื่ออาหาร" onChange={(e) => rename(i, e.target.value)} />
                <button
                  type="button"
                  className="icon small"
                  aria-label={`ลบ ${it.name}`}
                  onClick={() => {
                    setItems(items.filter((_, j) => j !== i));
                    setOpen(null);
                  }}
                >
                  ×
                </button>
              </div>
              <div className="me-row">
                <div className="gram-input">
                  <NumField label={`น้ำหนัก ${it.name}`} value={it.grams} onChange={(grams) => patch(i, { grams, weighed: true })} />
                  <span>g</span>
                </div>
                <span className="me-sum">
                  <b>{r(x.kcal)}</b> kcal · P {r(x.protein)} · C {r(x.carbs)} · F {r(x.fat)}
                </span>
              </div>
              <button type="button" className="ghost me-more" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                {open === i ? "▲ ซ่อนค่าโภชนาการ" : "▼ แก้แคลและสารอาหาร"}
              </button>
              {open === i && (
                <div className="me-nut">
                  {NUTRIENTS.map((n) => (
                    <label key={n.key} className="field">
                      {n.label}
                      <NumField label={`${n.label} ของ ${it.name}`} value={x[n.key]} onChange={(v) => setNutrient(i, n.key, v)} />
                    </label>
                  ))}
                  <p className="muted small">ค่าของ {r(it.grams * 10) / 10}g ที่กิน ถ้าเปลี่ยนกรัมทีหลัง ตัวเลขจะปรับตามให้</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <select className="secondary-select" value="" aria-label="เพิ่มรายการ" onChange={(e) => add(e.target.value)}>
        <option value="">+ เพิ่มรายการ</option>
        {customFoods.length > 0 && (
          <optgroup label="เมนูของฉัน">
            {customFoods.map((f) => (
              <option key={f.id} value={`u:${f.id}`}>
                {f.name}
              </option>
            ))}
          </optgroup>
        )}
        {FOOD_CATS.map((c) => {
          const foods = FOODS.filter((f) => catOf(f.id) === c.id);
          return foods.length ? (
            <optgroup key={c.id} label={c.label}>
              {foods.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </optgroup>
          ) : null;
        })}
      </select>

      <div className="me-total">
        <span>รวม {r(items.reduce((s, it) => s + it.grams, 0)).toLocaleString()}g</span>
        <span>
          <b>{r(t.kcal).toLocaleString()} kcal</b> · P {r(t.protein)} · C {r(t.carbs)} · F {r(t.fat)}
        </span>
      </div>
      {problem && <p className="error">{problem}</p>}
      <div className="actions">
        <button type="button" className="secondary" onClick={onCancel}>
          ยกเลิก
        </button>
        <button
          type="button"
          className="primary"
          disabled={!!problem}
          onClick={() => onSave({ ...meal, title: title.trim() || items[0].name, date, time, items })}
        >
          บันทึกการแก้ไข
        </button>
      </div>
    </div>
  );
}
