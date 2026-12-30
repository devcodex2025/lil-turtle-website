"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef, type ReactNode } from "react";

const HIGHLIGHTS = [
    "Three lanes of jungle with river bridges, waterfalls, rock arches and ruins.",
    "Fill the Turbo ring, then smash striped obstacles in a spinning shell.",
    "Two turtles to choose from: Bowler and Wizard.",
    "Keyboard and touch controls, with best scores saved on your device.",
];

const KEYS = [
    { keys: ["←", "→"], label: "move" },
    { keys: ["↑"], label: "jump" },
    { keys: ["↓"], label: "slide" },
    { keys: ["Shift"], label: "Turbo" },
];

export default function GamePromo() {
    const ref = useRef(null);
    const isInView = useInView(ref, { once: true, margin: "-100px" });
    const reduceMotion = useReducedMotion();

    const reveal = (delay = 0, x = 0) => ({
        initial: reduceMotion ? false : { opacity: 0, x, y: x === 0 ? 30 : 0 },
        animate: isInView || reduceMotion ? { opacity: 1, x: 0, y: 0 } : {},
        transition: { duration: 0.7, delay },
    });

    return (
        <section id="game" aria-labelledby="game-title" className="relative py-32 px-6 overflow-hidden" ref={ref}>
            <div className="absolute left-0 bottom-0 w-1/2 h-1/2 bg-gradient-to-tr from-primary-green/10 to-transparent blur-3xl -z-10" aria-hidden="true" />

            <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
                {/* Gameplay screenshot */}
                <motion.div {...reveal(0.1, -40)} className="order-2 lg:order-1">
                    <div className="glass-card p-2 rounded-3xl border border-primary-green/30 overflow-hidden">
                        <div className="relative aspect-video rounded-2xl overflow-hidden">
                            <Image
                                src="/turbo-shell/gameplay.png"
                                alt="Lil Turtle in a bowler hat speeding along a jungle river bridge in Turbo Shell"
                                fill
                                sizes="(max-width: 1024px) 100vw, 50vw"
                                className="object-cover"
                            />
                        </div>
                    </div>
                </motion.div>

                {/* Copy and CTA */}
                <motion.div {...reveal(0, 40)} className="order-1 lg:order-2">
                    <span className="inline-block px-4 py-2 rounded-full glass-card mb-6 border border-primary-gold/30 text-primary-gold font-bold tracking-wider text-sm uppercase">
                        Free browser game
                    </span>

                    <h2 id="game-title" className="text-5xl md:text-7xl font-black text-white mb-4 leading-none">
                        TURBO <span className="text-gradient-gold">SHELL</span>
                    </h2>
                    <p className="text-primary-green font-bold tracking-wider uppercase mb-6">
                        Slow by nature. Fast by choice.
                    </p>
                    <p className="text-gray-300 text-lg leading-relaxed mb-8">
                        A 3D endless runner starring Lil Turtle. Dodge rocks, gaps and water, collect coins, and trigger Turbo to spin through anything striped. It runs right in your browser, so there is nothing to install.
                    </p>

                    <ul className="space-y-3 mb-8">
                        {HIGHLIGHTS.map((item) => (
                            <li key={item} className="flex gap-3 text-gray-300 text-lg leading-snug">
                                <span className="mt-2.5 w-2 h-2 rounded-sm bg-primary-gold shrink-0" aria-hidden="true" />
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>

                    <div className="glass-card rounded-2xl p-5 mb-8">
                        <p className="text-xs font-bold uppercase tracking-widest text-primary-green mb-3">
                            Controls
                        </p>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-gray-300">
                            {KEYS.map((item) => (
                                <span key={item.label} className="flex items-center gap-1.5">
                                    {item.keys.map((key) => (
                                        <kbd
                                            key={key}
                                            className="inline-flex items-center justify-center min-w-8 h-8 px-2 rounded-lg border border-white/15 bg-white/5 font-sans text-sm font-bold text-white"
                                        >
                                            {key}
                                        </kbd>
                                    ))}
                                    <span>{item.label}</span>
                                </span>
                            ))}
                        </div>
                        <p className="mt-3 text-sm text-gray-400">
                            On a phone, swipe to move, jump and slide. Tap the shell button to activate Turbo.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <Link
                            href="/play"
                            className="inline-flex items-center justify-center gap-3 px-8 py-4 bg-primary-green text-black font-black text-lg rounded-xl hover:bg-white transition-all duration-300 transform hover:scale-105 glow-green focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-gold"
                        >
                            <PlayIcon />
                            Play Turbo Shell
                        </Link>
                        <span className="text-sm text-gray-400">
                            Free to play. No wallet or token needed.
                        </span>
                    </div>
                </motion.div>
            </div>
        </section>
    );
}

function PlayIcon(): ReactNode {
    return (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5.14v13.72a1 1 0 0 0 1.54.84l10.29-6.86a1 1 0 0 0 0-1.68L9.54 4.3A1 1 0 0 0 8 5.14Z" />
        </svg>
    );
}
