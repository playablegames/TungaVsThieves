"use client";
// (owner 2026-12-10 "the wordings go out of the box sometimes") text that always stays inside its box: it keeps its size
// when it fits, else it shrinks (and re-wraps) until it does. The parent's size rules; the text never pushes it.
import { useLayoutEffect, useRef, type ReactNode } from "react";

const MIN = 0.55;

export function Fit({ children, className = "", line = false, id }: { children: ReactNode; className?: string; /** one line, never wrapped */ line?: boolean; /** what the text is: a change fits it again */ id: string }) {
  const box = useRef<HTMLDivElement>(null), text = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = box.current, t = text.current;
    if (!b || !t) return;
    const fit = () => {
      const w = b.clientWidth, h = b.clientHeight;
      if (!w || !h) return;
      for (let k = 1; ; k -= 0.05) {
        t.style.width = `${w / k}px`;
        t.style.transform = `translate(-50%, -50%) scale(${k})`;
        if (k <= MIN || (t.scrollWidth * k <= w + 1 && t.scrollHeight * k <= h + 1)) return;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(b);
    let on = true;
    void document.fonts?.ready.then(() => { if (on) fit(); });
    return () => { on = false; ro.disconnect(); };
  }, [id, line]);
  return (
    <div ref={box} className={`relative overflow-hidden ${className}`}>
      <div ref={text} className={`absolute left-1/2 top-1/2 w-full text-center ${line ? "whitespace-nowrap" : "[overflow-wrap:anywhere]"}`} style={{ transform: "translate(-50%, -50%)" }}>{children}</div>
    </div>
  );
}
