import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { FOOD_IDS, foodListForPrompt } from "@/lib/foods";
import { per100FromDb, type MealItem } from "@/lib/types";
import { guard, readJson } from "@/lib/server/auth";

export const runtime = "nodejs";
export const maxDuration = 60; // วินาที (Vercel)

// เปลี่ยนรุ่นได้ใน .env.local เช่น CLAUDE_MODEL=claude-opus-5-5
const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";
const EFFORT = (process.env.CLAUDE_EFFORT || "low") as "low" | "medium" | "high";

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic(); // อ่าน ANTHROPIC_API_KEY จาก environment
  return client;
}

const ResultSchema = z.object({
  title: z.string().describe("ชื่อมื้อสั้นๆ ภาษาไทย เช่น 'ข้าวกะเพราหมูสับไข่ดาว'"),
  items: z.array(
    z.object({
      food_id: z
        .enum([...FOOD_IDS, "custom"])
        .describe("id จากรายการอาหาร หรือ 'custom' ถ้าไม่มีรายการที่ตรง"),
      user_food_id: z
        .string()
        .nullable()
        .describe("ถ้าตรงกับ 'เมนูที่ผู้ใช้สร้างเอง' ให้ใส่ id นั้น (และ food_id = 'custom', custom_per100g = null) ไม่อย่างนั้นเป็น null"),
      name: z.string().describe("ชื่อรายการภาษาไทย"),
      grams: z.number().describe("น้ำหนักเป็นกรัม"),
      weighed: z.boolean().describe("true ถ้าผู้ใช้บอกน้ำหนัก/จำนวนมาเอง, false ถ้ากะจากรูป"),
      custom_per100g: z
        .object({ kcal: z.number(), protein: z.number(), carbs: z.number(), fat: z.number() })
        .nullable()
        .describe("ใส่เฉพาะเมื่อ food_id เป็น 'custom': ค่าโภชนาการประมาณต่อ 100 กรัม ไม่อย่างนั้นเป็น null"),
    }),
  ),
  notes: z.string().describe("ข้อสังเกตสั้นๆ ภาษาไทย เช่น สิ่งที่ไม่แน่ใจ หรือคำแนะนำให้ชั่งอะไรเพิ่ม"),
});

