import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { guard, readJson } from "@/lib/server/auth";

export const runtime = "nodejs";
export const maxDuration = 60; // วินาที (Vercel)

const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

// อ่านฉลากโภชนาการ (กรอบข้อมูลโภชนาการ หรือฉลาก GDA หน้าซอง) จากรูป
const LabelSchema = z.object({
  is_label: z.boolean().describe("true ถ้าในรูปมีฉลากโภชนาการ/ข้อมูลพลังงานที่อ่านได้"),
  name: z.string().describe("ชื่อสินค้า/ยี่ห้อที่เห็นบนซอง ห้ามใช้หัวข้อฉลาก เช่น ข้อมูลโภชนาการ ถ้าไม่เห็นชื่อสินค้าให้เป็นสตริงว่าง"),
  unit: z.string().describe("หน่วยบริโภค เช่น ซอง ชิ้น ขวด กล่อง ถ้วย"),
  serving_g: z.number().nullable().describe("น้ำหนัก (g) หรือปริมาตร (ml) ต่อ 1 หน่วยบริโภค ถ้าไม่ระบุเป็น null"),
  servings_per_pack: z.number().nullable().describe("จำนวนหน่วยบริโภคต่อซอง/ภาชนะ ถ้าไม่ระบุเป็น null"),
  per_serving: z.object({
    kcal: z.number(),
    protein: z.number(),
    carbs: z.number(),
    fat: z.number(),
  }),
  estimated: z.array(z.enum(["kcal", "protein", "carbs", "fat"])).describe("ค่าที่ไม่มีบนฉลาก ต้องประมาณเอง"),
  notes: z.string().describe("สั้นมาก ภาษาไทย เฉพาะเรื่องที่ผู้ใช้ควรรู้ เช่น ซองนี้มี 2 หน่วยบริโภค หรือค่าที่ประมาณเอง ถ้าไม่มีให้สตริงว่าง ห้ามคัดลอกตัวเลขบนฉลากมาซ้ำ"),
});

const SYSTEM = `คุณอ่านฉลากโภชนาการของสินค้าไทยจากรูป
- กรอบ "ข้อมูลโภชนาการ": ใช้ค่า "ต่อหนึ่งหน่วยบริโภค" (พลังงานทั้งหมด kcal, โปรตีน, คาร์โบไฮเดรตทั้งหมด, ไขมันทั้งหมด)
  หน่วยบริโภคอ่านจาก "หนึ่งหน่วยบริโภค: ... (xx กรัม)" ใส่ serving_g ตามกรัม/มล.ที่ระบุ
- ฉลาก GDA หน้าซอง ("ควรแบ่งกิน x ครั้ง") ให้ค่าต่อ 1 ซองหรือทั้งหมด: หน่วยบริโภค = ทั้งซอง แปลงเป็นต่อทั้งซองให้ถูก
  GDA ไม่มีโปรตีนและคาร์บ ให้ประมาณจากชนิดสินค้าและพลังงานที่เหลือ แล้วใส่ใน estimated
- ห้ามเดาค่าที่อ่านได้ชัดบนฉลาก ใช้ตัวเลขตามฉลากเสมอ
- ถ้าไม่ใช่ฉลากหรืออ่านไม่ออก ให้ is_label = false และใส่ 0`;

export async function POST(req: Request) {
  const g = await guard(req, "ai");
  if (!g.ok) return g.res;

  const raw = await readJson(req, 4_400_000);
  if (!raw.ok) return raw.res;
  const image = (raw.body as { image?: unknown })?.image;
  const m = typeof image === "string" && image.length < 4_000_000 ? /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(image) : null;
  if (!m) return Response.json({ error: "ต้องแนบรูปฉลาก" }, { status: 400 });

  try {
    const response = await getClient().messages.parse({
      model: MODEL,
      max_tokens: 2000,
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      output_config: { effort: "low", format: zodOutputFormat(LabelSchema) },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: m[1] as "image/jpeg", data: m[2] } },
            { type: "text", text: "อ่านฉลากโภชนาการนี้" },
          ],
        },
      ],
    });
    const out = response.parsed_output;
    if (!out) return Response.json({ error: "AI อ่านฉลากไม่สำเร็จ ลองใหม่" }, { status: 502 });
    if (!out.is_label || !(out.per_serving.kcal > 0)) {
      return Response.json({ error: "อ่านฉลากไม่ออก ลองถ่ายให้เห็นกรอบข้อมูลโภชนาการชัดๆ" }, { status: 422 });
    }
    // กันกรณี AI เอาหัวข้อฉลากมาเป็นชื่อสินค้า
    if (/โภชนาการ|nutrition/i.test(out.name)) out.name = "";
    return Response.json(out);
  } catch (error) {
    console.error("[label]", error instanceof Error ? error.message : error);
    return Response.json({ error: "เรียก AI ไม่สำเร็จ ลองใหม่อีกครั้ง" }, { status: 502 });
  }
}
