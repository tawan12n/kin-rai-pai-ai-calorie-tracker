import { guard } from "@/lib/server/auth";

export const runtime = "nodejs";

// ค้นสินค้าจากบาร์โค้ดใน Open Food Facts (ฐานข้อมูลเปิด ฟรี ไม่ต้องใช้ key)
// คืนค่าโภชนาการต่อ 100g ถ้ามี + ขนาดหน่วยบริโภค/ขนาดบรรจุ
type OffProduct = {
  product_name?: string;
  product_name_th?: string;
  product_name_en?: string;
  brands?: string;
  quantity?: string;
  product_quantity?: number | string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
};

const num = (v: unknown) => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

export async function GET(req: Request) {
  const g = await guard(req, "lookup");
  if (!g.ok) return g.res;

  const code = new URL(req.url).searchParams.get("code")?.trim() ?? "";
  if (!/^\d{6,14}$/.test(code)) {
    return Response.json({ error: "บาร์โค้ดต้องเป็นตัวเลข 6–14 หลัก" }, { status: 400 });
  }

  const fields = [
    "product_name",
    "product_name_th",
    "product_name_en",
    "brands",
    "quantity",
    "product_quantity",
    "serving_size",
    "serving_quantity",
    "nutriments",
  ].join(",");

  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${fields}`, {
      headers: { "User-Agent": "KinRaiPai/1.0 (personal calorie app)" },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return Response.json({ found: false });
    if (!res.ok) return Response.json({ found: false, error: "ค้นฐานข้อมูลสินค้าไม่สำเร็จ" });
    const data = (await res.json()) as { status?: number; product?: OffProduct };
    const p = data.product;
    if (!data.status || !p) return Response.json({ found: false });

    const n = p.nutriments ?? {};
    const kcal = num(n["energy-kcal_100g"]) ?? (num(n["energy_100g"]) !== null ? num(n["energy_100g"])! / 4.184 : null);
    const per100 =
      kcal !== null
        ? {
            kcal,
            protein: num(n["proteins_100g"]) ?? 0,
            carbs: num(n["carbohydrates_100g"]) ?? 0,
            fat: num(n["fat_100g"]) ?? 0,
          }
        : null;

    const name = [p.product_name_th || p.product_name || p.product_name_en, p.brands?.split(",")[0]]
      .filter(Boolean)
      .join(" · ")
      .trim();

    return Response.json({
      found: true,
      name: name || null,
      quantity: p.quantity ?? null,
      servingG: num(p.serving_quantity),
      packG: num(p.product_quantity),
      per100,
    });
  } catch {
    return Response.json({ found: false, error: "เชื่อมต่อฐานข้อมูลสินค้าไม่ได้" });
  }
}
