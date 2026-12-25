"use client";

import { useState } from "react";
import type { MealItem } from "@/lib/types";
import { DISH_PARTS, catOf } from "@/lib/foods";

// ช่องใส่รายละเอียดเพิ่ม (กรัมแต่ละส่วน + วิธีปรุง) แล้วให้ AI คำนวณใหม่
const PARTS = [
  { key: "carb", icon: "🍚", label: "ข้าว/เส้น/แป้ง", unit: "g", ph: "เช่น 150", typePh: "ข้าวสวย / เส้นเล็ก" },
  { key: "meat", icon: "🍗", label: "เนื้อสัตว์", unit: "g", ph: "เช่น 100", typePh: "หมูสับ / อกไก่" },
  { key: "veg", icon: "🥦", label: "ผัก", unit: "g", ph: "เช่น 50", typePh: "กะเพรา / คะน้า" },
  { key: "egg", icon: "🥚", label: "ไข่", unit: "ฟอง", ph: "เช่น 1", typePh: "ไข่ดาว / ไข่ต้ม" },
  { key: "oil", icon: "🛢️", label: "น้ำมัน", unit: "ช้อนโต๊ะ", ph: "0 = ไม่ใช้", typePh: "" },
  { key: "sugar", icon: "🍬", label: "น้ำตาล", unit: "ช้อนชา", ph: "0 = ไม่ใส่", typePh: "" },
] as const;

const TAGS = [
  "ผัดกับน้ำ ไม่ใช้น้ำมัน",
  "น้ำมันน้อย",
  "ทอด/น้ำมันเยอะ",
  "ไม่ใส่กระเทียมเจียว",
  "ไม่ใส่น้ำตาล",
  "หวานน้อย",
  "ไม่กินหนัง",
  "ไม่ซดน้ำซุป",
  "กินข้าวครึ่งเดียว",
  "ไม่ใส่ผงชูรส/ซอสน้อย",
];

type Vals = Record<string, { amount: string; kind: string }>;

// เนื้อสัตว์สุกแล้วน้ำหนักหายไปราว 25% (น้ำออก) โปรตีนต่อกรัมของดิบจึงต่ำกว่าสุก
// ปลา/กุ้ง/หมึก หายน้อยกว่า (~20%)
function cookedYield(kind: string) {
  return /ปลา|กุ้ง|หมึก|ทะเล|แซลมอน/.test(kind) ? 0.8 : 0.75;
}

// เติมค่าเริ่มต้นจากรายการในมื้อ: อาหารเดี่ยวจัดลงตามหมวด, เมนูจานเดียวใช้ส่วนประกอบปกติของจานนั้น
function defaultsFrom(items: MealItem[]): Vals {
  const acc: Record<string, { kinds: string[]; amount: number }> = {};
  const add = (key: string, kind: string, amount: number) => {
    if (!(amount > 0)) return;
    const a = (acc[key] ??= { kinds: [], amount: 0 });
    if (kind && !a.kinds.includes(kind)) a.kinds.push(kind);
    a.amount += amount;
  };
  const clean = (n: string) => n.replace(/\s*\(.*?\)\s*/g, " ").trim();
  // ถ้ามีข้าว/เส้นแยกเป็นรายการอยู่แล้ว ไม่ต้องใส่ข้าวของเมนูซ้ำ
  const hasStaple = items.some((it) => it.foodId && !it.foodId.startsWith("u:") && catOf(it.foodId) === "staple");

  for (const it of items) {
    const id = it.foodId ?? "";
    const dish = DISH_PARTS[id];
    if (dish) {
      if (dish.carb && !hasStaple) add("carb", dish.carb.kind, dish.carb.g);
      if (dish.meat) add("meat", dish.meat.kind, dish.meat.g);
      if (dish.veg) add("veg", dish.veg.kind, dish.veg.g);
      if (dish.egg) add("egg", dish.egg.kind, dish.egg.n);
      if (dish.oilTbsp) add("oil", "", dish.oilTbsp);
      if (dish.sugarTsp) add("sugar", "", dish.sugarTsp);
      continue;
    }
    if (!id || id.startsWith("u:")) continue; // รายการที่ AI ประมาณเอง / เมนูที่สร้างเอง ไม่เติม
    if (id === "oil") add("oil", "", it.grams / 14);
    else if (id === "sugar") add("sugar", "", it.grams / 4);
    else {
      const cat = catOf(id);
      if (cat === "staple") add("carb", clean(it.name), it.grams);
      else if (cat === "meat") add("meat", clean(it.name), it.grams);
      else if (cat === "veg") add("veg", clean(it.name), it.grams);
      else if (cat === "egg") add("egg", clean(it.name), Math.max(1, Math.round(it.grams / 50)));
    }
  }
  const round = (k: string, v: number) => (k === "oil" || k === "sugar" ? String(Math.round(v * 2) / 2) : String(Math.round(v)));
  return Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, { kind: v.kinds.join(" + "), amount: round(k, v.amount) }]));
}

