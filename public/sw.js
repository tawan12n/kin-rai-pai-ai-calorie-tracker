// Service worker: ให้แอปเปิดได้แม้ไม่มีเน็ต (แสดงหน้าแอป + ข้อมูลที่เก็บไว้ในเครื่อง)
// ไม่ cache /api/* เด็ดขาด (ข้อมูลส่วนตัว/รหัสผ่าน ต้องไปถึงเซิร์ฟเวอร์ทุกครั้ง)
const CACHE = "krp-v1";
const SHELL = ["/", "/manifest.webmanifest", "/icon/192", "/icon/512"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // หน้าแอป: ใช้ของใหม่จากเน็ตก่อน ถ้าออฟไลน์ใช้ที่เก็บไว้
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && url.pathname === "/") {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put("/", copy));
          }
          return res;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }

  // ไฟล์ที่ไม่เปลี่ยน (JS/CSS ที่มี hash, ไอคอน): ใช้ที่เก็บไว้ก่อน
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icon") || url.pathname === "/apple-icon") {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
