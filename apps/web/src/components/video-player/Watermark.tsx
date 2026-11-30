'use client';

import { forwardRef, useEffect, useState } from 'react';

const MOVE_EVERY_MS = 4000;

/**
 * Viewer identity drawn over the video so any screen or phone recording shows who leaked it.
 * - A moving block (name / email / account code / time) jumps to a random spot every few seconds,
 *   so it can't be cropped or blurred out of one fixed area.
 * - A faint repeated pattern covers the whole frame as a second layer.
 * The player watches this element and stops playback if it is removed or hidden.
 */
export const Watermark = forwardRef<HTMLDivElement, { lines: string[] }>(function Watermark({ lines }, ref) {
  const [pos, setPos] = useState({ x: 8, y: 10 });
  const [time, setTime] = useState(() => clock());

  useEffect(() => {
    const t = setInterval(() => {
      setPos({ x: 4 + Math.random() * 62, y: 6 + Math.random() * 64 });
      setTime(clock());
    }, MOVE_EVERY_MS);
    return () => clearInterval(t);
  }, []);

  const tile = lines.slice(0, 2).join(' · ');

  return (
    <div ref={ref} data-watermark aria-hidden className="pointer-events-none absolute inset-0 z-20 select-none overflow-hidden opacity-100">
      {/* Faint full-frame pattern */}
      <div className="absolute -inset-1/2 flex rotate-[-24deg] flex-wrap content-start gap-x-24 gap-y-16 p-8 opacity-[0.09]">
        {Array.from({ length: 60 }, (_, i) => (
          <span key={i} className="whitespace-nowrap text-sm font-semibold text-white">
            {tile}
          </span>
        ))}
      </div>
      {/* Moving block */}
      <div
        className="absolute rounded bg-black/20 px-2 py-1 text-[11px] font-semibold leading-tight text-white/60 transition-[left,top] duration-1000 sm:text-sm"
        style={{ left: `${pos.x}%`, top: `${pos.y}%`, textShadow: '0 1px 2px rgba(0,0,0,.6)' }}
      >
        {lines.map((l) => (
          <div key={l}>{l}</div>
        ))}
        <div>{time}</div>
      </div>
    </div>
  );
});

function clock() {
  return new Date().toLocaleString('en-LK', { dateStyle: 'medium', timeStyle: 'short' });
}
