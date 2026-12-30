"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

const period = 1160;
const words = "$LILTURTLE　✦　BUY ON PUMP.FUN　✦　SOLANA　✦　";

export default function Ticker() {
    const ref = useRef<SVGSVGElement>(null);

    useEffect(() => {
        const svg = ref.current;
        const link = svg?.parentElement;
        if (!svg || !link) return;

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
        const sync = () => {
            if (reduced.matches || link.matches(":hover, :focus-visible")) svg.pauseAnimations();
            else svg.unpauseAnimations();
        };
        sync();
        const events = ["mouseenter", "mouseleave", "focus", "blur"];
        events.forEach(event => link.addEventListener(event, sync));
        reduced.addEventListener("change", sync);
        return () => {
            events.forEach(event => link.removeEventListener(event, sync));
            reduced.removeEventListener("change", sync);
        };
    }, []);

    return (
        <Link
            href="/buy"
            aria-label="Buy Lil Turtle token"
            className="block overflow-hidden text-primary-green transition-colors hover:text-primary-gold focus-visible:outline-2 focus-visible:-outline-offset-2"
        >
            <svg
                ref={ref}
                viewBox="0 0 1440 200"
                className="relative left-1/2 w-full min-w-[56rem] -translate-x-1/2"
                aria-hidden="true"
            >
                <defs>
                    <path id="ticker-curve" d="M-100 110 C230 -35 465 215 820 120 S1220 40 1540 127" />
                </defs>
                <use href="#ticker-curve" fill="none" stroke="currentColor" strokeWidth="90" />
                <text className="fill-bg-dark font-black" fontSize="50" dominantBaseline="central">
                    {[0, 1, 2].map(index => (
                        <textPath
                            key={index}
                            href="#ticker-curve"
                            startOffset={index * period}
                            textLength={period}
                            lengthAdjust="spacingAndGlyphs"
                        >
                            {words}
                            <animate
                                attributeName="startOffset"
                                from={index * period}
                                to={(index - 1) * period}
                                dur="20s"
                                repeatCount="indefinite"
                            />
                        </textPath>
                    ))}
                </text>
            </svg>
        </Link>
    );
}
