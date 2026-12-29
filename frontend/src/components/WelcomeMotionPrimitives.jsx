import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

const ScrubStaggerContext = createContext(null);

/**
 * Fixed top 2px pearl-silver scroll progress indicator smoothed with useSpring.
 */
export function SmoothScrollProgressRail({ reducedMotion = false }) {
  const { scrollYProgress } = useScroll();
  const smoothScale = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    mass: 0.22,
  });

  if (reducedMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 h-[2px] z-50 origin-left pointer-events-none bg-gradient-to-r from-[#64748B] via-[#E2E8F0] to-[#FFFFFF]"
      style={{ scaleX: smoothScale }}
    />
  );
}

/**
 * Subtle 3D perspective transition wrapper for major landing sections.
 * Bypasses transforms cleanly when paused or prefers-reduced-motion is active.
 */
export function Section3DTransition({
  children,
  className = '',
  paused = false,
  reducedMotion = false,
}) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 22, mass: 0.8 });

  const rotateX = useTransform(smooth, [0, 0.22, 0.78, 1], [5, 0, 0, -4]);
  const scale = useTransform(smooth, [0, 0.22, 0.78, 1], [0.965, 1, 1, 0.98]);
  const y = useTransform(smooth, [0, 0.22, 0.78, 1], [32, 0, 0, -20]);
  const opacity = useTransform(smooth, [0, 0.18, 0.82, 1], [0.35, 1, 1, 0.78]);

  const disableFX = paused || reducedMotion;

  return (
    <div ref={ref} style={{ perspective: disableFX ? 'none' : 1200 }} className={className}>
      <motion.div
        style={
          disableFX
            ? undefined
            : {
                rotateX,
                scale,
                y,
                opacity,
                transformOrigin: 'center center',
                willChange: 'transform, opacity',
              }
        }
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Scroll-scrubbed staggered disclosure container.
 * Progresses step-by-step on scroll down, holds when stopped, and reverses on scroll up.
 */
export function StaggerContainer({
  children,
  className = '',
  reducedMotion = false,
  paused = false,
}) {
  const ref = useRef(null);
  const disableFX = reducedMotion || paused;
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.94', 'start 0.46'],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 22,
    mass: 0.8,
  });

  if (disableFX) {
    return <div className={className}>{children}</div>;
  }

  const items = React.Children.toArray(children);
  const total = Math.max(1, items.length);

  return (
    <div ref={ref} className={className}>
      {items.map((child, idx) => (
        <ScrubStaggerContext.Provider key={idx} value={{ progress: smooth, idx, total }}>
          {child}
        </ScrubStaggerContext.Provider>
      ))}
    </div>
  );
}

/**
 * Child item used inside StaggerContainer for smooth scroll-scrubbed cascade entrances.
 */
