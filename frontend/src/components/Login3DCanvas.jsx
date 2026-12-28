import React, { useEffect, useRef, useState } from 'react';

function checkReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Lightweight icosahedron vertices & edges for crisp 3D geometry (zero external deps)
const PHI = (1 + Math.sqrt(5)) / 2;
const RAW_VERTS = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
].map(([x, y, z]) => {
  const len = Math.hypot(x, y, z);
  return [x / len, y / len, z / len];
});

const EDGES = [];
for (let i = 0; i < RAW_VERTS.length; i += 1) {
  for (let j = i + 1; j < RAW_VERTS.length; j += 1) {
    const [x1, y1, z1] = RAW_VERTS[i];
    const [x2, y2, z2] = RAW_VERTS[j];
    const d = Math.hypot(x1 - x2, y1 - y2, z1 - z2);
    if (d < 1.15) EDGES.push([i, j]);
  }
}

/**
 * Lightweight interactive 3D wireframe lattice for /login with smooth pointer tilt
 * and graceful 2D static SVG fallback for reduced-motion or unsupported canvas contexts.
 */
export default function Login3DCanvas({ className = '' }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const pointerRef = useRef({ targetX: 0, targetY: 0, x: 0, y: 0 });
  const [useFallback, setUseFallback] = useState(checkReducedMotion);

  useEffect(() => {
    if (useFallback) return undefined;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setUseFallback(true);
      return undefined;
    }

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(container);

    const handlePointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      pointerRef.current.targetX = Math.max(-1, Math.min(1, nx));
      pointerRef.current.targetY = Math.max(-1, Math.min(1, ny));
    };

    const handlePointerLeave = () => {
      pointerRef.current.targetX = 0;
      pointerRef.current.targetY = 0;
    };

    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerleave', handlePointerLeave);

    const startTime = performance.now();

    const render = (now) => {
      const elapsed = (now - startTime) * 0.001;
      const ptr = pointerRef.current;
      ptr.x += (ptr.targetX - ptr.x) * 0.06;
      ptr.y += (ptr.targetY - ptr.y) * 0.06;

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.72 + ptr.x * 16;
      const cy = height * 0.44 + ptr.y * 12;
      const radius = Math.min(width, height) * 0.42;

      // Soft silver ambient halo behind the 3D crystal
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.45);
      halo.addColorStop(0, 'rgba(226, 232, 240, 0.22)');
      halo.addColorStop(0.5, 'rgba(148, 163, 184, 0.09)');
      halo.addColorStop(1, 'rgba(17, 24, 39, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Rotating 3D projection angles combined with smooth pointer tilt
      const rotY = elapsed * 0.28 + ptr.x * 0.65;
      const rotX = 0.42 + Math.sin(elapsed * 0.35) * 0.12 + ptr.y * 0.5;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const projected = RAW_VERTS.map(([vx, vy, vz]) => {
        const x1 = vx * cosY - vz * sinY;
        const z1 = vx * sinY + vz * cosY;
        const y2 = vy * cosX - z1 * sinX;
        const z2 = vy * sinX + z1 * cosX;
        const depth = 3.1 / (3.1 + z2);
        return {
          x: cx + x1 * radius * depth,
          y: cy + y2 * radius * depth,
          z: z2,
          depth,
        };
      });

      // Draw outer orbital silver ring tilted by pointer
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotY * 0.35);
      ctx.scale(1, 0.38 + ptr.y * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.18, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();

      // Draw 3D edges with depth-based silver/white opacity
      for (const [i, j] of EDGES) {
        const a = projected[i];
        const b = projected[j];
        const avgDepth = (a.depth + b.depth) * 0.5;
        const alpha = Math.max(0.08, Math.min(0.55, (avgDepth - 0.65) * 0.95));
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
        ctx.lineWidth = avgDepth > 1.05 ? 1.5 : 0.9;
        ctx.stroke();
      }

      // Draw vertices as luminous pearl nodes
      for (const p of projected) {
        const r = Math.max(1.4, (p.depth - 0.62) * 5.2);
        const alpha = Math.max(0.18, Math.min(0.95, (p.depth - 0.62) * 1.4));
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [useFallback]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`absolute inset-0 overflow-hidden pointer-events-auto ${className}`}
    >
      {/* Subtle monochrome sculptural curves matching brand aesthetic */}
      <svg
        viewBox="0 0 480 620"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full opacity-45 pointer-events-none"
        fill="none"
      >
        <defs>
          <linearGradient id="loginWaveGray1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path
          d="M-60 440 C 80 340, 260 460, 540 240 L 540 660 L -60 660 Z"
          fill="url(#loginWaveGray1)"
        />
        <path
          d="M120 -40 C 220 140, 360 120, 540 280 L 540 -40 Z"
          fill="url(#loginWaveGray1)"
        />
      </svg>

      {useFallback ? (
        /* Graceful 2D geometric SVG fallback */
        <svg
          viewBox="0 0 280 280"
          className="absolute -right-8 top-12 w-72 h-72 opacity-30 pointer-events-none"
          fill="none"
        >
          <polygon
            points="140,28 242,88 242,192 140,252 38,192 38,88"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />
          <polygon
            points="140,56 218,102 218,178 140,224 62,178 62,102"
            stroke="#CBD5E1"
            strokeWidth="1"
          />
          <line x1="140" y1="28" x2="140" y2="252" stroke="#CBD5E1" strokeWidth="1" />
          <line x1="38" y1="88" x2="242" y2="192" stroke="#CBD5E1" strokeWidth="1" />
          <line x1="242" y1="88" x2="38" y2="192" stroke="#CBD5E1" strokeWidth="1" />
          <circle cx="140" cy="140" r="106" stroke="#94A3B8" strokeWidth="0.9" strokeDasharray="4 6" />
        </svg>
      ) : (
        <canvas ref={canvasRef} className="w-full h-full block" />
      )}
    </div>
  );
}
