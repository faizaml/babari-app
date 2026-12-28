import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

const prefersReduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const GLITTER_PALETTE = [
  '255, 255, 255', // crisp white diamond
  '241, 245, 249', // pearl silver
  '226, 232, 240', // brushed platinum
  '203, 213, 225', // titanium silver
  '148, 163, 184', // cool slate shimmer
];

function drawSparkleStar(ctx, x, y, outerR, rotation, alpha, rgb, glow = false) {
  const innerR = outerR * 0.24;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  if (glow) {
    ctx.shadowColor = `rgba(${rgb}, ${Math.min(0.9, alpha * 0.95).toFixed(3)})`;
    ctx.shadowBlur = outerR * 2.2;
  }

  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
  ctx.fill();
  ctx.restore();
}

function drawDiamond(ctx, x, y, r, rotation, alpha, rgb) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.58, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.58, 0);
  ctx.closePath();
  ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
  ctx.fill();
  ctx.restore();
}

/**
 * Silver & pearl glitter trail that sparkles behind the pointer on /welcome.
 * Replaces the circular ring/dot follower with 4-point stars, diamond facets,
 * and fine shimmering dust. Respects Pause/Play and prefers-reduced-motion.
 */
export function CursorFX({ paused = false }) {
  const canvasRef = useRef(null);
  const pausedRef = useRef(paused);
  const [enabled] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: fine)').matches &&
      !prefersReduced()
  );

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (!enabled) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 1;
    let height = 1;
    let raf = 0;
    let lastNow = performance.now();
    let lastX = null;
    let lastY = null;
    let hoverBoost = false;
    const particles = [];
    const MAX_PARTICLES = 180;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawnGlitter = (x, y, count = 1, burst = false) => {
      for (let i = 0; i < count; i += 1) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        const angle = Math.random() * Math.PI * 2;
        const speed = burst
          ? 28 + Math.random() * 115
          : 6 + Math.random() * 30;
        const roll = Math.random();
        const kind = roll < 0.44 ? 'star' : roll < 0.78 ? 'diamond' : 'dust';
        const baseSize =
          kind === 'star'
            ? (hoverBoost || burst ? 4.4 : 3.2) + Math.random() * (burst ? 4.8 : 3.8)
            : kind === 'diamond'
            ? 2.2 + Math.random() * 3.1
            : 1.0 + Math.random() * 1.4;
        const rgb =
          hoverBoost || burst
            ? GLITTER_PALETTE[Math.floor(Math.random() * 3)]
            : GLITTER_PALETTE[Math.floor(Math.random() * GLITTER_PALETTE.length)];

        particles.push({
          x: x + (Math.random() - 0.5) * (burst ? 6 : 14),
          y: y + (Math.random() - 0.5) * (burst ? 6 : 14),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed + (burst ? -8 : 10 + Math.random() * 18),
          size: baseSize,
          kind,
          rgb,
          age: 0,
          maxAge: (burst ? 0.55 : 0.48) + Math.random() * (burst ? 0.5 : 0.48),
          rotation: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 4.2,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: 9 + Math.random() * 11,
        });
      }
    };

    const onMove = (e) => {
      if (pausedRef.current) return;
      const interactive = e.target.closest?.(
        'a, button, [data-cursor="hover"], input, textarea, select'
      );
      hoverBoost = Boolean(interactive);

      const x = e.clientX;
      const y = e.clientY;
      if (lastX === null || lastY === null) {
        lastX = x;
        lastY = y;
        spawnGlitter(x, y, 2, false);
        return;
      }

      const dx = x - lastX;
      const dy = y - lastY;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) return;

      const steps = Math.min(5, Math.max(1, Math.floor(dist / 12)));
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        spawnGlitter(
          lastX + dx * t,
          lastY + dy * t,
          hoverBoost ? 2 : 1,
          false
        );
      }

      lastX = x;
      lastY = y;
    };

    const onDown = (e) => {
      if (pausedRef.current) return;
      spawnGlitter(e.clientX, e.clientY, 16, true);
    };

    const onLeave = () => {
      lastX = null;
      lastY = null;
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastNow) * 0.001);
      lastNow = now;

      ctx.clearRect(0, 0, width, height);

      if (pausedRef.current) {
        particles.length = 0;
        raf = requestAnimationFrame(tick);
        return;
      }

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.maxAge) {
          particles.splice(i, 1);
          continue;
        }

        const progress = p.age / p.maxAge;
        const fadeOut = Math.pow(1 - progress, 1.45);
        const fadeIn = Math.min(1, progress * 8);
        const twinkle = 0.55 + 0.45 * Math.sin(p.age * p.twinkleSpeed + p.twinklePhase);
        const alpha = fadeIn * fadeOut * twinkle;
        const scale = (0.65 + 0.45 * twinkle) * (1 - progress * 0.35);

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.rotation += p.rotSpeed * dt;

        if (p.kind === 'star') {
          drawSparkleStar(ctx, p.x, p.y, p.size * scale, p.rotation, alpha, p.rgb, p.size > 4.2);
        } else if (p.kind === 'diamond') {
          drawDiamond(ctx, p.x, p.y, p.size * scale, p.rotation, alpha * 0.92, p.rgb);
        } else {
          ctx.fillStyle = `rgba(${p.rgb}, ${(alpha * 0.85).toFixed(3)})`;
          ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        }
      }

      raf = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[70] w-full h-full pointer-events-none"
    />
  );
}

