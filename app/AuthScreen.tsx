"use client";

import { useState } from "react";
import { authRequest, type AccountUser } from "@/lib/data";

// ---------- ไอคอนเส้น (ไม่ต้องโหลดไฟล์รูป) ----------
const MailIcon = () => (
  <svg className="af-icon" viewBox="0 0 24 24" aria-hidden>
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path d="M3.5 7l8.5 6 8.5-6" />
  </svg>
);
const LockIcon = () => (
  <svg className="af-icon" viewBox="0 0 24 24" aria-hidden>
    <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
  </svg>
);
const EyeIcon = ({ off }: { off: boolean }) =>
  off ? (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M3 3l18 18" />
      <path d="M10.6 5.1A9.7 9.7 0 0 1 12 5c5 0 8.5 4.2 9.5 7-.4 1.1-1.2 2.4-2.3 3.6M6.6 6.6C4.6 7.9 3.2 9.9 2.5 12c1 2.8 4.5 7 9.5 7 1.9 0 3.6-.6 5-1.5" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M2.5 12C3.5 9.2 7 5 12 5s8.5 4.2 9.5 7c-1 2.8-4.5 7-9.5 7s-8.5-4.2-9.5-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );

// ช่องรหัสผ่าน + ปุ่มแสดง/ซ่อนรหัส
function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="af-field">
      <span className="af-label">{label}</span>
      <span className="af-input">
        <LockIcon />
        <input
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="af-eye"
          onClick={() => setShow(!show)}
          aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
          aria-pressed={show}
        >
          <EyeIcon off={show} />
        </button>
      </span>
    </label>
  );
}

// หน้าเข้าสู่ระบบ / สมัครสมาชิก (สมัครได้เฉพาะอีเมลที่เจ้าของแอปอนุญาต)
export function AuthScreen({ notice, onDone }: { notice?: string | null; onDone: (u?: AccountUser) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const signup = mode === "signup";
  const mismatch = signup && pw2.length > 0 && pw !== pw2;
  const valid = /\S+@\S+\.\S+/.test(email.trim()) && pw.length >= (signup ? 8 : 1) && (!signup || pw === pw2);

  function switchTo(m: "login" | "signup") {
    setMode(m);
    setErr(null);
    setPw2("");
  }

  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await authRequest(mode, { email: email.trim(), password: pw });
      setPw("");
      setPw2("");
      onDone(r.user);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <div className="auth-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon/192" alt="" width={72} height={72} />
          <h1>กินไรไป</h1>
          <p>นับแคลจากรูปด้วย AI · ติดตามเป้าหมายของคุณ</p>
        </div>

        <div className="auth-body">
          <div className="auth-switch" role="tablist">
            <button type="button" role="tab" aria-selected={!signup} className={!signup ? "on" : ""} onClick={() => switchTo("login")}>
              เข้าสู่ระบบ
            </button>
            <button type="button" role="tab" aria-selected={signup} className={signup ? "on" : ""} onClick={() => switchTo("signup")}>
              สมัครบัญชี
            </button>
          </div>

          {notice && !err && <div className="auth-notice">{notice}</div>}

          <form
            className="auth-form"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <label className="af-field">
              <span className="af-label">อีเมล</span>
              <span className="af-input">
                <MailIcon />
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </span>
            </label>

            <PasswordField
              label="รหัสผ่าน"
              value={pw}
              onChange={setPw}
              autoComplete={signup ? "new-password" : "current-password"}
              placeholder={signup ? "อย่างน้อย 8 ตัว" : "••••••••"}
            />
            {signup && (
              <PasswordField label="ยืนยันรหัสผ่าน" value={pw2} onChange={setPw2} autoComplete="new-password" placeholder="พิมพ์รหัสอีกครั้ง" />
            )}

            {mismatch && <div className="auth-error">รหัสผ่านสองช่องไม่ตรงกัน</div>}
            {err && <div className="auth-error">{err}</div>}

            <button type="submit" className="auth-submit" disabled={!valid || busy}>
              {busy && <span className="spinner" />}
              {busy ? "กำลังตรวจสอบ…" : signup ? "สมัครและเข้าใช้งาน" : "เข้าสู่ระบบ"}
            </button>
          </form>

          <p className="auth-foot">
            {signup
              ? "สมัครได้เฉพาะอีเมลที่เจ้าของแอปเพิ่มไว้ · ข้อมูลแต่ละบัญชีแยกกัน"
              : "🔒 ข้อมูลของคุณเห็นได้เฉพาะบัญชีคุณเท่านั้น"}
          </p>
        </div>
      </div>
    </main>
  );
}

// ส่วนบัญชีในหน้าตั้งค่า: อีเมล, เปลี่ยนรหัสผ่าน, ออกจากระบบ
export function AccountPanel({ user, onLogout }: { user: AccountUser | null; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function change() {
    setBusy(true);
    setMsg(null);
    try {
      await authRequest("password", { current: cur, next });
      setCur("");
      setNext("");
      setOpen(false);
      setMsg({ ok: true, text: "เปลี่ยนรหัสผ่านแล้ว" });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "เปลี่ยนรหัสผ่านไม่สำเร็จ" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account">
      <div className="account-row">
        <span>👤 {user?.email ?? "—"}</span>
        <button className="ghost danger small-btn" onClick={onLogout}>
          ออกจากระบบ
        </button>
      </div>
      {!open ? (
        <button className="ghost small-btn" onClick={() => setOpen(true)}>
          เปลี่ยนรหัสผ่าน
        </button>
      ) : (
        <div className="auth-form">
          <PasswordField label="รหัสผ่านเดิม" value={cur} onChange={setCur} autoComplete="current-password" />
          <PasswordField label="รหัสผ่านใหม่" value={next} onChange={setNext} autoComplete="new-password" placeholder="อย่างน้อย 8 ตัว" />
          <div className="actions">
            <button className="secondary" onClick={() => setOpen(false)}>
              ยกเลิก
            </button>
            <button className="primary" disabled={busy || !cur || next.length < 8} onClick={change}>
              {busy ? "กำลังเปลี่ยน…" : "บันทึกรหัสใหม่"}
            </button>
          </div>
        </div>
      )}
      {msg && <p className={msg.ok ? "muted small" : "error"}>{msg.text}</p>}
    </div>
  );
}
