import React, { useMemo } from 'react';

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let s = seed || 123456789;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1000) / 1000;
  };
}

/**
 * Lightweight deterministic SVG QR-style preview matrix (25x25) used when
 * a merchant has not yet uploaded their real static QRIS PNG/JPG image.
 */
export default function QrMatrixSvg({ value = 'BABARI-QRIS', size = 200 }) {
  const modules = 25;

  const cells = useMemo(() => {
    const grid = Array.from({ length: modules }, () => Array(modules).fill(false));
    const reserved = Array.from({ length: modules }, () => Array(modules).fill(false));

    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r += 1) {
        for (let c = -1; c <= 7; c += 1) {
          const rr = r0 + r;
          const cc = c0 + c;
          if (rr < 0 || rr >= modules || cc < 0 || cc >= modules) continue;
          reserved[rr][cc] = true;
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[rr][cc] = inOuter && (onBorder || inCenter);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, modules - 7);
    drawFinder(modules - 7, 0);

    // Timing patterns
    for (let i = 8; i < modules - 8; i += 1) {
      reserved[6][i] = true;
      reserved[i][6] = true;
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }

    const rng = makeRng(hashSeed(value));
    for (let r = 0; r < modules; r += 1) {
      for (let c = 0; c < modules; c += 1) {
        if (!reserved[r][c]) {
          grid[r][c] = rng() > 0.48;
        }
      }
    }

    const out = [];
    for (let r = 0; r < modules; r += 1) {
      for (let c = 0; c < modules; c += 1) {
        if (grid[r][c]) out.push({ r, c });
      }
    }
    return out;
  }, [value]);

  const cellSize = 1;
  const pad = 2;
  const view = modules + pad * 2;

  return (
    <svg
      viewBox={`0 0 ${view} ${view}`}
      width={size}
      height={size}
      role="img"
      aria-label={`Kode QR preview untuk ${value}`}
      className="rounded-[12px] bg-white border border-[#E6E8EC]"
    >
      <rect x="0" y="0" width={view} height={view} fill="#FFFFFF" />
      {cells.map(({ r, c }) => (
        <rect
          key={`${r}-${c}`}
          x={c + pad}
          y={r + pad}
          width={cellSize}
          height={cellSize}
          rx={0.14}
          fill="#12151C"
        />
      ))}
    </svg>
  );
}
