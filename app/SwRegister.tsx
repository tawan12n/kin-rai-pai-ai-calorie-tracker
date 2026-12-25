"use client";

import { useEffect } from "react";

// ลงทะเบียน service worker (เฉพาะ production: ตอน dev จะได้ไม่ติด cache)
export default function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
