"use client";

import { useEffect, useState } from "react";
import { MOVEKIT_VIDEO } from "@/lib/movekitVideos";
import { MUSCLE_LABEL, demoFrames, exerciseInfo, videoSearchUrl } from "@/lib/training";

// ภาพท่า: วิดีโอจาก MoveKit ถ้าโหลดไม่ได้ใช้ภาพสำรอง 2 เฟรมสลับกัน (free-exercise-db)
export default function ExerciseDemo({ exercise, compact = false }: { exercise: string; compact?: boolean }) {
  const frames = demoFrames(exercise);
  const info = exerciseInfo(exercise);
  const [frame, setFrame] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const video = videoFailed ? undefined : MOVEKIT_VIDEO[exercise];

  useEffect(() => {
    if (video || !frames || paused || loaded < 2) return;
    const t = setInterval(() => setFrame((f) => 1 - f), 900);
    return () => clearInterval(t);
  }, [video, frames, paused, loaded]);

  return (
    <div className={compact ? "demo compact" : "demo"}>
      {video ? (
        <div className="demo-img mk">
          <video
            key={video}
            src={video}
            autoPlay
            muted
            loop
            playsInline
            aria-label={`วิดีโอท่า ${info?.name}`}
            onError={() => setVideoFailed(true)}
          />
        </div>
      ) : frames && !failed ? (
        <button className="demo-img" onClick={() => setPaused(!paused)} aria-label={paused ? "เล่นต่อ" : "หยุด"}>
          {frames.map((s, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={s}
              src={s}
              alt={`${info?.name} ${i === 0 ? "ท่าเริ่ม" : "ท่าจบ"}`}
              loading="lazy"
              style={{ opacity: frame === i ? 1 : 0 }}
              onLoad={() => setLoaded((n) => n + 1)}
              onError={() => setFailed(true)}
            />
          ))}
          {loaded < 2 && <span className="demo-loading">กำลังโหลดภาพ…</span>}
          {loaded >= 2 && <span className="demo-badge">{paused ? "⏸ แตะเพื่อเล่น" : frame === 0 ? "ท่าเริ่ม" : "ท่าจบ"}</span>}
        </button>
      ) : (
        <div className="demo-none">{failed ? "โหลดภาพไม่ได้ (ต้องต่ออินเทอร์เน็ต)" : "ยังไม่มีภาพของท่านี้"}</div>
      )}
      <div className="demo-foot">
        <span className="muted small-nm">{info && `${MUSCLE_LABEL[info.muscle]} · ${info.equip}`}</span>
        <span className="demo-links">
          <a className="yt-btn" href={videoSearchUrl(exercise)} target="_blank" rel="noopener noreferrer">
            ▶ วิดีโอสอน
          </a>
        </span>
      </div>
    </div>
  );
}
