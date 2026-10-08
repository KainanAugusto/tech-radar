'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import type { RadarBlip } from '@/components/radar/use-radar-blips';
import { RADAR_CALIBRATING_LEGEND } from '@/lib/copy';

interface RadarSceneCanvasProps {
  blips: RadarBlip[];
  calibrating: boolean;
  variant?: 'hero' | 'ambient';
  paused: boolean;
}

const RING_COUNT = 4;
const SCENE_RADIUS = 3;
/** 6-10s por volta, nunca rápida/chamativa (DESIGN.md § 5.4). */
const SWEEP_DURATION_SECONDS = 8;
const PING_THRESHOLD_RADIANS = 0.05;
const AMBER = '#FFB454';
const RING_COLOR = '#8B92A0';

function RadarContent({ blips, paused }: { blips: RadarBlip[]; paused: boolean }) {
  const sweepRef = useRef<THREE.Group>(null!);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const pingedRef = useRef<Set<string>>(new Set());
  const blipMeshes = useRef<Record<string, THREE.Mesh>>({});
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const proxy = { angle: 0 };
    const tween = gsap.to(proxy, {
      angle: Math.PI * 2,
      duration: SWEEP_DURATION_SECONDS,
      repeat: -1,
      ease: 'none',
      onUpdate: () => {
        // Os blips usam a convenção trigonométrica normal: 0 à direita e
        // ângulos positivos no sentido anti-horário. O Three.js usa a mesma
        // convenção para `rotation.z`; inverter aqui fazia a linha parecer
        // cruzar o espelho do blip que recebia o ping.
        if (sweepRef.current) sweepRef.current.rotation.z = proxy.angle;
        invalidate();
      },
    });
    tweenRef.current = tween;
    return () => {
      tween.kill();
    };
    // `frameloop="demand"` — cada tick do GSAP precisa pedir seu próprio
    // frame explicitamente; o loop do R3F não roda continuamente sozinho.
  }, [invalidate]);

  useEffect(() => {
    if (paused) tweenRef.current?.pause();
    else tweenRef.current?.play();
  }, [paused]);

  useFrame(() => {
    if (!sweepRef.current) return;
    const sweepAngle = ((sweepRef.current.rotation.z % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

    for (const blip of blips) {
      let diff = Math.abs(sweepAngle - blip.angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;

      if (diff < PING_THRESHOLD_RADIANS) {
        if (!pingedRef.current.has(blip.id)) {
          pingedRef.current.add(blip.id);
          const mesh = blipMeshes.current[blip.id];
          if (mesh) {
            gsap.fromTo(
              mesh.scale,
              { x: 1, y: 1, z: 1 },
              { x: 2.4, y: 2.4, z: 2.4, duration: 0.3, yoyo: true, repeat: 1, ease: 'power2.out', onUpdate: invalidate },
            );
          }
        }
      } else if (diff > PING_THRESHOLD_RADIANS * 4) {
        pingedRef.current.delete(blip.id);
      }
    }
  });

  const rings = useMemo(() => Array.from({ length: RING_COUNT }, (_, i) => (i + 1) / RING_COUNT), []);

  const wedgeGeometry = useMemo(() => {
    const wedgeAngle = Math.PI / 5;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    const segments = 24;
    for (let i = 0; i <= segments; i++) {
      const a = -(wedgeAngle * i) / segments;
      shape.lineTo(Math.cos(a) * SCENE_RADIUS, Math.sin(a) * SCENE_RADIUS);
    }
    shape.lineTo(0, 0);
    return new THREE.ShapeGeometry(shape);
  }, []);

  return (
    <>
      {rings.map((r) => (
        <mesh key={r}>
          <ringGeometry args={[r * SCENE_RADIUS - 0.008, r * SCENE_RADIUS, 64]} />
          <meshBasicMaterial color={RING_COLOR} transparent opacity={0.25} />
        </mesh>
      ))}

      {blips.map((b) => {
        const x = Math.cos(b.angle) * b.radius * SCENE_RADIUS;
        const y = Math.sin(b.angle) * b.radius * SCENE_RADIUS;
        return (
          <mesh
            key={b.id}
            position={[x, y, 0.01]}
            ref={(el) => {
              if (el) blipMeshes.current[b.id] = el;
            }}
          >
            <circleGeometry args={[0.035 + b.intensity * 0.06, 16]} />
            <meshBasicMaterial color={AMBER} transparent opacity={0.5 + b.intensity * 0.5} />
          </mesh>
        );
      })}

      <group ref={sweepRef}>
        <mesh geometry={wedgeGeometry} position={[0, 0, 0.005]}>
          <meshBasicMaterial color={AMBER} transparent opacity={0.08} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[SCENE_RADIUS / 2, 0, 0.006]}>
          <planeGeometry args={[SCENE_RADIUS, 0.012]} />
          <meshBasicMaterial color={AMBER} transparent opacity={0.85} />
        </mesh>
      </group>
    </>
  );
}

/** Client Component isolado — só importado via `next/dynamic({ssr:false})` (ADR-0009). */
export default function RadarSceneCanvas({ blips, calibrating, variant = 'hero', paused }: RadarSceneCanvasProps) {
  return (
    <div className="relative h-full w-full">
      <Canvas orthographic camera={{ zoom: 60, position: [0, 0, 10] }} dpr={[1, 1.5]} frameloop="demand">
        <RadarContent blips={blips} paused={paused} />
      </Canvas>
      {calibrating && variant === 'hero' && (
        <p className="absolute inset-x-0 bottom-2 text-center text-xs text-muted-foreground">{RADAR_CALIBRATING_LEGEND}</p>
      )}
    </div>
  );
}