// system prompt คงที่ทุกครั้ง เพื่อให้ prompt caching ทำงานได้
const SYSTEM = `คุณเป็นผู้ช่วยบันทึกอาหาร หน้าที่ของคุณคือแยกอาหารในรูปและข้อความของผู้ใช้ออกเป็นรายการ แล้วจับคู่กับฐานข้อมูลด้านล่าง
คุณไม่ต้องคำนวณแคลอรี่ โค้ดจะคำนวณจากฐานข้อมูลเอง

กฎ:
1. ถ้าผู้ใช้บอกน้ำหนักหรือจำนวนมา ให้ใช้ค่านั้นเสมอ (weighed = true) ห้ามเปลี่ยนเอง
   ถ้าบอกเป็นหน่วย (ฟอง ทัพพี ช้อน ไม้ ฯลฯ) ให้แปลงเป็นกรัมตามน้ำหนักต่อหน่วยในรายการ
2. ถ้าไม่ได้บอกน้ำหนัก ให้กะจากรูป (weighed = false) โดยเทียบกับขนาดจาน ช้อน หรือมือ
3. แยกส่วนประกอบเมื่อทำได้ เช่น ข้าวกะเพราไข่ดาว → rice_cooked + dish_kaprao_moo + egg_fried
   ใช้เมนู dish_* เฉพาะเมื่อผู้ใช้ชั่งทั้งจานรวมกัน หรือแยกส่วนจากรูปไม่ได้
4. อาหารผัดหรือทอดที่ไม่ใช่เมนู dish_* ให้เพิ่มรายการน้ำมัน (oil) ตามที่น่าจะใช้ เว้นแต่ผู้ใช้บอกว่าไม่ใช้น้ำมัน
   ถ้าผู้ใช้บอกปริมาณน้ำมัน น้ำตาล หรือกะทิมา ให้เพิ่มเป็นรายการแยก
5. ใช้ 'custom' เฉพาะเมื่อไม่มีรายการไหนใกล้เคียงจริงๆ และต้องใส่ custom_per100g
   รวมถึงกรณีที่ต้องปรับค่าโภชนาการตามวิธีปรุง เช่น ก๋วยเตี๋ยวไม่ใส่กระเทียมเจียว หรือน้ำซุปที่ไม่ได้ซด
7. ถ้าผู้ใช้ระบุวิธีปรุงที่เปลี่ยนน้ำมัน/น้ำตาล (เช่น "ผัดกับน้ำ ไม่ใช้น้ำมัน", "น้ำมันน้อย", "ไม่ใส่น้ำตาล")
   ห้ามใช้เมนู dish_* เพราะคิดน้ำมันตามปกติไว้แล้ว ให้แยกเป็นส่วนประกอบ (ข้าว เนื้อสัตว์ ผัก ฯลฯ)
   แล้วเพิ่มหรือไม่เพิ่ม oil/sugar ตามที่ผู้ใช้บอก ("ไม่ใช้น้ำมัน" = ไม่ใส่ oil, "น้ำมันน้อย" ≈ 1 ช้อนชา 5g)
8. ถ้าข้อความมี "ปริมาณที่ผู้ใช้ระบุ" ให้ใช้ตามนั้นเสมอ (weighed = true) และบอกใน notes ว่าปรับอะไรไปบ้าง
9. ใน notes เขียนสั้นๆ ไม่เกิน 2 ประโยค ใช้ชื่ออาหารภาษาไทย ห้ามพิมพ์ id (เช่น dish_kaprao_moo, oil)
10. ฐานข้อมูลเนื้อสัตว์เป็นน้ำหนักสุก ถ้าผู้ใช้บอกว่าชั่งตอนดิบ ให้ใช้น้ำหนักสุกที่แปลงให้แล้ว (ถ้ามี "≈ สุก xx g")
   ถ้าไม่มี ให้แปลงเอง: เนื้อสัตว์บก × 0.75, ปลา/กุ้ง/หมึก × 0.8 แล้วบอกใน notes
6. ถ้าในรูปไม่ใช่อาหาร ให้ส่ง items เป็นอาร์เรย์ว่าง และอธิบายใน notes

ฐานข้อมูลอาหาร (id: ชื่อ [น้ำหนักต่อหน่วย]):
${foodListForPrompt()}`;

// รูปแบบที่รับเข้า (ตรวจทุกช่อง ไม่เชื่อข้อมูลจากเบราว์เซอร์)
const num = z.number().finite().min(0).max(10000);
const BodySchema = z.object({
  image: z.string().max(4_000_000).nullish(),
  note: z.string().max(4000).nullish(),
  userFoods: z
    .array(
      z.object({
        id: z.string().max(64),
        name: z.string().max(200),
        unit: z.string().max(30),
        grams: num,
        per100: z.object({ kcal: num, protein: num, carbs: num, fat: num }),
      }),
    )
    .max(500)
    .optional(),
});

