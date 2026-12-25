import type { MetadataRoute } from "next";

// ทำให้ "เพิ่มลงหน้าจอโฮม"/ติดตั้งแอป (รวมถึงแอป Android แบบ APK) เปิดเหมือนแอปจริง
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "กินไรไป",
    short_name: "กินไรไป",
    description: "นับแคลจากรูปอาหารด้วย AI ติดตามเป้าหมายและการออกกำลังกาย",
    lang: "th",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f7f4",
    theme_color: "#16a34a",
    categories: ["health", "fitness", "food"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      // Android ตัดเป็นวงกลม/สี่เหลี่ยมมนเอง (ชามอยู่ในพื้นที่ปลอดภัยกลางภาพแล้ว)
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
