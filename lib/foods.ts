// ฐานข้อมูลอาหาร: ค่าต่อ 100 กรัม (สุกแล้ว / พร้อมกิน)
// ตัวเลขเป็นค่าประมาณจากตารางโภชนาการทั่วไป แก้ไขหรือเพิ่มเมนูของตัวเองได้ที่ไฟล์นี้
// gramsPerUnit = น้ำหนักต่อ 1 หน่วยทั่วไป (เช่น ไข่ 1 ฟอง) ใช้แปลงเป็นกรัมเมื่อไม่ได้ชั่ง

export type Food = {
  id: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  unit?: string;
  gramsPerUnit?: number;
};

export const FOODS = [
  // ข้าว แป้ง เส้น
  { id: "rice_cooked", name: "ข้าวสวย (สุก)", kcal: 130, protein: 2.7, carbs: 28, fat: 0.3, unit: "ทัพพี", gramsPerUnit: 60 },
  { id: "rice_brown_cooked", name: "ข้าวกล้อง (สุก)", kcal: 111, protein: 2.6, carbs: 23, fat: 0.9, unit: "ทัพพี", gramsPerUnit: 60 },
  { id: "sticky_rice", name: "ข้าวเหนียวนึ่ง", kcal: 200, protein: 4, carbs: 44, fat: 0.4, unit: "ปั้น", gramsPerUnit: 50 },
  { id: "rice_noodle", name: "เส้นก๋วยเตี๋ยวลวก (เส้นเล็ก/ใหญ่/หมี่)", kcal: 110, protein: 1.8, carbs: 25, fat: 0.2 },
  { id: "egg_noodle", name: "บะหมี่เหลืองลวก", kcal: 138, protein: 4.5, carbs: 25, fat: 2 },
  { id: "khanom_jeen", name: "ขนมจีน", kcal: 110, protein: 1.5, carbs: 25, fat: 0.2, unit: "จับ", gramsPerUnit: 50 },
  { id: "bread_white", name: "ขนมปังขาว", kcal: 265, protein: 9, carbs: 49, fat: 3.2, unit: "แผ่น", gramsPerUnit: 30 },
  { id: "bread_wholewheat", name: "ขนมปังโฮลวีต", kcal: 250, protein: 12, carbs: 43, fat: 3.5, unit: "แผ่น", gramsPerUnit: 30 },
  { id: "oats", name: "ข้าวโอ๊ต (แห้ง ก่อนต้ม)", kcal: 389, protein: 17, carbs: 66, fat: 7, unit: "ถ้วย", gramsPerUnit: 40 },
  { id: "sweet_potato", name: "มันหวาน/มันเทศต้ม", kcal: 86, protein: 1.6, carbs: 20, fat: 0.1, unit: "หัว", gramsPerUnit: 150 },

  // ไข่
  { id: "egg_boiled", name: "ไข่ต้ม", kcal: 155, protein: 13, carbs: 1.1, fat: 11, unit: "ฟอง", gramsPerUnit: 50 },
  { id: "egg_fried", name: "ไข่ดาว (ทอดน้ำมัน)", kcal: 196, protein: 13.6, carbs: 0.8, fat: 15, unit: "ฟอง", gramsPerUnit: 50 },
  { id: "omelet_thai", name: "ไข่เจียว", kcal: 240, protein: 11, carbs: 1, fat: 21, unit: "ฟอง", gramsPerUnit: 60 },
  { id: "egg_white", name: "ไข่ขาว (สุก)", kcal: 52, protein: 11, carbs: 0.7, fat: 0.2, unit: "ฟอง", gramsPerUnit: 33 },

  // เนื้อสัตว์ (สุก)
  { id: "chicken_breast", name: "อกไก่ (ไม่มีหนัง สุก)", kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
  { id: "chicken_thigh", name: "สะโพก/น่องไก่ (ไม่มีหนัง สุก)", kcal: 209, protein: 26, carbs: 0, fat: 10.9 },
  { id: "chicken_with_skin", name: "ไก่ติดหนัง (ต้ม/ย่าง)", kcal: 239, protein: 27, carbs: 0, fat: 14 },
  { id: "chicken_fried", name: "ไก่ทอด", kcal: 290, protein: 24, carbs: 9, fat: 17 },
  { id: "pork_minced", name: "หมูสับ (สุก)", kcal: 260, protein: 25, carbs: 0, fat: 17 },
  { id: "pork_lean", name: "หมูเนื้อแดง/สันใน (สุก)", kcal: 143, protein: 26, carbs: 0, fat: 3.5 },
  { id: "pork_belly", name: "หมูสามชั้น (สุก)", kcal: 518, protein: 9, carbs: 0, fat: 53 },
  { id: "pork_crispy", name: "หมูกรอบ", kcal: 520, protein: 15, carbs: 0, fat: 50 },
  { id: "pork_neck_grilled", name: "คอหมูย่าง", kcal: 300, protein: 20, carbs: 2, fat: 24 },
  { id: "moo_ping", name: "หมูปิ้ง", kcal: 300, protein: 20, carbs: 14, fat: 18, unit: "ไม้", gramsPerUnit: 30 },
  { id: "beef_lean", name: "เนื้อวัวไม่ติดมัน (สุก)", kcal: 200, protein: 28, carbs: 0, fat: 9 },
  { id: "shrimp", name: "กุ้ง (สุก)", kcal: 99, protein: 24, carbs: 0.2, fat: 0.3 },
  { id: "fish_white", name: "ปลาเนื้อขาว เช่น ปลานิล (สุก)", kcal: 128, protein: 26, carbs: 0, fat: 2.7 },
  { id: "salmon", name: "ปลาแซลมอน (สุก)", kcal: 206, protein: 22, carbs: 0, fat: 12 },
  { id: "squid", name: "ปลาหมึก (สุก)", kcal: 92, protein: 15.6, carbs: 3, fat: 1.4 },
  { id: "tofu", name: "เต้าหู้ขาว", kcal: 76, protein: 8, carbs: 1.9, fat: 4.8 },
  { id: "tuna_canned", name: "ทูน่ากระป๋องในน้ำแร่ (สะเด็ดน้ำ)", kcal: 116, protein: 26, carbs: 0, fat: 1, unit: "กระป๋อง", gramsPerUnit: 120 },

  // ผัก ผลไม้
  { id: "veg_cooked", name: "ผักต้ม/ลวก/ผัดไม่ใส่น้ำมัน", kcal: 30, protein: 2, carbs: 6, fat: 0.2 },
  { id: "veg_raw", name: "ผักสด", kcal: 20, protein: 1, carbs: 4, fat: 0.2 },
  { id: "banana", name: "กล้วยน้ำว้า", kcal: 110, protein: 1.2, carbs: 27, fat: 0.3, unit: "ลูก", gramsPerUnit: 60 },
  { id: "mango_ripe", name: "มะม่วงสุก", kcal: 60, protein: 0.8, carbs: 15, fat: 0.4 },
  { id: "avocado", name: "อะโวคาโด (เนื้อ)", kcal: 160, protein: 2, carbs: 9, fat: 15, unit: "ลูก", gramsPerUnit: 150 },

  // เครื่องปรุงที่มีแคลสูง
  { id: "oil", name: "น้ำมันพืช", kcal: 884, protein: 0, carbs: 0, fat: 100, unit: "ช้อนโต๊ะ", gramsPerUnit: 14 },
  { id: "sugar", name: "น้ำตาลทราย", kcal: 387, protein: 0, carbs: 100, fat: 0, unit: "ช้อนชา", gramsPerUnit: 4 },
  { id: "oyster_sauce", name: "ซอสหอยนางรม", kcal: 51, protein: 1.4, carbs: 11, fat: 0.3, unit: "ช้อนโต๊ะ", gramsPerUnit: 18 },
  { id: "coconut_milk", name: "กะทิ", kcal: 230, protein: 2.3, carbs: 5.5, fat: 24, unit: "ช้อนโต๊ะ", gramsPerUnit: 15 },
  { id: "nuts_peanut", name: "ถั่วลิสงอบ", kcal: 585, protein: 24, carbs: 21, fat: 50, unit: "กำมือ", gramsPerUnit: 28 },
  { id: "nuts_almond", name: "อัลมอนด์อบ", kcal: 579, protein: 21, carbs: 22, fat: 50, unit: "กำมือ", gramsPerUnit: 28 },
  { id: "peanut_butter", name: "เนยถั่ว", kcal: 588, protein: 25, carbs: 20, fat: 50, unit: "ช้อนโต๊ะ", gramsPerUnit: 16 },

  // เมนูจานเดียว (ใช้เมื่อชั่งทั้งจาน แยกส่วนไม่ได้)
  { id: "dish_kaprao_moo", name: "ผัดกะเพราหมูสับ (เฉพาะกับ ไม่รวมข้าว/ไข่)", kcal: 250, protein: 18, carbs: 4, fat: 18, unit: "จาน", gramsPerUnit: 130 },
  { id: "dish_kaprao_gai", name: "ผัดกะเพราไก่ (เฉพาะกับ)", kcal: 190, protein: 20, carbs: 4, fat: 10, unit: "จาน", gramsPerUnit: 130 },
  { id: "dish_kaprao_mookrob", name: "ผัดกะเพราหมูกรอบ (เฉพาะกับ)", kcal: 330, protein: 12, carbs: 4, fat: 30, unit: "จาน", gramsPerUnit: 130 },
  { id: "dish_khao_man_gai", name: "ข้าวมันไก่ (ทั้งจาน)", kcal: 170, protein: 8, carbs: 21, fat: 6, unit: "จาน", gramsPerUnit: 350 },
  { id: "dish_khao_man_gai_tod", name: "ข้าวมันไก่ทอด (ทั้งจาน)", kcal: 209, protein: 8, carbs: 21, fat: 10, unit: "จาน", gramsPerUnit: 330 },
  { id: "dish_khao_kha_moo", name: "ข้าวขาหมู (ทั้งจาน)", kcal: 197, protein: 8, carbs: 20, fat: 9.5, unit: "จาน", gramsPerUnit: 350 },
  { id: "dish_khao_moo_daeng", name: "ข้าวหมูแดง (ทั้งจาน)", kcal: 169, protein: 7.5, carbs: 25, fat: 4.5, unit: "จาน", gramsPerUnit: 320 },
  { id: "dish_khao_khai_jiao", name: "ข้าวไข่เจียว (ทั้งจาน)", kcal: 214, protein: 6.5, carbs: 24, fat: 10, unit: "จาน", gramsPerUnit: 280 },
  { id: "dish_khao_mok_gai", name: "ข้าวหมกไก่ (ทั้งจาน)", kcal: 177, protein: 8, carbs: 22, fat: 6.5, unit: "จาน", gramsPerUnit: 300 },
  { id: "dish_khao_pad", name: "ข้าวผัด (ทั้งจาน)", kcal: 180, protein: 5, carbs: 27, fat: 6, unit: "จาน", gramsPerUnit: 300 },
  { id: "dish_pad_thai", name: "ผัดไทย (ทั้งจาน)", kcal: 200, protein: 7, carbs: 26, fat: 8, unit: "จาน", gramsPerUnit: 250 },
  { id: "dish_pad_see_ew", name: "ผัดซีอิ๊วหมู (ทั้งจาน)", kcal: 227, protein: 8, carbs: 30, fat: 8.5, unit: "จาน", gramsPerUnit: 300 },
  { id: "dish_rad_na", name: "ราดหน้าหมู (ทั้งจาน)", kcal: 114, protein: 5, carbs: 15, fat: 3.8, unit: "จาน", gramsPerUnit: 350 },
  { id: "dish_kuay_teow_nam", name: "ก๋วยเตี๋ยวน้ำ (รวมน้ำซุป)", kcal: 90, protein: 5, carbs: 11, fat: 3, unit: "ชาม", gramsPerUnit: 450 },
  { id: "dish_suki_nam", name: "สุกี้น้ำหมู", kcal: 62, protein: 4, carbs: 7, fat: 2, unit: "ชาม", gramsPerUnit: 450 },
  { id: "dish_khao_tom_moo", name: "ข้าวต้มหมู", kcal: 55, protein: 3, carbs: 8, fat: 1.2, unit: "ชาม", gramsPerUnit: 400 },
  { id: "dish_jok_moo", name: "โจ๊กหมู", kcal: 53, protein: 3, carbs: 8, fat: 1, unit: "ชาม", gramsPerUnit: 300 },
  { id: "dish_som_tam", name: "ส้มตำไทย", kcal: 65, protein: 2, carbs: 12, fat: 0.5, unit: "จาน", gramsPerUnit: 200 },
  { id: "dish_larb_moo", name: "ลาบหมู", kcal: 147, protein: 15, carbs: 4, fat: 8, unit: "จาน", gramsPerUnit: 150 },
  { id: "dish_yum_woonsen", name: "ยำวุ้นเส้น", kcal: 90, protein: 6, carbs: 12, fat: 2, unit: "จาน", gramsPerUnit: 200 },
  { id: "dish_green_curry", name: "แกงเขียวหวานไก่ (ไม่รวมข้าว)", kcal: 100, protein: 7, carbs: 4, fat: 7, unit: "ถ้วย", gramsPerUnit: 250 },
  { id: "dish_tom_yum_clear", name: "ต้มยำกุ้งน้ำใส", kcal: 25, protein: 3.5, carbs: 2, fat: 0.5, unit: "ถ้วย", gramsPerUnit: 300 },
  { id: "dish_tom_yum_creamy", name: "ต้มยำกุ้งน้ำข้น", kcal: 93, protein: 5, carbs: 3, fat: 7, unit: "ถ้วย", gramsPerUnit: 300 },
  { id: "dish_kaeng_jued", name: "แกงจืดเต้าหู้หมูสับ", kcal: 43, protein: 4, carbs: 2, fat: 2, unit: "ถ้วย", gramsPerUnit: 350 },
  { id: "dish_pad_pak_boong", name: "ผัดผักบุ้งไฟแดง", kcal: 100, protein: 3, carbs: 5, fat: 8, unit: "จาน", gramsPerUnit: 150 },

  // เครื่องดื่ม (100 กรัม ≈ 100 มล.)
  { id: "milk_plain", name: "นมจืด", kcal: 61, protein: 3.2, carbs: 4.8, fat: 3.3, unit: "กล่อง", gramsPerUnit: 200 },
  { id: "milk_lowfat", name: "นมพร่องมันเนย", kcal: 45, protein: 3.4, carbs: 5, fat: 1.5, unit: "กล่อง", gramsPerUnit: 200 },
  { id: "milk_soy_unsweet", name: "นมถั่วเหลืองไม่หวาน", kcal: 40, protein: 3.5, carbs: 2, fat: 2, unit: "กล่อง", gramsPerUnit: 230 },
  { id: "whey_protein", name: "เวย์โปรตีน", kcal: 380, protein: 75, carbs: 9, fat: 5, unit: "สกู๊ป", gramsPerUnit: 30 },
  { id: "thai_milk_tea", name: "ชาเย็น/ชานมหวาน", kcal: 75, protein: 1, carbs: 12, fat: 2.5, unit: "แก้ว", gramsPerUnit: 400 },
] as const satisfies readonly Food[];

export type FoodId = (typeof FOODS)[number]["id"];

export const FOOD_IDS = FOODS.map((f) => f.id) as [FoodId, ...FoodId[]];

const byId = new Map<string, Food>(FOODS.map((f) => [f.id, f]));

export function getFood(id: string): Food | undefined {
  return byId.get(id);
}

// รายการที่ส่งให้ AI อ่าน (ไม่ส่งตัวเลขแคล เพราะโค้ดเราคำนวณเอง)
export function foodListForPrompt(): string {
  return FOODS.map((f) => {
    const food: Food = f;
    const unit = food.unit ? ` [1 ${food.unit} ≈ ${food.gramsPerUnit} g]` : "";
    return `- ${food.id}: ${food.name}${unit}`;
  }).join("\n");
}

// ---------- หมวดหมู่ (ใช้ในหน้าเลือกอาหารเอง) ----------
export type FoodCat = "staple" | "dish" | "meat" | "egg" | "veg" | "drink" | "extra" | "pack";

export const FOOD_CATS: { id: FoodCat; label: string }[] = [
  { id: "dish", label: "🍛 จานเดียว" },
  { id: "staple", label: "🍚 ข้าว/เส้น" },
  { id: "meat", label: "🍗 เนื้อสัตว์" },
  { id: "egg", label: "🥚 ไข่" },
  { id: "veg", label: "🥦 ผัก/ผลไม้" },
  { id: "drink", label: "🥤 เครื่องดื่ม" },
  { id: "extra", label: "🥜 ถั่ว/น้ำมัน/เครื่องปรุง" },
  { id: "pack", label: "📦 สินค้า/ขนม" }, // สินค้าที่สแกนบาร์โค้ด
];

export function catOf(id: string): FoodCat {
  if (id.startsWith("dish_")) return "dish";
  if (id.startsWith("egg_") || id === "omelet_thai") return "egg";
  if (/^(rice_|sticky_rice|egg_noodle|khanom_jeen|bread_|oats|sweet_potato)/.test(id) || id === "rice_noodle") return "staple";
  if (/^(veg_|banana|mango|avocado)/.test(id)) return "veg";
  if (/^(milk_|thai_milk_tea|whey_)/.test(id)) return "drink";
  if (/^(oil|sugar|oyster_sauce|coconut_milk|nuts_.*|peanut_butter)$/.test(id)) return "extra";
  return "meat";
}

// ค่าเริ่มต้นของ "กินบ่อย" ตอนที่ยังไม่มีประวัติ
export const DEFAULT_FREQUENT: string[] = ["rice_cooked", "egg_boiled", "chicken_breast", "dish_kaprao_moo", "milk_plain", "banana"];

// ---------- ส่วนประกอบโดยประมาณของเมนูจานเดียว (1 จาน/ชามปกติ) ----------
// ใช้เป็นค่าเริ่มต้นในช่อง "ใส่รายละเอียดให้แม่นขึ้น" ให้ผู้ใช้แก้เฉพาะที่ต่าง
export type DishParts = {
  carb?: { kind: string; g: number };
  meat?: { kind: string; g: number };
  veg?: { kind: string; g: number };
  egg?: { kind: string; n: number };
  oilTbsp?: number;
  sugarTsp?: number;
};

export const DISH_PARTS: Record<string, DishParts> = {
  dish_kaprao_moo: {
    carb: { kind: "ข้าวสวย", g: 180 },
    meat: { kind: "หมูสับ", g: 90 },
    veg: { kind: "ใบกะเพรา พริก", g: 20 },
    oilTbsp: 1,
    sugarTsp: 1,
  },
  dish_khao_man_gai: { carb: { kind: "ข้าวมัน", g: 200 }, meat: { kind: "ไก่ต้ม", g: 100 }, veg: { kind: "แตงกวา", g: 20 }, oilTbsp: 1 },
  dish_khao_pad: { carb: { kind: "ข้าวสวย", g: 220 }, meat: { kind: "หมู", g: 60 }, veg: { kind: "ผักผัด", g: 30 }, egg: { kind: "ไข่", n: 1 }, oilTbsp: 1.5 },
  dish_pad_thai: { carb: { kind: "เส้นจันท์", g: 150 }, meat: { kind: "กุ้ง", g: 50 }, veg: { kind: "ถั่วงอก กุยช่าย", g: 40 }, egg: { kind: "ไข่", n: 1 }, oilTbsp: 1.5, sugarTsp: 2 },
  dish_kuay_teow_nam: { carb: { kind: "เส้นเล็ก", g: 120 }, meat: { kind: "หมู ลูกชิ้น", g: 60 }, veg: { kind: "ถั่วงอก ผักบุ้ง", g: 30 }, oilTbsp: 0.5, sugarTsp: 1 },
  dish_som_tam: { veg: { kind: "มะละกอ มะเขือเทศ", g: 150 }, sugarTsp: 2 },
  dish_kaprao_gai: { carb: { kind: "ข้าวสวย", g: 180 }, meat: { kind: "ไก่สับ", g: 90 }, veg: { kind: "ใบกะเพรา พริก", g: 20 }, oilTbsp: 1, sugarTsp: 1 },
  dish_kaprao_mookrob: { carb: { kind: "ข้าวสวย", g: 180 }, meat: { kind: "หมูกรอบ", g: 80 }, veg: { kind: "ใบกะเพรา พริก", g: 20 }, oilTbsp: 1, sugarTsp: 1 },
  dish_khao_man_gai_tod: { carb: { kind: "ข้าวมัน", g: 200 }, meat: { kind: "ไก่ทอด", g: 100 }, veg: { kind: "แตงกวา", g: 20 } },
  dish_khao_kha_moo: { carb: { kind: "ข้าวสวย", g: 200 }, meat: { kind: "ขาหมู", g: 100 }, veg: { kind: "ผักกาดดอง คะน้า", g: 30 }, egg: { kind: "ไข่พะโล้", n: 1 } },
  dish_khao_moo_daeng: { carb: { kind: "ข้าวสวย", g: 200 }, meat: { kind: "หมูแดง กุนเชียง", g: 90 }, egg: { kind: "ไข่ต้ม", n: 1 }, sugarTsp: 2 },
  dish_khao_khai_jiao: { carb: { kind: "ข้าวสวย", g: 200 }, egg: { kind: "ไข่เจียว", n: 2 }, oilTbsp: 2 },
  dish_khao_mok_gai: { carb: { kind: "ข้าวหมก", g: 200 }, meat: { kind: "ไก่", g: 100 }, oilTbsp: 1 },
  dish_pad_see_ew: { carb: { kind: "เส้นใหญ่", g: 180 }, meat: { kind: "หมู", g: 60 }, veg: { kind: "คะน้า", g: 40 }, egg: { kind: "ไข่", n: 1 }, oilTbsp: 1.5, sugarTsp: 1 },
  dish_rad_na: { carb: { kind: "เส้นใหญ่", g: 180 }, meat: { kind: "หมู", g: 60 }, veg: { kind: "คะน้า", g: 60 }, oilTbsp: 1, sugarTsp: 1 },
  dish_suki_nam: { carb: { kind: "วุ้นเส้น", g: 60 }, meat: { kind: "หมู", g: 80 }, veg: { kind: "ผักรวม", g: 120 }, egg: { kind: "ไข่", n: 1 } },
  dish_khao_tom_moo: { carb: { kind: "ข้าวต้ม", g: 150 }, meat: { kind: "หมูสับ", g: 60 }, oilTbsp: 0.5 },
  dish_jok_moo: { carb: { kind: "โจ๊ก", g: 200 }, meat: { kind: "หมูสับ", g: 50 } },
  dish_larb_moo: { meat: { kind: "หมูสับ", g: 110 }, veg: { kind: "หอม สะระแหน่", g: 30 } },
  dish_yum_woonsen: { carb: { kind: "วุ้นเส้น", g: 80 }, meat: { kind: "กุ้ง หมูสับ", g: 60 }, veg: { kind: "หอม ขึ้นฉ่าย", g: 40 }, sugarTsp: 1 },
  dish_tom_yum_creamy: { meat: { kind: "กุ้ง", g: 80 }, veg: { kind: "เห็ด ข่า ตะไคร้", g: 50 } },
  dish_kaeng_jued: { meat: { kind: "หมูสับ", g: 60 }, veg: { kind: "ผักกาดขาว สาหร่าย", g: 80 } },
  dish_pad_pak_boong: { veg: { kind: "ผักบุ้ง", g: 130 }, oilTbsp: 1 },
  dish_green_curry: { carb: { kind: "ข้าวสวย", g: 180 }, meat: { kind: "ไก่", g: 80 }, veg: { kind: "มะเขือ ถั่วฝักยาว", g: 60 } },
  dish_tom_yum_clear: { meat: { kind: "กุ้ง", g: 80 }, veg: { kind: "เห็ด ข่า ตะไคร้", g: 50 } },
};
