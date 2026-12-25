// ไอคอนแอป "กินไรไป": จานมองจากด้านบน ขอบจานเป็นสีสารอาหาร (โปรตีน/คาร์บ/ไขมัน สีเดียวกับในแอป)
// ตรงกลางเป็นช้อนส้อม บนพื้นเขียวเข้ม
// วาดด้วยโค้ด แล้วให้ Next.js แปลงเป็น PNG ทุกขนาด (ไม่ต้องมีไฟล์รูป)
// ทุกส่วนอยู่ในวงกลมกลาง 80% → ใช้เป็นไอคอน maskable ของ Android ได้

const C = 2 * Math.PI * 38; // เส้นรอบวงของขอบจาน (r = 38)
const SEG = { protein: 0.33, carbs: 0.41, fat: 0.22 }; // สัดส่วนสี (เว้นช่องเล็กๆ ระหว่างสี)
const GAP = (1 - SEG.protein - SEG.carbs - SEG.fat) / 3;

export function AppIcon({ size, rounded = false }: { size: number; rounded?: boolean }) {
  const p = SEG.protein * C;
  const c = SEG.carbs * C;
  const f = SEG.fat * C;
  const g = GAP * C;
  const ring = { fill: "none", strokeWidth: 10, transform: "rotate(-90 60 60)" } as const;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        backgroundImage: "linear-gradient(160deg, #1b6b3a 0%, #14532d 60%, #0f3f22 100%)",
        borderRadius: rounded ? size * 0.22 : 0,
      }}
    >
      <svg width={size} height={size} viewBox="0 0 120 120">
        {/* ขอบจาน: สีสารอาหาร */}
        <circle cx="60" cy="60" r="38" stroke="#2563eb" strokeDasharray={`${p} ${C}`} {...ring} />
        <circle cx="60" cy="60" r="38" stroke="#f59e0b" strokeDasharray={`${c} ${C}`} strokeDashoffset={-(p + g)} {...ring} />
        <circle cx="60" cy="60" r="38" stroke="#a855f7" strokeDasharray={`${f} ${C}`} strokeDashoffset={-(p + c + 2 * g)} {...ring} />
        {/* จาน */}
        <circle cx="60" cy="60" r="29" fill="#ffffff" />
        {/* ช้อน */}
        <ellipse cx="51" cy="51" rx="5.5" ry="7.5" fill="#16a34a" />
        <path d="M51 57 L51 77" stroke="#16a34a" strokeWidth="4" strokeLinecap="round" />
        {/* ส้อม */}
        <path d="M64 43 L64 52 M69 43 L69 52 M74 43 L74 52" stroke="#16a34a" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M64 52 Q69 58 74 52" fill="none" stroke="#16a34a" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M69 55 L69 77" stroke="#16a34a" strokeWidth="4" strokeLinecap="round" />
      </svg>
    </div>
  );
}
