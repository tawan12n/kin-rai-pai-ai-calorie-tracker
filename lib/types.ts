import { getFood } from "./foods";

export type Per100 = { kcal: number; protein: number; carbs: number; fat: number };

// หนึ่งรายการในมื้ออาหาร (หลังแปลงผลจาก AI แล้ว)
export type MealItem = {
  foodId: string | null; // null = ไม่มีในฐานข้อมูล ใช้ค่าที่ AI ประมาณ
  name: string;
  grams: number;
  weighed: boolean; // true = ผู้ใช้ชั่ง/บอกน้ำหนักเอง, false = AI กะจากรูป
  per100: Per100;
};

export type Meal = {
  id: string;
  date: string; // YYYY-MM-DD (เวลาท้องถิ่น)
  time: string; // HH:MM
  title: string;
  items: MealItem[];
};

// หนึ่งแถวในประวัติเป้าหมาย (แถวล่าสุด = เป้าปัจจุบัน)
export type GoalEntry = {
  id: string;
  createdAt: string; // ISO
  targetKcal: number;
  profile: import("./profile").Profile | null;
};

export type Preset = { id: string; title: string; items: MealItem[] };

// หมวดหมู่และเมนูที่ผู้ใช้สร้างเอง (เก็บใน settings: customCats / customFoods)
export type CustomCat = { id: string; label: string };
export type CustomFood = {
  id: string; // foodId ในมื้อจะเป็น "u:<id>"
  name: string;
  cat: string; // id หมวด (ของระบบ เช่น "dish" หรือที่สร้างเอง)
  unit: string; // เช่น จาน ชาม ชิ้น
  grams: number; // น้ำหนักต่อ 1 หน่วย
  per100: Per100;
  barcode?: string; // สินค้าที่สแกนบาร์โค้ด
};

// แถว "กินบ่อย": รายการที่ผู้ใช้ปักหมุด (เรียงตามที่จัด) และรายการอัตโนมัติที่ซ่อนไว้
export type QuickSettings = { pinned: MealItem[]; hidden: string[] };
export const quickKey = (it: Pick<MealItem, "foodId" | "name">) => it.foodId ?? `name:${it.name}`;

export type Totals ={ kcal: number; protein: number; carbs: number; fat: number };

export function itemTotals(item: MealItem): Totals {
  const f = item.grams / 100;
  return {
    kcal: item.per100.kcal * f,
    protein: item.per100.protein * f,
    carbs: item.per100.carbs * f,
    fat: item.per100.fat * f,
  };
}

export function sumTotals(items: MealItem[]): Totals {
  return items.reduce<Totals>(
    (acc, it) => {
      const t = itemTotals(it);
      return {
        kcal: acc.kcal + t.kcal,
        protein: acc.protein + t.protein,
        carbs: acc.carbs + t.carbs,
        fat: acc.fat + t.fat,
      };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export function per100FromDb(foodId: string): Per100 | null {
  const f = getFood(foodId);
  return f ? { kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat } : null;
}
