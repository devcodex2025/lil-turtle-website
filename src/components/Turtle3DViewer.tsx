"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { useInView, useReducedMotion } from "framer-motion";
import { Suspense, useRef, useState } from "react";
import type { Group } from "three";

type ViewerProps = { onReady: (ready: boolean) => void };

function TurtleModel({ onReady, animate }: ViewerProps & { animate: boolean }) {
    const { scene } = useGLTF("/3d/colorfull_glb/compressed_3d_model_lil_turtle.glb");
    const group = useRef<Group>(null);
    const firstFrame = useRef<number | null>(null);

    useFrame(({ clock }) => {
        if (!group.current) return;
        if (firstFrame.current === null) {
            firstFrame.current = clock.elapsedTime;
            onReady(true);
        }
        if (animate) group.current.rotation.y = Math.sin((clock.elapsedTime - firstFrame.current) * 1.1) * Math.PI / 12;
    });

    return (
        <group ref={group}>
            <primitive object={scene} scale={5.5} position={[0, -4.92, 0]} />
        </group>
    );
}

export default function Turtle3DViewer({ onReady }: ViewerProps) {
    const ref = useRef<HTMLDivElement>(null);
    const visible = useInView(ref);
    const reduceMotion = useReducedMotion();
    const [rotate, setRotate] = useState(false);
    const [loaded, setLoaded] = useState(false);

    return (
        <div ref={ref} className={`relative size-full transition-opacity duration-300 motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"}`}>
            <Canvas
                camera={{ position: [0, 1, 18], fov: 37 }}
                frameloop={visible && !reduceMotion ? "always" : "demand"}
                className={rotate ? "cursor-grab active:cursor-grabbing" : ""}
                style={{ pointerEvents: rotate ? "auto" : "none" }}
            >
                <ambientLight intensity={1.25} />
                <directionalLight position={[5, 2, 10]} intensity={1.7} />
                <directionalLight position={[-5, 3, -5]} intensity={0.5} />
                <pointLight position={[0, 10, 0]} intensity={0.8} color="#00ff9d" />
                <Suspense fallback={null}>
                    <TurtleModel animate={!reduceMotion} onReady={() => {
                        setLoaded(true);
                        onReady(true);
                    }} />
                </Suspense>
                <OrbitControls
                    enableZoom={false}
                    enableRotate={rotate}
                    enablePan={false}
                    minAzimuthAngle={-Math.PI / 6}
                    maxAzimuthAngle={Math.PI / 6}
                    minPolarAngle={Math.PI / 2 - 0.2}
                    maxPolarAngle={Math.PI / 2 + 0.2}
                />
            </Canvas>
            {loaded && (
                <button
                    className={`absolute -bottom-7 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors hover:border-primary-green ${rotate ? "bg-primary-green text-black" : "bg-black/70 text-gray-200"}`}
                    onClick={() => setRotate(!rotate)}
                    aria-pressed={rotate}
                >
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                        <path d="M9 16C-2 15-1 7 12 7s14 8 3 9m3-4-4 4 4 4" />
                    </svg>
                    {rotate ? "Stop rotating" : "Rotate 3D"}
                </button>
            )}
        </div>
    );
}
