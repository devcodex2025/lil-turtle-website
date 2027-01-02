"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

type Tone = "go" | "plain" | "dark";

export function Button({ tone = "plain", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return <button type="button" className={`tsg-btn tsg-btn-${tone} ${className}`} {...props} />;
}

/** Modal card. Focus moves in on open and back out on close. */
export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const card = ref.current;
    const target = card?.querySelector<HTMLElement>("[data-autofocus]") ?? card?.querySelector("button");
    target?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const items = ref.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input, select");
    if (!items?.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  return (
    <div className="absolute inset-0 z-30 grid place-items-center overflow-y-auto bg-[#06251f]/55 p-4">
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} onKeyDown={trap} className={`tsg-card tsg-pop w-full ${wide ? "max-w-xl" : "max-w-md"}`}>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="tsg-display text-3xl">{title}</h2>
          {onClose && (
            <button type="button" className="tsg-icon" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`}>
              <Icon name="close" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

const PATHS = {
  close: "M5 5l14 14M19 5L5 19",
  pause: "M8 5v14M16 5v14",
  gear: "M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1",
  trophy: "M7 4h10v5a5 5 0 01-10 0V4zM7 6H4c0 3 1 5 3.4 5M17 6h3c0 3-1 5-3.4 5M12 14v4M8 20h8",
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  back: "M15 5l-7 7 7 7",
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Six-plate shell emblem: logo letter and Turbo button share it. */
export function ShellMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-50 -50 100 100" className={className} aria-hidden="true">
      <circle r="46" fill="#0b0f0d" />
      <path d="M0-17L14.7-8.5V8.5L0 17L-14.7 8.5V-8.5Z" fill="#ffc65c" stroke="#0b0f0d" strokeWidth="3.5" strokeLinejoin="round" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path key={a} transform={`rotate(${a})`} d="M-14.7-8.5L0-17L14.7-8.5L22-34Q0-46-22-34Z" fill={a % 120 ? "#d49447" : "#efb45f"} stroke="#0b0f0d" strokeWidth="3.5" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <h1 className={`tsg-logo ${compact ? "tsg-logo-compact" : ""}`} aria-label="Lil Turtle: Turbo Shell">
      <span aria-hidden="true" className="tsg-logo-top">Lil Turtle</span>
      <span aria-hidden="true" className="tsg-logo-main">
        <span>TURB</span>
        <ShellMark className="tsg-logo-shell" />
      </span>
      <span aria-hidden="true" className="tsg-logo-main tsg-logo-second">SHELL</span>
    </h1>
  );
}