export async function POST(req: Request) {
  const g = await guard(req, "ai");
  if (!g.ok) return g.res;

  const raw = await readJson(req, 4_400_000);
  if (!raw.ok) return raw.res;
  const parsed = BodySchema.safeParse(raw.body);
  if (!parsed.success) return Response.json({ error: "ข้อมูลที่ส่งมาไม่ถูกต้อง" }, { status: 400 });
  const body = parsed.data;

  const note = (body.note ?? "").trim().slice(0, 2000);
  const image = body.image;
  if (!image && !note) {
    return Response.json({ error: "ใส่รูปหรือพิมพ์รายการอาหารอย่างน้อย 1 อย่าง" }, { status: 400 });
  }

  const content: Anthropic.ContentBlockParam[] = [];
  if (image) {
    const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(image);
    if (!match) {
      return Response.json({ error: "รูปแบบรูปไม่รองรับ" }, { status: 400 });
    }
    content.push({
      type: "image",
      source: {
        type: "base64",
        media_type: match[1] as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
        data: match[2],
      },
    });
  }
  // เมนูที่ผู้ใช้สร้างเอง: ส่งไปให้ AI จับคู่ (ใส่ในข้อความผู้ใช้ เพื่อไม่ให้ system prompt เปลี่ยนและ cache ยังใช้ได้)
  const userFoods = (body.userFoods ?? []).filter((f) => f.grams > 0).slice(0, 150);
  const userFoodById = new Map(userFoods.map((f) => [f.id, f]));
  if (userFoods.length) {
    content.push({
      type: "text",
      text:
        "เมนูที่ผู้ใช้สร้างเอง (ถ้าอาหารตรงหรือใกล้เคียงมาก ให้ใช้รายการนี้ก่อนฐานข้อมูล โดยใส่ user_food_id):\n" +
        userFoods.map((f) => `- ${f.id}: ${f.name.slice(0, 80)} [1 ${f.unit.slice(0, 10)} ≈ ${Math.round(f.grams)} g]`).join("\n"),
    });
  }
  content.push({
    type: "text",
    text: note ? `ข้อมูลจากผู้ใช้: ${note}` : "ไม่มีข้อมูลน้ำหนัก ให้กะจากรูป",
  });

  try {
    const response = await getClient().messages.parse({
      model: MODEL,
      max_tokens: 8000,
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      output_config: { effort: EFFORT, format: zodOutputFormat(ResultSchema) },
      messages: [{ role: "user", content }],
    });

    if (response.stop_reason === "refusal") {
      return Response.json({ error: "AI ปฏิเสธคำขอนี้ ลองใช้รูปหรือข้อความอื่น" }, { status: 422 });
    }
    if (response.stop_reason === "max_tokens" || !response.parsed_output) {
      return Response.json({ error: "AI ตอบกลับไม่สมบูรณ์ ลองใหม่อีกครั้ง" }, { status: 502 });
    }

    const result = response.parsed_output;
    const items: MealItem[] = [];
    for (const it of result.items) {
      const mine = it.user_food_id ? userFoodById.get(it.user_food_id) : undefined;
      const fromDb = mine || it.food_id === "custom" ? null : per100FromDb(it.food_id);
      const per100 = mine?.per100 ?? fromDb ?? it.custom_per100g;
      if (!per100 || !(it.grams > 0)) continue;
      items.push({
        foodId: mine ? `u:${mine.id}` : fromDb ? it.food_id : null,
        name: it.name,
        grams: Math.round(it.grams),
        weighed: it.weighed,
        per100,
      });
    }

    const u = response.usage;
    console.log(
      `[analyze] ${MODEL} in=${u.input_tokens} cache_read=${u.cache_read_input_tokens ?? 0} out=${u.output_tokens}`,
    );

    return Response.json({ title: result.title, items, notes: result.notes });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return Response.json({ error: "API key ไม่ถูกต้อง ตรวจ ANTHROPIC_API_KEY ใน .env.local" }, { status: 500 });
    }
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json({ error: "เรียก AI ถี่เกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });
    }
    if (error instanceof Anthropic.BadRequestError) {
      // ไม่ส่งรายละเอียด error ของผู้ให้บริการกลับไปที่เบราว์เซอร์
      console.error("[analyze] bad request:", error.message);
      return Response.json({ error: "AI รับคำขอนี้ไม่ได้ ลองรูปหรือข้อความอื่น" }, { status: 400 });
    }
    if (error instanceof Anthropic.APIError) {
      console.error(`[analyze] API error ${error.status}:`, error.message);
      return Response.json({ error: "เรียก AI ไม่สำเร็จ ลองใหม่อีกครั้ง" }, { status: 502 });
    }
    console.error("[analyze] unexpected:", error);
    return Response.json(
      { error: "เกิดข้อผิดพลาด (ตั้งค่า ANTHROPIC_API_KEY ใน .env.local แล้วหรือยัง?)" },
      { status: 500 },
    );
  }
}