export function StaggerItem({ children, className = '', reducedMotion = false }) {
  const ctx = useContext(ScrubStaggerContext);
  const fallbackProgress = useMotionValue(1);

  const progress = ctx ? ctx.progress : fallbackProgress;
  const idx = ctx ? ctx.idx : 0;
  const total = ctx ? ctx.total : 1;

  const start = (idx / Math.max(1, total)) * 0.42;
  const end = Math.min(1, start + 0.58);

  const opacity = useTransform(progress, [start, end], [0.08, 1]);
  const y = useTransform(progress, [start, end], [26, 0]);
  const scale = useTransform(progress, [start, end], [0.96, 1]);

  if (reducedMotion || !ctx) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      style={{
        opacity,
        y,
        scale,
        willChange: 'transform, opacity',
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function formatIndonesianNumber(val, decimals = 0, formatThousands = false) {
  const abs = Math.abs(val);
  let str;
  if (formatThousands) {
    str = Math.round(abs).toLocaleString('id-ID');
  } else if (decimals > 0) {
    str = abs.toFixed(decimals).replace('.', ',');
  } else {
    str = String(Math.round(abs));
  }
  return str;
}

/**
 * Smooth rolling/count-up number animation using Framer Motion animate() + Indonesian formatting.
 */
export function RollingNumber({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  formatThousands = false,
  signed = false,
  duration = 0.7,
  paused = false,
  reducedMotion = false,
  className = '',
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const mv = useMotionValue(value);
  const prevRef = useRef(value);
  const hasMountedRef = useRef(false);

  const buildLabel = (num) => {
    const sign = num < -0.0001 ? '-' : signed && num > 0.0001 ? '+' : '';
    return `${sign}${prefix}${formatIndonesianNumber(num, decimals, formatThousands)}${suffix}`;
  };

  const [display, setDisplay] = useState(() => buildLabel(value));

  useEffect(() => {
    if (paused || reducedMotion) {
      prevRef.current = value;
      mv.set(value);
      setDisplay(buildLabel(value));
      return undefined;
    }

    if (!inView) return undefined;

    const from = hasMountedRef.current ? prevRef.current : 0;
    hasMountedRef.current = true;
    prevRef.current = value;

    const controls = animate(from, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplay(buildLabel(latest));
      },
    });

    return () => controls.stop();
  }, [value, inView, paused, reducedMotion, prefix, suffix, decimals, formatThousands, signed, duration]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {display}
    </span>
  );
}

/**
 * 3D pointer-tilt card with CSS-variable (--mouse-x, --mouse-y) cursor-following
 * radial spotlight border and soft inner glow. Zero React re-renders on pointer move.
 */
export function SpotlightTiltCard({
  children,
  className = '',
  dark = true,
  tiltMax = 7,
  paused = false,
  reducedMotion = false,
  onClick,
  onMouseEnter,
  onMouseLeave,
  ...rest
}) {
  const ref = useRef(null);
  const disableFX = paused || reducedMotion;

  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const sx = useSpring(mx, { stiffness: 260, damping: 22 });
  const sy = useSpring(my, { stiffness: 260, damping: 22 });
  const rotateX = useTransform(sy, [0, 1], [tiltMax, -tiltMax]);
  const rotateY = useTransform(sx, [0, 1], [-tiltMax, tiltMax]);

  const handlePointerMove = (e) => {
    if (disableFX || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    ref.current.style.setProperty('--mouse-x', `${px}px`);
    ref.current.style.setProperty('--mouse-y', `${py}px`);
    mx.set(px / Math.max(1, rect.width));
    my.set(py / Math.max(1, rect.height));
  };

  const handlePointerLeave = (e) => {
    mx.set(0.5);
    my.set(0.5);
    onMouseLeave?.(e);
  };

  return (
    <motion.div
      ref={ref}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onMouseEnter={onMouseEnter}
      onPointerLeave={handlePointerLeave}
      style={
        disableFX
          ? undefined
          : {
              rotateX,
              rotateY,
              transformPerspective: 1000,
              willChange: 'transform',
            }
      }
      className={`group relative ${className}`}
      {...rest}
    >
      {/* 1px radial cursor-following spotlight border */}
      {!disableFX && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            padding: '1px',
            background: dark
              ? 'radial-gradient(280px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255,255,255,0.42), transparent 65%)'
              : 'radial-gradient(280px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(18,21,28,0.28), transparent 65%)',
            WebkitMask:
              'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
          }}
        />
      )}

      {/* Subtle inner radial sheen */}
      {!disableFX && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            background: dark
              ? 'radial-gradient(320px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255,255,255,0.08), transparent 62%)'
              : 'radial-gradient(320px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(148,163,184,0.12), transparent 62%)',
          }}
        />
      )}

      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}

/**
 * Interactive 3D interlocking twin rings model (CSS preserve-3d depth slices)
 * with pointer-following tilt and gentle counter-rotation.
 */
export function InteractiveTwinRings3D({ paused = false, reducedMotion = false }) {
  const rotorRef = useRef(null);
  const ptrRef = useRef({ tx: 0, ty: 0, x: 0, y: 0 });
  const disableFX = paused || reducedMotion;

  useEffect(() => {
    if (disableFX) return undefined;
    const onMove = (e) => {
      ptrRef.current.tx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      ptrRef.current.ty = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [disableFX]);

  useEffect(() => {
    const el = rotorRef.current;
    if (!el || disableFX) return undefined;

    let rafId = 0;
    let time = 0;
    let last = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      time += dt;

      const p = ptrRef.current;
      p.x += (p.tx - p.x) * 0.07;
      p.y += (p.ty - p.y) * 0.07;

      const rx = 12 - p.y * 18 + Math.sin(time * 0.7) * 5;
      const ry = p.x * 24 + Math.cos(time * 0.5) * 12;
      el.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [disableFX]);

  const slices = [-8, 0, 8];

  return (
    <div
      aria-hidden="true"
      style={{ perspective: 850 }}
      className="hidden lg:flex items-center justify-center h-20 -mb-6 relative z-20 pointer-events-none select-none"
    >
      <div
        ref={rotorRef}
        style={{ transformStyle: 'preserve-3d', transform: 'rotateX(12deg) rotateY(-8deg)' }}
        className="relative w-36 h-20 flex items-center justify-center"
      >
        {slices.map((z, idx) => {
          const isFront = idx === 2;
          return (
            <React.Fragment key={z}>
              {/* Left frosted glass disc-ring */}
              <span
                style={{
                  transform: `translate3d(-18px, 0, ${z}px) rotateY(18deg)`,
                  opacity: isFront ? 0.95 : 0.32 + idx * 0.16,
                }}
                className="absolute w-16 h-16 rounded-full border border-white/45 bg-gradient-to-br from-white/30 via-white/10 to-transparent backdrop-blur-md shadow-[0_0_24px_rgba(255,255,255,0.16)]"
              />
              {/* Right metallic brushed ring */}
              <span
                style={{
                  transform: `translate3d(18px, 0, ${-z}px) rotateY(-18deg)`,
                  opacity: isFront ? 0.95 : 0.28 + idx * 0.16,
                }}
                className="absolute w-16 h-16 rounded-full border-2 border-[#CBD5E1]/70 bg-white/[0.03] backdrop-blur-sm"
              />
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
