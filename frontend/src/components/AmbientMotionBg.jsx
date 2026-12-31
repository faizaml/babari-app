import React, { useEffect, useRef } from 'react';

// Precomputed lightweight 3D icosahedron vertices & edges (zero external deps)
const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_VERTS = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
].map(([x, y, z]) => {
  const len = Math.hypot(x, y, z);
  return [x / len, y / len, z / len];
});

const ICO_EDGES = [];
for (let i = 0; i < ICO_VERTS.length; i += 1) {
  for (let j = i + 1; j < ICO_VERTS.length; j += 1) {
    const [x1, y1, z1] = ICO_VERTS[i];
    const [x2, y2, z2] = ICO_VERTS[j];
    if (Math.hypot(x1 - x2, y1 - y2, z1 - z2) < 1.15) {
      ICO_EDGES.push([i, j]);
    }
  }
}

// Deterministic floating 3D diamond shards for depth
const SHARDS = [
  { x: 0.14, y: 0.22, z: 0.7, r: 9, speed: 0.24, phase: 0.2 },
  { x: 0.86, y: 0.76, z: 0.9, r: 12, speed: -0.2, phase: 1.4 },
  { x: 0.28, y: 0.82, z: 0.6, r: 7, speed: 0.3, phase: 2.3 },
  { x: 0.72, y: 0.16, z: 0.8, r: 10, speed: -0.26, phase: 3.1 },
  { x: 0.54, y: 0.88, z: 0.55, r: 8, speed: 0.22, phase: 4.5 },
  { x: 0.92, y: 0.44, z: 0.75, r: 11, speed: -0.18, phase: 5.2 },
];

/**
 * Full-viewport modern interactive background shared across all app pages:
 * - GPU-composited drifting monochrome gray/silver/white aurora gradient orbs
 * - Smooth cursor-following silver light spotlight
 * - Lightweight 60fps HTML5 <canvas> 3D wireframe lattice, orbital rings & floating
 *   3D prism shards with gentle pointer parallax (auto-static on prefers-reduced-motion)
 */
