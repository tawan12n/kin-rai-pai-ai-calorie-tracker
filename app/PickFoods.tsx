"use client";

import { useState } from "react";
import { FOODS, FOOD_CATS, catOf, type Food } from "@/lib/foods";
import { newId } from "@/lib/storage";
import { per100FromDb, sumTotals, type CustomCat, type CustomFood, type MealItem } from "@/lib/types";
import ConfirmButton from "./ConfirmButton";

const r = Math.round;

type Props = {
  customFoods: CustomFood[];
  customCats: CustomCat[];
  onSaveFoods: (f: CustomFood[]) => void;
  onSaveCats: (c: CustomCat[]) => void;
  onAdd: (item: MealItem) => void;
  isPinned: (it: MealItem) => boolean;
  togglePin: (it: MealItem) => void;
  password: string;
};

export function customItem(f: CustomFood): MealItem {
  return { foodId: `u:${f.id}`, name: f.name, grams: f.grams, weighed: true, per100: f.per100 };
}

// โหมด "📋 เลือกเอง": หมวดของระบบ + หมวดที่สร้างเอง, เมนูของระบบ + เมนูที่สร้างเอง
export default function PickFoods(props: Props) {
  const { customFoods, customCats, onSaveFoods, onSaveCats, onAdd, isPinned, togglePin } = props;
  const allCats = [...FOOD_CATS.map((c) => ({ id: c.id as string, label: c.label, custom: false })), ...customCats.map((c) => ({ ...c, custom: true }))];
  const [cat, setCat] = useState<string>("dish");
  const [editing, setEditing] = useState<CustomFood | "new" | null>(null);
  const [newCat, setNewCat] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [showAll, setShowAll] = useState(false);
  const LIMIT = 8;

  // ค้นหา: ข้ามทุกหมวด / ไม่ค้นหา: เฉพาะหมวดที่เลือก
  const query = q.trim().toLowerCase();
  const match = (name: string) => name.toLowerCase().includes(query);
  const builtinAll = query ? FOODS.filter((f) => match(f.name)) : FOODS.filter((f) => catOf(f.id) === cat);
  const mineAll = query ? customFoods.filter((f) => match(f.name)) : customFoods.filter((f) => f.cat === cat);
  const total = mineAll.length + builtinAll.length;
  const limit = showAll || query ? Infinity : LIMIT;
  const mine = mineAll.slice(0, limit);
  const builtin = builtinAll.slice(0, Math.max(0, limit - mine.length));
  const curCat = allCats.find((c) => c.id === cat);

  function addCat() {
    const label = (newCat ?? "").trim();
    if (!label) return setNewCat(null);
    const c: CustomCat = { id: `c_${newId()}`, label: /^\p{Extended_Pictographic}/u.test(label) ? label : `📁 ${label}` };
    onSaveCats([...customCats, c]);
    setCat(c.id);
    setNewCat(null);
  }

  function deleteCat(id: string) {
    // เมนูในหมวดนี้ย้ายไปจานเดียว ไม่หาย
    onSaveFoods(customFoods.map((f) => (f.cat === id ? { ...f, cat: "dish" } : f)));
    onSaveCats(customCats.filter((c) => c.id !== id));
    setCat("dish");
  }

  return (
    <>
      <div className="pick-search">
        <input placeholder="🔍 ค้นหาเมนู เช่น กะเพรา, ไข่" value={q} onChange={(e) => setQ(e.target.value)} />
        {q && (
          <button className="ghost" onClick={() => setQ("")} aria-label="ล้างคำค้นหา">
            ×
          </button>
        )}
      </div>
      <div className="cat-row" hidden={!!query}>
        {allCats.map((c) => (
          <button
            key={c.id}
            className={cat === c.id ? "pchip on" : "pchip"}
            onClick={() => {
              setCat(c.id);
              setShowAll(false);
            }}
          >
            {c.label}
          </button>
        ))}
        {newCat === null ? (
          <button className="pchip add-cat" onClick={() => setNewCat("")}>
            ＋ หมวด
          </button>
        ) : (
          <span className="new-cat">
            <input
              autoFocus
              placeholder="ชื่อหมวด เช่น 🍜 ร้านประจำ"
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCat()}
            />
            <button className="pchip on" onClick={addCat}>
              เพิ่ม
            </button>
            <button className="pchip" onClick={() => setNewCat(null)}>
              ยกเลิก
            </button>
          </span>
        )}
      </div>

      {editing ? (
        <FoodForm
          initialName={editing === "new" ? q.trim() : ""}
          initial={editing === "new" ? null : editing}
          cats={allCats}
          defaultCat={cat}
          password={props.password}
          onCancel={() => setEditing(null)}
          onSave={(f) => {
            const exists = customFoods.some((x) => x.id === f.id);
            onSaveFoods(exists ? customFoods.map((x) => (x.id === f.id ? f : x)) : [...customFoods, f]);
            setCat(f.cat);
            setEditing(null);
          }}
          onDelete={
            editing === "new"
              ? undefined
              : () => {
                  onSaveFoods(customFoods.filter((x) => x.id !== (editing as CustomFood).id));
                  setEditing(null);
                }
          }
        />
      ) : (
        <>
          <div className="pick-grid">
            {mine.map((f) => {
              const it = customItem(f);
              const pinned = isPinned(it);
              return (
                <div key={f.id} className="pick-cell mine">
                  <button className="pick-item" onClick={() => onAdd(it)}>
                    <span className="pick-name">{f.name}</span>
                    <span className="pick-meta">
                      1 {f.unit} ({f.grams}g) · {r((f.per100.kcal * f.grams) / 100)} kcal
                    </span>
                  </button>
                  <button className={pinned ? "pin-btn on" : "pin-btn"} onClick={() => togglePin(it)} aria-label="ปักหมุด">
                    {pinned ? "★" : "☆"}
                  </button>
                  <button className="edit-btn" onClick={() => setEditing(f)} aria-label="แก้ไขเมนู">
                    ✎
                  </button>
                </div>
              );
            })}
            {builtin.map((f) => {
              const food: Food = f;
              const grams = food.gramsPerUnit ?? 100;
              const it: MealItem = { foodId: f.id, name: f.name, grams, weighed: true, per100: per100FromDb(f.id)! };
              const pinned = isPinned(it);
              return (
                <div key={f.id} className="pick-cell">
                  <button className="pick-item" onClick={() => onAdd(it)}>
                    <span className="pick-name">{f.name}</span>
                    <span className="pick-meta">
                      {food.unit ? `1 ${food.unit} (${grams}g)` : `${grams}g`} · {r((f.kcal * grams) / 100)} kcal
                    </span>
                  </button>
                  <button className={pinned ? "pin-btn on" : "pin-btn"} onClick={() => togglePin(it)} aria-label="ปักหมุด">
                    {pinned ? "★" : "☆"}
                  </button>
                </div>
              );
            })}
            {(showAll || query || total <= LIMIT) && (
              <button className="pick-item add-food" onClick={() => setEditing("new")}>
                <span className="pick-name">＋ เพิ่มเมนูใหม่</span>
                <span className="pick-meta">{query ? `"${q.trim()}"` : `ในหมวด ${curCat?.label}`}</span>
              </button>
            )}
          </div>
          {query && total === 0 && <p className="muted small">ไม่เจอ &quot;{q.trim()}&quot; ลองกด ＋ เพิ่มเมนูใหม่ หรือใช้ ✍️ พิมพ์บอกให้ AI คำนวณ</p>}
          {!query && total > LIMIT && (
            <button className="secondary wide show-all" onClick={() => setShowAll(!showAll)}>
              {showAll ? "▲ แสดงน้อยลง" : `▼ ดูทั้งหมด (${total} เมนู) · เพิ่มเมนูใหม่`}
            </button>
          )}
          {curCat?.custom && (
            <div className="cat-tools">
              <ConfirmButton
                className="ghost danger small-btn"
                label={`ลบหมวด ${curCat.label}`}
                confirmLabel="ยืนยันลบหมวด (เมนูจะย้ายไปจานเดียว)"
                onConfirm={() => deleteCat(curCat.id)}
              />
            </div>
          )}
          <p className="muted small">กดเพื่อเพิ่ม · ☆ ปักหมุดไว้ในกินบ่อย · ✎ แก้เมนูที่สร้างเอง</p>
        </>
      )}
    </>
  );
}

