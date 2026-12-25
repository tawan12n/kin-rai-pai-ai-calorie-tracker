"use client";

import { useEffect, useState } from "react";

// ปุ่มลบแบบกด 2 ครั้ง (ไม่ใช้ confirm() เพราะบางเบราว์เซอร์/แอปบล็อกกล่องยืนยัน)
export default function ConfirmButton({
  onConfirm,
  label,
  confirmLabel = "ยืนยันลบ",
  className = "icon small",
  ariaLabel,
}: {
  onConfirm: () => void;
  label: React.ReactNode;
  confirmLabel?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const [armed, setArmed] = useState(false);

  // ไม่กดยืนยันภายใน 3 วินาที → กลับเป็นปุ่มเดิม
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  return armed ? (
    <button
      className="confirm-del"
      onClick={(e) => {
        e.preventDefault();
        setArmed(false);
        onConfirm();
      }}
    >
      {confirmLabel}
    </button>
  ) : (
    <button
      className={className}
      aria-label={ariaLabel}
      onClick={(e) => {
        e.preventDefault();
        setArmed(true);
      }}
    >
      {label}
    </button>
  );
}