export default function AmbientMotionBg({ contained = false }) {
  const containerRef = useRef(null);
  const spotRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const spot = spotRef.current;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 1;
    let height = 1;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const rect = contained && container
        ? container.getBoundingClientRect()
        : { width: window.innerWidth, height: window.innerHeight };
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);
    const ro =
      contained && container && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(resize)
        : null;
    if (ro && container) ro.observe(container);

    let targetX = width * 0.65;
    let targetY = height * 0.25;
    let curX = targetX;
    let curY = targetY;
    let ptrNx = 0;
    let ptrNy = 0;

    const onMove = (e) => {
      if (contained && container) {
        const rect = container.getBoundingClientRect();
        targetX = e.clientX - rect.left;
        targetY = e.clientY - rect.top;
      } else {
        targetX = e.clientX;
        targetY = e.clientY;
      }
    };

    if (!reduced) {
      window.addEventListener('pointermove', onMove, { passive: true });
    }

    let rafId = 0;
    let lastDraw = 0;
    const start = performance.now();

    const drawCrystal = (cx, cy, radius, rotX, rotY, strokeRgba, dotRgba) => {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const proj = ICO_VERTS.map(([vx, vy, vz]) => {
        const x1 = vx * cosY - vz * sinY;
        const z1 = vx * sinY + vz * cosY;
        const y2 = vy * cosX - z1 * sinX;
        const z2 = vy * sinX + z1 * cosX;
        const depth = 3.2 / (3.2 + z2);
        return { x: cx + x1 * radius * depth, y: cy + y2 * radius * depth, depth };
      });

      // Subtle outer tilted orbital ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotY * 0.35);
      ctx.scale(1, 0.34);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.24, 0, Math.PI * 2);
      ctx.strokeStyle = strokeRgba;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = strokeRgba;
      ctx.lineWidth = 1.1;
      for (const [a, b] of ICO_EDGES) {
        ctx.beginPath();
        ctx.moveTo(proj[a].x, proj[a].y);
        ctx.lineTo(proj[b].x, proj[b].y);
        ctx.stroke();
      }

      ctx.fillStyle = dotRgba;
      for (const p of proj) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.4, p.depth * 2.4), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const render = (now) => {
      if (!reduced && document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }
      // Throttle ambient wireframe canvas to ~30fps to save GPU/battery on laptops
      if (!reduced && lastDraw && now - lastDraw < 32) {
        rafId = requestAnimationFrame(render);
        return;
      }
      lastDraw = now;

      const t = reduced ? 0 : (now - start) * 0.001;

      if (!reduced) {
        curX += (targetX - curX) * 0.055;
        curY += (targetY - curY) * 0.055;
        ptrNx = (curX / Math.max(1, width)) * 2 - 1;
        ptrNy = (curY / Math.max(1, height)) * 2 - 1;
        if (spot) {
          spot.style.transform = `translate3d(${(curX - 280).toFixed(1)}px, ${(curY - 280).toFixed(1)}px, 0)`;
        }
      }

      ctx.clearRect(0, 0, width, height);
      const minDim = Math.min(width, height);

      // 1. Primary 3D wireframe polyhedron drifting in top-right quadrant
      drawCrystal(
        width * 0.84 + ptrNx * 26 + Math.sin(t * 0.4) * 18,
        height * 0.14 + ptrNy * 18 + Math.cos(t * 0.32) * 12,
        Math.min(width, 960) * 0.2,
        0.42 + t * 0.16 + ptrNy * 0.35,
        t * 0.25 + ptrNx * 0.45,
        'rgba(71, 85, 105, 0.16)',
        'rgba(31, 41, 55, 0.30)'
      );

      // 2. Secondary smaller 3D wireframe drifting softly in lower-left
      drawCrystal(
        width * 0.16 - ptrNx * 18 + Math.cos(t * 0.34) * 14,
        height * 0.62 - ptrNy * 16 + Math.sin(t * 0.28) * 12,
        Math.min(width, 900) * 0.14,
        -0.35 - t * 0.14 - ptrNy * 0.25,
        -t * 0.2 + ptrNx * 0.32,
        'rgba(100, 116, 139, 0.13)',
        'rgba(55, 65, 81, 0.24)'
      );

      // 3. Floating 3D diamond shards with subtle depth parallax
      for (const s of SHARDS) {
        const sx =
          width * s.x +
          Math.sin(t * s.speed + s.phase) * 24 +
          ptrNx * (18 * s.z);
        const sy =
          height * s.y +
          Math.cos(t * s.speed * 0.8 + s.phase) * 18 +
          ptrNy * (14 * s.z);
        const rot = t * s.speed * 1.4 + s.phase;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(0, -s.r);
        ctx.lineTo(s.r * 0.68, 0);
        ctx.lineTo(0, s.r);
        ctx.lineTo(-s.r * 0.68, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(55, 65, 81, 0.22)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      }

      if (!reduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
    };
  }, [contained]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`${
        contained ? 'absolute' : 'fixed'
      } inset-0 z-0 overflow-hidden pointer-events-none select-none`}
    >
      {/* Soft radial gradient orbs (zero CSS blur-3xl GPU pass) */}
      <div
        className="babari-bg-orb-1 absolute -top-[18%] -left-[10%] w-[62vw] h-[62vw] max-w-[820px] max-h-[820px] rounded-full opacity-80"
        style={{
          background:
            'radial-gradient(circle, rgba(148,163,184,0.44) 0%, rgba(203,213,225,0.22) 44%, transparent 72%)',
        }}
      />

      <div
        className="babari-bg-orb-2 absolute top-[14%] -right-[14%] w-[58vw] h-[58vw] max-w-[780px] max-h-[780px] rounded-full opacity-85"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(226,232,240,0.38) 44%, transparent 70%)',
        }}
      />

      <div
        className="babari-bg-orb-3 absolute -bottom-[24%] left-[22%] w-[64vw] h-[64vw] max-w-[860px] max-h-[860px] rounded-full opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(100,116,139,0.32) 0%, rgba(184,192,204,0.20) 46%, transparent 72%)',
        }}
      />

      {/* Smooth interactive cursor-following silver light glow */}
      <div
        ref={spotRef}
        className="hidden md:block absolute top-0 left-0 w-[560px] h-[560px] rounded-full opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(148,163,184,0.30) 0%, rgba(255,255,255,0.36) 36%, transparent 68%)',
        }}
      />

      {/* Live 60fps 3D Wireframe Lattice & Floating Prism Shards Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />
    </div>
  );
}
