"use client";

import { useState } from "react";
import { FOODS, type Food } from "@/lib/foods";
import { per100FromDb, type CustomFood, type MealItem, type Per100 } from "@/lib/types";

type Macro = "protein" | "carbs" | "fat";
const LABEL: Record<Macro, string> = { protein: "โปรตีน", carbs: "คาร์บ", fat: "ไขมัน" };
const KCAL_PER_G: Record<Macro, number> = { protein: 4, carbs: 4, fat: 9 };
// อาหารที่นับว่าเป็นแหล่งของสารอาหารนั้น: สัดส่วนพลังงานจากสารอาหารนั้นต้องถึงเกณฑ์
const MIN_SHARE: Record<Macro, number> = { protein: 0.4, carbs: 0.6, fat: 0.6 };
const r = Math.round;
// ไม่แนะนำให้กินเปล่าๆ เพื่อเติมสารอาหาร
const NOT_A_SOURCE = new Set(["oil", "sugar", "oyster_sauce", "coconut_milk", "thai_milk_tea"]);

type Option = {
  key: string;
  item: MealItem;
  unit?: string;
  unitG?: number;
  share: number;
  kcal: number;
  side: Per100;
};

// แสดงว่าต้องกินอะไรอีกเท่าไหร่ถึงจะครบสารอาหารที่ขาด
export default function MacroFill({
  macro,
  need,
  kcalLeft,
  customFoods,
  onAdd,
  onClose,
}: {
  macro: Macro;
  need: number;
  kcalLeft: number;
  customFoods: CustomFood[];
  onAdd: (item: MealItem) => void;
  onClose: () => void;
}) {
  const [all, setAll] = useState(false);
  const [part, setPart] = useState(1); // กินครบทั้งหมด / ครึ่งเดียว (คู่กับอย่างอื่น)
  const goal = need * part;

  const sources: { key: string; foodId: string; name: string; per100: Per100; unit?: string; unitG?: number }[] = [
    ...FOODS.filter((f) => !f.id.startsWith("dish_") && !NOT_A_SOURCE.has(f.id)).map((f) => {
      const food: Food = f;
      return { key: f.id, foodId: f.id, name: f.name, per100: per100FromDb(f.id)!, unit: food.unit, unitG: food.gramsPerUnit };
    }),
    ...customFoods.map((f) => ({ key: `u:${f.id}`, foodId: `u:${f.id}`, name: f.name, per100: f.per100, unit: f.unit, unitG: f.grams })),
  ];

  const options: Option[] = sources
    .map((s): Option | null => {
      const per = s.per100[macro];
      if (!(per > 0) || !(s.per100.kcal > 0)) return null;
      const share = (per * KCAL_PER_G[macro]) / s.per100.kcal;
      if (share < MIN_SHARE[macro]) return null;
      let grams = (goal / per) * 100;
      // ปัดเป็นหน่วยที่กินจริงได้ (ฟอง สกู๊ป ทัพพี) ถ้ามีหน่วย
      if (s.unitG && s.unitG < 200) grams = Math.max(s.unitG / 2, Math.round(grams / (s.unitG / 2)) * (s.unitG / 2));
      else grams = Math.max(5, Math.round(grams / 5) * 5);
      if (grams > 1500) return null;
      const f = grams / 100;
      return {
        key: s.key,
        item: { foodId: s.foodId, name: s.name, grams: r(grams), weighed: true, per100: s.per100 },
        unit: s.unit,
        unitG: s.unitG,
        share,
        kcal: s.per100.kcal * f,
        side: { kcal: s.per100.kcal * f, protein: s.per100.protein * f, carbs: s.per100.carbs * f, fat: s.per100.fat * f },
      };
    })
    .filter((o): o is Option => o !== null)
    // แคลน้อยสุดก่อน = ได้สารอาหารที่ต้องการโดยแคลอื่นติดมาน้อย
    .sort((a, b) => a.kcal - b.kcal);

  const shown = all ? options : options.slice(0, 8);

  if (need <= 0) {
    return (
      <div className="macro-fill">
        <div className="mf-head">
          <strong>{LABEL[macro]}ครบแล้ววันนี้ 🎉</strong>
          <button className="ghost goal-edit" onClick={onClose}>
            ปิด
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="macro-fill">
      <div className="mf-head">
        <strong>
          {LABEL[macro]}ขาดอีก {r(need)}g กินอะไรดี
        </strong>
        <button className="ghost goal-edit" onClick={onClose}>
          ปิด
        </button>
      </div>
      <div className="mf-parts">
        {[
          [1, "ทั้งหมดจากอย่างเดียว"],
          [0.5, "ครึ่งเดียว (คู่กับอย่างอื่น)"],
        ].map(([v, l]) => (
          <button key={v} className={part === v ? "pchip on" : "pchip"} onClick={() => setPart(v as number)}>
            {l}
          </button>
        ))}
      </div>
      <p className="muted small">
        กินอย่างใดอย่างหนึ่งในปริมาณนี้ จะได้{LABEL[macro]} {r(goal)}g · แคลที่เหลือวันนี้ {r(Math.max(0, kcalLeft))} kcal
      </p>
      <div className="mf-list">
        {shown.map((o) => {
          const units = o.unit && o.unitG ? o.item.grams / o.unitG : null;
          const over = o.kcal > kcalLeft + 1;
          return (
            <div key={o.key} className="mf-row">
              <div className="mf-main">
                <span className="mf-name">{o.item.name}</span>
                <span className="mf-amt">
                  <b>{o.item.grams}g</b>
                  {units !== null && (
                    <>
                      {" "}
                      ≈ {Math.round(units * 2) / 2} {o.unit}
                    </>
                  )}
                </span>
                <span className={over ? "mf-meta over" : "mf-meta"}>
                  {r(o.kcal)} kcal · P {r(o.side.protein)} · C {r(o.side.carbs)} · F {r(o.side.fat)}
                  {over && " · เกินแคลที่เหลือ"}
                </span>
              </div>
              <button className="secondary" onClick={() => onAdd(o.item)}>
                + เพิ่ม
              </button>
            </div>
          );
        })}
      </div>
      {options.length > 8 && (
        <button className="secondary wide show-all" onClick={() => setAll(!all)}>
          {all ? "▲ แสดงน้อยลง" : `▼ ดูทั้งหมด (${options.length} อย่าง)`}
        </button>
      )}
      {options.length === 0 && <p className="muted small">ไม่มีอาหารที่เหมาะในฐานข้อมูล</p>}
    </div>
  );
}
