import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// อนุญาตให้หน้าเว็บโหลดของจากที่ไหนได้บ้าง (Content Security Policy)
// ถ้ามีสคริปต์แปลกปลอมแทรกเข้ามา (XSS) ก็ส่งข้อมูล/รหัสผ่านออกไปเว็บอื่นไม่ได้
const csp = [
  "default-src 'self'",
  // Next.js ใส่สคริปต์ inline ตอนโหลดหน้า, โหมด dev ต้องใช้ eval สำหรับ hot reload
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // รูปท่าออกกำลังกาย (free-exercise-db) + รูปที่ถ่าย/เลือกในเครื่อง
  "img-src 'self' data: blob: https://raw.githubusercontent.com",
  // วิดีโอท่าจาก MoveKit + กล้องสแกนบาร์โค้ด
  "media-src 'self' blob: https://nhfzzqhmoyed3wnl.public.blob.vercel-storage.com",
  "font-src 'self' data:",
  // เบราว์เซอร์คุยได้เฉพาะเซิร์ฟเวอร์ของเราเอง (AI/Supabase/Open Food Facts เรียกจากฝั่งเซิร์ฟเวอร์)
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" }, // กันเอาเว็บไปซ้อนในเว็บอื่นหลอกให้กด
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // ไม่บอกว่าใช้ Next.js เวอร์ชันอะไร
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // ข้อมูลส่วนตัวจาก API ห้ามเก็บ cache
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
      // service worker ต้องโหลดใหม่ทุกครั้ง ไม่งั้นแอปอัปเดตช้า
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
