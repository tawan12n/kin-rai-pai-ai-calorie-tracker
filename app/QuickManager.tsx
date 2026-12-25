"use client";

import { FOODS } from "@/lib/foods";
import { itemTotals, sumTotals, type MealItem, type Preset, type QuickSettings } from "@/lib/types";
import ConfirmButton from "./ConfirmButton";

const r = Math.round;

export const shortName = (n: string) => n.replace(/\s*\(.*?\)\s*/g, " ").trim();

// หน้าจัดการ "กินบ่อย": เรียงลำดับรายการที่ปักหมุด, เลิกปักหมุด, เอารายการที่ซ่อนกลับมา, ลบเมนูประจำ
export default function QuickManager({
  quick,
  presets,
  onMove,
  onUnpin,
  onRestore,
  onDeletePreset,
}: {
  quick: QuickSettings;
  presets: Preset[];
  onMove: (i: number, dir: -1 | 1) => void;
  onUnpin: (it: MealItem) => void;
  onRestore: (key: string) => void;
  onDeletePreset: (id: string) => void;
}) {
  const hiddenName = (key: string) =>
    key.startsWith("name:") ? key.slice(5) : (FOODS.find((f) => f.id === key)?.name ?? key);

  return (
    <div className="qm">
      <div className="qm-sec">
        <div className="qm-title">📌 ปักหมุด ({quick.pinned.length})</div>
        {quick.pinned.length === 0 ? (
          <p className="muted small">
            กด ☆ ในหน้า &quot;📋 เลือกเอง&quot; หรือในหน้าตรวจสอบก่อนบันทึก เพื่อปักหมุดอาหารพร้อมน้ำหนักที่ใช้
          </p>
        ) : (
          <ul className="qm-list">
            {quick.pinned.map((it, i) => (
              <li key={i}>
                <div className="qm-move">
                  <button className="icon small" onClick={() => onMove(i, -1)} disabled={i === 0} aria-label="เลื่อนขึ้น">
                    ↑
                  </button>
                  <button
                    className="icon small"
                    onClick={() => onMove(i, 1)}
                    disabled={i === quick.pinned.length - 1}
                    aria-label="เลื่อนลง"
                  >
                    ↓
                  </button>
                </div>
                <span className="qm-name">
                  {shortName(it.name)}
                  <small>
                    {it.grams}g · {r(itemTotals(it).kcal)} kcal
                  </small>
                </span>
                <button className="pchip" onClick={() => onUnpin(it)}>
                  เลิกปักหมุด
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="qm-sec">
        <div className="qm-title">⭐ เมนูประจำ ({presets.length})</div>
        {presets.length === 0 ? (
          <p className="muted small">ติ๊ก &quot;บันทึกเป็นเมนูประจำด้วย&quot; ตอนบันทึกมื้อ เพื่อเก็บทั้งมื้อไว้กดซ้ำ</p>
        ) : (
          <ul className="qm-list">
            {presets.map((p) => (
              <li key={p.id}>
                <span className="qm-name">
                  {p.title}
                  <small>
                    {p.items.length} รายการ · {r(sumTotals(p.items).kcal)} kcal
                  </small>
                </span>
                <ConfirmButton className="pchip" label="ลบ" confirmLabel="ยืนยันลบ" onConfirm={() => onDeletePreset(p.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="qm-sec">
        <div className="qm-title">🙈 ซ่อนไว้ ({quick.hidden.length})</div>
        {quick.hidden.length === 0 ? (
          <p className="muted small">กด × ที่รายการอัตโนมัติในแถวกินบ่อย เพื่อซ่อน</p>
        ) : (
          <ul className="qm-list">
            {quick.hidden.map((key) => (
              <li key={key}>
                <span className="qm-name">{shortName(hiddenName(key))}</span>
                <button className="pchip" onClick={() => onRestore(key)}>
                  เอากลับมา
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
