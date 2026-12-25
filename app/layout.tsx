import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import SwRegister from "./SwRegister";

const thai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "กินไรไป",
  description: "นับแคลจากรูปอาหารด้วย Claude",
  appleWebApp: { capable: true, title: "กินไรไป", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // ให้ใช้ safe-area ได้บน iPhone ที่มีรอยบาก/เกาะ
  themeColor: "#16a34a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={thai.variable}>
      <body>
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
