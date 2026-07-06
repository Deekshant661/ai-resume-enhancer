"use client";

import { useEffect, useState } from "react";

const RADIUS = 64;
const STROKE = 10;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function scoreColor(score: number): string {
  if (score >= 75) return "text-emerald-500";
  if (score >= 50) return "text-amber-500";
  return "text-rose-500";
}

export function ScoreRing({ score }: { score: number }) {
  const [progress, setProgress] = useState(0);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setProgress(score));
    const started = performance.now();
    const duration = 1100;
    let frame: number;
    const tick = (now: number) => {
      const t = Math.min((now - started) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(eased * score));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(frame);
    };
  }, [score]);

  const offset = CIRCUMFERENCE * (1 - progress / 100);
  const size = (RADIUS + STROKE) * 2;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          className="stroke-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          className={`${scoreColor(score)} stroke-current transition-[stroke-dashoffset] duration-1000 ease-out`}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={`text-4xl font-bold tabular-nums ${scoreColor(score)}`}>
          {display}%
        </span>
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Match
        </span>
      </div>
    </div>
  );
}
