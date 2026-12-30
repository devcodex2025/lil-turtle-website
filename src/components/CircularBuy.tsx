import Link from "next/link";

export default function CircularBuy() {
    return (
        <Link
            href="/buy"
            aria-label="Buy Lil Turtle ($LILTURTLE)"
            className="group fixed right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 grid size-20 place-items-center rounded-full bg-primary-green text-bg-dark shadow-[0_4px_20px_#0006] transition-colors hover:bg-primary-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white lg:right-6 lg:bottom-6 lg:size-28"
        >
            <svg viewBox="0 0 120 120" aria-hidden="true" className="absolute inset-0 size-full motion-safe:animate-[spin_24s_linear_infinite] group-hover:[animation-play-state:paused] group-focus-visible:[animation-play-state:paused]">
                <defs>
                    <path id="buy-ring" d="M60 14a46 46 0 1 1 0 92a46 46 0 1 1 0-92" />
                </defs>
                <text fontSize="14" fontWeight="800" fill="currentColor">
                    <textPath href="#buy-ring" textLength="281" lengthAdjust="spacing">
                        LIL TURTLE • $LILTURTLE •
                    </textPath>
                </text>
            </svg>
            <span className="flex size-[67%] items-center justify-center gap-0.5 rounded-full bg-bg-dark text-sm font-extrabold text-white lg:text-lg">
                Buy
                <svg className="size-3.5 lg:size-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M2 14 14 2M3 2h11v11" />
                </svg>
            </span>
        </Link>
    );
}
