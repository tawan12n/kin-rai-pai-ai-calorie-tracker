import Anthropic from "@anthropic-ai/sdk";
import { guard, readJson } from "@/lib/server/auth";

export const runtime = "nodejs";
export const maxDuration = 60; // วินาที (Vercel)

const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

const SYSTEM = `คุณเป็นโค้ชโภชนาการและการออกกำลังกาย ช่วยผู้ใช้แอปนับแคลวิเคราะห์ความคืบหน้าจากข้อมูล JSON ที่ได้รับ
ข้อมูลประกอบด้วย เป้าหมาย ข้อมูลร่างกาย แผน (TDEE, เป้า kcal, โปรตีน) แนวโน้มน้ำหนัก และสถิติรายสัปดาห์/รายวัน

หลักที่ใช้:
- ไขมัน 1 กก. ≈ 7,700 kcal
- ลดไม่เกิน 0.5–1% ของน้ำหนักตัวต่อสัปดาห์ เพื่อไม่เสียกล้าม (คนไขมันมากลดได้ใกล้ 1%)
- โปรตีน 1.5–1.8 g/กก. และเล่นเวทเพื่อรักษา/สร้างกล้าม
- 2–3 สัปดาห์แรกน้ำหนักลดเร็วเพราะเสียน้ำ เป็นเรื่องปกติ
- วันที่ไม่ได้บันทึกอาหารไม่นับในสถิติ ถ้าบันทึกน้อย ข้อสรุปจะไม่แน่นอน
- observedTdee = TDEE จริงที่คำนวณย้อนจากอาหารที่กินกับน้ำหนักที่เปลี่ยน (เชื่อถือได้กว่าสูตรเมื่อข้อมูลพอ)

ตอบเป็นภาษาไทย กระชับ เป็นกันเอง ไม่เกิน 220 คำ รูปแบบ:
สรุป: 1–2 ประโยคว่าตอนนี้เป็นยังไง (อ้างตัวเลขจริง)
สิ่งที่ทำได้ดี: 1–2 ข้อ
ควรปรับ: 2–4 ข้อ เป็นการกระทำที่ทำได้จริง พร้อมตัวเลข (เช่น kcal, กรัมโปรตีน, จำนวนวัน)
ไม่ใช้ markdown หัวข้อ ใช้ขีด - นำหน้าข้อ
ถ้าข้อมูลน้อยเกินจะสรุป ให้บอกตรงๆ ว่าต้องเก็บข้อมูลอะไรเพิ่ม
ห้ามแนะนำให้กินต่ำกว่า BMR หรือต่ำกว่า 1,200 (หญิง) / 1,500 (ชาย) kcal ไม่วินิจฉัยโรค ถ้ามีสัญญาณผิดปกติให้แนะนำพบแพทย์`;

export async function POST(req: Request) {
  const g = await guard(req, "ai");
  if (!g.ok) return g.res;

  const raw = await readJson(req, 60_000);
  if (!raw.ok) return raw.res;
  const summary = (raw.body as { summary?: unknown })?.summary;
  const json = JSON.stringify(summary);
  if (!summary || json.length > 30000) {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    const response = await getClient().messages.create({
      model: MODEL,
      max_tokens: 4000,
      system: SYSTEM,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: `ข้อมูลของฉัน (วันนี้ ${new Date().toISOString().slice(0, 10)}):\n${json}` }],
    });
    if (response.stop_reason === "refusal") {
      return Response.json({ error: "AI ไม่สามารถวิเคราะห์ข้อมูลนี้ได้" }, { status: 422 });
    }
    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    return Response.json({ text: text || "ไม่ได้รับคำตอบ ลองใหม่อีกครั้ง" });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json({ error: "เรียก AI ถี่เกินไป รอสักครู่" }, { status: 429 });
    }
    if (error instanceof Anthropic.APIError) {
      console.error(`[coach] API error ${error.status}:`, error.message);
      return Response.json({ error: "เรียก AI ไม่สำเร็จ" }, { status: 502 });
    }
    console.error("[coach]", error);
    return Response.json({ error: "เกิดข้อผิดพลาด" }, { status: 500 });
  }
}
