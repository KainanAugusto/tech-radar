'use client';

/**
 * React Bits "Blur Text" (MIT, reactbits.dev/text-animations/blur-text),
 * portado para TS. Único uso no produto é o headline do hero de `/` — reveal
 * discreto no mount, não um efeito "digitando" chamativo (DESIGN.md § 7).
 * Não é o "fade-in genérico por scroll em cada seção" banido pelo § 6: roda
 * uma vez, ligado a `IntersectionObserver` do próprio elemento no mount, não
 * a scroll contínuo repetido pela página.
 */

import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';

type MotionSnapshot = Record<string, string | number>;

function buildKeyframes(from: MotionSnapshot, steps: MotionSnapshot[]) {
  const keys = new Set([...Object.keys(from), ...steps.flatMap((s) => Object.keys(s))]);
  const keyframes: Record<string, Array<string | number>> = {};
  keys.forEach((k) => {
    keyframes[k] = [from[k]!, ...steps.map((s) => s[k]!)];
  });
  return keyframes;
}

interface BlurTextProps {
  text: string;
  delay?: number;
  className?: string;
  animateBy?: 'words' | 'letters';
  direction?: 'top' | 'bottom';
  threshold?: number;
  rootMargin?: string;
  stepDuration?: number;
  onAnimationComplete?: () => void;
}

export function BlurText({
  text = '',
  delay = 200,
  className = '',
  animateBy = 'words',
  direction = 'top',
  threshold = 0.1,
  rootMargin = '0px',
  stepDuration = 0.35,
  onAnimationComplete,
}: BlurTextProps) {
  const elements = animateBy === 'words' ? text.split(' ') : text.split('');
  const [inView, setInView] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.unobserve(node);
        }
      },
      { threshold, rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold, rootMargin]);

  const fromSnapshot = useMemo<MotionSnapshot>(
    () => ({ filter: 'blur(10px)', opacity: 0, y: direction === 'top' ? -50 : 50 }),
    [direction],
  );
  const toSnapshots = useMemo<MotionSnapshot[]>(
    () => [
      { filter: 'blur(5px)', opacity: 0.5, y: direction === 'top' ? 5 : -5 },
      { filter: 'blur(0px)', opacity: 1, y: 0 },
    ],
    [direction],
  );

  const stepCount = toSnapshots.length + 1;
  const totalDuration = stepDuration * (stepCount - 1);
  const times = Array.from({ length: stepCount }, (_, i) => (stepCount === 1 ? 0 : i / (stepCount - 1)));

  return (
    <p ref={ref} className={className} style={{ display: 'flex', flexWrap: 'wrap' }}>
      {elements.map((segment, index) => {
        const animateKeyframes = buildKeyframes(fromSnapshot, toSnapshots);
        return (
          <motion.span
            className="inline-block will-change-[transform,filter,opacity]"
            key={index}
            initial={fromSnapshot}
            animate={inView ? animateKeyframes : fromSnapshot}
            transition={{ duration: totalDuration, times, delay: (index * delay) / 1000 }}
            onAnimationComplete={index === elements.length - 1 ? onAnimationComplete : undefined}
          >
            {segment === ' ' ? ' ' : segment}
            {animateBy === 'words' && index < elements.length - 1 ? ' ' : ''}
          </motion.span>
        );
      })}
    </p>
  );
}
