"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useState, type ReactNode } from "react";

const Turtle3DViewer = dynamic(() => import("./Turtle3DViewer"), { ssr: false });

// Keep the server-rendered portrait if WebGL or the model fails to load.
class ViewerBoundary extends Component<{ children: ReactNode; onFailure: () => void }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    componentDidCatch() {
        this.props.onFailure();
    }

    render() {
        return this.state.failed ? null : this.props.children;
    }
}

export default function HeroClient() {
    const [ready, setReady] = useState(false);

    return (
        <div className="relative mx-auto aspect-square w-full max-w-[min(48svh,26rem)] lg:max-w-[min(74svh,38rem)]">
            <div aria-hidden="true" className="absolute -inset-[40%] -z-10 bg-[radial-gradient(ellipse,#00ff9d26,transparent_66%)]" />
            <div aria-hidden="true" className="absolute inset-[4%] rounded-full border border-primary-green/20">
                <div className="absolute inset-[9%] rounded-full border border-primary-green/10" />
                <div className="absolute -inset-x-[15%] inset-y-[27%] -rotate-[23deg] rounded-[100%] border border-primary-gold/25">
                    <div className="absolute top-1/2 -left-1 size-2 rounded-full bg-primary-gold" />
                </div>
                <div className="absolute top-[14%] left-[14%] size-2.5 rounded-full bg-primary-green shadow-[0_0_16px_#00ff9d]" />
            </div>
            <div aria-hidden="true" className="absolute inset-x-[25%] bottom-[4%] h-[6%] rounded-[100%] bg-black blur-md" />
            <Image
                src="/turtle-portrait.webp"
                alt="Lil Turtle"
                fill
                unoptimized
                preload
                className={`pointer-events-none transition-opacity duration-300 motion-reduce:transition-none ${ready ? "opacity-0" : "opacity-100"}`}
            />
            <ViewerBoundary onFailure={() => setReady(false)}>
                <Turtle3DViewer onReady={setReady} />
            </ViewerBoundary>
        </div>
    );
}