export default function RefinePanel({
  title,
  items,
  loading,
  error,
  onRefine,
}: {
  title: string;
  items: MealItem[];
  loading: boolean;
  error: string | null;
  onRefine: (note: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [vals, setVals] = useState<Vals>(() => defaultsFrom(items));
  const defaults = defaultsFrom(items);
  const changed = JSON.stringify(vals) !== JSON.stringify(defaults);
  const [tags, setTags] = useState<string[]>([]);
  const [meatRaw, setMeatRaw] = useState(false); // ชั่งเนื้อสัตว์ตอนดิบ
  const [text, setText] = useState("");
  // แสดงเฉพาะส่วนที่เมนูนี้มี (ส่วนอื่นกด + เพื่อเพิ่ม)
  const [extra, setExtra] = useState<string[]>([]);
  const shown = PARTS.filter((p) => defaults[p.key] || extra.includes(p.key));
  const hidden = PARTS.filter((p) => !shown.includes(p));

  const set = (k: string, patch: Partial<{ amount: string; kind: string }>) =>
    setVals((v) => ({ ...v, [k]: { amount: v[k]?.amount ?? "", kind: v[k]?.kind ?? "", ...patch } }));

  const filled = PARTS.filter((p) => (vals[p.key]?.amount ?? "").trim() !== "");

  function build() {
    const lines: string[] = [];
    lines.push(`เมนู: ${title}`);
    lines.push(`รายการที่ประมาณไว้ก่อนหน้า: ${items.map((i) => `${i.name} ${i.grams}g`).join(", ")}`);
    if (filled.length) {
      lines.push(
        "ปริมาณที่ผู้ใช้ระบุ (ใช้ตามนี้): " +
          filled
            .map((p) => {
              const v = vals[p.key];
              const kind = v.kind.trim() ? ` (${v.kind.trim()})` : "";
              if (p.key === "meat" && meatRaw) {
                const cooked = Math.round(Number(v.amount) * cookedYield(v.kind));
                return `${p.label}${kind} ชั่งดิบ ${v.amount} g ≈ สุก ${cooked} g`;
              }
              return `${p.label}${kind} ${v.amount} ${p.unit}`;
            })
            .join(", "),
      );
    }
    if (tags.length) lines.push(`วิธีปรุง/เงื่อนไข: ${tags.join(", ")}`);
    if (text.trim()) lines.push(`รายละเอียดเพิ่มเติม: ${text.trim()}`);
    lines.push("ช่วยคำนวณมื้อนี้ใหม่ตามข้อมูลข้างต้น ส่วนที่ผู้ใช้ไม่ได้ระบุให้ประมาณตามปกติของเมนูนี้");
    return lines.join("\n");
  }

  if (!open) {
    return (
      <button className="refine-open" onClick={() => setOpen(true)}>
        🔍 ใส่รายละเอียดให้แม่นขึ้น <span className="muted">(กรัมแต่ละส่วน, วิธีปรุง)</span>
      </button>
    );
  }

  return (
    <div className="refine">
      <div className="review-head">
        <strong>🔍 รายละเอียดเพิ่มเติม</strong>
        <button className="ghost goal-edit" onClick={() => setOpen(false)}>
          ซ่อน
        </button>
      </div>
      <p className="muted small">
        เติมค่าปกติของเมนูนี้ไว้ให้แล้ว แก้เฉพาะที่ต่าง หรือกดคำนวณเลยก็ได้ ส่วนที่เว้นว่าง AI จะประมาณเอง
        {changed && (
          <button className="ghost reset-link" onClick={() => setVals(defaults)}>
            คืนค่าเดิม
          </button>
        )}
      </p>

      <div className="parts">
        {shown.map((p) => (
          <div key={p.key} className="part">
            <span className="part-label">
              {p.icon} {p.label}
            </span>
            {p.typePh && (
              <input
                className="part-kind"
                placeholder={p.typePh}
                value={vals[p.key]?.kind ?? ""}
                onChange={(e) => set(p.key, { kind: e.target.value })}
              />
            )}
            <div className={p.typePh ? "gram-input part-amt" : "gram-input part-amt wide"}>
              <input
                type="number"
                inputMode="decimal"
                placeholder={p.ph}
                value={vals[p.key]?.amount ?? ""}
                onChange={(e) => set(p.key, { amount: e.target.value })}
              />
              <span>{p.unit}</span>
            </div>
            {p.key === "meat" && (
              <div className="raw-toggle">
                <button className={!meatRaw ? "pchip on" : "pchip"} onClick={() => setMeatRaw(false)}>
                  ชั่งตอนสุก
                </button>
                <button className={meatRaw ? "pchip on" : "pchip"} onClick={() => setMeatRaw(true)}>
                  ชั่งตอนดิบ
                </button>
                {meatRaw && Number(vals.meat?.amount) > 0 && (
                  <span className="muted small">
                    ≈ สุก {Math.round(Number(vals.meat.amount) * cookedYield(vals.meat.kind ?? ""))} g
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      {hidden.length > 0 && (
        <div className="add-parts">
          {hidden.map((p) => (
            <button key={p.key} className="pchip" onClick={() => setExtra([...extra, p.key])}>
              + {p.icon} {p.label}
            </button>
          ))}
        </div>
      )}

      <div className="section-label" style={{ marginTop: 10 }}>
        วิธีปรุง / เงื่อนไข
      </div>
      <div className="tag-row">
        {TAGS.map((t) => (
          <button
            key={t}
            className={tags.includes(t) ? "pchip on" : "pchip"}
            onClick={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}
          >
            {t}
          </button>
        ))}
      </div>

      <textarea
        rows={2}
        placeholder="อื่นๆ เช่น ผัดกับน้ำมันหอยเยอะ, เส้นใหญ่ครึ่งเดียว, ใส่ลูกชิ้น 4 ลูก"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={loading} onClick={() => onRefine(build())}>
        {loading ? (
          <>
            <span className="spinner" /> กำลังคำนวณใหม่…
          </>
        ) : (
          "✨ ให้ AI คำนวณใหม่"
        )}
      </button>
    </div>
  );
}
