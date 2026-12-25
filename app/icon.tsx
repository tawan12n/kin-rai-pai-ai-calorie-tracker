import { ImageResponse } from "next/og";
import { AppIcon } from "@/lib/appIcon";

// ไอคอนหลายขนาด: /icon/32 (favicon), /icon/192 และ /icon/512 (Android/PWA)
export function generateImageMetadata() {
  return [32, 192, 512].map((s) => ({ id: String(s), size: { width: s, height: s }, contentType: "image/png" }));
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const size = Number(await id) || 512;
  // favicon เล็ก ใช้มุมมน, ขนาดใหญ่ให้ระบบมือถือตัดขอบเอง
  return new ImageResponse(<AppIcon size={size} rounded={size <= 64} />, { width: size, height: size });
}