// ---------- ฟอร์มเพิ่ม/แก้เมนูเอง (ใช้ในหน้าสแกนบาร์โค้ดด้วย) ----------
export function FoodForm({
  initial,
  initialName = "",
  title,
  saveLabel = "บันทึกเมนู",
  note,
  cats,
  defaultCat,
  password,
  onCancel,
  onSave,
  onDelete,
}: {
  initial: CustomFood | null;
  initialName?: string;
  title?: string;
  saveLabel?: string;
  note?: string;
  cats: { id: string; label: string }[];
  defaultCat: string;
  password: string;
  onCancel: () => void;
  onSave: (f: CustomFood) => void;
  onDelete?: () => void;
}) {
  // ฟอร์มกรอกเป็น "ต่อ 1 หน่วย" (เข้าใจง่ายกว่าต่อ 100g) แล้วแปลงเก็บเป็นต่อ 100g
  const per = (v: number, g: number) => String(r((v * g) / 100 * 10) / 10);
  const g0 = initial?.grams ?? 300;
  const [name, setName] = useState(initial?.name ?? initialName);
  const [cat, setCat] = useState(initial?.cat ?? defaultCat);
  const [unit, setUnit] = useState(initial?.unit ?? "จาน");
  const [grams, setGrams] = useState(String(g0));
  const [kcal, setKcal] = useState(initial ? per(initial.per100.kcal, g0) : "");
  const [p, setP] = useState(initial ? per(initial.per100.protein, g0) : "");
  const [c, setC] = useState(initial ? per(initial.per100.carbs, g0) : "");
  const [f, setF] = useState(initial ? per(initial.per100.fat, g0) : "");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiErr, setAiErr] = useState<string | null>(null);

  const g = Number(grams) || 0;
  const valid = name.trim() && g > 0 && Number(kcal) > 0;

  async function aiFill() {
    setAiLoading(true);
    setAiErr(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json", "x-app-password": password },
        body: JSON.stringify({ note: `${name.trim()} 1 ${unit} น้ำหนักประมาณ ${g} กรัม (รวมทุกอย่างในจาน)` }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "เรียก AI ไม่สำเร็จ");
      const t = sumTotals(data.items ?? []);
      if (!t.kcal) throw new Error("AI ประมาณไม่ได้ ลองพิมพ์ชื่อให้ชัดขึ้น");
      setKcal(String(r(t.kcal)));
      setP(String(r(t.protein)));
      setC(String(r(t.carbs)));
      setF(String(r(t.fat)));
    } catch (e) {
      setAiErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setAiLoading(false);
    }
  }

  function save() {
    const to100 = (v: string) => ((Number(v) || 0) * 100) / g;
    onSave({
      id: initial?.id ?? newId(),
      name: name.trim(),
      cat,
      unit: unit.trim() || "ที่",
      grams: g,
      per100: { kcal: to100(kcal), protein: to100(p), carbs: to100(c), fat: to100(f) },
      ...(initial?.barcode ? { barcode: initial.barcode } : {}),
    });
  }

  return (
    <div className="food-form">
      <strong>{title ?? (initial ? "แก้ไขเมนู" : "เพิ่มเมนูใหม่")}</strong>
      {initial?.barcode && <span className="muted small"> · บาร์โค้ด {initial.barcode}</span>}
      {note && <p className="muted small">{note}</p>}
      <label className="field">
        ชื่อเมนู
        <input autoFocus placeholder="เช่น ข้าวกะเพราไก่ร้านป้า" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="ff-row">
        <label className="field">
          หมวด
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            {cats.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          หน่วย
          <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="จาน / ชาม / ชิ้น" />
        </label>
        <label className="field">
          น้ำหนัก/หน่วย (g)
          <input type="number" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
        </label>
      </div>

      <button className="secondary wide" onClick={aiFill} disabled={!name.trim() || g <= 0 || aiLoading}>
        {aiLoading ? "กำลังประมาณ…" : "✨ ให้ AI ประมาณแคลและสารอาหาร"}
      </button>
      {aiErr && <p className="error">{aiErr}</p>}

      <div className="ff-macros">
        <label className="field">
          kcal / {unit || "หน่วย"}
          <input type="number" inputMode="decimal" value={kcal} onChange={(e) => setKcal(e.target.value)} />
        </label>
        <label className="field">
          โปรตีน g
          <input type="number" inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} />
        </label>
        <label className="field">
          คาร์บ g
          <input type="number" inputMode="decimal" value={c} onChange={(e) => setC(e.target.value)} />
        </label>
        <label className="field">
          ไขมัน g
          <input type="number" inputMode="decimal" value={f} onChange={(e) => setF(e.target.value)} />
        </label>
      </div>
      <p className="muted small">กรอกเองจากฉลาก หรือกดให้ AI ประมาณ แล้วปรับตัวเลขได้</p>

      <div className="actions">
        {onDelete && <ConfirmButton className="ghost danger" label="ลบ" confirmLabel="ยืนยันลบ" onConfirm={onDelete} />}
        <button className="secondary" onClick={onCancel}>
          ยกเลิก
        </button>
        <button className="primary" onClick={save} disabled={!valid}>
          {saveLabel}
        </button>
      </div>
    </div>
  );
}
