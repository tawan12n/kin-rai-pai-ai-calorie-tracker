"use client";

import { useEffect, useRef, useState } from "react";
import type { IScannerControls } from "@zxing/browser";
import { newId, resizeImage } from "@/lib/storage";
import type { CustomFood, MealItem } from "@/lib/types";
import { FoodForm, customItem } from "./PickFoods";

const r = Math.round;

type Props = {
  customFoods: CustomFood[];
  cats: { id: string; label: string }[];
  password: string;
  onSaveFood: (f: CustomFood) => void;
  onAdd: (item: MealItem) => void;
};

type Stage =
  | { k: "idle" }
  | { k: "looking"; code: string; what: string }
  | { k: "found"; food: CustomFood }
  | { k: "form"; draft: CustomFood; note: string }
  | { k: "needLabel"; code: string; name: string | null; msg: string };

// โหมด "🔍 สแกน": บาร์โค้ด → สินค้าที่เคยบันทึก → Open Food Facts → ถ่ายฉลากให้ AI อ่าน
export default function ScanPanel({ customFoods, cats, password, onSaveFood, onAdd }: Props) {
  const [stage, setStage] = useState<Stage>({ k: "idle" });
  const [cam, setCam] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [qty, setQty] = useState(1);
  const videoRef = useRef<HTMLVideoElement>(null);
  const codePhotoRef = useRef<HTMLInputElement>(null);
  const labelPhotoRef = useRef<HTMLInputElement>(null);
  const headers = { "x-app-password": password };

  const scanned = customFoods.filter((f) => f.barcode).slice(-6).reverse();

  async function makeReader() {
    const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([
      import("@zxing/browser"),
      import("@zxing/library"),
    ]);
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    return new BrowserMultiFormatReader(hints);
  }

  // กล้องสด
  useEffect(() => {
    if (!cam) return;
    let controls: IScannerControls | null = null;
    let done = false;
    (async () => {
      try {
        const reader = await makeReader();
        if (!videoRef.current) return;
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: "environment" } },
          videoRef.current,
          (res) => {
            if (res && !done) {
              done = true;
              controls?.stop();
              setCam(false);
              lookup(res.getText());
            }
          },
        );
        if (done) controls.stop();
      } catch {
        setErr("เปิดกล้องไม่ได้ ลองอนุญาตกล้อง หรือใช้ ถ่ายรูปบาร์โค้ด / พิมพ์เลขแทน");
        setCam(false);
      }
    })();
    return () => {
      done = true;
      controls?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cam]);

  function startCam() {
    setErr(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErr("กล้องสดใช้ได้เฉพาะเว็บที่เป็น https หรือ localhost ใช้ 🖼️ ถ่ายรูปบาร์โค้ด แทนได้");
      return;
    }
    setStage({ k: "idle" });
    setCam(true);
  }

  async function onCodePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErr(null);
    const url = URL.createObjectURL(file);
    try {
      const reader = await makeReader();
      const res = await reader.decodeFromImageUrl(url);
      lookup(res.getText());
    } catch {
      setErr("หาบาร์โค้ดในรูปไม่เจอ ถ่ายให้ใกล้ ตรง และชัดขึ้น หรือพิมพ์ตัวเลขใต้บาร์โค้ดแทน");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function lookup(raw: string) {
    const code = raw.replace(/\D/g, "");
    setErr(null);
    setQty(1);
    if (code.length < 6) {
      setErr("บาร์โค้ดไม่ถูกต้อง");
      return;
    }
    // 1) เคยบันทึกไว้แล้ว
    const mine = customFoods.find((f) => f.barcode === code);
    if (mine) {
      setStage({ k: "found", food: mine });
      return;
    }
    // 2) Open Food Facts
    setStage({ k: "looking", code, what: "กำลังค้นสินค้า…" });
    try {
      const res = await fetch(`/api/barcode?code=${code}`, { headers });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "ค้นไม่สำเร็จ");
      if (d.found && d.per100 && d.per100.kcal > 0) {
        const grams = d.servingG > 0 ? d.servingG : d.packG > 0 ? d.packG : 100;
        setStage({
          k: "form",
          draft: { id: newId(), name: d.name || `สินค้า ${code}`, cat: "pack", unit: /\d\s*(ml|มล|l|ลิตร)/i.test(d.quantity ?? "") ? "ขวด" : "ซอง", grams, per100: d.per100, barcode: code },
          note: "ข้อมูลจาก Open Food Facts ลองเทียบกับฉลากหลังซองก่อนบันทึก (ปรับน้ำหนัก/หน่วยให้ตรงกับที่กินจริง)",
        });
        return;
      }
      setStage({
        k: "needLabel",
        code,
        name: d.found ? d.name : null,
        msg: d.found ? "เจอสินค้าแต่ไม่มีข้อมูลโภชนาการ" : "ยังไม่มีสินค้านี้ในฐานข้อมูล",
      });
    } catch (e) {
      setStage({ k: "needLabel", code, name: null, msg: e instanceof Error ? e.message : "ค้นไม่สำเร็จ" });
    }
  }

  async function onLabelPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || stage.k !== "needLabel") return;
    const { code, name } = stage;
    setErr(null);
    setStage({ k: "looking", code, what: "AI กำลังอ่านฉลาก…" });
    try {
      const image = await resizeImage(file);
      const res = await fetch("/api/label", {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ image }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "อ่านฉลากไม่สำเร็จ");
      // 1 หน่วยในแอป = ทั้งซอง (คนส่วนใหญ่กินหมดซอง กินครึ่งซองก็กด − ได้)
      const serving = d.serving_g > 0 ? d.serving_g : 100;
      const packs = d.servings_per_pack > 1 ? d.servings_per_pack : 1;
      const grams = serving * packs;
      const to100 = (v: number) => (v * 100) / serving;
      const est = (d.estimated as string[]).length
        ? ` (ค่าที่ไม่มีบนฉลาก AI ประมาณให้: ${(d.estimated as string[]).map((k) => ({ kcal: "แคล", protein: "โปรตีน", carbs: "คาร์บ", fat: "ไขมัน" })[k as "kcal"]).join(", ")})`
        : "";
      setStage({
        k: "form",
        draft: {
          id: newId(),
          name: d.name || name || `สินค้า ${code}`,
          cat: "pack",
          unit: d.unit || "ซอง",
          grams,
          per100: {
            kcal: to100(d.per_serving.kcal),
            protein: to100(d.per_serving.protein),
            carbs: to100(d.per_serving.carbs),
            fat: to100(d.per_serving.fat),
          },
          barcode: code,
        },
        note: `อ่านจากฉลาก${packs > 1 ? ` · 1 ${d.unit || "ซอง"} มี ${packs} หน่วยบริโภค ตั้งเป็นทั้ง${d.unit || "ซอง"}ให้แล้ว` : ""}${est}`,
      });
    } catch (e) {
      setStage({ k: "needLabel", code, name, msg: e instanceof Error ? e.message : "อ่านฉลากไม่สำเร็จ" });
    }
  }

  function reset() {
    setStage({ k: "idle" });
    setErr(null);
    setManual("");
  }

  return (
    <div className="scan">
      <input ref={codePhotoRef} type="file" accept="image/*" capture="environment" hidden onChange={onCodePhoto} />
      <input ref={labelPhotoRef} type="file" accept="image/*" capture="environment" hidden onChange={onLabelPhoto} />

      {cam && (
        <div className="scan-cam">
          <video ref={videoRef} muted playsInline />
          <div className="scan-line" />
          <button className="secondary" onClick={() => setCam(false)}>
            ปิดกล้อง
          </button>
        </div>
      )}

      {stage.k === "idle" && !cam && (
        <>
          <div className="scan-btns">
            <button className="dropzone" onClick={startCam}>
              <span className="dz-icon">📷</span>
              <span className="dz-title">เปิดกล้องสแกน</span>
              <span className="dz-sub">ส่องบาร์โค้ดบนซอง</span>
            </button>
            <button className="dropzone" onClick={() => codePhotoRef.current?.click()}>
              <span className="dz-icon">🖼️</span>
              <span className="dz-title">ถ่ายรูปบาร์โค้ด</span>
              <span className="dz-sub">ถ้ากล้องสดใช้ไม่ได้</span>
            </button>
          </div>
          <div className="scan-manual">
            <input
              inputMode="numeric"
              placeholder="หรือพิมพ์เลขบาร์โค้ด"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && manual.trim() && lookup(manual)}
            />
            <button className="secondary" disabled={manual.replace(/\D/g, "").length < 6} onClick={() => lookup(manual)}>
              ค้นหา
            </button>
          </div>
          {scanned.length > 0 && (
            <>
              <div className="section-label" style={{ marginTop: 10 }}>
                📦 สินค้าที่เคยสแกน
              </div>
              <div className="example-row">
                {scanned.map((f) => (
                  <button key={f.id} className="pchip" onClick={() => onAdd(customItem(f))}>
                    + {f.name} · {r((f.per100.kcal * f.grams) / 100)} kcal
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {stage.k === "looking" && (
        <p className="scan-status">
          <span className="spinner" /> {stage.what} <span className="muted small">({stage.code})</span>
        </p>
      )}

      {stage.k === "found" && (
        <div className="scan-found">
          <div className="muted small">✅ สินค้าที่บันทึกไว้ · {stage.food.barcode}</div>
          <strong>{stage.food.name}</strong>
          <div className="muted small">
            1 {stage.food.unit} ({stage.food.grams}g) · {r((stage.food.per100.kcal * stage.food.grams) / 100)} kcal · P{" "}
            {r((stage.food.per100.protein * stage.food.grams) / 100)} · C {r((stage.food.per100.carbs * stage.food.grams) / 100)} · F{" "}
            {r((stage.food.per100.fat * stage.food.grams) / 100)}
          </div>
          <div className="qty">
            <button className="secondary" onClick={() => setQty(Math.max(0.5, qty - 0.5))}>
              −
            </button>
            <span>
              {qty} {stage.food.unit} · {r((stage.food.per100.kcal * stage.food.grams * qty) / 100)} kcal
            </span>
            <button className="secondary" onClick={() => setQty(qty + 0.5)}>
              ＋
            </button>
          </div>
          <div className="actions">
            <button className="ghost" onClick={() => setStage({ k: "form", draft: stage.food, note: "" })}>
              ✎ แก้ไข
            </button>
            <button className="secondary" onClick={reset}>
              สแกนใหม่
            </button>
            <button
              className="primary"
              onClick={() => {
                const it = customItem(stage.food);
                onAdd({ ...it, grams: r(it.grams * qty) });
                reset();
              }}
            >
              เพิ่มลงมื้อ
            </button>
          </div>
        </div>
      )}

      {stage.k === "needLabel" && (
        <div className="scan-found">
          <div className="muted small">🔎 {stage.code}</div>
          <strong>{stage.msg}</strong>
          {stage.name && <div>{stage.name}</div>}
          <p className="muted small">
            ถ่ายรูป <b>กรอบข้อมูลโภชนาการ</b> หลังซอง (หรือฉลาก GDA หน้าซอง) ให้ AI อ่านค่า แล้วแอปจะจำสินค้านี้ไว้ ครั้งหน้าสแกนขึ้นทันที
          </p>
          <button className="primary" onClick={() => labelPhotoRef.current?.click()}>
            📷 ถ่ายรูปฉลากโภชนาการ
          </button>
          <div className="actions">
            <button
              className="ghost"
              onClick={() =>
                setStage({
                  k: "form",
                  draft: { id: newId(), name: stage.name ?? "", cat: "pack", unit: "ซอง", grams: 100, per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, barcode: stage.code },
                  note: "กรอกตามฉลาก (ค่าต่อ 1 หน่วยบริโภค)",
                })
              }
            >
              กรอกเอง
            </button>
            <button className="secondary" onClick={reset}>
              สแกนใหม่
            </button>
          </div>
        </div>
      )}

      {stage.k === "form" && (
        <FoodForm
          key={stage.draft.id}
          initial={stage.draft}
          title={customFoods.some((f) => f.id === stage.draft.id) ? "แก้ไขสินค้า" : "บันทึกสินค้าใหม่"}
          saveLabel="บันทึกและเพิ่มลงมื้อ"
          note={stage.note}
          cats={cats}
          defaultCat="pack"
          password={password}
          onCancel={reset}
          onSave={(f) => {
            onSaveFood(f);
            onAdd(customItem(f));
            reset();
          }}
        />
      )}

      {err && <p className="error">{err}</p>}
    </div>
  );
}
