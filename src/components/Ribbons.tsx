"use client";

import { useEffect, useRef } from "react";

// A tapered cursor trail on a 2D canvas keeps the WebGL context free for the turtle.
export default function Ribbons() {
    const ref = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!window.CanvasRenderingContext2D) return;
        const canvas = ref.current;
        const hero = canvas?.parentElement;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !hero || !ctx) return;

        const enabled = window.matchMedia("(any-pointer: fine) and (prefers-reduced-motion: no-preference)");
        const ribbons = [
            { color: "#00ff9d", width: 6, spring: 0.24 },
            { color: "#bafa60", width: 4, spring: 0.17 },
            { color: "#ffd700", width: 3, spring: 0.12 },
        ].map(options => ({
            ...options, vx: 0, vy: 0,
            points: Array.from({ length: 28 }, () => ({ x: 0, y: 0 })),
        }));
        let x = 0, y = 0, frame = 0, lastMove = 0, previous = 0;

        const clear = () => {
            cancelAnimationFrame(frame);
            frame = 0;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        };

        const draw = (time: number) => {
            const fade = Math.max(0, (time - lastMove - 120) / 380);
            if (fade >= 1) return clear();
            const dt = Math.min(1.5, Math.max(0.1, (time - previous) / (1000 / 60)));
            previous = time;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.globalAlpha = 0.65 * (1 - fade);
            ctx.lineCap = "round";

            const follow = 1 - 0.35 ** dt;
            for (const ribbon of ribbons) {
                const { points, color, width, spring } = ribbon;
                const head = points[0];
                ribbon.vx = (ribbon.vx + (x - head.x) * spring * dt) * 0.7 ** dt;
                ribbon.vy = (ribbon.vy + (y - head.y) * spring * dt) * 0.7 ** dt;
                head.x += ribbon.vx * dt;
                head.y += ribbon.vy * dt;
                ctx.strokeStyle = color;
                for (let i = 1; i < points.length; i++) {
                    const a = points[i - 1], b = points[i];
                    b.x += (a.x - b.x) * follow;
                    b.y += (a.y - b.y) * follow;
                    ctx.beginPath();
                    ctx.lineWidth = width * Math.sin(Math.PI * i / points.length);
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.stroke();
                }
            }
            frame = requestAnimationFrame(draw);
        };

        const move = (event: PointerEvent) => {
            if (!enabled.matches || event.pointerType === "touch") return;
            const bounds = canvas.getBoundingClientRect();
            x = event.clientX - bounds.left;
            y = event.clientY - bounds.top;
            lastMove = performance.now();
            if (frame) return;

            const scale = Math.min(window.devicePixelRatio, 2);
            canvas.width = Math.round(bounds.width * scale);
            canvas.height = Math.round(bounds.height * scale);
            ctx.scale(scale, scale);
            for (const trail of ribbons) {
                trail.vx = trail.vy = 0;
                for (const point of trail.points) Object.assign(point, { x, y });
            }
            previous = lastMove;
            frame = requestAnimationFrame(draw);
        };

        hero.addEventListener("pointermove", move);
        hero.addEventListener("pointerleave", clear);
        enabled.addEventListener("change", clear);
        return () => {
            clear();
            hero.removeEventListener("pointermove", move);
            hero.removeEventListener("pointerleave", clear);
            enabled.removeEventListener("change", clear);
        };
    }, []);

    return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 size-full" />;
}