/**
 * 3D tilt card with spring physics, pointer-following silver glare spotlight,
 * and radial border highlight. Safe top-level hooks & optional elevate={0} for form cards.
 */
export function TiltCard({
  children,
  className = '',
  max = 10,
  glare = true,
  dark = false,
  elevate = 24,
  ...rest
}) {
  const ref = useRef(null);
  const [reduced] = useState(prefersReduced);
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const sx = useSpring(mx, { stiffness: 220, damping: 22 });
  const sy = useSpring(my, { stiffness: 220, damping: 22 });
  const rotateX = useTransform(sy, [0, 1], [max, -max]);
  const rotateY = useTransform(sx, [0, 1], [-max, max]);
  const glareX = useTransform(sx, (v) => `${(v * 100).toFixed(2)}%`);
  const glareY = useTransform(sy, (v) => `${(v * 100).toFixed(2)}%`);

  // Top-level hooks (never called conditionally inside JSX)
  const glareBg = useTransform(
    [glareX, glareY],
    ([gx, gy]) =>
      `radial-gradient(420px circle at ${gx} ${gy}, ${
        dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.72)'
      }, transparent 48%)`
  );
  const borderBg = useTransform(
    [glareX, glareY],
    ([gx, gy]) =>
      `radial-gradient(300px circle at ${gx} ${gy}, ${
        dark ? 'rgba(255,255,255,0.55)' : 'rgba(18,21,28,0.22)'
      }, transparent 60%)`
  );

  const [hover, setHover] = useState(false);

  const onMove = (e) => {
    if (reduced || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    mx.set((e.clientX - r.left) / Math.max(1, r.width));
    my.set((e.clientY - r.top) / Math.max(1, r.height));
  };
  const onLeave = () => {
    mx.set(0.5);
    my.set(0.5);
    setHover(false);
  };

  const use3D = !reduced && max > 0;
  const useElevate = use3D && elevate > 0;

  return (
    <motion.div
      ref={ref}
      data-cursor="hover"
      onPointerMove={onMove}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={onLeave}
      style={
        use3D
          ? {
              rotateX,
              rotateY,
              transformPerspective: 950,
              ...(useElevate ? { transformStyle: 'preserve-3d' } : {}),
            }
          : undefined
      }
      whileHover={use3D ? { scale: elevate > 0 ? 1.022 : 1.006 } : undefined}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      className={`relative ${className}`}
      {...rest}
    >
      {/* Pointer-following subtle 1px silver border spotlight */}
      {!reduced && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-20 transition-opacity duration-300"
          style={{
            opacity: hover ? 1 : 0,
            padding: '1px',
            background: borderBg,
            WebkitMask:
              'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
          }}
        />
      )}

      <div
        style={useElevate ? { transform: `translateZ(${elevate}px)` } : undefined}
        className="relative z-10 h-full"
      >
        {children}
      </div>

      {glare && !reduced && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-20 transition-opacity duration-300"
          style={{
            opacity: hover ? 1 : 0,
            background: glareBg,
          }}
        />
      )}
    </motion.div>
  );
}

/** Magnetic wrapper: child gently pulled toward the cursor on hover. */
export function Magnetic({ children, strength = 0.3, className = '' }) {
  const ref = useRef(null);
  const x = useSpring(0, { stiffness: 260, damping: 18 });
  const y = useSpring(0, { stiffness: 260, damping: 18 });
  const [reduced] = useState(prefersReduced);

  return (
    <motion.div
      ref={ref}
      className={`inline-block ${className}`}
      style={reduced ? undefined : { x, y }}
      onPointerMove={(e) => {
        if (reduced || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Parallax layer that shifts with global pointer position (depth-based). */
export function MouseParallax({ children, depth = 20, className = '' }) {
  const x = useSpring(0, { stiffness: 80, damping: 20 });
  const y = useSpring(0, { stiffness: 80, damping: 20 });
  const [reduced] = useState(prefersReduced);

  useEffect(() => {
    if (reduced) return undefined;
    const onMove = (e) => {
      x.set(((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1) * depth);
      y.set(((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1) * depth);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [depth, x, y, reduced]);

  return (
    <motion.div className={className} style={reduced ? undefined : { x, y }}>
      {children}
    </motion.div>
  );
}

/** Splits text into words that rise in with stagger + 3D hover lift per word. */
export function RevealText({ text, className = '', delay = 0 }) {
  const [reduced] = useState(prefersReduced);
  const words = text.split(' ');
  return (
    <span className={className}>
      {words.map((w, i) => (
        <span
          key={`${w}-${i}`}
          className="inline-block overflow-hidden align-bottom pb-[0.08em]"
        >
          <motion.span
            className="inline-block cursor-default"
            initial={reduced ? false : { y: '110%', rotateX: -60, opacity: 0 }}
            animate={{ y: '0%', rotateX: 0, opacity: 1 }}
            whileHover={
              reduced
                ? undefined
                : {
                    y: -6,
                    scale: 1.03,
                    transition: { type: 'spring', stiffness: 420, damping: 14 },
                  }
            }
            transition={{
              duration: 0.7,
              delay: delay + i * 0.06,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {w}
            {i < words.length - 1 ? '\u00A0' : ''}
          </motion.span>
        </span>
      ))}
    </span>
  );
}
