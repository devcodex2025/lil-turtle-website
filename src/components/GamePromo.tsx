"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const screenshots = [
    { file: "gameplay.png", alt: "Lil Turtle races across Palm Bay on a rocket skateboard" },
    { file: "characters.jpg", alt: "Choose a Mini or Crown rider on the Turbo Shell start screen" },
    { file: "jump.jpg", alt: "Lil Turtle takes off from an orange launch ramp" },
    { file: "bridge.jpg", alt: "A Crown rider races past the palms on the water course" },
];

function GameGallery() {
    const [current, setCurrent] = useState(0);
    const shot = screenshots[current];

    function step(direction: number) {
        setCurrent(index => (index + direction + screenshots.length) % screenshots.length);
    }

    return (
        <div
            role="group"
            aria-label="Turbo Shell screenshots"
            aria-roledescription="carousel"
            className="min-w-0"
            onKeyDown={event => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                event.preventDefault();
                step(event.key === "ArrowLeft" ? -1 : 1);
            }}
        >
            <figure className="relative aspect-video overflow-hidden rounded-2xl bg-white/5 sm:rounded-3xl">
                <Image
                    src={`/turbo-shell/${shot.file}`}
                    alt={shot.alt}
                    fill
                    sizes="(max-width: 1023px) 100vw, 730px"
                    className="object-cover"
                />
                <figcaption className="sr-only" aria-live="polite">
                    {current + 1} of {screenshots.length}. {shot.alt}
                </figcaption>
            </figure>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <div className="grid w-full grid-cols-4 gap-2 sm:w-[65%] sm:gap-3">
                    {screenshots.map(({ file }, index) => (
                        <button
                            key={file}
                            type="button"
                            aria-label={`Show screenshot ${index + 1}`}
                            aria-pressed={index === current}
                            onClick={() => setCurrent(index)}
                            className="relative aspect-video min-h-11 cursor-pointer overflow-hidden rounded-lg opacity-60 ring-primary-green ring-offset-2 ring-offset-bg-dark transition-opacity hover:opacity-100 aria-pressed:opacity-100 aria-pressed:ring-2"
                        >
                            <Image src={`/turbo-shell/${file}`} alt="" fill sizes="120px" className="object-cover" />
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-2">
                    <span aria-hidden="true" className="mr-2 text-sm font-semibold tabular-nums">
                        0{current + 1} <span className="text-gray-400">/ 0{screenshots.length}</span>
                    </span>
                    {[-1, 1].map(direction => (
                        <button
                            key={direction}
                            type="button"
                            aria-label={direction < 0 ? "Previous screenshot" : "Next screenshot"}
                            className="grid size-11 cursor-pointer place-items-center rounded-full border border-white/20 transition-colors hover:border-primary-green hover:text-primary-green"
                            onClick={() => step(direction)}
                        >
                            <svg className={direction < 0 ? "rotate-180" : ""} aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M3 12h17m-7-7 7 7-7 7" />
                            </svg>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default function GamePromo() {
    return (
        <section id="game" aria-labelledby="game-title" className="scroll-mt-16 border-t border-white/10 px-5 py-14 sm:px-6 lg:py-28">
            <div className="mx-auto grid max-w-[77rem] items-center gap-9 lg:grid-cols-[2fr_3fr] lg:gap-14">
                <div>
                    <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-primary-green sm:text-sm">
                        <svg aria-hidden="true" width="24" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M7 5h10q3 0 4 5l1 7q0 4-4 1l-3-3H9l-3 3q-4 3-4-1l1-7q1-5 4-5Z" />
                            <path d="M6 10h4M8 8v4m6-1h.1M17 9h.1" />
                        </svg>
                        Free browser game
                    </p>
                    <h2 id="game-title" className="mt-4 text-[clamp(2.5rem,10vw,5rem)] leading-[0.92] font-black tracking-[-0.04em] lg:text-[clamp(4rem,6.8vw,6rem)]">
                        TURBO <span className="text-gradient-gold lg:block lg:w-fit">SHELL</span>
                    </h2>
                    <p className="mt-5 max-w-lg text-lg leading-relaxed text-gray-300">
                        Pick one of eight riders, including Bowler and Wizard. Race through the jungle, skate through Coral City, snowboard down Frost Peak and surf Sunset Bay. Clear Crown Ruins to unlock endless mode.
                    </p>
                    <div className="mt-7 flex flex-wrap items-center gap-4">
                        <Link href="/play" prefetch={false} className="inline-flex items-center gap-3 rounded-xl bg-primary-green px-7 py-3.5 text-lg font-bold text-black transition-colors hover:bg-white">
                            <svg aria-hidden="true" width="16" height="18" viewBox="0 0 15 16" fill="currentColor">
                                <path d="M2 1 14 8 2 15Z" />
                            </svg>
                            Play Turbo Shell
                        </Link>
                        <span className="text-sm text-gray-400">No wallet needed</span>
                    </div>
                    <details className="mt-5 max-w-md text-sm leading-relaxed text-gray-300">
                        <summary className="w-fit cursor-pointer font-semibold text-white hover:text-primary-green">How to play</summary>
                        <p className="mt-2">Use ← → to switch lanes, ↑ to jump, ↓ to slide and Shift for Turbo.</p>
                        <p>On mobile, swipe in any direction and tap the shell for Turbo.</p>
                    </details>
                </div>
                <GameGallery />
            </div>
        </section>
    );
}
